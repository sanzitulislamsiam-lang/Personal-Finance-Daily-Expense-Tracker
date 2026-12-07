/**
 * R14 - Visual Analytics Dashboard tests
 *  - date range resolution and validation
 *  - category breakdown, trend aggregation, and summary calculations
 *  - route wiring and R3 PIN lock protection on the "analytics" section
 *
 * Run: npm test -- r14.analytics
 */
process.env.JWT_SECRET = 'test_secret';

jest.mock('../models/Transaction', () => ({
  find: jest.fn(),
}));
jest.mock('../models/Account', () => ({
  find: jest.fn(),
}));
jest.mock('../middleware/authMiddleware', () => ({
  protect: (req, res, next) => {
    req.user = global.__testUser;
    next();
  },
}));

const mongoose = require('mongoose');
const request = require('supertest');
const Transaction = require('../models/Transaction');
const Account = require('../models/Account');
const app = require('../app');
const {
  resolveDateRange,
  computeSummary,
  aggregateByCategory,
  aggregateTrends,
} = require('../controllers/analyticsController');

const USER_ID = new mongoose.Types.ObjectId();

const chain = (result) => {
  const q = {};
  ['populate', 'sort'].forEach((m) => {
    q[m] = jest.fn(() => q);
  });
  q.then = (resolve) => resolve(result);
  return q;
};

beforeEach(() => {
  jest.resetAllMocks();
  global.__testUser = { _id: USER_ID, privacySettings: {} };
});

describe('R14 - analytics helpers', () => {
  test('resolveDateRange validates custom dates and presets', () => {
    expect(resolveDateRange({ startDate: 'bad' }).error).toMatch(/startDate/);
    expect(resolveDateRange({ startDate: '2026-12-10', endDate: '2026-12-01' }).error).toMatch(/after/);
    expect(resolveDateRange({ period: '7d' }).period).toBe('7d');
    expect(resolveDateRange({ period: 'all' }).start).toBeNull();
  });

  test('computeSummary calculates income, expense, netSavings and savingsRate', () => {
    const summary = computeSummary(
      [
        { type: 'Income', amount: 10000 },
        { type: 'Expense', amount: 2500 },
        { type: 'Expense', amount: 500 },
      ],
      [{ balance: 7000 }, { balance: 3000 }]
    );

    expect(summary.totalIncome).toBe(10000);
    expect(summary.totalExpense).toBe(3000);
    expect(summary.netSavings).toBe(7000);
    expect(summary.savingsRate).toBe(70);
    expect(summary.avgExpense).toBe(1500);
    expect(summary.totalAccountBalance).toBe(10000);
  });

  test('aggregateByCategory groups by category and computes percentages', () => {
    const result = aggregateByCategory(
      [
        {
          type: 'Expense',
          amount: 600,
          category: { _id: 'c1', name: 'Groceries', color: '#10B981', parentCategory: { name: 'Food' } },
        },
        {
          type: 'Expense',
          amount: 400,
          category: { _id: 'c2', name: 'Rent', color: '#EF4444' },
        },
        {
          type: 'Income',
          amount: 5000,
          category: { _id: 'c3', name: 'Salary', color: '#6366F1' },
        },
      ],
      'Expense'
    );

    expect(result.total).toBe(1000);
    expect(result.breakdown).toHaveLength(2);
    expect(result.breakdown[0]).toMatchObject({ name: 'Food > Groceries', amount: 600, percentage: 60 });
    expect(result.breakdown[1]).toMatchObject({ name: 'Rent', amount: 400, percentage: 40 });
  });

  test('aggregateTrends buckets daily and monthly totals chronologically', () => {
    const txs = [
      { type: 'Income', amount: 5000, date: '2026-11-05T10:00:00Z' },
      { type: 'Expense', amount: 1200, date: '2026-11-05T14:00:00Z' },
      { type: 'Expense', amount: 800, date: '2026-12-01T10:00:00Z' },
    ];

    const monthly = aggregateTrends(txs, { period: 'all' }, 'monthly');
    expect(monthly.granularity).toBe('monthly');
    expect(monthly.points).toHaveLength(2);
    expect(monthly.points[0]).toMatchObject({ dateKey: '2026-11', income: 5000, expense: 1200, net: 3800 });
    expect(monthly.points[1]).toMatchObject({ dateKey: '2026-12', income: 0, expense: 800, net: -800 });
  });
});

describe('R14 - analytics endpoints & R3 PIN lock', () => {
  test('GET /api/analytics/dashboard returns summary, pie breakdowns, trends, and account comparison', async () => {
    Transaction.find.mockReturnValue(
      chain([
        {
          _id: 't1',
          type: 'Expense',
          amount: 300,
          date: '2026-12-02T10:00:00Z',
          category: { _id: 'c1', name: 'Food', color: '#F59E0B' },
          account: { _id: 'a1', name: 'Wallet', accountType: 'Cash', currency: 'BDT' },
        },
      ])
    );
    Account.find.mockReturnValue(
      chain([{ _id: 'a1', name: 'Wallet', accountType: 'Cash', currency: 'BDT', balance: 1700 }])
    );

    const res = await request(app).get('/api/analytics/dashboard?period=30d');
    expect(res.status).toBe(200);
    expect(res.body.summary.totalExpense).toBe(300);
    expect(res.body.expenseBreakdown.breakdown).toHaveLength(1);
    expect(res.body.trends.points.length).toBeGreaterThan(0);
    expect(res.body.accountComparison).toHaveLength(1);
  });

  test('GET /api/analytics/dashboard rejects invalid date ranges with 400', async () => {
    const res = await request(app).get('/api/analytics/dashboard?startDate=2026-12-10&endDate=2026-12-01');
    expect(res.status).toBe(400);
    expect(Transaction.find).not.toHaveBeenCalled();
  });

  test('returns 423 when "analytics" is locked and no PIN token is sent', async () => {
    global.__testUser = {
      _id: USER_ID,
      privacySettings: { pinEnabled: true, lockedSections: ['analytics'] },
    };

    const res = await request(app).get('/api/analytics/dashboard');
    expect(res.status).toBe(423);
    expect(res.body.code).toBe('PIN_REQUIRED');
    expect(Transaction.find).not.toHaveBeenCalled();
  });
});
