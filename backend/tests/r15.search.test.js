/**
 * R15 - Advanced Search & Filter tests
 *  - query validation (pure function)
 *  - the MongoDB filter that is built for each option (date, category, amount, payment type, keyword)
 *  - route wiring: needs a login and respects the R3 PIN lock ("transactions")
 *
 * No MongoDB is required: models and auth middleware are mocked.
 * Run:  npm test -- r15.search
 */
process.env.JWT_SECRET = 'test_secret';

jest.mock('../models/Transaction', () => ({
  find: jest.fn(),
  countDocuments: jest.fn(),
  aggregate: jest.fn(),
}));
jest.mock('../models/Account', () => ({ find: jest.fn(), distinct: jest.fn() }));
jest.mock('../models/Category', () => ({ find: jest.fn() }));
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
const Category = require('../models/Category');
const app = require('../app');
const { parseSearchParams, escapeRegex } = require('../controllers/searchController');

const USER_ID = new mongoose.Types.ObjectId();
const CAT_ID = new mongoose.Types.ObjectId().toString();
const SUB_ID = new mongoose.Types.ObjectId();
const ACC_ID = new mongoose.Types.ObjectId();

// Chainable stand-in for Transaction.find().populate().populate().sort().skip().limit()
const chain = (result) => {
  const q = {};
  ['populate', 'sort', 'skip', 'limit'].forEach((m) => {
    q[m] = jest.fn(() => q);
  });
  q.then = (resolve) => resolve(result);
  return q;
};
const idsQuery = (rows) => ({ select: jest.fn().mockResolvedValue(rows) });

let findChain;

beforeEach(() => {
  jest.resetAllMocks();
  global.__testUser = { _id: USER_ID, privacySettings: {} };
  findChain = chain([{ _id: 't1', amount: 100, type: 'Expense' }]);
  Transaction.find.mockReturnValue(findChain);
  Transaction.countDocuments.mockResolvedValue(45);
  Transaction.aggregate.mockResolvedValue([
    { _id: 'Income', total: 5000, count: 5 },
    { _id: 'Expense', total: 1250.5, count: 40 },
  ]);
  Category.find.mockReturnValue(idsQuery([]));
  Account.find.mockReturnValue(idsQuery([]));
});

const usedFilter = () => Transaction.find.mock.calls[0][0];

describe('R15 - parseSearchParams validation', () => {
  test('empty query gives safe defaults', () => {
    const { params, error } = parseSearchParams({});
    expect(error).toBeUndefined();
    expect(params).toMatchObject({ q: '', sortBy: 'date', sortOrder: -1, page: 1, limit: 20 });
  });

  test('rejects bad dates, reversed dates and reversed amounts', () => {
    expect(parseSearchParams({ startDate: 'nope' }).error).toMatch(/startDate/);
    expect(parseSearchParams({ endDate: 'nope' }).error).toMatch(/endDate/);
    expect(parseSearchParams({ startDate: '2026-12-10', endDate: '2026-12-01' }).error).toMatch(/after/);
    expect(parseSearchParams({ minAmount: '500', maxAmount: '100' }).error).toMatch(/greater/);
    expect(parseSearchParams({ minAmount: '-5' }).error).toMatch(/minAmount/);
    expect(parseSearchParams({ maxAmount: 'abc' }).error).toMatch(/maxAmount/);
  });

  test('rejects unknown type, payment type and malformed ids', () => {
    expect(parseSearchParams({ type: 'Transfer' }).error).toMatch(/type/);
    expect(parseSearchParams({ paymentType: 'Bitcoin' }).error).toMatch(/paymentType/);
    expect(parseSearchParams({ categoryId: '123' }).error).toMatch(/categoryId/);
    expect(parseSearchParams({ accountId: '123' }).error).toMatch(/accountId/);
  });

  test('payment type accepts lists, any case and the bKash alias', () => {
    const { params } = parseSearchParams({ paymentType: 'cash, bKash,Cash' });
    expect(params.paymentTypes).toEqual(['Cash', 'Mobile Wallet']);
  });

  test('limit is capped at 100 and page falls back to 1', () => {
    const { params } = parseSearchParams({ limit: '5000', page: '-3' });
    expect(params.limit).toBe(100);
    expect(params.page).toBe(1);
  });

  test('date strings are read as local calendar days (start 00:00, end 23:59)', () => {
    const { params } = parseSearchParams({ startDate: '2026-12-05', endDate: '2026-12-05' });
    expect(params.start.getHours()).toBe(0);
    expect(params.start.getDate()).toBe(5);
    expect(params.end.getHours()).toBe(23);
    expect(params.end.getDate()).toBe(5);
  });

  test('escapeRegex neutralises regex characters', () => {
    expect(escapeRegex('a.b*(c)')).toBe('a\\.b\\*\\(c\\)');
  });
});

describe('R15 - GET /api/search/transactions', () => {
  test('no filters: only the current user is matched, response has summary + pagination', async () => {
    const res = await request(app).get('/api/search/transactions');
    expect(res.status).toBe(200);
    expect(usedFilter()).toEqual({ user: USER_ID });
    expect(res.body.transactions).toHaveLength(1);
    expect(res.body.summary).toEqual({
      count: 45,
      incomeCount: 5,
      expenseCount: 40,
      totalIncome: 5000,
      totalExpense: 1250.5,
      net: 3749.5,
    });
    expect(res.body.pagination).toEqual({ page: 1, limit: 20, total: 45, pages: 3 });
  });

  test('paging uses skip and limit', async () => {
    await request(app).get('/api/search/transactions?page=3&limit=10');
    expect(findChain.skip).toHaveBeenCalledWith(20);
    expect(findChain.limit).toHaveBeenCalledWith(10);
  });

  test('date range becomes $gte / $lte on date', async () => {
    await request(app).get('/api/search/transactions?startDate=2026-12-01&endDate=2026-12-31');
    const f = usedFilter();
    expect(f.date.$gte).toBeInstanceOf(Date);
    expect(f.date.$lte).toBeInstanceOf(Date);
    expect(f.date.$gte.getDate()).toBe(1);
    expect(f.date.$lte.getDate()).toBe(31);
  });

  test('amount range becomes $gte / $lte on amount', async () => {
    await request(app).get('/api/search/transactions?minAmount=100&maxAmount=999.5');
    expect(usedFilter().amount).toEqual({ $gte: 100, $lte: 999.5 });
  });

  test('type filter limits to Income or Expense', async () => {
    await request(app).get('/api/search/transactions?type=income');
    expect(usedFilter().type).toBe('Income');
  });

  test('parent category also matches its subcategories', async () => {
    Category.find.mockReturnValueOnce(idsQuery([{ _id: SUB_ID }]));
    await request(app).get(`/api/search/transactions?categoryId=${CAT_ID}`);
    const ids = usedFilter().category.$in.map(String);
    expect(ids).toEqual([CAT_ID, String(SUB_ID)]);
  });

  test('payment type is resolved through the USER\'s accounts of that type', async () => {
    Account.find.mockReturnValueOnce(idsQuery([{ _id: ACC_ID }]));
    await request(app).get('/api/search/transactions?paymentType=Cash,Mobile%20Wallet');
    expect(Account.find).toHaveBeenCalledWith({
      user: USER_ID,
      accountType: { $in: ['Cash', 'Mobile Wallet'] },
    });
    expect(usedFilter().account).toEqual({ $in: [ACC_ID] });
  });

  test('a payment type with no accounts returns an empty list, not everything', async () => {
    Account.find.mockReturnValueOnce(idsQuery([]));
    await request(app).get('/api/search/transactions?paymentType=Bank');
    expect(usedFilter().account).toEqual({ $in: [] });
  });

  test('keyword searches note, tags, category name and account name (escaped)', async () => {
    await request(app).get('/api/search/transactions?q=' + encodeURIComponent('rent (dec)'));
    const or = usedFilter().$and[0].$or;
    expect(or).toHaveLength(4);
    expect(or[0].note.source).toBe('rent \\(dec\\)');
    expect(or[0].note.flags).toBe('i');
    expect(or[1].tags).toBeInstanceOf(RegExp);
    expect(Account.find).toHaveBeenCalledWith(expect.objectContaining({ user: USER_ID }));
  });

  test('filters combine (AND) with each other', async () => {
    await request(app).get(
      '/api/search/transactions?type=Expense&minAmount=50&startDate=2026-12-01&q=food'
    );
    const f = usedFilter();
    expect(f.type).toBe('Expense');
    expect(f.amount).toEqual({ $gte: 50 });
    expect(f.date.$gte).toBeInstanceOf(Date);
    expect(f.$and).toHaveLength(1);
  });

  test('sorts by amount ascending when asked, always with a stable tie-breaker', async () => {
    await request(app).get('/api/search/transactions?sortBy=amount&sortOrder=asc');
    expect(findChain.sort).toHaveBeenCalledWith({ amount: 1, createdAt: -1, _id: -1 });
  });

  test('an unknown sort field is ignored (falls back to date)', async () => {
    await request(app).get('/api/search/transactions?sortBy=password');
    expect(findChain.sort).toHaveBeenCalledWith({ date: -1, createdAt: -1, _id: -1 });
  });

  test('invalid input answers 400 and never touches the database', async () => {
    const res = await request(app).get('/api/search/transactions?minAmount=9&maxAmount=1');
    expect(res.status).toBe(400);
    expect(Transaction.find).not.toHaveBeenCalled();
  });

  test('database failure answers 500 with a message', async () => {
    Transaction.countDocuments.mockRejectedValue(new Error('db down'));
    const res = await request(app).get('/api/search/transactions');
    expect(res.status).toBe(500);
    expect(res.body.message).toBe('db down');
  });
});

describe('R15 - GET /api/search/options', () => {
  test('lists payment types and which of them the user owns', async () => {
    Account.distinct.mockResolvedValue(['Cash', 'Bank']);
    const res = await request(app).get('/api/search/options');
    expect(res.status).toBe(200);
    expect(res.body.paymentTypes).toEqual(['Cash', 'Bank', 'Mobile Wallet', 'Credit Card']);
    expect(res.body.ownedPaymentTypes).toEqual(['Cash', 'Bank']);
  });
});

describe('R15 - R3 PIN lock', () => {
  test('answers 423 when "transactions" is locked and no PIN token is sent', async () => {
    global.__testUser = {
      _id: USER_ID,
      privacySettings: { pinEnabled: true, lockedSections: ['transactions'] },
    };
    const res = await request(app).get('/api/search/transactions');
    expect(res.status).toBe(423);
    expect(res.body.code).toBe('PIN_REQUIRED');
    expect(Transaction.find).not.toHaveBeenCalled();
  });

  test('other locked sections do not block search', async () => {
    global.__testUser = {
      _id: USER_ID,
      privacySettings: { pinEnabled: true, lockedSections: ['goals'] },
    };
    const res = await request(app).get('/api/search/transactions');
    expect(res.status).toBe(200);
  });
});
