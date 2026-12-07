const Debt = require('../models/Debt');
const Account = require('../models/Account');

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Determines debt status based on principal and paidAmount.
 */
const computeDebtStatus = (amount, paidAmount) => {
  const total = Number(amount) || 0;
  const paid = Number(paidAmount) || 0;
  if (total > 0 && paid >= total - 0.005) return 'Settled';
  if (paid > 0) return 'Partial';
  return 'Pending';
};

/**
 * Computes summary metrics across a user's debt/lend records.
 */
const calculateDebtSummary = (debts = []) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const summary = {
    totalRecords: debts.length,
    totalLent: 0,
    totalLentOutstanding: 0,
    totalLentRecovered: 0,
    totalBorrowed: 0,
    totalBorrowedOutstanding: 0,
    totalBorrowedRepaid: 0,
    netPosition: 0,
    pendingCount: 0,
    partialCount: 0,
    settledCount: 0,
    overdueCount: 0,
  };

  debts.forEach((d) => {
    const amount = Number(d.amount) || 0;
    const paid = Math.min(amount, Number(d.paidAmount) || 0);
    const remaining = Math.max(0, Number((amount - paid).toFixed(2)));

    if (d.type === 'Lent') {
      summary.totalLent += amount;
      summary.totalLentRecovered += paid;
      summary.totalLentOutstanding += remaining;
    } else if (d.type === 'Borrowed') {
      summary.totalBorrowed += amount;
      summary.totalBorrowedRepaid += paid;
      summary.totalBorrowedOutstanding += remaining;
    }

    if (d.status === 'Pending') summary.pendingCount++;
    else if (d.status === 'Partial') summary.partialCount++;
    else if (d.status === 'Settled') summary.settledCount++;

    if (d.status !== 'Settled' && d.dueDate) {
      const due = new Date(d.dueDate);
      due.setHours(0, 0, 0, 0);
      if (due < today) summary.overdueCount++;
    }
  });

  summary.totalLent = Number(summary.totalLent.toFixed(2));
  summary.totalLentOutstanding = Number(summary.totalLentOutstanding.toFixed(2));
  summary.totalLentRecovered = Number(summary.totalLentRecovered.toFixed(2));
  summary.totalBorrowed = Number(summary.totalBorrowed.toFixed(2));
  summary.totalBorrowedOutstanding = Number(summary.totalBorrowedOutstanding.toFixed(2));
  summary.totalBorrowedRepaid = Number(summary.totalBorrowedRepaid.toFixed(2));
  summary.netPosition = Number(
    (summary.totalLentOutstanding - summary.totalBorrowedOutstanding).toFixed(2)
  );

  return summary;
};

/**
 * Shared helper to adjust a linked account's balance when requested.
 * direction: 'credit' adds funds, 'debit' deducts funds (validating non-credit-card balances).
 */
const applyAccountAdjustment = async (userId, accountId, amount, direction) => {
  const account = await Account.findOne({ _id: accountId, user: userId });
  if (!account) {
    return { errorStatus: 404, errorMessage: 'Selected account not found or access denied' };
  }

  const numAmount = Number(amount);
  if (direction === 'debit') {
    if (account.accountType !== 'Credit Card' && account.balance < numAmount) {
      return {
        errorStatus: 400,
        errorMessage: `Insufficient balance in "${account.name}" for this transaction`,
      };
    }
    account.balance = Number((account.balance - numAmount).toFixed(2));
  } else {
    account.balance = Number((account.balance + numAmount).toFixed(2));
  }

  await account.save();
  return { account };
};

// ==========================================
// FEATURE R13: LEND & BORROW TRACKER
// ==========================================

// @desc    Get all lend & borrow records with filters and summary metrics
// @route   GET /api/debts
// @access  Private
const getDebts = async (req, res) => {
  try {
    const { type, status, search, overdueOnly } = req.query;
    const query = { user: req.user._id };

    if (type && ['Lent', 'Borrowed'].includes(type)) {
      query.type = type;
    }

    if (status && ['Pending', 'Partial', 'Settled'].includes(status)) {
      query.status = status;
    }

    if (overdueOnly === 'true') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      query.status = { $ne: 'Settled' };
      query.dueDate = { $lt: today };
    }

    if (search && search.trim()) {
      const pattern = escapeRegex(search.trim());
      query.$or = [
        { personName: { $regex: pattern, $options: 'i' } },
        { contactInfo: { $regex: pattern, $options: 'i' } },
        { note: { $regex: pattern, $options: 'i' } },
      ];
    }

    const [debts, allUserDebts] = await Promise.all([
      Debt.find(query)
        .populate('account', 'name accountType balance currency')
        .populate('payments.account', 'name accountType currency')
        .sort({ status: 1, dueDate: 1, date: -1, createdAt: -1 }),
      Debt.find({ user: req.user._id }),
    ]);

    res.json({
      debts,
      summary: calculateDebtSummary(allUserDebts),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get a single lend/borrow record by ID
// @route   GET /api/debts/:id
// @access  Private
const getDebtById = async (req, res) => {
  try {
    const debt = await Debt.findOne({ _id: req.params.id, user: req.user._id })
      .populate('account', 'name accountType balance currency')
      .populate('payments.account', 'name accountType currency');

    if (!debt) {
      return res.status(404).json({ message: 'Lend/borrow record not found' });
    }

    res.json(debt);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a new lend or borrow record
// @route   POST /api/debts
// @access  Private
const createDebt = async (req, res) => {
  try {
    const {
      type = 'Lent',
      personName,
      contactInfo,
      amount,
      accountId,
      updateAccountBalance = false,
      date,
      dueDate,
      note,
    } = req.body;

    if (!['Lent', 'Borrowed'].includes(type)) {
      return res.status(400).json({ message: 'Type must be either Lent or Borrowed' });
    }

    if (!personName || !personName.trim()) {
      return res.status(400).json({ message: 'Please provide the person or source name' });
    }

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ message: 'Please enter a valid amount greater than zero' });
    }

    const parsedDate = date ? new Date(date) : new Date();
    if (isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: 'Invalid transaction date' });
    }

    let parsedDueDate = null;
    if (dueDate) {
      parsedDueDate = new Date(dueDate);
      if (isNaN(parsedDueDate.getTime())) {
        return res.status(400).json({ message: 'Invalid due date' });
      }
    }

    let linkedAccountId = null;
    if (accountId) {
      if (updateAccountBalance) {
        // Lending money deducts from account; borrowing money adds to account
        const direction = type === 'Lent' ? 'debit' : 'credit';
        const adj = await applyAccountAdjustment(req.user._id, accountId, numAmount, direction);
        if (adj.errorStatus) {
          return res.status(adj.errorStatus).json({ message: adj.errorMessage });
        }
        linkedAccountId = adj.account._id;
      } else {
        const account = await Account.findOne({ _id: accountId, user: req.user._id });
        if (!account) {
          return res.status(404).json({ message: 'Selected account not found or access denied' });
        }
        linkedAccountId = account._id;
      }
    }

    const debt = await Debt.create({
      user: req.user._id,
      type,
      personName: personName.trim(),
      contactInfo: contactInfo ? contactInfo.trim() : '',
      amount: Number(numAmount.toFixed(2)),
      paidAmount: 0,
      account: linkedAccountId,
      date: parsedDate,
      dueDate: parsedDueDate,
      status: 'Pending',
      note: note ? note.trim() : '',
    });

    const populated = await Debt.findById(debt._id)
      .populate('account', 'name accountType balance currency');

    res.status(201).json({
      message: `${type === 'Lent' ? 'Money lent' : 'Borrowed debt'} record created successfully`,
      debt: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update an existing lend or borrow record
// @route   PUT /api/debts/:id
// @access  Private
const updateDebt = async (req, res) => {
  try {
    const debt = await Debt.findOne({ _id: req.params.id, user: req.user._id });
    if (!debt) {
      return res.status(404).json({ message: 'Lend/borrow record not found' });
    }

    const { type, personName, contactInfo, amount, accountId, date, dueDate, note } = req.body;

    if (type !== undefined) {
      if (!['Lent', 'Borrowed'].includes(type)) {
        return res.status(400).json({ message: 'Type must be either Lent or Borrowed' });
      }
      debt.type = type;
    }

    if (personName !== undefined) {
      if (!personName.trim()) {
        return res.status(400).json({ message: 'Person or source name cannot be empty' });
      }
      debt.personName = personName.trim();
    }

    if (contactInfo !== undefined) {
      debt.contactInfo = contactInfo.trim();
    }

    if (amount !== undefined) {
      const numAmount = Number(amount);
      if (isNaN(numAmount) || numAmount <= 0) {
        return res.status(400).json({ message: 'Amount must be greater than zero' });
      }
      if (numAmount < debt.paidAmount - 0.005) {
        return res.status(400).json({
          message: `Total amount cannot be less than already recorded payments (${debt.paidAmount})`,
        });
      }
      debt.amount = Number(numAmount.toFixed(2));
    }

    if (accountId !== undefined) {
      if (!accountId) {
        debt.account = null;
      } else {
        const account = await Account.findOne({ _id: accountId, user: req.user._id });
        if (!account) {
          return res.status(404).json({ message: 'Selected account not found' });
        }
        debt.account = account._id;
      }
    }

    if (date !== undefined) {
      const parsedDate = new Date(date);
      if (isNaN(parsedDate.getTime())) {
        return res.status(400).json({ message: 'Invalid transaction date' });
      }
      debt.date = parsedDate;
    }

    if (dueDate !== undefined) {
      if (!dueDate) {
        debt.dueDate = null;
      } else {
        const parsedDue = new Date(dueDate);
        if (isNaN(parsedDue.getTime())) {
          return res.status(400).json({ message: 'Invalid due date' });
        }
        debt.dueDate = parsedDue;
      }
    }

    if (note !== undefined) {
      debt.note = note.trim();
    }

    debt.status = computeDebtStatus(debt.amount, debt.paidAmount);
    await debt.save();

    const populated = await Debt.findById(debt._id)
      .populate('account', 'name accountType balance currency')
      .populate('payments.account', 'name accountType currency');

    res.json({
      message: 'Lend/borrow record updated successfully',
      debt: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Record a partial or full repayment on a lend/borrow record
// @route   POST /api/debts/:id/payments
// @access  Private
const recordPayment = async (req, res) => {
  try {
    const debt = await Debt.findOne({ _id: req.params.id, user: req.user._id });
    if (!debt) {
      return res.status(404).json({ message: 'Lend/borrow record not found' });
    }

    if (debt.status === 'Settled') {
      return res.status(400).json({ message: 'This record is already fully settled' });
    }

    const { amount, date, accountId, updateAccountBalance = false, note } = req.body;
    const payAmount = Number(amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than zero' });
    }

    const remaining = Number(Math.max(0, debt.amount - debt.paidAmount).toFixed(2));
    if (payAmount > remaining + 0.005) {
      return res.status(400).json({
        message: `Payment exceeds remaining balance of ${remaining}`,
      });
    }

    const parsedPayDate = date ? new Date(date) : new Date();
    if (isNaN(parsedPayDate.getTime())) {
      return res.status(400).json({ message: 'Invalid payment date' });
    }

    let linkedAccountId = null;
    if (accountId) {
      if (updateAccountBalance) {
        // Getting repaid for Lent credits account; repaying Borrowed debits account
        const direction = debt.type === 'Lent' ? 'credit' : 'debit';
        const adj = await applyAccountAdjustment(req.user._id, accountId, payAmount, direction);
        if (adj.errorStatus) {
          return res.status(adj.errorStatus).json({ message: adj.errorMessage });
        }
        linkedAccountId = adj.account._id;
      } else {
        const account = await Account.findOne({ _id: accountId, user: req.user._id });
        if (!account) {
          return res.status(404).json({ message: 'Selected account not found' });
        }
        linkedAccountId = account._id;
      }
    }

    const clampedPaid = Math.min(debt.amount, Number((debt.paidAmount + payAmount).toFixed(2)));
    debt.paidAmount = clampedPaid;
    debt.status = computeDebtStatus(debt.amount, clampedPaid);
    debt.payments.push({
      amount: Number(payAmount.toFixed(2)),
      date: parsedPayDate,
      account: linkedAccountId,
      note: note ? note.trim() : '',
    });

    await debt.save();

    const populated = await Debt.findById(debt._id)
      .populate('account', 'name accountType balance currency')
      .populate('payments.account', 'name accountType currency');

    res.json({
      message:
        debt.status === 'Settled'
          ? `Payment recorded and "${debt.personName}" record is now settled!`
          : 'Repayment recorded successfully',
      debt: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark a lend/borrow record as fully settled
// @route   PATCH /api/debts/:id/settle
// @access  Private
const settleDebt = async (req, res) => {
  try {
    const debt = await Debt.findOne({ _id: req.params.id, user: req.user._id });
    if (!debt) {
      return res.status(404).json({ message: 'Lend/borrow record not found' });
    }

    if (debt.status === 'Settled') {
      return res.status(400).json({ message: 'This record is already settled' });
    }

    const { accountId, updateAccountBalance = false, note } = req.body || {};
    const remaining = Number(Math.max(0, debt.amount - debt.paidAmount).toFixed(2));

    let linkedAccountId = null;
    if (remaining > 0 && accountId) {
      if (updateAccountBalance) {
        const direction = debt.type === 'Lent' ? 'credit' : 'debit';
        const adj = await applyAccountAdjustment(req.user._id, accountId, remaining, direction);
        if (adj.errorStatus) {
          return res.status(adj.errorStatus).json({ message: adj.errorMessage });
        }
        linkedAccountId = adj.account._id;
      } else {
        const account = await Account.findOne({ _id: accountId, user: req.user._id });
        if (!account) {
          return res.status(404).json({ message: 'Selected account not found' });
        }
        linkedAccountId = account._id;
      }
    }

    if (remaining > 0) {
      debt.payments.push({
        amount: remaining,
        date: new Date(),
        account: linkedAccountId,
        note: note ? note.trim() : 'Final settlement',
      });
    }

    debt.paidAmount = debt.amount;
    debt.status = 'Settled';
    await debt.save();

    const populated = await Debt.findById(debt._id)
      .populate('account', 'name accountType balance currency')
      .populate('payments.account', 'name accountType currency');

    res.json({
      message: `"${debt.personName}" record marked as settled!`,
      debt: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a lend/borrow record
// @route   DELETE /api/debts/:id
// @access  Private
const deleteDebt = async (req, res) => {
  try {
    const debt = await Debt.findOne({ _id: req.params.id, user: req.user._id });
    if (!debt) {
      return res.status(404).json({ message: 'Lend/borrow record not found' });
    }

    await debt.deleteOne();

    res.json({
      message: 'Lend/borrow record deleted successfully',
      id: req.params.id,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  computeDebtStatus,
  calculateDebtSummary,
  escapeRegex,
  getDebts,
  getDebtById,
  createDebt,
  updateDebt,
  recordPayment,
  settleDebt,
  deleteDebt,
};
