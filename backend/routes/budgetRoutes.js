const express = require('express');
const router = express.Router();
const {
  getBudgets,
  getBudgetAlerts,
  upsertBudget,
  updateBudget,
  deleteBudget,
} = require('../controllers/budgetController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/alerts', getBudgetAlerts);

router.route('/')
  .get(getBudgets)
  .post(upsertBudget);

router.route('/:id')
  .put(updateBudget)
  .delete(deleteBudget);

module.exports = router;
