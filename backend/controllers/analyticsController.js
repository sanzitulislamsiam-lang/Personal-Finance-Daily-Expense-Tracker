const Transaction = require('../models/Transaction');
const Account = require('../models/Account');

const VALID_PERIODS = ['7d', '30d', '90d', '6m', '1y', 'month', 'all', 'custom'];

/**
 * Resolves a date range from preset period or explicit startDate/endDate query params.
 */
const resolveDateRange = ({ period = '30d', startDate, endDate } = {}) => {
  const normalizedPeriod = VALID_PERIODS.includes(period) ? period : '30d';
  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (startDate || endDate || normalizedPeriod === 'custom') {
    let start = null;
    let end = endOfToday;

    if (startDate) {
      start = new Date(startDate);
      if (isNaN(start.getTime())) {
        return { error: 'Invalid startDate parameter' };
      }
      start.setHours(0, 0, 0, 0);
    }

    if (endDate) {
      end = new Date(endDate);
      if (isNaN(end.getTime())) {
        return { error: 'Invalid endDate parameter' };
      }
      end.setHours(23, 59, 59, 999);
    }

    if (start && end && start > end) {
      return { error: 'startDate cannot be after endDate' };
    }

    return { period: 'custom', start, end };
  }

  let start = null;
  switch (normalizedPeriod) {
    case '7d':
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
      break;
    case '30d':
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
      break;
    case '90d':
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89, 0, 0, 0, 0);
      break;
    case '6m':
      start = new Date(now.getFullYear(), now.getMonth() - 5, 1, 0, 0, 0, 0);
      break;
    case '1y':
      start = new Date(now.getFullYear(), now.getMonth() - 11, 1, 0, 0, 0, 0);
      break;
    case 'month':
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      break;
    case 'all':
    default:
      start = null;
      break;
  }

  return { period: normalizedPeriod, start, end: endOfToday };
};

const toLocalDateKey = (date) => {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const toMonthKey = (date) => {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

const formatBucketLabel = (key, granularity) => {
  if (granularity === 'monthly') {
    const [year, month] = key.split('-').map(Number);
    const d = new Date(year, month - 1, 1);
    return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  }
  const [year, month, day] = key.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/**
 * Computes summary KPIs across transactions and active accounts.
 */
const computeSummary = (transactions = [], accounts = []) => {
  let totalIncome = 0;
  let totalExpense = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  transactions.forEach((tx) => {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'Income') {
      totalIncome += amt;
      incomeCount++;
    } else if (tx.type === 'Expense') {
      totalExpense += amt;
      expenseCount++;
    }
  });

  const netSavings = Number((totalIncome - totalExpense).toFixed(2));
  const savingsRate =
    totalIncome > 0 ? Number(((netSavings / totalIncome) * 100).toFixed(1)) : 0;
  const avgExpense =
    expenseCount > 0 ? Number((totalExpense / expenseCount).toFixed(2)) : 0;
  const totalAccountBalance = accounts.reduce(
    (sum, acc) => sum + (Number(acc.balance) || 0),
    0
  );

  return {
    totalIncome: Number(totalIncome.toFixed(2)),
    totalExpense: Number(totalExpense.toFixed(2)),
    netSavings,
    savingsRate,
    transactionCount: transactions.length,
    incomeCount,
    expenseCount,
    avgExpense,
    totalAccountBalance: Number(totalAccountBalance.toFixed(2)),
  };
};

/**
 * Groups transactions of the given type ('Expense' | 'Income') by category for pie charts.
 */
const aggregateByCategory = (transactions = [], txType = 'Expense') => {
  const map = new Map();
  let total = 0;

  transactions.forEach((tx) => {
    if (tx.type !== txType) return;
    const amt = Number(tx.amount) || 0;
    total += amt;

    const catObj = tx.category;
    const catId = catObj?._id ? String(catObj._id) : 'uncategorized';
    const parentName = catObj?.parentCategory?.name;
    const displayName = catObj?.name
      ? parentName
        ? `${parentName} > ${catObj.name}`
        : catObj.name
      : 'Uncategorized';
    const color = catObj?.color || (txType === 'Income' ? '#10B981' : '#6366F1');

    if (!map.has(catId)) {
      map.set(catId, {
        categoryId: catId,
        name: displayName,
        shortName: catObj?.name || 'Uncategorized',
        color,
        amount: 0,
        count: 0,
      });
    }

    const entry = map.get(catId);
    entry.amount += amt;
    entry.count += 1;
  });

  const breakdown = Array.from(map.values())
    .map((item) => ({
      ...item,
      amount: Number(item.amount.toFixed(2)),
      percentage: total > 0 ? Number(((item.amount / total) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    total: Number(total.toFixed(2)),
    breakdown,
  };
};

/**
 * Generates chronological income/expense/net series for line graphs.
 */
const aggregateTrends = (transactions = [], range = {}, requestedGranularity) => {
  const autoGranularity = ['6m', '1y', 'all'].includes(range.period) ? 'monthly' : 'daily';
  const granularity =
    requestedGranularity === 'daily' || requestedGranularity === 'monthly'
      ? requestedGranularity
      : autoGranularity;

  const buckets = new Map();

  // Pre-populate continuous date buckets when bounded (up to 366 days / 60 months)
  if (range.start && range.end) {
    const cursor = new Date(range.start);
    if (granularity === 'daily') {
      const diffDays = Math.ceil((range.end - range.start) / (1000 * 60 * 60 * 24));
      if (diffDays <= 120) {
        while (cursor <= range.end) {
          const key = toLocalDateKey(cursor);
          buckets.set(key, { dateKey: key, label: formatBucketLabel(key, 'daily'), income: 0, expense: 0, net: 0 });
          cursor.setDate(cursor.getDate() + 1);
        }
      }
    } else {
      cursor.setDate(1);
      let guard = 0;
      while (cursor <= range.end && guard < 60) {
        const key = toMonthKey(cursor);
        buckets.set(key, { dateKey: key, label: formatBucketLabel(key, 'monthly'), income: 0, expense: 0, net: 0 });
        cursor.setMonth(cursor.getMonth() + 1);
        guard++;
      }
    }
  }

  transactions.forEach((tx) => {
    const key = granularity === 'monthly' ? toMonthKey(tx.date) : toLocalDateKey(tx.date);
    if (!buckets.has(key)) {
      buckets.set(key, {
        dateKey: key,
        label: formatBucketLabel(key, granularity),
        income: 0,
        expense: 0,
        net: 0,
      });
    }
    const bucket = buckets.get(key);
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'Income') bucket.income += amt;
    else if (tx.type === 'Expense') bucket.expense += amt;
  });

  const points = Array.from(buckets.values())
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .map((pt) => ({
      ...pt,
      income: Number(pt.income.toFixed(2)),
      expense: Number(pt.expense.toFixed(2)),
      net: Number((pt.income - pt.expense).toFixed(2)),
    }));

  return { granularity, points };
};

/**
 * Aggregates inflows and outflows per account for comparison charts.
 */
const aggregateByAccount = (transactions = [], accounts = []) => {
  const map = new Map();

  accounts.forEach((acc) => {
    map.set(String(acc._id), {
      accountId: String(acc._id),
      name: acc.name,
      accountType: acc.accountType,
      currency: acc.currency || 'BDT',
      currentBalance: Number((acc.balance || 0).toFixed(2)),
      income: 0,
      expense: 0,
    });
  });

  transactions.forEach((tx) => {
    const accId = tx.account?._id ? String(tx.account._id) : null;
    if (!accId) return;
    if (!map.has(accId)) {
      map.set(accId, {
        accountId: accId,
        name: tx.account.name || 'Account',
        accountType: tx.account.accountType || 'Cash',
        currency: tx.account.currency || 'BDT',
        currentBalance: 0,
        income: 0,
        expense: 0,
      });
    }
    const entry = map.get(accId);
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'Income') entry.income += amt;
    else if (tx.type === 'Expense') entry.expense += amt;
  });

  return Array.from(map.values()).map((a) => ({
    ...a,
    income: Number(a.income.toFixed(2)),
    expense: Number(a.expense.toFixed(2)),
  }));
};

const fetchFilteredTransactions = async (userId, range, accountId) => {
  const query = { user: userId };
  if (range.start || range.end) {
    query.date = {};
    if (range.start) query.date.$gte = range.start;
    if (range.end) query.date.$lte = range.end;
  }
  if (accountId) {
    query.account = accountId;
  }

  return Transaction.find(query)
    .populate({
      path: 'category',
      select: 'name icon color parentCategory',
      populate: { path: 'parentCategory', select: 'name icon color' },
    })
    .populate('account', 'name accountType currency balance')
    .sort({ date: 1, createdAt: 1 });
};

// ==========================================
// FEATURE R14: VISUAL ANALYTICS DASHBOARD
// ==========================================

// @desc    Get full analytics dashboard data (KPIs, pie breakdown, trend series, account comparison)
// @route   GET /api/analytics/dashboard
// @access  Private
const getAnalyticsDashboard = async (req, res) => {
  try {
    const { period, startDate, endDate, accountId, breakdownType = 'Expense', granularity } = req.query;
    const range = resolveDateRange({ period, startDate, endDate });
    if (range.error) {
      return res.status(400).json({ message: range.error });
    }

    const validBreakdownType = breakdownType === 'Income' ? 'Income' : 'Expense';

    const [transactions, accounts] = await Promise.all([
      fetchFilteredTransactions(req.user._id, range, accountId),
      Account.find({ user: req.user._id, isActive: true }).sort({ createdAt: -1 }),
    ]);

    const summary = computeSummary(transactions, accounts);
    const expenseBreakdown = aggregateByCategory(transactions, 'Expense');
    const incomeBreakdown = aggregateByCategory(transactions, 'Income');
    const trendData = aggregateTrends(transactions, range, granularity);
    const accountComparison = aggregateByAccount(transactions, accounts);

    const topExpenses = transactions
      .filter((t) => t.type === 'Expense')
      .slice()
      .sort((a, b) => (b.amount || 0) - (a.amount || 0))
      .slice(0, 5);

    res.json({
      range: {
        period: range.period,
        startDate: range.start,
        endDate: range.end,
      },
      summary,
      categoryBreakdown: validBreakdownType === 'Income' ? incomeBreakdown : expenseBreakdown,
      expenseBreakdown,
      incomeBreakdown,
      trends: trendData,
      accountComparison,
      topExpenses,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get category breakdown for pie chart
// @route   GET /api/analytics/category-breakdown
// @access  Private
const getCategoryBreakdown = async (req, res) => {
  try {
    const { period, startDate, endDate, accountId, type = 'Expense' } = req.query;
    const range = resolveDateRange({ period, startDate, endDate });
    if (range.error) {
      return res.status(400).json({ message: range.error });
    }

    const txType = type === 'Income' ? 'Income' : 'Expense';
    const transactions = await fetchFilteredTransactions(req.user._id, range, accountId);
    const result = aggregateByCategory(transactions, txType);

    res.json({
      type: txType,
      ...result,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get time-series trend data for line graphs
// @route   GET /api/analytics/trends
// @access  Private
const getSpendingTrends = async (req, res) => {
  try {
    const { period, startDate, endDate, accountId, granularity } = req.query;
    const range = resolveDateRange({ period, startDate, endDate });
    if (range.error) {
      return res.status(400).json({ message: range.error });
    }

    const transactions = await fetchFilteredTransactions(req.user._id, range, accountId);
    const trendData = aggregateTrends(transactions, range, granularity);

    res.json(trendData);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  resolveDateRange,
  computeSummary,
  aggregateByCategory,
  aggregateTrends,
  aggregateByAccount,
  getAnalyticsDashboard,
  getCategoryBreakdown,
  getSpendingTrends,
};
