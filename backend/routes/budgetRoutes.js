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
const { audit } = require('../middleware/auditMiddleware'); // R20: activity history

router.use(protect);

router.get('/alerts', getBudgetAlerts);

router.route('/')
  .get(getBudgets)
  .post(audit('CREATE', 'Budget'), upsertBudget);

router.route('/:id')
  .put(audit('UPDATE', 'Budget'), updateBudget)
  .delete(audit('DELETE', 'Budget'), deleteBudget);

module.exports = router;
