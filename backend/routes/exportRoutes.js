const express = require('express');
const router = express.Router();
const {
  getExportPreview,
  exportTransactions,
  exportBudgets,
  exportGoals,
  exportSummary,
} = require('../controllers/exportController');
const { protect } = require('../middleware/authMiddleware');
const { requirePinUnlock } = require('../middleware/pinMiddleware');

router.use(protect);
router.use(requirePinUnlock('analytics'));

router.get('/preview', getExportPreview);
router.get('/transactions', exportTransactions);
router.get('/budgets', exportBudgets);
router.get('/goals', exportGoals);
router.get('/summary', exportSummary);

module.exports = router;
