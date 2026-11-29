const Budget = require('../models/Budget');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');

/**
 * Compute spent amount per budgeted category for a given user, month, and year.
 * Includes expenses logged to child subcategories if the budgeted category is a parent.
 */
async function enrichBudgetsWithSpending(userId, budgets, month, year) {
  const startOfMonth = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const endOfMonth = new Date(year, month, 0, 23, 59, 59, 999);

  const [monthExpenses, allCategories] = await Promise.all([
    Transaction.find({
      user: userId,
      type: 'Expense',
      date: { $gte: startOfMonth, $lte: endOfMonth },
    }).select('category amount'),
    Category.find({
      $or: [{ user: userId }, { isDefault: true }],
    }).select('_id parentCategory'),
  ]);

  // Map each category ID to its direct total spent
  const directSpent = {};
  for (const tx of monthExpenses) {
    const catId = tx.category?.toString();
    if (catId) {
      directSpent[catId] = (directSpent[catId] || 0) + (tx.amount || 0);
    }
  }

  // Map parentCategory ID -> array of child subcategory IDs
  const childrenByParent = {};
  for (const cat of allCategories) {
    if (cat.parentCategory) {
      const parentId = cat.parentCategory.toString();
      if (!childrenByParent[parentId]) childrenByParent[parentId] = [];
      childrenByParent[parentId].push(cat._id.toString());
    }
  }

  return budgets.map((budget) => {
    const catId = budget.category?._id?.toString() || budget.category?.toString();
    let spent = directSpent[catId] || 0;

    // Include child subcategory spending when budgeting a parent category
    const childIds = childrenByParent[catId] || [];
    for (const childId of childIds) {
      spent += directSpent[childId] || 0;
    }

    const roundedSpent = Number(spent.toFixed(2));
    const remaining = Number((budget.monthlyLimit - roundedSpent).toFixed(2));
    const percentage = budget.monthlyLimit > 0
      ? Number(((roundedSpent / budget.monthlyLimit) * 100).toFixed(1))
      : 0;

    return {
      ...budget.toObject(),
      spent: roundedSpent,
      remaining,
      percentage,
    };
  });
}

// @desc    Get all category budgets for a specific month/year with spending progress
// @route   GET /api/budgets
// @access  Private
const getBudgets = async (req, res) => {
  try {
    const now = new Date();
    const month = Number(req.query.month) || now.getMonth() + 1;
    const year = Number(req.query.year) || now.getFullYear();

    const rawBudgets = await Budget.find({
      user: req.user._id,
      month,
      year,
    })
      .populate({
        path: 'category',
        select: 'name icon color type parentCategory',
        populate: { path: 'parentCategory', select: 'name color' },
      })
      .sort({ createdAt: -1 });

    const budgets = await enrichBudgetsWithSpending(req.user._id, rawBudgets, month, year);

    const totalBudgeted = budgets.reduce((sum, b) => sum + b.monthlyLimit, 0);
    const totalSpent = budgets.reduce((sum, b) => sum + b.spent, 0);
    const totalRemaining = Number((totalBudgeted - totalSpent).toFixed(2));

    res.json({
      month,
      year,
      budgets,
      summary: {
        count: budgets.length,
        totalBudgeted: Number(totalBudgeted.toFixed(2)),
        totalSpent: Number(totalSpent.toFixed(2)),
        totalRemaining,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create or adjust a category-wise monthly budget
// @route   POST /api/budgets
// @access  Private
const upsertBudget = async (req, res) => {
  try {
    const { categoryId, monthlyLimit, month, year, notes } = req.body;

    if (!categoryId) {
      return res.status(400).json({ message: 'Please select an expense category' });
    }

    const limitNum = Number(monthlyLimit);
    if (isNaN(limitNum) || limitNum <= 0) {
      return res.status(400).json({ message: 'Monthly limit must be greater than zero' });
    }

    const category = await Category.findById(categoryId);
    if (!category) {
      return res.status(404).json({ message: 'Selected category was not found' });
    }

    const now = new Date();
    const targetMonth = Number(month) || now.getMonth() + 1;
    const targetYear = Number(year) || now.getFullYear();

    const budget = await Budget.findOneAndUpdate(
      {
        user: req.user._id,
        category: categoryId,
        month: targetMonth,
        year: targetYear,
      },
      {
        monthlyLimit: Number(limitNum.toFixed(2)),
        notes: notes !== undefined ? notes.trim() : '',
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).populate({
      path: 'category',
      select: 'name icon color type parentCategory',
      populate: { path: 'parentCategory', select: 'name color' },
    });

    const [enriched] = await enrichBudgetsWithSpending(
      req.user._id,
      [budget],
      targetMonth,
      targetYear
    );

    res.status(201).json({
      message: 'Category budget saved successfully',
      budget: enriched,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update an existing monthly budget limit
// @route   PUT /api/budgets/:id
// @access  Private
const updateBudget = async (req, res) => {
  try {
    const budget = await Budget.findOne({ _id: req.params.id, user: req.user._id });
    if (!budget) {
      return res.status(404).json({ message: 'Budget record not found' });
    }

    const { monthlyLimit, notes } = req.body;
    if (monthlyLimit !== undefined) {
      const limitNum = Number(monthlyLimit);
      if (isNaN(limitNum) || limitNum <= 0) {
        return res.status(400).json({ message: 'Monthly limit must be greater than zero' });
      }
      budget.monthlyLimit = Number(limitNum.toFixed(2));
    }

    if (notes !== undefined) {
      budget.notes = notes.trim();
    }

    await budget.save();

    const populated = await Budget.findById(budget._id).populate({
      path: 'category',
      select: 'name icon color type parentCategory',
      populate: { path: 'parentCategory', select: 'name color' },
    });

    const [enriched] = await enrichBudgetsWithSpending(
      req.user._id,
      [populated],
      budget.month,
      budget.year
    );

    res.json({
      message: 'Budget limit updated successfully',
      budget: enriched,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a category budget
// @route   DELETE /api/budgets/:id
// @access  Private
const deleteBudget = async (req, res) => {
  try {
    const budget = await Budget.findOne({ _id: req.params.id, user: req.user._id });
    if (!budget) {
      return res.status(404).json({ message: 'Budget record not found' });
    }

    await budget.deleteOne();
    res.json({ message: 'Budget removed successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getBudgets,
  upsertBudget,
  updateBudget,
  deleteBudget,
};
