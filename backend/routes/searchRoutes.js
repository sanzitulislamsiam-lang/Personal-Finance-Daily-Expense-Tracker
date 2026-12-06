const express = require('express');
const router = express.Router();
const { searchTransactions, getSearchOptions } = require('../controllers/searchController');
const { protect } = require('../middleware/authMiddleware');
const { requirePinUnlock } = require('../middleware/pinMiddleware');

// JWT auth + R3 PIN lock (search results show transactions, so it follows the "transactions" lock)
router.use(protect);
router.use(requirePinUnlock('transactions'));

// ==========================================
// FEATURE R15: ADVANCED SEARCH & FILTER ROUTES
// ==========================================
router.get('/transactions', searchTransactions);
router.get('/options', getSearchOptions);

module.exports = router;
