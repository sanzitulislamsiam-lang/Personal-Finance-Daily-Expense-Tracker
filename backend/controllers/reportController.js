const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const Account = require('../models/Account');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const round2 = (n) => Number((Number(n) || 0).toFixed(2));

/**
 * Validates and resolves month (1-12) and year (2000-2100) query params.
 */
const parseMonthYear = ({ month, year } = {}) => {
  const now = new Date();
  const parsedMonth = month !== undefined ? Number(month) : now.getMonth() + 1;
  const parsedYear = year !== undefined ? Number(year) : now.getFullYear();

  if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
    return { error: 'Month must be an integer between 1 and 12' };
  }

  if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 2100) {
    return { error: 'Year must be a valid integer between 2000 and 2100' };
  }

  const start = new Date(parsedYear, parsedMonth - 1, 1, 0, 0, 0, 0);
  const end = new Date(parsedYear, parsedMonth, 0, 23, 59, 59, 999);
  const daysInMonth = end.getDate();

  return {
    month: parsedMonth,
    year: parsedYear,
    label: `${MONTH_NAMES[parsedMonth - 1]} ${parsedYear}`,
    shortLabel: `${MONTH_NAMES[parsedMonth - 1].slice(0, 3)} ${String(parsedYear).slice(-2)}`,
    start,
    end,
    daysInMonth,
  };
};

const getPreviousMonthInfo = (month, year) => {
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  return parseMonthYear({ month: prevMonth, year: prevYear });
};

/**
 * Computes Total Income, Total Expense, Net Savings, Savings Rate, and averages for a period.
 */
const computeMonthlyTotals = (transactions = [], daysInMonth = 30) => {
  let totalIncome = 0;
  let totalExpense = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  let largestExpense = null;
  let largestIncome = null;

  transactions.forEach((tx) => {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'Income') {
      totalIncome += amt;
      incomeCount++;
      if (!largestIncome || amt > largestIncome.amount) {
        largestIncome = {
          amount: round2(amt),
          note: tx.note || '',
          category: tx.category?.name || 'Income',
          date: tx.date,
        };
      }
    } else if (tx.type === 'Expense') {
      totalExpense += amt;
      expenseCount++;
      if (!largestExpense || amt > largestExpense.amount) {
        largestExpense = {
          amount: round2(amt),
          note: tx.note || '',
          category: tx.category?.name || 'Expense',
          date: tx.date,
        };
      }
    }
  });

  totalIncome = round2(totalIncome);
  totalExpense = round2(totalExpense);
  const netSavings = round2(totalIncome - totalExpense);
  const savingsRate =
    totalIncome > 0 ? Number(((netSavings / totalIncome) * 100).toFixed(1)) : 0;
  const expenseToIncomeRatio =
    totalIncome > 0 ? Number(((totalExpense / totalIncome) * 100).toFixed(1)) : 0;
  const avgDailySpend = daysInMonth > 0 ? round2(totalExpense / daysInMonth) : 0;

  return {
    totalIncome,
    totalExpense,
    netSavings,
    savingsRate,
    expenseToIncomeRatio,
    incomeCount,
    expenseCount,
    transactionCount: transactions.length,
    avgDailySpend,
    largestExpense,
    largestIncome,
  };
};

const computePercentChange = (current, previous) => {
  const curr = Number(current) || 0;
  const prev = Number(previous) || 0;
  if (prev === 0) return curr === 0 ? 0 : null;
  return Number((((curr - prev) / Math.abs(prev)) * 100).toFixed(1));
};

/**
 * Groups category totals and attaches monthly budget limits when available.
 */
const buildCategoryReport = (transactions = [], budgets = [], txType = 'Expense') => {
  const budgetByCategory = new Map();
  budgets.forEach((b) => {
    const catId = b.category?._id ? String(b.category._id) : String(b.category);
    budgetByCategory.set(catId, Number(b.monthlyLimit) || 0);
  });

  const map = new Map();
  let total = 0;

  transactions.forEach((tx) => {
    if (tx.type !== txType) return;
    const amt = Number(tx.amount) || 0;
    total += amt;

    const catObj = tx.category;
    const catId = catObj?._id ? String(catObj._id) : 'uncategorized';
    const parentName = catObj?.parentCategory?.name;
    const name = catObj?.name
      ? parentName
        ? `${parentName} > ${catObj.name}`
        : catObj.name
      : 'Uncategorized';

    if (!map.has(catId)) {
      map.set(catId, {
        categoryId: catId,
        name,
        color: catObj?.color || (txType === 'Income' ? '#10B981' : '#6366F1'),
        amount: 0,
        count: 0,
      });
    }

    const entry = map.get(catId);
    entry.amount += amt;
    entry.count += 1;
  });

  return Array.from(map.values())
    .map((item) => {
      const rounded = round2(item.amount);
      const percentage = total > 0 ? Number(((rounded / total) * 100).toFixed(1)) : 0;
      const budgetLimit = txType === 'Expense' ? budgetByCategory.get(item.categoryId) || null : null;
      const budgetUtilization =
        budgetLimit && budgetLimit > 0
          ? Number(((rounded / budgetLimit) * 100).toFixed(1))
          : null;

      let budgetStatus = 'No Budget';
      if (budgetUtilization !== null) {
        if (budgetUtilization >= 100) budgetStatus = 'Exceeded';
        else if (budgetUtilization >= 80) budgetStatus = 'Near Limit';
        else budgetStatus = 'Within Budget';
      }

      return {
        ...item,
        amount: rounded,
        percentage,
        budgetLimit,
        budgetUtilization,
        budgetStatus,
      };
    })
    .sort((a, b) => b.amount - a.amount);
};

/**
 * Generates an automated financial health score (0-100), rating, and actionable insights.
 */
const evaluateFinancialHealth = ({ totals, expenseCategories = [], budgets = [], momComparison = {} }) => {
  if (totals.totalIncome === 0 && totals.totalExpense === 0) {
    return {
      score: 0,
      rating: 'No Activity',
      insights: [
        {
          type: 'info',
          title: 'No transactions recorded',
          detail: 'Log income or expenses for this month to generate your financial health score.',
        },
      ],
    };
  }

  let score = 0;
  const insights = [];

  // 1. Savings rate (up to 45 pts)
  if (totals.savingsRate >= 20) {
    score += 45;
    insights.push({
      type: 'positive',
      title: 'Strong savings rate',
      detail: `You saved ${totals.savingsRate}% of your income this month (above the 20% benchmark).`,
    });
  } else if (totals.savingsRate >= 10) {
    score += 32;
    insights.push({
      type: 'info',
      title: 'Moderate savings progress',
      detail: `Your savings rate is ${totals.savingsRate}%. Aim for 20%+ to strengthen reserves.`,
    });
  } else if (totals.savingsRate > 0) {
    score += 18;
    insights.push({
      type: 'warning',
      title: 'Low savings margin',
      detail: `Only ${totals.savingsRate}% of income remained as net savings this month.`,
    });
  } else {
    score += 5;
    insights.push({
      type: 'warning',
      title: 'Expenses exceeded income',
      detail: 'Your spending outpaced income this month, resulting in negative net savings.',
    });
  }

  // 2. Net cashflow surplus (up to 25 pts)
  if (totals.netSavings > 0) {
    score += 25;
  } else if (totals.netSavings === 0) {
    score += 15;
  }

  // 3. Budget adherence (up to 30 pts)
  const trackedCategories = expenseCategories.filter((c) => c.budgetLimit !== null);
  if (budgets.length > 0 && trackedCategories.length > 0) {
    const withinLimit = trackedCategories.filter((c) => c.budgetStatus !== 'Exceeded').length;
    const ratio = withinLimit / trackedCategories.length;
    score += Math.round(ratio * 30);

    const exceeded = trackedCategories.filter((c) => c.budgetStatus === 'Exceeded');
    if (exceeded.length > 0) {
      insights.push({
        type: 'warning',
        title: `${exceeded.length} category budget(s) exceeded`,
        detail: `Over limit in: ${exceeded.map((e) => e.name).slice(0, 3).join(', ')}.`,
      });
    } else {
      insights.push({
        type: 'positive',
        title: 'All category budgets respected',
        detail: `All ${trackedCategories.length} budgeted expense categories stayed within limit.`,
      });
    }
  } else {
    score += 20;
    insights.push({
      type: 'info',
      title: 'No monthly budgets configured',
      detail: 'Set category-wise monthly budgets to include budget adherence in your health score.',
    });
  }

  // Month-over-month expense note
  if (momComparison.expenseChangePct !== null && momComparison.expenseChangePct !== undefined) {
    if (momComparison.expenseChangePct <= -5) {
      insights.push({
        type: 'positive',
        title: 'Lower monthly spending',
        detail: `Total expenses decreased by ${Math.abs(momComparison.expenseChangePct)}% compared to last month.`,
      });
    } else if (momComparison.expenseChangePct >= 15) {
      insights.push({
        type: 'warning',
        title: 'Spending spike detected',
        detail: `Total expenses increased by ${momComparison.expenseChangePct}% compared to last month.`,
      });
    }
  }

  const finalScore = Math.max(0, Math.min(100, score));
  let rating = 'Needs Attention';
  if (finalScore >= 80) rating = 'Excellent';
  else if (finalScore >= 60) rating = 'Good';
  else if (finalScore >= 40) rating = 'Fair';

  return {
    score: finalScore,
    rating,
    insights,
  };
};

// ==========================================
// FEATURE R16: MONTHLY SUMMARY REPORTS
// ==========================================

// @desc    Generate detailed monthly financial health report
// @route   GET /api/reports/monthly
// @access  Private
const getMonthlyReport = async (req, res) => {
  try {
    const period = parseMonthYear(req.query);
    if (period.error) {
      return res.status(400).json({ message: period.error });
    }

    const prevPeriod = getPreviousMonthInfo(period.month, period.year);

    const [currentTxs, prevTxs, budgets, accounts] = await Promise.all([
      Transaction.find({
        user: req.user._id,
        date: { $gte: period.start, $lte: period.end },
      })
        .populate({
          path: 'category',
          select: 'name icon color parentCategory',
          populate: { path: 'parentCategory', select: 'name icon color' },
        })
        .populate('account', 'name accountType currency balance')
        .sort({ date: -1 }),
      Transaction.find({
        user: req.user._id,
        date: { $gte: prevPeriod.start, $lte: prevPeriod.end },
      }),
      Budget.find({ user: req.user._id, month: period.month, year: period.year }).populate(
        'category',
        'name color'
      ),
      Account.find({ user: req.user._id, isActive: true }).sort({ createdAt: -1 }),
    ]);

    const totals = computeMonthlyTotals(currentTxs, period.daysInMonth);
    const prevTotals = computeMonthlyTotals(prevTxs, prevPeriod.daysInMonth);

    const momComparison = {
      previousLabel: prevPeriod.label,
      prevIncome: prevTotals.totalIncome,
      prevExpense: prevTotals.totalExpense,
      prevSavings: prevTotals.netSavings,
      incomeChangePct: computePercentChange(totals.totalIncome, prevTotals.totalIncome),
      expenseChangePct: computePercentChange(totals.totalExpense, prevTotals.totalExpense),
      savingsChangePct: computePercentChange(totals.netSavings, prevTotals.netSavings),
    };

    const expenseCategories = buildCategoryReport(currentTxs, budgets, 'Expense');
    const incomeCategories = buildCategoryReport(currentTxs, budgets, 'Income');
    const health = evaluateFinancialHealth({
      totals,
      expenseCategories,
      budgets,
      momComparison,
    });

    // Account-level cashflow summary for the month
    const accountMap = new Map();
    accounts.forEach((acc) => {
      accountMap.set(String(acc._id), {
        accountId: String(acc._id),
        name: acc.name,
        accountType: acc.accountType,
        currency: acc.currency || 'BDT',
        currentBalance: round2(acc.balance),
        monthlyIncome: 0,
        monthlyExpense: 0,
        netChange: 0,
      });
    });

    currentTxs.forEach((tx) => {
      const id = tx.account?._id ? String(tx.account._id) : null;
      if (!id || !accountMap.has(id)) return;
      const entry = accountMap.get(id);
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'Income') entry.monthlyIncome += amt;
      else if (tx.type === 'Expense') entry.monthlyExpense += amt;
    });

    const accountBreakdown = Array.from(accountMap.values()).map((a) => ({
      ...a,
      monthlyIncome: round2(a.monthlyIncome),
      monthlyExpense: round2(a.monthlyExpense),
      netChange: round2(a.monthlyIncome - a.monthlyExpense),
    }));

    res.json({
      period: {
        month: period.month,
        year: period.year,
        label: period.label,
        daysInMonth: period.daysInMonth,
      },
      totals,
      momComparison,
      health,
      expenseCategories,
      incomeCategories,
      accountBreakdown,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Generate multi-month financial health history rollup
// @route   GET /api/reports/history
// @access  Private
const getMonthlyHistory = async (req, res) => {
  try {
    const endPeriod = parseMonthYear({
      month: req.query.endMonth,
      year: req.query.endYear,
    });
    if (endPeriod.error) {
      return res.status(400).json({ message: endPeriod.error });
    }

    const monthsCount = Math.min(12, Math.max(1, Number(req.query.months) || 6));

    // Build chronological window of N months ending at endPeriod
    const periods = [];
    let m = endPeriod.month;
    let y = endPeriod.year;
    for (let i = 0; i < monthsCount; i++) {
      periods.unshift(parseMonthYear({ month: m, year: y }));
      const prev = getPreviousMonthInfo(m, y);
      m = prev.month;
      y = prev.year;
    }

    const rangeStart = periods[0].start;
    const rangeEnd = periods[periods.length - 1].end;

    const transactions = await Transaction.find({
      user: req.user._id,
      date: { $gte: rangeStart, $lte: rangeEnd },
    });

    const bucketMap = new Map();
    periods.forEach((p) => {
      bucketMap.set(`${p.year}-${p.month}`, {
        month: p.month,
        year: p.year,
        label: p.label,
        shortLabel: p.shortLabel,
        totalIncome: 0,
        totalExpense: 0,
        netSavings: 0,
        savingsRate: 0,
        transactionCount: 0,
      });
    });

    transactions.forEach((tx) => {
      const d = new Date(tx.date);
      const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
      const bucket = bucketMap.get(key);
      if (!bucket) return;
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'Income') bucket.totalIncome += amt;
      else if (tx.type === 'Expense') bucket.totalExpense += amt;
      bucket.transactionCount += 1;
    });

    const history = Array.from(bucketMap.values()).map((b) => {
      const totalIncome = round2(b.totalIncome);
      const totalExpense = round2(b.totalExpense);
      const netSavings = round2(totalIncome - totalExpense);
      const savingsRate =
        totalIncome > 0 ? Number(((netSavings / totalIncome) * 100).toFixed(1)) : 0;
      let healthLabel = 'No Activity';
      if (totalIncome > 0 || totalExpense > 0) {
        if (savingsRate >= 20) healthLabel = 'Healthy';
        else if (netSavings >= 0) healthLabel = 'Balanced';
        else healthLabel = 'Deficit';
      }
      return {
        ...b,
        totalIncome,
        totalExpense,
        netSavings,
        savingsRate,
        healthLabel,
      };
    });

    res.json({ months: monthsCount, history });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  parseMonthYear,
  computeMonthlyTotals,
  computePercentChange,
  buildCategoryReport,
  evaluateFinancialHealth,
  getMonthlyReport,
  getMonthlyHistory,
};
