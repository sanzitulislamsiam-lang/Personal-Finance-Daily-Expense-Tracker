// R9 - Predictive Expense Forecasting
//
// How the month-end projection is calculated:
//
//   projected total = spent so far                       (everything already paid, incl. paid bills)
//                   + daily velocity x days remaining    (expected everyday spending)
//                   + upcoming recurring bills           (scheduled bills not yet paid this month)
//                   + future-dated expenses              (expenses already logged for a later date)
//
//   daily velocity  = everyday spending so far / days elapsed
//   "Everyday spending" leaves out recurring bills that were already auto-paid, because those
//   are counted exactly (not estimated) and would otherwise be double counted.

const Transaction = require('../models/Transaction');
const RecurringTransaction = require('../models/RecurringTransaction');
const Budget = require('../models/Budget');
const Category = require('../models/Category');
const { calculateNextDueDate } = require('./cronService');
const {
  round2,
  startOfDay,
  endOfDay,
  daysInMonth,
  calculateDailyVelocity,
  calculateRecentVelocity,
  getVelocityTrend,
  expandRecurringOccurrences,
  getConfidence,
} = require('../utils/calculateVelocity');

const idOf = (ref) => (ref && ref._id ? ref._id : ref)?.toString();

/**
 * Pure forecast builder (no database access).
 *
 * @param {Object}   input
 * @param {Date}     input.now
 * @param {Array}    input.expenses   [{ amount, date, category, isRecurring }] - this month's expenses
 * @param {Array}    input.schedules  active recurring EXPENSE schedules
 * @param {Array}    input.budgets    [{ _id, category, monthlyLimit }] - this month's budgets
 * @param {Array}    input.categories [{ _id, name, icon, color, parentCategory }]
 * @param {Function} [input.calculateNext]
 */
const buildForecast = ({
  now,
  expenses = [],
  schedules = [],
  budgets = [],
  categories = [],
  calculateNext = calculateNextDueDate,
}) => {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const monthStart = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const monthEnd = new Date(year, month, 0, 23, 59, 59, 999);
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

  const totalDays = daysInMonth(year, month);
  const daysElapsed = now.getDate(); // today counts as a day
  const daysRemaining = totalDays - daysElapsed;

  // ---- 1. Split this month's expenses --------------------------------------------------
  const pastExpenses = expenses.filter((e) => new Date(e.date) <= todayEnd);
  const futureDated = expenses.filter((e) => new Date(e.date) > todayEnd);
  const everyday = pastExpenses.filter((e) => !e.isRecurring); // base for velocity
  const recurringPaid = pastExpenses.filter((e) => e.isRecurring);

  const sum = (list) => list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const spentSoFar = sum(pastExpenses);
  const everydaySoFar = sum(everyday);
  const recurringPaidSoFar = sum(recurringPaid);
  const futureDatedTotal = sum(futureDated);

  // ---- 2. Velocity ---------------------------------------------------------------------
  const dailyVelocity = calculateDailyVelocity(everydaySoFar, daysElapsed);
  const recentVelocity = calculateRecentVelocity(everyday, now, monthStart, 7);
  const velocityTrend = getVelocityTrend(recentVelocity, dailyVelocity);

  // ---- 3. Upcoming recurring bills -----------------------------------------------------
  const upcomingItems = [];
  for (const schedule of schedules) {
    const occurrences = expandRecurringOccurrences(schedule, now, monthStart, monthEnd, calculateNext);
    for (const occ of occurrences) {
      upcomingItems.push({
        scheduleId: idOf(schedule._id),
        title: schedule.title,
        amount: Number(schedule.amount) || 0,
        category: idOf(schedule.category),
        frequency: schedule.frequency,
        autoProcess: schedule.autoProcess !== false,
        dueDate: occ.dueDate,
        date: occ.date, // day the money is expected to leave (overdue bills -> today)
        overdue: occ.overdue,
      });
    }
  }
  upcomingItems.sort((a, b) => a.date - b.date || a.title.localeCompare(b.title));
  const upcomingTotal = upcomingItems.reduce((s, b) => s + b.amount, 0);

  // ---- 4. Projection -------------------------------------------------------------------
  const projectFor = (velocity) =>
    spentSoFar + velocity * daysRemaining + upcomingTotal + futureDatedTotal;

  const projectedEveryday = dailyVelocity * daysRemaining;
  const projectedTotal = projectFor(dailyVelocity);
  const low = Math.min(projectFor(dailyVelocity), projectFor(recentVelocity));
  const high = Math.max(projectFor(dailyVelocity), projectFor(recentVelocity));

  // ---- 5. Day-by-day chart series ------------------------------------------------------
  const spentByDay = new Array(totalDays + 1).fill(0);
  pastExpenses.forEach((e) => {
    spentByDay[new Date(e.date).getDate()] += Number(e.amount) || 0;
  });
  const extraByDay = new Array(totalDays + 1).fill(0); // bills + future-dated amounts
  upcomingItems.forEach((b) => {
    extraByDay[b.date.getDate()] += b.amount;
  });
  futureDated.forEach((e) => {
    extraByDay[new Date(e.date).getDate()] += Number(e.amount) || 0;
  });

  const dailySeries = [];
  let cumulativeActual = 0;
  let cumulativeExtras = 0;
  for (let day = 1; day <= totalDays; day += 1) {
    cumulativeExtras += extraByDay[day];
    const point = { day, actual: null, projected: null };

    if (day <= daysElapsed) {
      cumulativeActual += spentByDay[day];
      point.actual = round2(cumulativeActual);
    }
    // Overdue bills sit on "today", so they show up in the projected line from today onward.
    if (day >= daysElapsed) {
      point.projected = round2(spentSoFar + dailyVelocity * (day - daysElapsed) + cumulativeExtras);
    }
    dailySeries.push(point);
  }

  // ---- 6. Per-category projection ------------------------------------------------------
  const categoryInfo = {};
  const childrenByParent = {};
  categories.forEach((c) => {
    const id = idOf(c._id);
    categoryInfo[id] = { _id: id, name: c.name, icon: c.icon, color: c.color };
    const parentId = idOf(c.parentCategory);
    if (parentId) {
      (childrenByParent[parentId] = childrenByParent[parentId] || []).push(id);
    }
  });

  const bump = (map, key, amount) => {
    map[key] = (map[key] || 0) + amount;
  };
  const spentByCat = {};
  const everydayByCat = {};
  const upcomingByCat = {};
  pastExpenses.forEach((e) => bump(spentByCat, idOf(e.category), Number(e.amount) || 0));
  everyday.forEach((e) => bump(everydayByCat, idOf(e.category), Number(e.amount) || 0));
  upcomingItems.forEach((b) => bump(upcomingByCat, b.category, b.amount));
  futureDated.forEach((e) => bump(upcomingByCat, idOf(e.category), Number(e.amount) || 0));

  const projectedByCat = {};
  const allCatIds = new Set([
    ...Object.keys(spentByCat),
    ...Object.keys(upcomingByCat),
  ]);
  allCatIds.forEach((id) => {
    const velocity = calculateDailyVelocity(everydayByCat[id] || 0, daysElapsed);
    projectedByCat[id] =
      (spentByCat[id] || 0) + velocity * daysRemaining + (upcomingByCat[id] || 0);
  });

  const categoryForecasts = [...allCatIds]
    .map((id) => ({
      category: categoryInfo[id] || { _id: id, name: 'Uncategorized', icon: null, color: '#94A3B8' },
      spent: round2(spentByCat[id] || 0),
      upcoming: round2(upcomingByCat[id] || 0),
      projected: round2(projectedByCat[id]),
      share: projectedTotal > 0 ? round2((projectedByCat[id] / projectedTotal) * 100) : 0,
    }))
    .sort((a, b) => b.projected - a.projected);

  // ---- 7. Budget check (links R9 with R10) --------------------------------------------
  const budgetForecasts = budgets.map((budget) => {
    const catId = idOf(budget.category);
    const ids = [catId, ...(childrenByParent[catId] || [])];
    const limit = Number(budget.monthlyLimit) || 0;
    const spent = ids.reduce((s, id) => s + (spentByCat[id] || 0), 0);
    const upcoming = ids.reduce((s, id) => s + (upcomingByCat[id] || 0), 0);
    const projected = ids.reduce((s, id) => s + (projectedByCat[id] || 0), 0);

    let status = 'on-track';
    if (spent > limit) status = 'exceeded';
    else if (projected > limit) status = 'at-risk';
    else if (limit > 0 && projected >= limit * 0.8) status = 'watch';

    const safeDailySpend =
      daysRemaining > 0 ? Math.max(0, limit - spent - upcoming) / daysRemaining : null;

    return {
      budgetId: idOf(budget._id),
      category: categoryInfo[catId] || { _id: catId, name: 'Category', icon: null, color: '#6366F1' },
      monthlyLimit: round2(limit),
      spent: round2(spent),
      projected: round2(projected),
      projectedPercent: limit > 0 ? round2((projected / limit) * 100) : 0,
      overBy: round2(Math.max(0, projected - limit)),
      safeDailySpend: safeDailySpend === null ? null : round2(safeDailySpend),
      status,
    };
  });
  budgetForecasts.sort((a, b) => b.projectedPercent - a.projectedPercent);

  return {
    month,
    year,
    asOf: now,
    daysInMonth: totalDays,
    daysElapsed,
    daysRemaining,
    spentSoFar: round2(spentSoFar),
    everydaySpentSoFar: round2(everydaySoFar),
    recurringPaidSoFar: round2(recurringPaidSoFar),
    dailyVelocity: round2(dailyVelocity),
    recentVelocity: round2(recentVelocity),
    velocityTrend,
    projectedEverydayRemaining: round2(projectedEveryday),
    upcomingBills: {
      count: upcomingItems.length,
      total: round2(upcomingTotal),
      overdueCount: upcomingItems.filter((b) => b.overdue).length,
      items: upcomingItems.map((b) => ({ ...b, amount: round2(b.amount) })),
    },
    futureDatedTotal: round2(futureDatedTotal),
    projectedTotal: round2(projectedTotal),
    range: { low: round2(low), high: round2(high) },
    confidence: getConfidence(daysElapsed, pastExpenses.length),
    categories: categoryForecasts,
    budgets: budgetForecasts,
    dailySeries,
  };
};

/**
 * Loads the user's data for the current month and builds the forecast.
 */
const getMonthlyForecast = async (userId, now = new Date()) => {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const monthStart = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const monthEnd = new Date(year, month, 0, 23, 59, 59, 999);

  const [expenses, schedules, budgets, categories] = await Promise.all([
    Transaction.find({
      user: userId,
      type: 'Expense',
      date: { $gte: monthStart, $lte: monthEnd },
    })
      .select('amount date category isRecurring')
      .lean(),
    RecurringTransaction.find({
      user: userId,
      type: 'Expense',
      status: 'Active',
      nextDueDate: { $lte: monthEnd },
    })
      .select('title amount category frequency nextDueDate endDate autoProcess')
      .lean(),
    Budget.find({ user: userId, month, year }).select('category monthlyLimit').lean(),
    Category.find({ $or: [{ user: userId }, { isDefault: true }] })
      .select('name icon color parentCategory')
      .lean(),
  ]);

  return buildForecast({ now, expenses, schedules, budgets, categories });
};

module.exports = { buildForecast, getMonthlyForecast };
