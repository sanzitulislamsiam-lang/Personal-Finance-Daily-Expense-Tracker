const express = require('express');
const router = express.Router();
const {
  getSplitBills,
  getSplitBillById,
  createSplitBill,
  updateSplitBill,
  recordParticipantPayment,
  settleParticipant,
  settleSplitBill,
  deleteSplitBill,
} = require('../controllers/splitBillController');
const { protect } = require('../middleware/authMiddleware');
const { requirePinUnlock } = require('../middleware/pinMiddleware');
const { audit } = require('../middleware/auditMiddleware');

router.use(protect);
router.use(requirePinUnlock('transactions'));

router.route('/')
  .get(getSplitBills)
  .post(audit('CREATE', 'SplitBill'), createSplitBill);

router.route('/:id')
  .get(getSplitBillById)
  .put(audit('UPDATE', 'SplitBill'), updateSplitBill)
  .delete(audit('DELETE', 'SplitBill'), deleteSplitBill);

router.patch('/:id/settle', audit('UPDATE', 'SplitBill'), settleSplitBill);
router.post('/:id/participants/:participantId/pay', audit('UPDATE', 'SplitBill'), recordParticipantPayment);
router.patch('/:id/participants/:participantId/settle', audit('UPDATE', 'SplitBill'), settleParticipant);

module.exports = router;
