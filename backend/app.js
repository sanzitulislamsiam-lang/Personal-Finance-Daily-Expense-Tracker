const express = require('express');
const cors = require('cors');
const path = require('path');

// Express app only (no DB connection, no listen) so that tests can import it.
const app = express();

// Middlewares
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Serve uploaded receipts and static assets
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/accounts', require('./routes/accountRoutes'));
app.use('/api/transactions', require('./routes/transactionRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/budgets', require('./routes/budgetRoutes'));
app.use('/api/goals', require('./routes/goalRoutes')); // R12: Savings Goal Tracker
app.use('/api/recurring', require('./routes/recurringRoutes'));
app.use('/api/debts', require('./routes/debtRoutes')); // R13: Lend & Borrow Tracker
app.use('/api/analytics', require('./routes/analyticsRoutes')); // R14: Visual Analytics Dashboard
app.use('/api/reports', require('./routes/reportRoutes')); // R16: Monthly Summary Reports
app.use('/api/export', require('./routes/exportRoutes')); // R17: Data Export (CSV / PDF / JSON)
app.use('/api/split-bills', require('./routes/splitBillRoutes')); // R18: Split Bill & Shared Expense Tracker
app.use('/api/forecast', require('./routes/forecastRoutes'));
app.use('/api/search', require('./routes/searchRoutes')); // R15: Advanced Search & Filter
app.use('/api/audit', require('./routes/auditRoutes')); // R20: Audit Log / Activity History
app.use('/api/reminders', require('./routes/reminderRoutes')); // R19: Automated Reminders
app.use('/api/notifications', require('./routes/notificationRoutes')); // R19: in-app notifications (bell)

// Health check endpoint
app.get('/', (req, res) => {
  res.send('Personal Finance & Daily Expense Tracker API is running...');
});

// Global error handler middleware
app.use((err, req, res, next) => {
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode).json({
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? null : err.stack,
  });
});

module.exports = app;
