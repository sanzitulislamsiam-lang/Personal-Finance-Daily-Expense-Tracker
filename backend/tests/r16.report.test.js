/**
 * R16 - Monthly Summary Reports tests
 *  - month/year parameter parsing & validation
 *  - monthly income vs expense vs savings & financial health score calculation
 *  - budget compliance merging and history rollup
 *  - route wiring & R3 PIN lock ("analytics")
 *
 * Run: npm test -- r16.report
 */
process.env.JWT_SECRET = 'test_secret';

jest.mock('../models/Transaction', () => ({
  find: jest.fn(),
}));
jest.mock('../models/Budget', () => ({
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
const Budget = require('../models/Budget');
const Account = require('../models/Account');
const app = require('../app');
const {
  parseMonthYear,
  computeMonthlyTotals,
  buildCategoryReport,
  evaluateFinancialHealth,
} = require('../controllers/reportController');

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

describe('R16 - monthly report calculations', () => {
  test('parseMonthYear validates month and year bounds', () => {
    expect(parseMonthYear({ month: 0, year: 2026 }).error).toMatch(/Month/);
    expect(parseMonthYear({ month: 13, year: 2026 }).error).toMatch(/Month/);
    expect(parseMonthYear({ month: 12, year: 1990 }).error).toMatch(/Year/);
    const ok = parseMonthYear({ month: 2, year: 2026 });
    expect(ok.label).toBe('February 2026');
    expect(ok.daysInMonth).toBe(28);
  });

  test('computeMonthlyTotals computes income, expense, netSavings and savingsRate', () => {
    const totals = computeMonthlyTotals(
      [
        { type: 'Income', amount: 50000, category: { name: 'Salary' } },
        { type: 'Expense', amount: 15000, category: { name: 'Rent' } },
        { type: 'Expense', amount: 5000, category: { name: 'Food' } },
      ],
      30
    );

    expect(totals.totalIncome).toBe(50000);
    expect(totals.totalExpense).toBe(20000);
    expect(totals.netSavings).toBe(30000);
    expect(totals.savingsRate).toBe(60);
    expect(totals.expenseToIncomeRatio).toBe(40);
  });

  test('buildCategoryReport merges monthly budgets and marks Exceeded/Within Budget', () => {
    const rows = buildCategoryReport(
      [
        { type: 'Expense', amount: 4500, category: { _id: 'c1', name: 'Food' } },
        { type: 'Expense', amount: 1500, category: { _id: 'c2', name: 'Transport' } },
      ],
      [{ category: { _id: 'c1' }, monthlyLimit: 4000 }],
      'Expense'
    );

    expect(rows[0]).toMatchObject({ name: 'Food', budgetLimit: 4000, budgetStatus: 'Exceeded' });
    expect(rows[1]).toMatchObject({ name: 'Transport', budgetLimit: null, budgetStatus: 'No Budget' });
  });

  test('evaluateFinancialHealth scores Excellent for strong savings and respected budgets', () => {
    const health = evaluateFinancialHealth({
      totals: { totalIncome: 50000, totalExpense: 20000, netSavings: 30000, savingsRate: 60 },
      expenseCategories: [{ name: 'Food', budgetLimit: 5000, budgetStatus: 'Within Budget' }],
      budgets: [{ monthlyLimit: 5000 }],
      momComparison: { expenseChangePct: -10 },
    });

    expect(health.score).toBe(100);
    expect(health.rating).toBe('Excellent');
  });
});

describe('R16 - API endpoints & R3 PIN lock', () => {
  test('GET /api/reports/monthly returns complete report and MoM comparison', async () => {
    Transaction.find
      .mockReturnValueOnce(
        chain([
          {
            type: 'Income',
            amount: 40000,
            date: '2026-12-01',
            category: { _id: 'c_inc', name: 'Salary', color: '#10B981' },
            account: { _id: 'a1', name: 'Bank', currency: 'BDT' },
          },
          {
            type: 'Expense',
            amount: 10000,
            date: '2026-12-05',
            category: { _id: 'c_exp', name: 'Rent', color: '#EF4444' },
            account: { _id: 'a1', name: 'Bank', currency: 'BDT' },
          },
        ])
      )
      .mockResolvedValueOnce([{ type: 'Income', amount: 30000 }, { type: 'Expense', amount: 12000 }]);

    Budget.find.mockReturnValue(chain([{ category: { _id: 'c_exp' }, monthlyLimit: 15000 }]));
    Account.find.mockReturnValue(
      chain([{ _id: 'a1', name: 'Bank', accountType: 'Bank', currency: 'BDT', balance: 50000 }])
    );

    const res = await request(app).get('/api/reports/monthly?month=12&year=2026');
    expect(res.status).toBe(200);
    expect(res.body.period.label).toBe('December 2026');
    expect(res.body.totals.netSavings).toBe(30000);
    expect(res.body.health.rating).toBe('Excellent');
    expect(res.body.expenseCategories[0].budgetStatus).toBe('Within Budget');
  });

  test('GET /api/reports/history returns 6-month rollup', async () => {
    Transaction.find.mockResolvedValue([
      { type: 'Income', amount: 25000, date: '2026-12-10' },
      { type: 'Expense', amount: 8000, date: '2026-12-12' },
    ]);

    const res = await request(app).get('/api/reports/history?months=6&endMonth=12&endYear=2026');
    expect(res.status).toBe(200);
    expect(res.body.history).toHaveLength(6);
    expect(res.body.history[5].netSavings).toBe(17000);
  });

  test('returns 423 when "analytics" is locked and no PIN token is sent', async () => {
    global.__testUser = {
      _id: USER_ID,
      privacySettings: { pinEnabled: true, lockedSections: ['analytics'] },
    };

    const res = await request(app).get('/api/reports/monthly?month=12&year=2026');
    expect(res.status).toBe(423);
    expect(res.body.code).toBe('PIN_REQUIRED');
  });
});
