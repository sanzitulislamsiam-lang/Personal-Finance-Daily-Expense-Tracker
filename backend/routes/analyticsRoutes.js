const express = require('express');
const router = express.Router();
const {
  getAnalyticsDashboard,
  getCategoryBreakdown,
  getSpendingTrends,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');
const { requirePinUnlock } = require('../middleware/pinMiddleware');

// Protected with JWT Authentication & R3 PIN Lock
router.use(protect);
router.use(requirePinUnlock('analytics'));

router.get('/dashboard', getAnalyticsDashboard);
router.get('/category-breakdown', getCategoryBreakdown);
router.get('/trends', getSpendingTrends);

module.exports = router;
