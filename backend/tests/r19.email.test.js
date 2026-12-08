/**
 * R19 - e-mail safety: text typed by the user (e.g. a bill name) can never inject HTML into a reminder e-mail.
 * Needs a local MongoDB (uses the separate finance_tracker_test database).
 */
process.env.JWT_SECRET = 'test_secret';
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');

const TEST_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/finance_tracker_test';

beforeAll(async () => {
  await mongoose.connect(TEST_URI);
  await mongoose.connection.dropDatabase();
});
afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('R19 - e-mail HTML safety', () => {
  test('a bill name with HTML is escaped in the e-mail body', async () => {
    const { deliver } = require('../services/reminderService');
    const User = require('../models/User');
    const user = await User.create({
      name: 'Mail User', email: 'mailsafe@test.com', password: 'secret123',
      reminderSettings: { emailEnabled: true, pushEnabled: true },
    });
    const sendMail = jest.fn().mockResolvedValue({});
    await deliver(
      user,
      { type: 'test', title: 'Bill due today: <script>alert(1)</script>', message: '"<b>x</b>" & more', dedupeKey: 'esc:1' },
      sendMail
    );
    const mail = sendMail.mock.calls[0][0];
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).toContain('&lt;script&gt;');
    expect(mail.html).toContain('&quot;&lt;b&gt;x&lt;/b&gt;&quot; &amp; more');
    expect(mail.text).toBe('"<b>x</b>" & more'); // the plain-text part is left untouched
  });
});
