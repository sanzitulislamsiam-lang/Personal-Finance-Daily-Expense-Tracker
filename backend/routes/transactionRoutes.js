const express = require('express');
const router = express.Router();
const {
  // R4: Expense Logging
  getExpenses,
  getExpenseById,
  createExpense,
  updateExpense,
  deleteExpense,
  // R5: Income Logging
  getIncomes,
  getIncomeById,
  createIncome,
  updateIncome,
  deleteIncome,
  // R7: Receipt / Invoice Attachment
  uploadReceipt,
  attachReceipt,
  removeReceipt,
} = require('../controllers/transactionController');
const { protect } = require('../middleware/authMiddleware');
const { requirePinUnlock } = require('../middleware/pinMiddleware');
const { uploadReceiptFile } = require('../middleware/uploadMiddleware');

router.use(protect);
router.use(requirePinUnlock('transactions')); // R3 PIN lock (only blocks if user locked "transactions")

// ==========================================
// FEATURE R4: EXPENSE LOGGING ROUTES
// ==========================================
router.route('/expenses')
  .get(getExpenses)
  .post(createExpense);

router.route('/expenses/:id')
  .get(getExpenseById)
  .put(updateExpense)
  .delete(deleteExpense);

// ==========================================
// FEATURE R5: INCOME LOGGING ROUTES
// ==========================================
router.route('/incomes')
  .get(getIncomes)
  .post(createIncome);

router.route('/incomes/:id')
  .get(getIncomeById)
  .put(updateIncome)
  .delete(deleteIncome);

// ==========================================
// FEATURE R7: RECEIPT ATTACHMENT ROUTES
// ==========================================
router.post('/upload-receipt', uploadReceiptFile, uploadReceipt);

router.route('/:id/receipt')
  .put(attachReceipt)
  .delete(removeReceipt);

module.exports = router;
