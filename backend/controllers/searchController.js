const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Account = require('../models/Account');
const Category = require('../models/Category');

// ==========================================
// FEATURE R15: ADVANCED SEARCH & FILTER
// Search + filter ALL transactions (expense and income) by
//   keyword, date range, category, amount range and payment type.
// This file only READS data - it never changes balances or records,
// so it cannot affect R4 / R5 / R7 or any other feature.
// ==========================================

// "Payment type" = the type of account the money moved through (R2).
const PAYMENT_TYPES = ['Cash', 'Bank', 'Mobile Wallet', 'Credit Card'];
// Friendly aliases people may type (bKash is a Mobile Wallet, card = Credit Card ...)
const PAYMENT_ALIASES = { bkash: 'Mobile Wallet', wallet: 'Mobile Wallet', card: 'Credit Card' };

const TX_TYPES = ['Expense', 'Income'];
const SORT_FIELDS = { date: 'date', amount: 'amount' };

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

// Make user text safe to use inside a RegExp (stops regex injection / ReDoS).
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Accepts "a,b" or ["a","b"] or "a" and returns a clean array of strings.
const toList = (value) => {
  if (value === undefined || value === null || value === '') return [];
  const raw = Array.isArray(value) ? value : String(value).split(',');
  return raw.map((v) => String(v).trim()).filter(Boolean);
};

// "2026-12-05" -> local Date at 00:00 (start) or 23:59:59.999 (end). null = invalid.
const parseDay = (value, endOfDay) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  let date;
  if (match) {
    date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  } else {
    date = new Date(value);
  }
  if (Number.isNaN(date.getTime())) return null;
  if (endOfDay) date.setHours(23, 59, 59, 999);
  else date.setHours(0, 0, 0, 0);
  return date;
};

const parseAmount = (value) => {
  if (value === undefined || value === null || String(value).trim() === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : NaN;
};

const toObjectId = (value) => new mongoose.Types.ObjectId(String(value));

// Validates ?query params. Returns { error } or { params } (pure function, easy to test).
const parseSearchParams = (query = {}) => {
  const params = {};

  params.q = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';

  // Transaction type
  if (query.type && String(query.type).toLowerCase() !== 'all') {
    const type = TX_TYPES.find((t) => t.toLowerCase() === String(query.type).toLowerCase());
    if (!type) return { error: 'type must be Expense, Income or All' };
    params.type = type;
  }

  // Date range
  if (query.startDate) {
    params.start = parseDay(query.startDate, false);
    if (!params.start) return { error: 'startDate is not a valid date' };
  }
  if (query.endDate) {
    params.end = parseDay(query.endDate, true);
    if (!params.end) return { error: 'endDate is not a valid date' };
  }
  if (params.start && params.end && params.start > params.end) {
    return { error: 'startDate cannot be after endDate' };
  }

  // Amount range
  params.minAmount = parseAmount(query.minAmount);
  params.maxAmount = parseAmount(query.maxAmount);
  if (Number.isNaN(params.minAmount)) return { error: 'minAmount must be a positive number' };
  if (Number.isNaN(params.maxAmount)) return { error: 'maxAmount must be a positive number' };
  if (
    params.minAmount !== undefined &&
    params.maxAmount !== undefined &&
    params.minAmount > params.maxAmount
  ) {
    return { error: 'minAmount cannot be greater than maxAmount' };
  }

  // Category / account ids
  if (query.categoryId) {
    if (!mongoose.isValidObjectId(query.categoryId)) return { error: 'categoryId is not valid' };
    params.categoryId = String(query.categoryId);
  }
  if (query.accountId) {
    if (!mongoose.isValidObjectId(query.accountId)) return { error: 'accountId is not valid' };
    params.accountId = String(query.accountId);
  }

  // Payment type(s)
  const paymentRaw = toList(query.paymentType);
  if (paymentRaw.length) {
    const resolved = [];
    for (const item of paymentRaw) {
      const key = item.toLowerCase();
      const found =
        PAYMENT_TYPES.find((p) => p.toLowerCase() === key) || PAYMENT_ALIASES[key];
      if (!found) {
        return { error: `paymentType must be one of: ${PAYMENT_TYPES.join(', ')}` };
      }
      if (!resolved.includes(found)) resolved.push(found);
    }
    params.paymentTypes = resolved;
  }

  // Sorting
  params.sortBy = SORT_FIELDS[query.sortBy] || 'date';
  params.sortOrder = String(query.sortOrder).toLowerCase() === 'asc' ? 1 : -1;

  // Pagination
  const page = parseInt(query.page, 10);
  const limit = parseInt(query.limit, 10);
  params.page = Number.isInteger(page) && page > 0 ? page : 1;
  params.limit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, MAX_LIMIT) : DEFAULT_LIMIT;

  return { params };
};

// @desc    Search & filter transactions (expenses + incomes) of the logged-in user
// @route   GET /api/search/transactions
// @query   q, type, startDate, endDate, categoryId, accountId, paymentType,
//          minAmount, maxAmount, sortBy (date|amount), sortOrder (asc|desc), page, limit
// @access  Private
const searchTransactions = async (req, res) => {
  try {
    const { error, params } = parseSearchParams(req.query);
    if (error) return res.status(400).json({ message: error });

    const userId = req.user._id;
    const filter = { user: userId };
    const and = [];

    if (params.type) filter.type = params.type;

    // Date range
    if (params.start || params.end) {
      filter.date = {};
      if (params.start) filter.date.$gte = params.start;
      if (params.end) filter.date.$lte = params.end;
    }

    // Amount range
    if (params.minAmount !== undefined || params.maxAmount !== undefined) {
      filter.amount = {};
      if (params.minAmount !== undefined) filter.amount.$gte = params.minAmount;
      if (params.maxAmount !== undefined) filter.amount.$lte = params.maxAmount;
    }

    // Category (a parent category also matches all of its subcategories)
    if (params.categoryId) {
      const subs = await Category.find({ parentCategory: params.categoryId }).select('_id');
      filter.category = { $in: [toObjectId(params.categoryId), ...subs.map((s) => s._id)] };
    }

    // Account + payment type: both narrow the set of accounts the transaction can belong to
    if (params.accountId || params.paymentTypes) {
      const accountQuery = { user: userId };
      if (params.paymentTypes) accountQuery.accountType = { $in: params.paymentTypes };
      if (params.accountId) accountQuery._id = toObjectId(params.accountId);
      const accounts = await Account.find(accountQuery).select('_id');
      filter.account = { $in: accounts.map((a) => a._id) };
    }

    // Keyword: note, tags, category name, account name / bank name
    if (params.q) {
      const regex = new RegExp(escapeRegex(params.q), 'i');
      const [matchedCategories, matchedAccounts] = await Promise.all([
        Category.find({ name: regex }).select('_id'),
        Account.find({ user: userId, $or: [{ name: regex }, { institutionName: regex }] }).select('_id'),
      ]);
      and.push({
        $or: [
          { note: regex },
          { tags: regex },
          { category: { $in: matchedCategories.map((c) => c._id) } },
          { account: { $in: matchedAccounts.map((a) => a._id) } },
        ],
      });
    }

    if (and.length) filter.$and = and;

    const sort = { [params.sortBy]: params.sortOrder, createdAt: -1, _id: -1 };
    const skip = (params.page - 1) * params.limit;

    const [transactions, total, totals] = await Promise.all([
      Transaction.find(filter)
        .populate('account', 'name accountType institutionName currency')
        .populate({
          path: 'category',
          select: 'name icon color parentCategory',
          populate: { path: 'parentCategory', select: 'name icon color' },
        })
        .sort(sort)
        .skip(skip)
        .limit(params.limit),
      Transaction.countDocuments(filter),
      Transaction.aggregate([
        { $match: filter },
        { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
    ]);

    const byType = (type) => totals.find((t) => t._id === type) || { total: 0, count: 0 };
    const income = byType('Income');
    const expense = byType('Expense');

    res.json({
      transactions,
      summary: {
        count: total,
        incomeCount: income.count,
        expenseCount: expense.count,
        totalIncome: income.total,
        totalExpense: expense.total,
        net: Number((income.total - expense.total).toFixed(2)),
      },
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        pages: Math.max(1, Math.ceil(total / params.limit)),
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// @desc    Options for the filter form (payment types the user can pick)
// @route   GET /api/search/options
// @access  Private
const getSearchOptions = async (req, res) => {
  try {
    const owned = await Account.distinct('accountType', { user: req.user._id });
    res.json({
      paymentTypes: PAYMENT_TYPES,
      ownedPaymentTypes: PAYMENT_TYPES.filter((p) => owned.includes(p)),
      transactionTypes: TX_TYPES,
      sortFields: Object.keys(SORT_FIELDS),
      maxPageSize: MAX_LIMIT,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  searchTransactions,
  getSearchOptions,
  // exported for unit tests
  parseSearchParams,
  escapeRegex,
  PAYMENT_TYPES,
};
