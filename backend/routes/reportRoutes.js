const express = require('express');
const router = express.Router();
const {
  getMonthlyReport,
  getMonthlyHistory,
} = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');
const { requirePinUnlock } = require('../middleware/pinMiddleware');

router.use(protect);
router.use(requirePinUnlock('analytics'));

router.get('/monthly', getMonthlyReport);
router.get('/history', getMonthlyHistory);

module.exports = router;
