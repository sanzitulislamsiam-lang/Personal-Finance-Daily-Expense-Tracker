// R9 - Predictive Expense Forecasting: pure helper functions.
// No database or Express code here, so every function is easy to unit test.

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const round2 = (n) => Number((Number(n) || 0).toFixed(2));

const startOfDay = (d) => {
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth(), x.getDate(), 0, 0, 0, 0);
};

const endOfDay = (d) => {
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth(), x.getDate(), 23, 59, 59, 999);
};

// Whole days between two dates (b - a), ignoring the time of day.
const diffInDays = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / MS_PER_DAY);

// month is 1-12
const daysInMonth = (year, month) => new Date(year, month, 0).getDate();

/**
 * Daily spending velocity = money spent / days elapsed.
 * Returns 0 when no day has passed yet (avoids divide-by-zero).
 */
const calculateDailyVelocity = (totalSpent, daysElapsed) => {
  if (!daysElapsed || daysElapsed <= 0) return 0;
  return (Number(totalSpent) || 0) / daysElapsed;
};

/**
 * Velocity of the last `windowDays` days (default 7), never reaching back
 * before the start of the month. `expenses` = [{ amount, date }].
 */
const calculateRecentVelocity = (expenses, today, monthStart, windowDays = 7) => {
  const todayStart = startOfDay(today);
  let windowStart = new Date(todayStart.getTime() - (windowDays - 1) * MS_PER_DAY);
  if (windowStart < monthStart) windowStart = startOfDay(monthStart);

  const daysInWindow = diffInDays(windowStart, todayStart) + 1;
  const total = expenses.reduce((sum, e) => {
    const d = new Date(e.date);
    return d >= windowStart && d <= endOfDay(todayStart) ? sum + (Number(e.amount) || 0) : sum;
  }, 0);

  return calculateDailyVelocity(total, daysInWindow);
};

/**
 * Is spending speeding up, slowing down or steady?
 * Compares the recent (7-day) velocity with the month-to-date average.
 */
const getVelocityTrend = (recentVelocity, averageVelocity) => {
  if (!averageVelocity || averageVelocity <= 0) return 'steady';
  const ratio = recentVelocity / averageVelocity;
  if (ratio > 1.15) return 'rising';
  if (ratio < 0.85) return 'falling';
  return 'steady';
};

/**
 * List the dates a recurring schedule will be charged between now and the end of the month.
 *  - Occurrences before today that were never processed are "overdue". The scheduler will
 *    execute them as soon as it runs, so they are placed on today.
 *  - Only the first overdue occurrence of an older month is counted (the scheduler
 *    processes one occurrence per run).
 *
 * @param {Object} schedule  { nextDueDate, endDate, frequency }
 * @param {Date}   today
 * @param {Date}   monthStart
 * @param {Date}   monthEnd
 * @param {Function} calculateNext  (date, frequency) => next Date (same as cronService)
 * @returns {Array<{ dueDate: Date, date: Date, overdue: boolean }>}
 */
const expandRecurringOccurrences = (schedule, today, monthStart, monthEnd, calculateNext) => {
  const occurrences = [];
  if (!schedule || !schedule.nextDueDate) return occurrences;

  const todayStart = startOfDay(today);
  const endDate = schedule.endDate ? new Date(schedule.endDate) : null;
  let due = new Date(schedule.nextDueDate);
  let first = true;
  let guard = 0; // safety net so a bad date can never loop forever

  while (due <= monthEnd && guard < 400) {
    guard += 1;
    if (endDate && due > endDate) break;

    const overdue = startOfDay(due) < todayStart;
    const inThisMonth = due >= monthStart;

    if (inThisMonth || first) {
      occurrences.push({
        dueDate: new Date(due),
        date: overdue ? todayStart : new Date(due),
        overdue,
      });
    }

    first = false;
    due = calculateNext(due, schedule.frequency);
  }

  return occurrences;
};

/**
 * How reliable is the forecast? More days of data + more transactions = better.
 */
const getConfidence = (daysElapsed, expenseCount) => {
  if (daysElapsed < 5 || expenseCount < 3) return 'low';
  if (daysElapsed < 15 || expenseCount < 10) return 'medium';
  return 'high';
};

module.exports = {
  round2,
  startOfDay,
  endOfDay,
  diffInDays,
  daysInMonth,
  calculateDailyVelocity,
  calculateRecentVelocity,
  getVelocityTrend,
  expandRecurringOccurrences,
  getConfidence,
};
