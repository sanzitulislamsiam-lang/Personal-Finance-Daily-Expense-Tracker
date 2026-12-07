/**
 * R13 - Lend & Borrow Tracker tests
 *  - status and summary calculation helpers
 *  - filtering, creation, repayment recording, and validation
 *  - R3 PIN lock protection on the "debts" section
 *
 * Run: npm test -- r13.debt
 */
process.env.JWT_SECRET = 'test_secret';

jest.mock('../models/Debt', () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
}));
jest.mock('../models/Account', () => ({
  findOne: jest.fn(),
}));
jest.mock('../middleware/authMiddleware', () => ({
  protect: (req, res, next) => {
    req.user = global.__testUser;
    next();
  },
}));

const mongoose = require('mongoose');
const request = require('supertest');
const Debt = require('../models/Debt');
const Account = require('../models/Account');
const app = require('../app');
const { computeDebtStatus, calculateDebtSummary } = require('../controllers/debtController');

const USER_ID = new mongoose.Types.ObjectId();
const DEBT_ID = new mongoose.Types.ObjectId();
const ACC_ID = new mongoose.Types.ObjectId();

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

describe('R13 - debt helper calculations', () => {
  test('computeDebtStatus transitions Pending -> Partial -> Settled', () => {
    expect(computeDebtStatus(1000, 0)).toBe('Pending');
    expect(computeDebtStatus(1000, 400)).toBe('Partial');
    expect(computeDebtStatus(1000, 1000)).toBe('Settled');
  });

  test('calculateDebtSummary totals lent, borrowed, net position and overdue count', () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const summary = calculateDebtSummary([
      { type: 'Lent', amount: 2000, paidAmount: 500, status: 'Partial', dueDate: yesterday },
      { type: 'Borrowed', amount: 1000, paidAmount: 200, status: 'Partial', dueDate: null },
      { type: 'Lent', amount: 500, paidAmount: 500, status: 'Settled', dueDate: yesterday },
    ]);

    expect(summary.totalLent).toBe(2500);
    expect(summary.totalLentRecovered).toBe(1000);
    expect(summary.totalLentOutstanding).toBe(1500);
    expect(summary.totalBorrowedOutstanding).toBe(800);
    expect(summary.netPosition).toBe(700);
    expect(summary.overdueCount).toBe(1);
    expect(summary.settledCount).toBe(1);
  });
});

describe('R13 - API endpoints & validation', () => {
  test('GET /api/debts returns debts and summary', async () => {
    const rows = [{ _id: DEBT_ID, type: 'Lent', personName: 'Rahim', amount: 500, paidAmount: 0, status: 'Pending' }];
    Debt.find.mockReturnValueOnce(chain(rows)).mockResolvedValueOnce(rows);

    const res = await request(app).get('/api/debts?type=Lent');
    expect(res.status).toBe(200);
    expect(res.body.debts).toHaveLength(1);
    expect(res.body.summary.totalLentOutstanding).toBe(500);
  });

  test('POST /api/debts rejects missing personName or non-positive amount', async () => {
    const res1 = await request(app).post('/api/debts').send({ type: 'Lent', amount: 500 });
    expect(res1.status).toBe(400);

    const res2 = await request(app).post('/api/debts').send({ type: 'Lent', personName: 'Karim', amount: 0 });
    expect(res2.status).toBe(400);
  });

  test('POST /api/debts deducts account balance when lending with updateAccountBalance=true', async () => {
    const accountDoc = {
      _id: ACC_ID,
      name: 'Wallet',
      accountType: 'Cash',
      balance: 2000,
      save: jest.fn().mockResolvedValue(true),
    };
    Account.findOne.mockResolvedValue(accountDoc);
    Debt.create.mockResolvedValue({ _id: DEBT_ID });
    Debt.findById.mockReturnValue(
      chain({ _id: DEBT_ID, type: 'Lent', personName: 'Karim', amount: 600, paidAmount: 0, status: 'Pending' })
    );

    const res = await request(app).post('/api/debts').send({
      type: 'Lent',
      personName: 'Karim',
      amount: 600,
      accountId: ACC_ID.toString(),
      updateAccountBalance: true,
    });

    expect(res.status).toBe(201);
    expect(accountDoc.balance).toBe(1400);
    expect(accountDoc.save).toHaveBeenCalled();
  });

  test('POST /api/debts/:id/payments rejects overpayment and records valid partial payment', async () => {
    const debtDoc = {
      _id: DEBT_ID,
      user: USER_ID,
      type: 'Borrowed',
      personName: 'Siam',
      amount: 1000,
      paidAmount: 400,
      status: 'Partial',
      payments: [],
      save: jest.fn().mockResolvedValue(true),
    };
    Debt.findOne.mockResolvedValue(debtDoc);

    const overRes = await request(app).post(`/api/debts/${DEBT_ID}/payments`).send({ amount: 700 });
    expect(overRes.status).toBe(400);

    Debt.findById.mockReturnValue(chain({ ...debtDoc, paidAmount: 700, status: 'Partial' }));
    const okRes = await request(app).post(`/api/debts/${DEBT_ID}/payments`).send({ amount: 300 });
    expect(okRes.status).toBe(200);
    expect(debtDoc.paidAmount).toBe(700);
    expect(debtDoc.status).toBe('Partial');
    expect(debtDoc.payments).toHaveLength(1);
  });
});

describe('R13 - R3 PIN lock', () => {
  test('returns 423 when "debts" is locked and no PIN token is sent', async () => {
    global.__testUser = {
      _id: USER_ID,
      privacySettings: { pinEnabled: true, lockedSections: ['debts'] },
    };

    const res = await request(app).get('/api/debts');
    expect(res.status).toBe(423);
    expect(res.body.code).toBe('PIN_REQUIRED');
    expect(Debt.find).not.toHaveBeenCalled();
  });
});
