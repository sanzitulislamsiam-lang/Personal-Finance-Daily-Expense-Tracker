const express = require('express');
const router = express.Router();
const {
  getRecurringTransactions,
  getRecurringById,
  createRecurringTransaction,
  updateRecurringTransaction,
  toggleRecurringStatus,
  processSingleRecurring,
  processDueForUser,
  deleteRecurringTransaction,
} = require('../controllers/recurringController');
const { protect } = require('../middleware/authMiddleware');
const { requirePinUnlock } = require('../middleware/pinMiddleware');

// Protected with JWT Authentication & R3 PIN Lock
router.use(protect);
router.use(requirePinUnlock('transactions'));

// Batch / Collection Routes
router.route('/')
  .get(getRecurringTransactions)
  .post(createRecurringTransaction);

router.post('/process-due', processDueForUser);

// Single Item Routes
router.route('/:id')
  .get(getRecurringById)
  .put(updateRecurringTransaction)
  .delete(deleteRecurringTransaction);

router.patch('/:id/status', toggleRecurringStatus);
router.post('/:id/process', processSingleRecurring);

module.exports = router;
