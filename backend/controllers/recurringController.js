const RecurringTransaction = require('../models/RecurringTransaction');
const Account = require('../models/Account');
const Category = require('../models/Category');
const {
  calculateNextDueDate,
  executeRecurringSchedule,
  processAllDueRecurring,
} = require('../services/cronService');

// Populate helper preserving category hierarchy
const categoryPopulate = {
  path: 'category',
  select: 'name icon color parentCategory',
  populate: { path: 'parentCategory', select: 'name icon color' },
};

// ==========================================
// FEATURE R8: RECURRING TRANSACTIONS CONTROLLER
// ==========================================

// @desc    Get all recurring transaction schedules for logged-in user with metrics
// @route   GET /api/recurring
// @access  Private
const getRecurringTransactions = async (req, res) => {
  try {
    const { type, status, frequency, search } = req.query;

    const query = { user: req.user._id };

    if (type) {
      query.type = type;
    }

    if (status) {
      query.status = status;
    }

    if (frequency) {
      query.frequency = frequency;
    }

    if (search && search.trim()) {
      query.$or = [
        { title: { $regex: search.trim(), $options: 'i' } },
        { note: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const schedules = await RecurringTransaction.find(query)
      .populate('account', 'name accountType balance currency')
      .populate(categoryPopulate)
      .sort({ nextDueDate: 1, createdAt: -1 });

    // Calculate aggregated commitment metrics for dashboard insights
    const allUserSchedules = await RecurringTransaction.find({ user: req.user._id });

    const now = new Date();
    const in7Days = new Date();
    in7Days.setDate(in7Days.getDate() + 7);

    let activeCount = 0;
    let pausedCount = 0;
    let completedCount = 0;
    let upcomingDueCount = 0;
    let monthlyExpenseCommitment = 0;
    let monthlyIncomeCommitment = 0;

    allUserSchedules.forEach((s) => {
      if (s.status === 'Active') {
        activeCount++;

        // Monthly normalized equivalent calculation
        let monthlyEquiv = s.amount;
        if (s.frequency === 'Daily') monthlyEquiv = s.amount * 30;
        else if (s.frequency === 'Weekly') monthlyEquiv = s.amount * 4.33;
        else if (s.frequency === 'Yearly') monthlyEquiv = s.amount / 12;

        if (s.type === 'Expense') {
          monthlyExpenseCommitment += monthlyEquiv;
        } else {
          monthlyIncomeCommitment += monthlyEquiv;
        }

        if (s.nextDueDate && new Date(s.nextDueDate) <= in7Days) {
          upcomingDueCount++;
        }
      } else if (s.status === 'Paused') {
        pausedCount++;
      } else if (s.status === 'Completed') {
        completedCount++;
      }
    });

    res.json({
      schedules,
      metrics: {
        total: allUserSchedules.length,
        activeCount,
        pausedCount,
        completedCount,
        upcomingDueCount,
        monthlyExpenseCommitment: Number(monthlyExpenseCommitment.toFixed(2)),
        monthlyIncomeCommitment: Number(monthlyIncomeCommitment.toFixed(2)),
        netMonthlyCommitment: Number((monthlyIncomeCommitment - monthlyExpenseCommitment).toFixed(2)),
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single recurring schedule by ID
// @route   GET /api/recurring/:id
// @access  Private
const getRecurringById = async (req, res) => {
  try {
    const schedule = await RecurringTransaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    })
      .populate('account', 'name accountType balance currency')
      .populate(categoryPopulate);

    if (!schedule) {
      return res.status(404).json({ message: 'Recurring transaction schedule not found' });
    }

    res.json(schedule);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a new recurring transaction schedule
// @route   POST /api/recurring
// @access  Private
const createRecurringTransaction = async (req, res) => {
  try {
    const {
      title,
      type = 'Expense',
      amount,
      accountId,
      categoryId,
      frequency = 'Monthly',
      startDate,
      nextDueDate,
      endDate,
      autoProcess = true,
      note,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Please provide a title for the recurring schedule' });
    }

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ message: 'Please enter a valid amount greater than zero' });
    }

    if (!accountId) {
      return res.status(400).json({ message: 'Please select an account' });
    }

    if (!categoryId) {
      return res.status(400).json({ message: 'Please select a category' });
    }

    // Verify account ownership
    const account = await Account.findOne({ _id: accountId, user: req.user._id });
    if (!account) {
      return res.status(404).json({ message: 'Selected account not found or access denied' });
    }

    // Verify category
    const category = await Category.findById(categoryId);
    if (!category) {
      return res.status(404).json({ message: 'Selected category not found' });
    }

    const parsedStartDate = startDate ? new Date(startDate) : new Date();
    const parsedNextDueDate = nextDueDate ? new Date(nextDueDate) : new Date(parsedStartDate);

    const recurring = await RecurringTransaction.create({
      user: req.user._id,
      title: title.trim(),
      type,
      amount: numAmount,
      account: account._id,
      category: category._id,
      frequency,
      startDate: parsedStartDate,
      nextDueDate: parsedNextDueDate,
      endDate: endDate ? new Date(endDate) : null,
      autoProcess: Boolean(autoProcess),
      status: 'Active',
      note: note ? note.trim() : '',
    });

    const populated = await RecurringTransaction.findById(recurring._id)
      .populate('account', 'name accountType balance currency')
      .populate(categoryPopulate);

    res.status(201).json({
      message: 'Recurring transaction schedule created successfully',
      recurring: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update recurring schedule details
// @route   PUT /api/recurring/:id
// @access  Private
const updateRecurringTransaction = async (req, res) => {
  try {
    const recurring = await RecurringTransaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!recurring) {
      return res.status(404).json({ message: 'Recurring transaction schedule not found' });
    }

    const {
      title,
      type,
      amount,
      accountId,
      categoryId,
      frequency,
      startDate,
      nextDueDate,
      endDate,
      autoProcess,
      status,
      note,
    } = req.body;

    if (title !== undefined) recurring.title = title.trim();
    if (type !== undefined) recurring.type = type;

    if (amount !== undefined) {
      const numAmount = Number(amount);
      if (isNaN(numAmount) || numAmount <= 0) {
        return res.status(400).json({ message: 'Amount must be greater than zero' });
      }
      recurring.amount = numAmount;
    }

    if (accountId) {
      const account = await Account.findOne({ _id: accountId, user: req.user._id });
      if (!account) {
        return res.status(404).json({ message: 'Account not found' });
      }
      recurring.account = account._id;
    }

    if (categoryId) {
      const category = await Category.findById(categoryId);
      if (!category) {
        return res.status(404).json({ message: 'Category not found' });
      }
      recurring.category = category._id;
    }

    if (frequency !== undefined) recurring.frequency = frequency;
    if (startDate !== undefined) recurring.startDate = new Date(startDate);
    if (nextDueDate !== undefined) recurring.nextDueDate = new Date(nextDueDate);
    if (endDate !== undefined) recurring.endDate = endDate ? new Date(endDate) : null;
    if (autoProcess !== undefined) recurring.autoProcess = Boolean(autoProcess);
    if (status !== undefined) recurring.status = status;
    if (note !== undefined) recurring.note = note.trim();

    await recurring.save();

    const updated = await RecurringTransaction.findById(recurring._id)
      .populate('account', 'name accountType balance currency')
      .populate(categoryPopulate);

    res.json({
      message: 'Recurring transaction schedule updated successfully',
      recurring: updated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Toggle schedule status (Active <-> Paused)
// @route   PATCH /api/recurring/:id/status
// @access  Private
const toggleRecurringStatus = async (req, res) => {
  try {
    const recurring = await RecurringTransaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!recurring) {
      return res.status(404).json({ message: 'Recurring transaction schedule not found' });
    }

    const nextStatus = recurring.status === 'Active' ? 'Paused' : 'Active';
    recurring.status = nextStatus;

    // If reactivating and nextDueDate is in the past, update nextDueDate to today or next interval
    if (nextStatus === 'Active' && new Date(recurring.nextDueDate) < new Date()) {
      recurring.nextDueDate = new Date();
    }

    await recurring.save();

    res.json({
      message: `Schedule status changed to ${nextStatus}`,
      status: nextStatus,
      recurring,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Manually process a specific recurring transaction schedule now
// @route   POST /api/recurring/:id/process
// @access  Private
const processSingleRecurring = async (req, res) => {
  try {
    const schedule = await RecurringTransaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!schedule) {
      return res.status(404).json({ message: 'Recurring transaction schedule not found' });
    }

    const outcome = await executeRecurringSchedule(schedule);

    if (!outcome.success) {
      return res.status(400).json({
        message: outcome.error || 'Failed to execute recurring schedule',
      });
    }

    const populatedSchedule = await RecurringTransaction.findById(schedule._id)
      .populate('account', 'name accountType balance currency')
      .populate(categoryPopulate);

    res.json({
      message: `Successfully executed "${schedule.title}" (${schedule.type}: ${schedule.amount})`,
      transaction: outcome.transaction,
      schedule: populatedSchedule,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Process all due recurring schedules for current user
// @route   POST /api/recurring/process-due
// @access  Private
const processDueForUser = async (req, res) => {
  try {
    const result = await processAllDueRecurring(req.user._id);

    res.json({
      message: `Processed ${result.processedCount} due recurring schedules (${result.successCount} succeeded, ${result.failedCount} failed)`,
      result,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete recurring schedule
// @route   DELETE /api/recurring/:id
// @access  Private
const deleteRecurringTransaction = async (req, res) => {
  try {
    const schedule = await RecurringTransaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!schedule) {
      return res.status(404).json({ message: 'Recurring transaction schedule not found' });
    }

    await schedule.deleteOne();

    res.json({
      message: 'Recurring transaction schedule deleted successfully',
      id: req.params.id,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getRecurringTransactions,
  getRecurringById,
  createRecurringTransaction,
  updateRecurringTransaction,
  toggleRecurringStatus,
  processSingleRecurring,
  processDueForUser,
  deleteRecurringTransaction,
};
