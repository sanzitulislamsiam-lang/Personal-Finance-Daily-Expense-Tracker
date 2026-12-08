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
const { audit } = require('../middleware/auditMiddleware'); // R20: activity history

// Protected with JWT Authentication & R3 PIN Lock
router.use(protect);
router.use(requirePinUnlock('transactions'));

// Batch / Collection Routes
router.route('/')
  .get(getRecurringTransactions)
  .post(audit('CREATE', 'Recurring', { name: 'recurring schedule' }), createRecurringTransaction);

router.post('/process-due', processDueForUser);

// Single Item Routes
router.route('/:id')
  .get(getRecurringById)
  .put(audit('UPDATE', 'Recurring', { name: 'recurring schedule' }), updateRecurringTransaction)
  .delete(audit('DELETE', 'Recurring', { name: 'recurring schedule' }), deleteRecurringTransaction);

router.patch('/:id/status', audit('UPDATE', 'Recurring', { name: 'recurring schedule' }), toggleRecurringStatus);
router.post('/:id/process', processSingleRecurring);

module.exports = router;
