const express = require('express');
const router = express.Router();
const {
  getDebts,
  getDebtById,
  createDebt,
  updateDebt,
  recordPayment,
  settleDebt,
  deleteDebt,
} = require('../controllers/debtController');
const { protect } = require('../middleware/authMiddleware');
const { requirePinUnlock } = require('../middleware/pinMiddleware');

// Protected with JWT Authentication & R3 PIN Lock
router.use(protect);
router.use(requirePinUnlock('debts'));

router.route('/')
  .get(getDebts)
  .post(createDebt);

router.route('/:id')
  .get(getDebtById)
  .put(updateDebt)
  .delete(deleteDebt);

router.post('/:id/payments', recordPayment);
router.patch('/:id/settle', settleDebt);

module.exports = router;
