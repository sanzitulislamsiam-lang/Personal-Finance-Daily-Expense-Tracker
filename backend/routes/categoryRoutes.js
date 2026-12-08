const express = require('express');
const router = express.Router();
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/categoryController');
const { protect } = require('../middleware/authMiddleware');
const { audit } = require('../middleware/auditMiddleware'); // R20: activity history

router.use(protect);

router.route('/')
  .get(getCategories)
  .post(audit('CREATE', 'Category'), createCategory);

router.route('/:id')
  .put(audit('UPDATE', 'Category'), updateCategory)
  .delete(audit('DELETE', 'Category'), deleteCategory);

module.exports = router;
