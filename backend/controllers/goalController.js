const Goal = require('../models/Goal');
const Account = require('../models/Account');

function enrichGoal(goalDoc) {
  const goal = goalDoc.toObject ? goalDoc.toObject() : goalDoc;
  const target = Number(goal.targetAmount) || 0;
  const current = Number(goal.currentAmount) || 0;
  const percentage = target > 0 ? Math.min(100, Number(((current / target) * 100).toFixed(1))) : 0;
  const remainingAmount = Math.max(0, target - current);
  const isCompleted = current >= target && target > 0;

  return {
    ...goal,
    percentage,
    remainingAmount,
    isCompleted,
    contributions: [...(goal.contributions || [])].sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    ),
  };
}

// @desc    Get all savings goals for logged-in user
// @route   GET /api/goals
// @access  Private
exports.getGoals = async (req, res) => {
  try {
    const rawGoals = await Goal.find({ user: req.user._id })
      .populate('contributions.account', 'name accountType')
      .sort({ status: 1, createdAt: -1 });

    const goals = rawGoals.map(enrichGoal);

    const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);
    const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
    const totalRemaining = goals.reduce((sum, g) => sum + g.remainingAmount, 0);
    const completedGoals = goals.filter((g) => g.isCompleted).length;
    const overallPercentage =
      totalTarget > 0 ? Math.min(100, Number(((totalSaved / totalTarget) * 100).toFixed(1))) : 0;

    res.json({
      goals,
      summary: {
        totalGoals: goals.length,
        completedGoals,
        activeGoals: goals.length - completedGoals,
        totalTarget,
        totalSaved,
        totalRemaining,
        overallPercentage,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to fetch savings goals' });
  }
};

// @desc    Create a new savings goal
// @route   POST /api/goals
// @access  Private
exports.createGoal = async (req, res) => {
  try {
    const { name, targetAmount, currentAmount, targetDate, category, notes } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Goal name is required' });
    }
    const parsedTarget = Number(targetAmount);
    if (!parsedTarget || parsedTarget <= 0) {
      return res.status(400).json({ message: 'Target amount must be greater than zero' });
    }

    const initialSaved = Math.max(0, Number(currentAmount) || 0);
    const contributions =
      initialSaved > 0
        ? [{ amount: initialSaved, date: new Date(), note: 'Initial savings balance' }]
        : [];

    const goal = await Goal.create({
      user: req.user._id,
      name: name.trim(),
      targetAmount: parsedTarget,
      currentAmount: initialSaved,
      targetDate: targetDate || null,
      category: category || 'Other',
      notes: notes?.trim() || '',
      status: initialSaved >= parsedTarget ? 'completed' : 'active',
      contributions,
    });

    res.status(201).json({ goal: enrichGoal(goal) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to create savings goal' });
  }
};

// @desc    Update an existing savings goal
// @route   PUT /api/goals/:id
// @access  Private
exports.updateGoal = async (req, res) => {
  try {
    const goal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) {
      return res.status(404).json({ message: 'Savings goal not found' });
    }

    const { name, targetAmount, targetDate, category, notes } = req.body;

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({ message: 'Goal name cannot be empty' });
      }
      goal.name = name.trim();
    }

    if (targetAmount !== undefined) {
      const parsedTarget = Number(targetAmount);
      if (!parsedTarget || parsedTarget <= 0) {
        return res.status(400).json({ message: 'Target amount must be greater than zero' });
      }
      goal.targetAmount = parsedTarget;
    }

    if (targetDate !== undefined) {
      goal.targetDate = targetDate || null;
    }
    if (category !== undefined) {
      goal.category = category;
    }
    if (notes !== undefined) {
      goal.notes = notes.trim();
    }

    goal.status = goal.currentAmount >= goal.targetAmount ? 'completed' : 'active';
    await goal.save();
    await goal.populate('contributions.account', 'name accountType');

    res.json({ goal: enrichGoal(goal) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to update savings goal' });
  }
};

// @desc    Record a contribution toward a savings goal
// @route   POST /api/goals/:id/contribute
// @access  Private
exports.addContribution = async (req, res) => {
  try {
    const { amount, accountId, date, note } = req.body;
    const parsedAmount = Number(amount);

    if (!parsedAmount || parsedAmount <= 0) {
      return res.status(400).json({ message: 'Contribution amount must be greater than zero' });
    }

    const goal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) {
      return res.status(404).json({ message: 'Savings goal not found' });
    }

    let linkedAccount = null;
    if (accountId) {
      linkedAccount = await Account.findOne({ _id: accountId, user: req.user._id });
      if (!linkedAccount) {
        return res.status(404).json({ message: 'Selected account not found' });
      }
      if (linkedAccount.balance < parsedAmount) {
        return res.status(400).json({
          message: `Insufficient balance in ${linkedAccount.name} for this contribution`,
        });
      }
      linkedAccount.balance -= parsedAmount;
      await linkedAccount.save();
    }

    goal.contributions.push({
      amount: parsedAmount,
      account: linkedAccount ? linkedAccount._id : null,
      date: date ? new Date(date) : new Date(),
      note: note?.trim() || '',
    });

    goal.currentAmount += parsedAmount;
    goal.status = goal.currentAmount >= goal.targetAmount ? 'completed' : 'active';
    await goal.save();
    await goal.populate('contributions.account', 'name accountType');

    res.status(201).json({
      goal: enrichGoal(goal),
      message:
        goal.status === 'completed'
          ? `Congratulations! You reached your "${goal.name}" savings goal!`
          : `Contribution added to "${goal.name}".`,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to record contribution' });
  }
};

// @desc    Remove a contribution from a savings goal (and refund linked account if any)
// @route   DELETE /api/goals/:id/contributions/:contributionId
// @access  Private
exports.deleteContribution = async (req, res) => {
  try {
    const goal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) {
      return res.status(404).json({ message: 'Savings goal not found' });
    }

    const contribution = goal.contributions.id(req.params.contributionId);
    if (!contribution) {
      return res.status(404).json({ message: 'Contribution record not found' });
    }

    if (contribution.account) {
      const linkedAccount = await Account.findOne({
        _id: contribution.account,
        user: req.user._id,
      });
      if (linkedAccount) {
        linkedAccount.balance += contribution.amount;
        await linkedAccount.save();
      }
    }

    goal.currentAmount = Math.max(0, goal.currentAmount - contribution.amount);
    contribution.deleteOne();
    goal.status = goal.currentAmount >= goal.targetAmount ? 'completed' : 'active';
    await goal.save();
    await goal.populate('contributions.account', 'name accountType');

    res.json({ goal: enrichGoal(goal), message: 'Contribution removed.' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to remove contribution' });
  }
};

// @desc    Delete a savings goal
// @route   DELETE /api/goals/:id
// @access  Private
exports.deleteGoal = async (req, res) => {
  try {
    const goal = await Goal.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!goal) {
      return res.status(404).json({ message: 'Savings goal not found' });
    }

    res.json({ message: 'Savings goal deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to delete savings goal' });
  }
};
