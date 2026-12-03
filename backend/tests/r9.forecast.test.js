/**
 * R9 - Predictive Expense Forecasting tests
 *  - velocity + recurring-bill maths (pure functions, no database needed)
 *  - route wiring: GET /api/forecast needs a login and respects the R3 PIN lock ("analytics")
 *
 * No MongoDB is required: the database models and auth middleware are mocked.
 * Run:  npm test -- r9.forecast
 */
process.env.JWT_SECRET = 'test_secret';

jest.mock('../models/Transaction', () => ({ find: jest.fn() }));
jest.mock('../models/RecurringTransaction', () => ({ find: jest.fn() }));
jest.mock('../models/Budget', () => ({ find: jest.fn() }));
jest.mock('../models/Category', () => ({ find: jest.fn() }));
jest.mock('../middleware/authMiddleware', () => ({
  protect: (req, res, next) => {
    req.user = global.__testUser;
    next();
  },
}));

const request = require('supertest');
const Transaction = require('../models/Transaction');
const RecurringTransaction = require('../models/RecurringTransaction');
const Budget = require('../models/Budget');
const Category = require('../models/Category');
const app = require('../app');
const { buildForecast } = require('../services/forecastService');
const {
  calculateDailyVelocity,
  calculateRecentVelocity,
  getVelocityTrend,
  expandRecurringOccurrences,
  getConfidence,
} = require('../utils/calculateVelocity');
const { calculateNextDueDate } = require('../services/cronService');

// 15 December 2026, noon -> 31-day month, 15 days elapsed, 16 remaining
const NOW = new Date(2026, 11, 15, 12, 0, 0);
const d = (day, h = 10) => new Date(2026, 11, day, h, 0, 0);

const FOOD = 'cat_food';
const SNACKS = 'cat_snacks';
const RENT = 'cat_rent';
const categories = [
  { _id: FOOD, name: 'Food', color: '#f00' },
  { _id: SNACKS, name: 'Snacks', color: '#0f0', parentCategory: FOOD },
  { _id: RENT, name: 'Rent', color: '#00f' },
];

describe('R9 - velocity helpers', () => {
  test('daily velocity = spent / days elapsed, and is 0 when no day has passed', () => {
    expect(calculateDailyVelocity(1500, 15)).toBe(100);
    expect(calculateDailyVelocity(500, 0)).toBe(0);
  });

  test('recent velocity only looks at the last 7 days', () => {
    const expenses = [
      { amount: 700, date: d(14) }, // inside the window
      { amount: 9999, date: d(2) }, // old, ignored
    ];
    expect(calculateRecentVelocity(expenses, NOW, new Date(2026, 11, 1))).toBe(100); // 700 / 7
  });

  test('recent velocity never reaches before the start of the month', () => {
    const early = new Date(2026, 11, 3, 12); // 3rd -> only 3 days of data
    const v = calculateRecentVelocity([{ amount: 300, date: d(2) }], early, new Date(2026, 11, 1));
    expect(v).toBe(100); // 300 / 3 days
  });

  test('trend: rising / falling / steady', () => {
    expect(getVelocityTrend(150, 100)).toBe('rising');
    expect(getVelocityTrend(50, 100)).toBe('falling');
    expect(getVelocityTrend(105, 100)).toBe('steady');
    expect(getVelocityTrend(10, 0)).toBe('steady');
  });

  test('confidence grows with days of data and number of transactions', () => {
    expect(getConfidence(2, 1)).toBe('low');
    expect(getConfidence(10, 6)).toBe('medium');
    expect(getConfidence(20, 30)).toBe('high');
  });
});

describe('R9 - upcoming recurring bills', () => {
  const monthStart = new Date(2026, 11, 1);
  const monthEnd = new Date(2026, 11, 31, 23, 59, 59, 999);
  const expand = (s) => expandRecurringOccurrences(s, NOW, monthStart, monthEnd, calculateNextDueDate);

  test('weekly bill appears on every remaining due date of the month', () => {
    const dates = expand({ nextDueDate: d(16), frequency: 'Weekly' }).map((o) => o.date.getDate());
    expect(dates).toEqual([16, 23, 30]);
  });

  test('monthly bill due later this month counts once; due next month counts zero', () => {
    expect(expand({ nextDueDate: d(25), frequency: 'Monthly' })).toHaveLength(1);
    expect(expand({ nextDueDate: new Date(2027, 0, 5), frequency: 'Monthly' })).toHaveLength(0);
  });

  test('overdue bill is counted once and placed on today', () => {
    const [occ] = expand({ nextDueDate: d(10), frequency: 'Yearly' });
    expect(occ.overdue).toBe(true);
    expect(occ.date.getDate()).toBe(15);
  });

  test('bills stop at the schedule end date', () => {
    const dates = expand({ nextDueDate: d(16), frequency: 'Weekly', endDate: d(20) }).map((o) => o.date.getDate());
    expect(dates).toEqual([16]);
  });
});

describe('R9 - buildForecast', () => {
  // Everyday spend: 1500 over 15 days (velocity 100/day). Rent 1000 was auto-paid on the 5th.
  const expenses = [
    { amount: 500, date: d(3), category: FOOD, isRecurring: false },
    { amount: 400, date: d(9), category: SNACKS, isRecurring: false },
    { amount: 600, date: d(14), category: FOOD, isRecurring: false },
    { amount: 1000, date: d(5), category: RENT, isRecurring: true },
  ];

  test('projection = spent so far + velocity x days left + upcoming bills', () => {
    const schedules = [
      { _id: 's1', title: 'Netflix', amount: 500, category: RENT, frequency: 'Monthly', nextDueDate: d(25) },
      { _id: 's2', title: 'Gym', amount: 100, category: RENT, frequency: 'Weekly', nextDueDate: d(16) },
    ];
    const f = buildForecast({ now: NOW, expenses, schedules, categories });

    expect(f.daysElapsed).toBe(15);
    expect(f.daysRemaining).toBe(16);
    expect(f.spentSoFar).toBe(2500);
    expect(f.everydaySpentSoFar).toBe(1500);
    expect(f.recurringPaidSoFar).toBe(1000);
    expect(f.dailyVelocity).toBe(100); // paid rent is NOT part of the velocity
    expect(f.upcomingBills.count).toBe(4); // Netflix x1 + Gym x3
    expect(f.upcomingBills.total).toBe(800);
    expect(f.projectedTotal).toBe(2500 + 100 * 16 + 800); // 4900
  });

  test('no data -> zero projection and low confidence, no crash', () => {
    const f = buildForecast({ now: NOW });
    expect(f.projectedTotal).toBe(0);
    expect(f.dailyVelocity).toBe(0);
    expect(f.confidence).toBe('low');
    expect(f.dailySeries).toHaveLength(31);
  });

  test('expenses dated in the future are added to the projection, not to the velocity', () => {
    const f = buildForecast({
      now: NOW,
      expenses: [...expenses, { amount: 200, date: d(20), category: FOOD, isRecurring: false }],
      categories,
    });
    expect(f.futureDatedTotal).toBe(200);
    expect(f.spentSoFar).toBe(2500);
    expect(f.dailyVelocity).toBe(100);
    expect(f.projectedTotal).toBe(4300); // 2500 + 1600 + 200
  });

  test('range uses the recent 7-day velocity as the other scenario', () => {
    const f = buildForecast({
      now: NOW,
      expenses: [{ amount: 1400, date: d(14), category: FOOD, isRecurring: false }],
      categories,
    });
    // month-to-date 1400/15 = 93.33/day, last 7 days 1400/7 = 200/day
    expect(f.velocityTrend).toBe('rising');
    expect(f.range.high).toBeGreaterThan(f.projectedTotal);
    expect(f.range.low).toBe(f.projectedTotal);
  });

  test('chart series: actual ends today, projected starts today and ends at the projected total', () => {
    const schedules = [{ _id: 's1', title: 'Netflix', amount: 500, category: RENT, frequency: 'Monthly', nextDueDate: d(25) }];
    const f = buildForecast({ now: NOW, expenses, schedules, categories });
    const today = f.dailySeries[14];
    const last = f.dailySeries[30];
    expect(today.actual).toBe(f.spentSoFar);
    expect(f.dailySeries[15].actual).toBeNull();
    expect(f.dailySeries[13].projected).toBeNull();
    expect(last.projected).toBe(f.projectedTotal);
    expect(f.dailySeries[23].projected).toBeLessThan(f.dailySeries[24].projected); // step on the 25th
  });

  test('category projections add up to the total projection', () => {
    const f = buildForecast({ now: NOW, expenses, categories });
    const total = f.categories.reduce((s, c) => s + c.projected, 0);
    expect(Math.abs(total - f.projectedTotal)).toBeLessThan(0.05);
  });

  test('budget status: sub-category spending rolls up into the parent budget', () => {
    // Food (parent) = 500 + 400 + 600 = 1500 spent, projected 1500 + 1500/15*16 = 3100
    const run = (limit) =>
      buildForecast({ now: NOW, expenses, categories, budgets: [{ _id: 'b1', category: FOOD, monthlyLimit: limit }] }).budgets[0];

    expect(run(1000).status).toBe('exceeded'); // already over
    const atRisk = run(2500);
    expect(atRisk.spent).toBe(1500);
    expect(atRisk.projected).toBe(3100);
    expect(atRisk.status).toBe('at-risk'); // under now, but will go over
    expect(atRisk.overBy).toBe(600);
    expect(run(3000).projected).toBe(3100);
    expect(run(10000).status).toBe('on-track');
    expect(run(3500).status).toBe('watch'); // 3100 >= 80% of 3500
  });

  test('safe daily spend = (limit - spent - bills) / days left', () => {
    const b = buildForecast({
      now: NOW, expenses, categories,
      budgets: [{ _id: 'b1', category: FOOD, monthlyLimit: 2500 }],
    }).budgets[0];
    expect(b.safeDailySpend).toBe(62.5); // (2500 - 1500) / 16
  });
});

describe('R9 - GET /api/forecast', () => {
  const chain = (rows) => ({ select: () => ({ lean: () => Promise.resolve(rows) }) });

  beforeEach(() => {
    global.__testUser = { _id: 'u1', privacySettings: { pinEnabled: false, lockedSections: [] } };
    Transaction.find.mockReturnValue(chain([]));
    RecurringTransaction.find.mockReturnValue(chain([]));
    Budget.find.mockReturnValue(chain([]));
    Category.find.mockReturnValue(chain([]));
  });

  test('returns the forecast for the logged-in user', async () => {
    const res = await request(app).get('/api/forecast');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('projectedTotal', 0);
    expect(res.body).toHaveProperty('dailySeries');
    expect(Transaction.find.mock.calls[0][0]).toMatchObject({ user: 'u1', type: 'Expense' });
    expect(RecurringTransaction.find.mock.calls[0][0]).toMatchObject({ user: 'u1', type: 'Expense', status: 'Active' });
  });

  test('is blocked (423) when the user locked the analytics section and sent no PIN token', async () => {
    global.__testUser = { _id: 'u1', privacySettings: { pinEnabled: true, lockedSections: ['analytics'] } };
    const res = await request(app).get('/api/forecast');
    expect(res.status).toBe(423);
    expect(res.body.code).toBe('PIN_REQUIRED');
  });
});
