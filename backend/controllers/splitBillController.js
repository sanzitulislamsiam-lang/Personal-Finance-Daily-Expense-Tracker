const SplitBill = require('../models/SplitBill');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');
const Category = require('../models/Category');

const VALID_SPLIT_METHODS = ['Equal', 'Exact', 'Percentage'];

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const round2 = (n) => Number((Number(n) || 0).toFixed(2));

const computeParticipantStatus = (shareAmount, paidAmount) => {
  const share = round2(shareAmount);
  const paid = round2(paidAmount);
  if (share <= 0 || paid >= share - 0.005) return 'Settled';
  if (paid > 0) return 'Partial';
  return 'Pending';
};

const isPayerParticipant = (participant, paidBy = 'Me') => {
  const payer = (paidBy || 'Me').trim().toLowerCase();
  if (payer === 'me') return Boolean(participant.isOwner);
  return String(participant.name || '').trim().toLowerCase() === payer;
};

/**
 * Derives overall bill status from participants who owe their share to the payer.
 */
const computeBillStatus = (participants = [], paidBy = 'Me') => {
  if (!participants.length) return 'Pending';

  const owing = participants.filter((p) => !isPayerParticipant(p, paidBy));
  const checkList = owing.length > 0 ? owing : participants;

  const allSettled = checkList.every(
    (p) => computeParticipantStatus(p.shareAmount, p.paidAmount) === 'Settled'
  );
  if (allSettled) return 'Settled';

  const anyProgress = checkList.some((p) => Number(p.paidAmount) > 0);
  return anyProgress ? 'Partial' : 'Pending';
};

/**
 * Calculates and validates participant shares for Equal, Exact, or Percentage splits.
 */
const computeSplitShares = ({
  totalAmount,
  splitMethod = 'Equal',
  participants = [],
  paidBy = 'Me',
  existingParticipants = [],
}) => {
  const total = round2(totalAmount);
  if (isNaN(total) || total <= 0) {
    return { error: 'Total bill amount must be greater than zero' };
  }

  if (!VALID_SPLIT_METHODS.includes(splitMethod)) {
    return { error: `Split method must be one of: ${VALID_SPLIT_METHODS.join(', ')}` };
  }

  if (!Array.isArray(participants) || participants.length === 0) {
    return { error: 'Please include at least one participant' };
  }

  const sanitized = participants.map((p) => ({
    name: String(p.name || '').trim(),
    contactInfo: String(p.contactInfo || '').trim(),
    isOwner: Boolean(p.isOwner),
    rawShare: Number(p.shareAmount),
    rawPct: Number(p.percentage),
    rawPaid: Number(p.paidAmount),
  }));

  if (sanitized.some((p) => !p.name)) {
    return { error: 'Every participant must have a name' };
  }

  const count = sanitized.length;
  const totalCents = Math.round(total * 100);
  let shares = [];

  if (splitMethod === 'Equal') {
    const baseCents = Math.floor(totalCents / count);
    const remainder = totalCents % count;
    shares = sanitized.map((p, idx) => {
      const share = (baseCents + (idx < remainder ? 1 : 0)) / 100;
      return {
        ...p,
        shareAmount: round2(share),
        percentage: round2((share / total) * 100),
      };
    });
  } else if (splitMethod === 'Exact') {
    if (sanitized.some((p) => isNaN(p.rawShare) || p.rawShare < 0)) {
      return { error: 'Each participant share amount must be zero or greater' };
    }
    const sumShares = round2(sanitized.reduce((acc, p) => acc + p.rawShare, 0));
    if (Math.abs(sumShares - total) > 0.02) {
      return {
        error: `Exact participant shares (${sumShares}) must add up to total amount (${total})`,
      };
    }
    shares = sanitized.map((p) => ({
      ...p,
      shareAmount: round2(p.rawShare),
      percentage: round2((p.rawShare / total) * 100),
    }));
  } else {
    // Percentage split
    if (sanitized.some((p) => isNaN(p.rawPct) || p.rawPct < 0 || p.rawPct > 100)) {
      return { error: 'Each participant percentage must be between 0 and 100' };
    }
    const sumPct = round2(sanitized.reduce((acc, p) => acc + p.rawPct, 0));
    if (Math.abs(sumPct - 100) > 0.2) {
      return { error: `Split percentages (${sumPct}%) must add up to 100%` };
    }

    let allocatedCents = 0;
    shares = sanitized.map((p, idx) => {
      let cents;
      if (idx === count - 1) {
        cents = totalCents - allocatedCents;
      } else {
        cents = Math.round((totalCents * p.rawPct) / 100);
        allocatedCents += cents;
      }
      return {
        ...p,
        shareAmount: round2(cents / 100),
        percentage: round2(p.rawPct),
      };
    });
  }

  // Match prior paidAmount by participant name when editing, or auto-settle payer's own share
  const existingMap = new Map(
    existingParticipants.map((ep) => [String(ep.name || '').trim().toLowerCase(), ep])
  );

  const finalized = shares.map((item) => {
    const isPayer = isPayerParticipant(item, paidBy);
    const prev = existingMap.get(item.name.toLowerCase());
    let paid = 0;

    if (isPayer) {
      paid = item.shareAmount;
    } else if (!isNaN(item.rawPaid) && item.rawPaid > 0) {
      paid = Math.min(item.shareAmount, round2(item.rawPaid));
    } else if (prev && prev.paidAmount > 0) {
      paid = Math.min(item.shareAmount, round2(prev.paidAmount));
    }

    const status = computeParticipantStatus(item.shareAmount, paid);
    return {
      name: item.name,
      contactInfo: item.contactInfo,
      isOwner: item.isOwner,
      shareAmount: item.shareAmount,
      percentage: item.percentage,
      paidAmount: paid,
      status,
      settledAt: status === 'Settled' ? prev?.settledAt || new Date() : null,
    };
  });

  return { participants: finalized };
};

/**
 * Computes overall split metrics and per-person pending balance summaries.
 */
const calculateSplitSummary = (bills = []) => {
  let openBillsCount = 0;
  let settledBillsCount = 0;
  let totalSharedVolume = 0;
  let totalOwedToUser = 0;
  let totalUserOwes = 0;

  const peopleMap = new Map();
  const ensurePerson = (name) => {
    const key = name.trim().toLowerCase();
    if (!peopleMap.has(key)) {
      peopleMap.set(key, {
        name: name.trim(),
        owedToUser: 0,
        userOwes: 0,
        net: 0,
        billCount: 0,
      });
    }
    return peopleMap.get(key);
  };

  bills.forEach((bill) => {
    totalSharedVolume += Number(bill.totalAmount) || 0;
    if (bill.status === 'Settled') settledBillsCount++;
    else openBillsCount++;

    const paidBy = String(bill.paidBy || 'Me').trim();
    const userPaidBill = paidBy.toLowerCase() === 'me';

    (bill.participants || []).forEach((p) => {
      const pending = Math.max(0, round2((p.shareAmount || 0) - (p.paidAmount || 0)));
      if (pending <= 0) return;

      if (userPaidBill && !p.isOwner) {
        totalOwedToUser += pending;
        const entry = ensurePerson(p.name);
        entry.owedToUser = round2(entry.owedToUser + pending);
        entry.net = round2(entry.owedToUser - entry.userOwes);
        entry.billCount += 1;
      } else if (!userPaidBill && p.isOwner) {
        totalUserOwes += pending;
        const entry = ensurePerson(paidBy);
        entry.userOwes = round2(entry.userOwes + pending);
        entry.net = round2(entry.owedToUser - entry.userOwes);
        entry.billCount += 1;
      }
    });
  });

  const participantBalances = Array.from(peopleMap.values()).sort(
    (a, b) => Math.abs(b.net) - Math.abs(a.net)
  );

  return {
    totalBills: bills.length,
    openBillsCount,
    settledBillsCount,
    totalSharedVolume: round2(totalSharedVolume),
    totalOwedToUser: round2(totalOwedToUser),
    totalUserOwes: round2(totalUserOwes),
    netSplitBalance: round2(totalOwedToUser - totalUserOwes),
    participantBalances,
  };
};

// ==========================================
// FEATURE R18: SPLIT BILL & SHARED EXPENSES
// ==========================================

// @desc    Get all split bills with optional filters and pending balance summary
// @route   GET /api/split-bills
// @access  Private
const getSplitBills = async (req, res) => {
  try {
    const { status, paidBy, search } = req.query;
    const query = { user: req.user._id };

    if (status && ['Pending', 'Partial', 'Settled'].includes(status)) {
      query.status = status;
    }

    if (paidBy === 'Me') {
      query.paidBy = 'Me';
    } else if (paidBy === 'Others') {
      query.paidBy = { $ne: 'Me' };
    }

    if (search && search.trim()) {
      const pattern = escapeRegex(search.trim());
      query.$or = [
        { title: { $regex: pattern, $options: 'i' } },
        { category: { $regex: pattern, $options: 'i' } },
        { note: { $regex: pattern, $options: 'i' } },
        { 'participants.name': { $regex: pattern, $options: 'i' } },
      ];
    }

    const [bills, allUserBills] = await Promise.all([
      SplitBill.find(query)
        .populate('account', 'name accountType balance currency')
        .sort({ status: 1, date: -1, createdAt: -1 }),
      SplitBill.find({ user: req.user._id }),
    ]);

    res.json({
      splitBills: bills,
      summary: calculateSplitSummary(allUserBills),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single split bill by ID
// @route   GET /api/split-bills/:id
// @access  Private
const getSplitBillById = async (req, res) => {
  try {
    const bill = await SplitBill.findOne({ _id: req.params.id, user: req.user._id })
      .populate('account', 'name accountType balance currency');

    if (!bill) {
      return res.status(404).json({ message: 'Split bill record not found' });
    }

    res.json(bill);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a new split bill
// @route   POST /api/split-bills
// @access  Private
const createSplitBill = async (req, res) => {
  try {
    const {
      title,
      totalAmount,
      splitMethod = 'Equal',
      paidBy = 'Me',
      accountId,
      logAsExpense = false,
      category = 'Shared Expense',
      date,
      dueDate,
      note,
      participants,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Please provide a split bill title' });
    }

    const computed = computeSplitShares({
      totalAmount,
      splitMethod,
      participants,
      paidBy,
    });
    if (computed.error) {
      return res.status(400).json({ message: computed.error });
    }

    const parsedDate = date ? new Date(date) : new Date();
    if (isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: 'Invalid bill date' });
    }

    let parsedDueDate = null;
    if (dueDate) {
      parsedDueDate = new Date(dueDate);
      if (isNaN(parsedDueDate.getTime())) {
        return res.status(400).json({ message: 'Invalid due date' });
      }
    }

    let linkedAccount = null;
    if (accountId) {
      linkedAccount = await Account.findOne({ _id: accountId, user: req.user._id });
      if (!linkedAccount) {
        return res.status(404).json({ message: 'Selected account not found or access denied' });
      }
    }

    const numTotal = round2(totalAmount);

    // Optional: log upfront payment as an Expense transaction & deduct account balance
    if (logAsExpense && linkedAccount && String(paidBy).trim().toLowerCase() === 'me') {
      if (linkedAccount.accountType !== 'Credit Card' && linkedAccount.balance < numTotal) {
        return res.status(400).json({
          message: `Insufficient balance in "${linkedAccount.name}" to log upfront bill payment`,
        });
      }
      const fallbackCategory = await Category.findOne({
        $or: [{ user: req.user._id }, { user: null }],
        type: { $in: ['Expense', 'Both'] },
      });
      if (fallbackCategory) {
        linkedAccount.balance = round2(linkedAccount.balance - numTotal);
        await linkedAccount.save();
        await Transaction.create({
          user: req.user._id,
          account: linkedAccount._id,
          amount: numTotal,
          type: 'Expense',
          category: fallbackCategory._id,
          date: parsedDate,
          note: `[Split Bill] ${title.trim()}`,
          tags: ['split-bill'],
        });
      }
    }

    const billStatus = computeBillStatus(computed.participants, paidBy);

    const bill = await SplitBill.create({
      user: req.user._id,
      title: title.trim(),
      totalAmount: numTotal,
      currency: linkedAccount?.currency || req.user.preferredCurrency || 'BDT',
      splitMethod,
      paidBy: String(paidBy || 'Me').trim(),
      account: linkedAccount?._id || null,
      category: String(category || 'Shared Expense').trim(),
      date: parsedDate,
      dueDate: parsedDueDate,
      note: note ? note.trim() : '',
      participants: computed.participants,
      status: billStatus,
    });

    const populated = await SplitBill.findById(bill._id).populate(
      'account',
      'name accountType balance currency'
    );

    res.locals.auditLabel = bill.title;
    res.status(201).json({
      message: 'Split bill created successfully',
      splitBill: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update an existing split bill
// @route   PUT /api/split-bills/:id
// @access  Private
const updateSplitBill = async (req, res) => {
  try {
    const bill = await SplitBill.findOne({ _id: req.params.id, user: req.user._id });
    if (!bill) {
      return res.status(404).json({ message: 'Split bill record not found' });
    }

    const {
      title,
      totalAmount,
      splitMethod,
      paidBy,
      accountId,
      category,
      date,
      dueDate,
      note,
      participants,
    } = req.body;

    const nextTotal = totalAmount !== undefined ? totalAmount : bill.totalAmount;
    const nextMethod = splitMethod !== undefined ? splitMethod : bill.splitMethod;
    const nextPaidBy = paidBy !== undefined ? String(paidBy).trim() || 'Me' : bill.paidBy;
    const nextParticipantsInput = participants !== undefined ? participants : bill.participants;

    const computed = computeSplitShares({
      totalAmount: nextTotal,
      splitMethod: nextMethod,
      participants: nextParticipantsInput,
      paidBy: nextPaidBy,
      existingParticipants: bill.participants,
    });
    if (computed.error) {
      return res.status(400).json({ message: computed.error });
    }

    if (title !== undefined) {
      if (!title.trim()) {
        return res.status(400).json({ message: 'Bill title cannot be empty' });
      }
      bill.title = title.trim();
    }

    if (accountId !== undefined) {
      if (!accountId) {
        bill.account = null;
      } else {
        const acc = await Account.findOne({ _id: accountId, user: req.user._id });
        if (!acc) {
          return res.status(404).json({ message: 'Selected account not found' });
        }
        bill.account = acc._id;
        bill.currency = acc.currency || bill.currency;
      }
    }

    if (date !== undefined) {
      const parsedDate = new Date(date);
      if (isNaN(parsedDate.getTime())) {
        return res.status(400).json({ message: 'Invalid bill date' });
      }
      bill.date = parsedDate;
    }

    if (dueDate !== undefined) {
      if (!dueDate) {
        bill.dueDate = null;
      } else {
        const parsedDue = new Date(dueDate);
        if (isNaN(parsedDue.getTime())) {
          return res.status(400).json({ message: 'Invalid due date' });
        }
        bill.dueDate = parsedDue;
      }
    }

    if (category !== undefined) bill.category = String(category || 'Shared Expense').trim();
    if (note !== undefined) bill.note = note.trim();

    bill.totalAmount = round2(nextTotal);
    bill.splitMethod = nextMethod;
    bill.paidBy = nextPaidBy;
    bill.participants = computed.participants;
    bill.status = computeBillStatus(bill.participants, bill.paidBy);

    await bill.save();

    const populated = await SplitBill.findById(bill._id).populate(
      'account',
      'name accountType balance currency'
    );

    res.locals.auditLabel = bill.title;
    res.json({
      message: 'Split bill updated successfully',
      splitBill: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Record partial or full payment for a single participant
// @route   POST /api/split-bills/:id/participants/:participantId/pay
// @access  Private
const recordParticipantPayment = async (req, res) => {
  try {
    const bill = await SplitBill.findOne({ _id: req.params.id, user: req.user._id });
    if (!bill) {
      return res.status(404).json({ message: 'Split bill record not found' });
    }

    const participant = bill.participants.id
      ? bill.participants.id(req.params.participantId)
      : bill.participants.find((p) => String(p._id) === String(req.params.participantId));

    if (!participant) {
      return res.status(404).json({ message: 'Participant not found on this split bill' });
    }

    if (participant.status === 'Settled') {
      return res.status(400).json({ message: `${participant.name} is already settled` });
    }

    const payAmount = round2(req.body.amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than zero' });
    }

    const remaining = round2(Math.max(0, participant.shareAmount - participant.paidAmount));
    if (payAmount > remaining + 0.005) {
      return res.status(400).json({
        message: `Payment exceeds ${participant.name}'s pending balance of ${remaining}`,
      });
    }

    participant.paidAmount = Math.min(
      participant.shareAmount,
      round2(participant.paidAmount + payAmount)
    );
    participant.status = computeParticipantStatus(participant.shareAmount, participant.paidAmount);
    if (participant.status === 'Settled') {
      participant.settledAt = new Date();
    }

    bill.status = computeBillStatus(bill.participants, bill.paidBy);
    await bill.save();

    const populated = await SplitBill.findById(bill._id).populate(
      'account',
      'name accountType balance currency'
    );

    res.locals.auditLabel = bill.title;
    res.json({
      message:
        participant.status === 'Settled'
          ? `${participant.name}'s share is now settled!`
          : `Recorded payment of ${payAmount} for ${participant.name}`,
      splitBill: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark a single participant's remaining share as settled
// @route   PATCH /api/split-bills/:id/participants/:participantId/settle
// @access  Private
const settleParticipant = async (req, res) => {
  try {
    const bill = await SplitBill.findOne({ _id: req.params.id, user: req.user._id });
    if (!bill) {
      return res.status(404).json({ message: 'Split bill record not found' });
    }

    const participant = bill.participants.id
      ? bill.participants.id(req.params.participantId)
      : bill.participants.find((p) => String(p._id) === String(req.params.participantId));

    if (!participant) {
      return res.status(404).json({ message: 'Participant not found on this split bill' });
    }

    participant.paidAmount = participant.shareAmount;
    participant.status = 'Settled';
    participant.settledAt = new Date();
    bill.status = computeBillStatus(bill.participants, bill.paidBy);

    await bill.save();

    const populated = await SplitBill.findById(bill._id).populate(
      'account',
      'name accountType balance currency'
    );

    res.locals.auditLabel = bill.title;
    res.json({
      message: `${participant.name}'s share marked as settled`,
      splitBill: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark an entire split bill and all participants as settled
// @route   PATCH /api/split-bills/:id/settle
// @access  Private
const settleSplitBill = async (req, res) => {
  try {
    const bill = await SplitBill.findOne({ _id: req.params.id, user: req.user._id });
    if (!bill) {
      return res.status(404).json({ message: 'Split bill record not found' });
    }

    const now = new Date();
    bill.participants.forEach((p) => {
      p.paidAmount = p.shareAmount;
      p.status = 'Settled';
      if (!p.settledAt) p.settledAt = now;
    });
    bill.status = 'Settled';

    await bill.save();

    const populated = await SplitBill.findById(bill._id).populate(
      'account',
      'name accountType balance currency'
    );

    res.locals.auditLabel = bill.title;
    res.json({
      message: `"${bill.title}" marked as completely settled`,
      splitBill: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a split bill record
// @route   DELETE /api/split-bills/:id
// @access  Private
const deleteSplitBill = async (req, res) => {
  try {
    const bill = await SplitBill.findOne({ _id: req.params.id, user: req.user._id });
    if (!bill) {
      return res.status(404).json({ message: 'Split bill record not found' });
    }

    res.locals.auditLabel = bill.title;
    await bill.deleteOne();

    res.json({
      message: 'Split bill deleted successfully',
      id: req.params.id,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  computeParticipantStatus,
  computeBillStatus,
  computeSplitShares,
  calculateSplitSummary,
  getSplitBills,
  getSplitBillById,
  createSplitBill,
  updateSplitBill,
  recordParticipantPayment,
  settleParticipant,
  settleSplitBill,
  deleteSplitBill,
};
