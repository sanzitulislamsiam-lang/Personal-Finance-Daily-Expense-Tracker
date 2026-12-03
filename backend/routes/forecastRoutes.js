const express = require('express');
const router = express.Router();
const { getForecast } = require('../controllers/forecastController');
const { protect } = require('../middleware/authMiddleware');
const { requirePinUnlock } = require('../middleware/pinMiddleware');

// Protected with JWT Authentication & R3 PIN Lock (forecast reveals spending data)
router.use(protect);
router.use(requirePinUnlock('analytics'));

router.get('/', getForecast);

module.exports = router;
