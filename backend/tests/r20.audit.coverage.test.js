/**
 * R20 - the activity history also covers the financial entries of the other features:
 * expenses (R4), incomes (R5), categories (R6), receipts (R7), recurring schedules (R8) and budgets (R10).
 * Needs a local MongoDB (uses the separate finance_tracker_test database).
 */
process.env.JWT_SECRET = 'test_secret';
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const AuditLog = require('../models/AuditLog');
const Transaction = require('../models/Transaction');

const TEST_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/finance_tracker_test';
const auth = (token) => ({ Authorization: `Bearer ${token}` });
let counter = 0;

const newUser = async () => {
  counter += 1;
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: `Cover User ${counter}`, email: `cover${counter}@test.com`, password: 'secret123' });
  expect(res.status).toBe(201);
  return { token: res.body.token, id: res.body._id };
};

const waitForLogs = async (userId, count) => {
  for (let i = 0; i < 60; i++) {
    if ((await AuditLog.countDocuments({ user: userId })) >= count) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`expected ${count} audit rows`);
};
const logsOf = (userId) => AuditLog.find({ user: userId }).sort({ timestamp: 1, _id: 1 });

// user + one account + expense/income categories, ready to log transactions
const setup = async () => {
  const u = await newUser();
  const acc = await request(app)
    .post('/api/accounts').set(auth(u.token))
    .send({ name: 'Wallet', accountType: 'Cash', balance: 50000 });
  expect(acc.status).toBe(201);
  const cats = await request(app).get('/api/categories').set(auth(u.token));
  expect(cats.status).toBe(200);
  const list = Array.isArray(cats.body) ? cats.body : cats.body.categories;
  return {
    ...u,
    accountId: acc.body._id,
    expenseCat: list.find((c) => c.type === 'Expense' && !c.parentCategory),
    incomeCat: list.find((c) => c.type === 'Income' && !c.parentCategory),
  };
};

beforeAll(async () => {
  await mongoose.connect(TEST_URI);
  await mongoose.connection.dropDatabase();
  await AuditLog.init();
});
afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('R20 coverage - expenses and incomes (R4 / R5)', () => {
  test('expense create / update / delete are recorded with entity id and transactionId', async () => {
    const u = await setup();
    const created = await request(app)
      .post('/api/transactions/expenses').set(auth(u.token))
      .send({ accountId: u.accountId, categoryId: u.expenseCat._id, amount: 777, note: 'secret lunch note' });
    expect(created.status).toBe(201);
    const id = created.body.expense._id;

    const updated = await request(app)
      .put(`/api/transactions/expenses/${id}`).set(auth(u.token)).send({ amount: 888 });
    expect(updated.status).toBe(200);

    const deleted = await request(app).delete(`/api/transactions/expenses/${id}`).set(auth(u.token));
    expect(deleted.status).toBe(200);

    await waitForLogs(u.id, 4); // account create + 3
    const rows = (await logsOf(u.id)).filter((r) => r.entityType === 'Transaction');
    expect(rows.map((r) => r.action)).toEqual(['CREATE', 'UPDATE', 'DELETE']);
    rows.forEach((r) => {
      expect(r.entityId).toBe(id);
      expect(String(r.transactionId)).toBe(id);
      expect(r.description).toMatch(/expense/);
    });
    expect(rows[0].description).toContain(u.expenseCat.name); // readable label
    expect(rows[1].changedFields).toEqual(['amount']);
  });

  test('income create / update / delete are recorded as "income"', async () => {
    const u = await setup();
    const created = await request(app)
      .post('/api/transactions/incomes').set(auth(u.token))
      .send({ accountId: u.accountId, categoryId: u.incomeCat._id, amount: 30000 });
    expect(created.status).toBe(201);
    const id = (created.body.income || created.body.transaction)._id;
    await request(app).put(`/api/transactions/incomes/${id}`).set(auth(u.token)).send({ amount: 31000 });
    await request(app).delete(`/api/transactions/incomes/${id}`).set(auth(u.token));

    await waitForLogs(u.id, 4);
    const rows = (await logsOf(u.id)).filter((r) => r.entityType === 'Transaction');
    expect(rows.map((r) => r.action)).toEqual(['CREATE', 'UPDATE', 'DELETE']);
    expect(rows.every((r) => /income/.test(r.description))).toBe(true);
  });

  test('amounts, notes and balances are never stored in the log', async () => {
    const u = await setup();
    await request(app)
      .post('/api/transactions/expenses').set(auth(u.token))
      .send({ accountId: u.accountId, categoryId: u.expenseCat._id, amount: 4321.5, note: 'very private note' });
    await waitForLogs(u.id, 2);
    const dump = JSON.stringify(await logsOf(u.id));
    expect(dump).not.toContain('4321');
    expect(dump).not.toContain('very private note');
    expect(dump).not.toContain('50000');
  });

  test('a rejected expense (not enough money) is NOT recorded', async () => {
    const u = await setup();
    const res = await request(app)
      .post('/api/transactions/expenses').set(auth(u.token))
      .send({ accountId: u.accountId, categoryId: u.expenseCat._id, amount: 99999999 });
    expect(res.status).toBe(400);
    await new Promise((r) => setTimeout(r, 150));
    const rows = (await logsOf(u.id)).filter((r) => r.entityType === 'Transaction');
    expect(rows).toHaveLength(0);
  });

  test('the history is shared by other features: filter entityType=Transaction finds them', async () => {
    const u = await setup();
    await request(app)
      .post('/api/transactions/expenses').set(auth(u.token))
      .send({ accountId: u.accountId, categoryId: u.expenseCat._id, amount: 10 });
    await waitForLogs(u.id, 2);
    const res = await request(app).get('/api/audit?entityType=Transaction').set(auth(u.token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
  });
});

describe('R20 coverage - receipt, category, budget, recurring (R7 / R6 / R10 / R8)', () => {
  test('receipt attach / remove are recorded against the transaction', async () => {
    const u = await setup();
    const created = await request(app)
      .post('/api/transactions/expenses').set(auth(u.token))
      .send({ accountId: u.accountId, categoryId: u.expenseCat._id, amount: 50 });
    const id = created.body.expense._id;
    const put = await request(app)
      .put(`/api/transactions/${id}/receipt`).set(auth(u.token)).send({ receiptUrl: 'https://x.test/r.png' });
    expect(put.status).toBe(200);
    const del = await request(app).delete(`/api/transactions/${id}/receipt`).set(auth(u.token));
    expect(del.status).toBe(200);

    await waitForLogs(u.id, 4);
    const rows = (await logsOf(u.id)).filter((r) => /receipt/.test(r.description));
    expect(rows.map((r) => r.action)).toEqual(['UPDATE', 'DELETE']);
    expect(rows[0].entityId).toBe(id);
    expect(JSON.stringify(rows)).not.toContain('x.test');
  });

  test('category create / update / delete are recorded with the category name', async () => {
    const u = await setup();
    const created = await request(app)
      .post('/api/categories').set(auth(u.token)).send({ name: 'Pet Care', type: 'Expense' });
    expect(created.status).toBe(201);
    const id = created.body._id;
    await request(app).put(`/api/categories/${id}`).set(auth(u.token)).send({ name: 'Pets' });
    await request(app).delete(`/api/categories/${id}`).set(auth(u.token));

    await waitForLogs(u.id, 4);
    const rows = (await logsOf(u.id)).filter((r) => r.entityType === 'Category');
    expect(rows.map((r) => r.action)).toEqual(['CREATE', 'UPDATE', 'DELETE']);
    expect(rows[0].description).toBe('Created category "Pet Care"');
    expect(rows[1].description).toBe('Updated category "Pets"');
  });

  test('budget create / update / delete are recorded without the limit amount', async () => {
    const u = await setup();
    const created = await request(app)
      .post('/api/budgets').set(auth(u.token)).send({ categoryId: u.expenseCat._id, monthlyLimit: 12345 });
    expect(created.status).toBe(201);
    const id = created.body.budget._id;
    const upd = await request(app).put(`/api/budgets/${id}`).set(auth(u.token)).send({ monthlyLimit: 23456 });
    expect(upd.status).toBe(200);
    await request(app).delete(`/api/budgets/${id}`).set(auth(u.token));

    await waitForLogs(u.id, 4);
    const rows = (await logsOf(u.id)).filter((r) => r.entityType === 'Budget');
    expect(rows.map((r) => r.action)).toEqual(['CREATE', 'UPDATE', 'DELETE']);
    expect(rows.every((r) => r.entityId === id)).toBe(true);
    expect(JSON.stringify(rows)).not.toMatch(/12345|23456/);
  });

  test('recurring schedule create / pause / update / delete are recorded', async () => {
    const u = await setup();
    const created = await request(app)
      .post('/api/recurring').set(auth(u.token))
      .send({
        title: 'House Rent', type: 'Expense', amount: 15000, accountId: u.accountId,
        categoryId: u.expenseCat._id, frequency: 'Monthly', autoProcess: false,
        nextDueDate: new Date(Date.now() + 10 * 86400000).toISOString(),
      });
    expect(created.status).toBe(201);
    const id = created.body.recurring._id;
    expect((await request(app).patch(`/api/recurring/${id}/status`).set(auth(u.token))).status).toBe(200);
    expect((await request(app).put(`/api/recurring/${id}`).set(auth(u.token)).send({ title: 'Rent' })).status).toBe(200);
    expect((await request(app).delete(`/api/recurring/${id}`).set(auth(u.token))).status).toBe(200);

    await waitForLogs(u.id, 5);
    const rows = (await logsOf(u.id)).filter((r) => r.entityType === 'Recurring');
    expect(rows.map((r) => r.action)).toEqual(['CREATE', 'UPDATE', 'UPDATE', 'DELETE']);
    expect(rows[0].description).toBe('Created recurring schedule "House Rent"');
    expect(JSON.stringify(rows)).not.toContain('15000');
  });

  test('logging never changes the real data: balance and transaction are exactly as before', async () => {
    const u = await setup();
    await request(app)
      .post('/api/transactions/expenses').set(auth(u.token))
      .send({ accountId: u.accountId, categoryId: u.expenseCat._id, amount: 1000 });
    const acc = await request(app).get(`/api/accounts/${u.accountId}`).set(auth(u.token));
    expect((acc.body.account || acc.body).balance).toBe(49000);
    expect(await Transaction.countDocuments({ user: u.id })).toBe(1);
  });
});
