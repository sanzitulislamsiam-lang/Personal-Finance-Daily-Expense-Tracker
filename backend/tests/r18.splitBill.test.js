/**
 * R18 - Split Bill & Shared Expense Tracker tests
 *  - Equal, Exact, and Percentage split calculation helpers
 *  - Bill status progression and friend-by-friend pending summary
 *  - API endpoints, participant payment recording, and R3 PIN lock
 *
 * Run: npm test -- r18.splitBill
 */
process.env.JWT_SECRET = 'test_secret';

jest.mock('../models/SplitBill', () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
}));
jest.mock('../models/Account', () => ({
  findOne: jest.fn(),
}));
jest.mock('../models/Transaction', () => ({
  create: jest.fn(),
}));
jest.mock('../models/Category', () => ({
  findOne: jest.fn(),
}));
jest.mock('../models/AuditLog', () => ({
  create: jest.fn().mockResolvedValue({}),
}));
jest.mock('../middleware/authMiddleware', () => ({
  protect: (req, res, next) => {
    req.user = global.__testUser;
    next();
  },
}));

const mongoose = require('mongoose');
const request = require('supertest');
const SplitBill = require('../models/SplitBill');
const app = require('../app');
const {
  computeSplitShares,
  computeBillStatus,
  calculateSplitSummary,
} = require('../controllers/splitBillController');

const USER_ID = new mongoose.Types.ObjectId();
const BILL_ID = new mongoose.Types.ObjectId();
const P1_ID = new mongoose.Types.ObjectId();
const P2_ID = new mongoose.Types.ObjectId();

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
  global.__testUser = { _id: USER_ID, preferredCurrency: 'BDT', privacySettings: {} };
});

describe('R18 - split bill calculation helpers', () => {
  test('Equal split distributes odd cents cleanly and auto-settles payer share', () => {
    const { error, participants } = computeSplitShares({
      totalAmount: 100,
      splitMethod: 'Equal',
      paidBy: 'Me',
      participants: [
        { name: 'Me', isOwner: true },
        { name: 'Rahim', isOwner: false },
        { name: 'Karim', isOwner: false },
      ],
    });

    expect(error).toBeUndefined();
    const sum = Number(participants.reduce((s, p) => s + p.shareAmount, 0).toFixed(2));
    expect(sum).toBe(100);
    expect(participants[0]).toMatchObject({ shareAmount: 33.34, paidAmount: 33.34, status: 'Settled' });
    expect(participants[1]).toMatchObject({ shareAmount: 33.33, paidAmount: 0, status: 'Pending' });
    expect(computeBillStatus(participants, 'Me')).toBe('Pending');
  });

  test('Exact split validates sum matches totalAmount', () => {
    const bad = computeSplitShares({
      totalAmount: 1000,
      splitMethod: 'Exact',
      participants: [
        { name: 'Me', isOwner: true, shareAmount: 400 },
        { name: 'Rahim', shareAmount: 500 },
      ],
    });
    expect(bad.error).toMatch(/add up to total amount/);

    const ok = computeSplitShares({
      totalAmount: 1000,
      splitMethod: 'Exact',
      paidBy: 'Me',
      participants: [
        { name: 'Me', isOwner: true, shareAmount: 400 },
        { name: 'Rahim', shareAmount: 600 },
      ],
    });
    expect(ok.error).toBeUndefined();
    expect(ok.participants[1].percentage).toBe(60);
  });

  test('Percentage split validates sum equals 100% and computes shares', () => {
    const bad = computeSplitShares({
      totalAmount: 500,
      splitMethod: 'Percentage',
      participants: [
        { name: 'Me', isOwner: true, percentage: 50 },
        { name: 'Siam', percentage: 30 },
      ],
    });
    expect(bad.error).toMatch(/100%/);

    const ok = computeSplitShares({
      totalAmount: 500,
      splitMethod: 'Percentage',
      paidBy: 'Me',
      participants: [
        { name: 'Me', isOwner: true, percentage: 40 },
        { name: 'Siam', percentage: 60 },
      ],
    });
    expect(ok.participants[0].shareAmount).toBe(200);
    expect(ok.participants[1].shareAmount).toBe(300);
  });

  test('calculateSplitSummary computes owedToUser, userOwes, net and per-person balances', () => {
    const summary = calculateSplitSummary([
      {
        totalAmount: 1000,
        paidBy: 'Me',
        status: 'Partial',
        participants: [
          { name: 'Me', isOwner: true, shareAmount: 500, paidAmount: 500, status: 'Settled' },
          { name: 'Rahim', isOwner: false, shareAmount: 500, paidAmount: 200, status: 'Partial' },
        ],
      },
      {
        totalAmount: 600,
        paidBy: 'Siam',
        status: 'Pending',
        participants: [
          { name: 'Me', isOwner: true, shareAmount: 300, paidAmount: 0, status: 'Pending' },
          { name: 'Siam', isOwner: false, shareAmount: 300, paidAmount: 300, status: 'Settled' },
        ],
      },
    ]);

    expect(summary.totalOwedToUser).toBe(300);
    expect(summary.totalUserOwes).toBe(300);
    expect(summary.netSplitBalance).toBe(0);
    expect(summary.participantBalances).toHaveLength(2);
  });
});

describe('R18 - API endpoints & R3 PIN lock', () => {
  test('GET /api/split-bills returns bills and summary', async () => {
    const rows = [
      {
        _id: BILL_ID,
        title: 'Dinner',
        totalAmount: 1000,
        paidBy: 'Me',
        status: 'Pending',
        participants: [
          { _id: P1_ID, name: 'Me', isOwner: true, shareAmount: 500, paidAmount: 500, status: 'Settled' },
          { _id: P2_ID, name: 'Rahim', isOwner: false, shareAmount: 500, paidAmount: 0, status: 'Pending' },
        ],
      },
    ];
    SplitBill.find.mockReturnValueOnce(chain(rows)).mockResolvedValueOnce(rows);

    const res = await request(app).get('/api/split-bills');
    expect(res.status).toBe(200);
    expect(res.body.splitBills).toHaveLength(1);
    expect(res.body.summary.totalOwedToUser).toBe(500);
  });

  test('POST /api/split-bills creates bill and validates missing title', async () => {
    const bad = await request(app).post('/api/split-bills').send({ totalAmount: 500, participants: [] });
    expect(bad.status).toBe(400);

    SplitBill.create.mockResolvedValue({ _id: BILL_ID, title: 'Lunch' });
    SplitBill.findById.mockReturnValue(chain({ _id: BILL_ID, title: 'Lunch', totalAmount: 600 }));

    const ok = await request(app).post('/api/split-bills').send({
      title: 'Lunch',
      totalAmount: 600,
      splitMethod: 'Equal',
      paidBy: 'Me',
      participants: [
        { name: 'Me', isOwner: true },
        { name: 'Karim', isOwner: false },
      ],
    });
    expect(ok.status).toBe(201);
  });

  test('POST /api/split-bills/:id/participants/:pid/pay updates participant and bill status', async () => {
    const p1 = { _id: P1_ID, name: 'Me', isOwner: true, shareAmount: 500, paidAmount: 500, status: 'Settled' };
    const p2 = { _id: P2_ID, name: 'Rahim', isOwner: false, shareAmount: 500, paidAmount: 0, status: 'Pending' };
    const billDoc = {
      _id: BILL_ID,
      title: 'Dinner',
      paidBy: 'Me',
      status: 'Pending',
      participants: [p1, p2],
      save: jest.fn().mockResolvedValue(true),
    };
    SplitBill.findOne.mockResolvedValue(billDoc);
    SplitBill.findById.mockReturnValue(chain(billDoc));

    const res = await request(app)
      .post(`/api/split-bills/${BILL_ID}/participants/${P2_ID}/pay`)
      .send({ amount: 250 });

    expect(res.status).toBe(200);
    expect(p2.paidAmount).toBe(250);
    expect(p2.status).toBe('Partial');
    expect(billDoc.status).toBe('Partial');
  });

  test('returns 423 when "transactions" is locked and no PIN token is sent', async () => {
    global.__testUser = {
      _id: USER_ID,
      privacySettings: { pinEnabled: true, lockedSections: ['transactions'] },
    };

    const res = await request(app).get('/api/split-bills');
    expect(res.status).toBe(423);
    expect(res.body.code).toBe('PIN_REQUIRED');
  });
});
