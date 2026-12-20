import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Plus,
  Trash2,
  Edit3,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Search,
  X,
  Check,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  Receipt,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrivacy } from '../context/PrivacyContext';
import {
  getSplitBills,
  createSplitBill,
  updateSplitBill,
  recordParticipantPayment,
  settleParticipant,
  settleSplitBill,
  deleteSplitBill,
} from '../api/splitBillApi';
import { getAccounts } from '../api/accountApi';

const CATEGORIES = [
  'Shared Expense',
  'Food & Dining',
  'Travel & Trips',
  'Rent & Utilities',
  'Entertainment',
  'Groceries',
  'Other',
];

const STATUS_BADGE = {
  Settled:
    'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60',
  Partial:
    'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60',
  Pending:
    'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/60',
};

export default function SplitBills() {
  const { user } = useAuth();
  const { formatMoney } = usePrivacy();
  const preferredCurrency = user?.preferredCurrency || 'BDT';

  const [splitBills, setSplitBills] = useState([]);
  const [summary, setSummary] = useState({
    totalBills: 0,
    openBillsCount: 0,
    settledBillsCount: 0,
    totalSharedVolume: 0,
    totalOwedToUser: 0,
    totalUserOwes: 0,
    netSplitBalance: 0,
    participantBalances: [],
  });
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState({ type: '', message: '' });

  // Filters
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterPaidBy, setFilterPaidBy] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Create / Edit Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBill, setEditingBill] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const defaultParticipants = () => [
    { name: 'Me', contactInfo: '', isOwner: true, shareAmount: '', percentage: '50' },
    { name: '', contactInfo: '', isOwner: false, shareAmount: '', percentage: '50' },
  ];

  const initialForm = {
    title: '',
    totalAmount: '',
    splitMethod: 'Equal',
    paidBy: 'Me',
    accountId: '',
    logAsExpense: false,
    category: 'Shared Expense',
    date: new Date().toISOString().split('T')[0],
    dueDate: '',
    note: '',
    participants: defaultParticipants(),
  };
  const [formData, setFormData] = useState(initialForm);

  // Payment Modal (for a single participant)
  const [payingTarget, setPayingTarget] = useState(null); // { bill, participant }
  const [payAmount, setPayAmount] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);

  // Delete Modal
  const [deletingBill, setDeletingBill] = useState(null);

  useEffect(() => {
    getAccounts()
      .then((res) => setAccounts(res.accounts || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchBills();
  }, [filterStatus, filterPaidBy, searchTerm]);

  const fetchBills = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filterStatus !== 'ALL') params.status = filterStatus;
      if (filterPaidBy !== 'ALL') params.paidBy = filterPaidBy;
      if (searchTerm.trim()) params.search = searchTerm.trim();

      const data = await getSplitBills(params);
      setSplitBills(data.splitBills || []);
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to fetch split bills.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingBill(null);
    setFormData({
      ...initialForm,
      accountId: accounts.length > 0 ? accounts[0]._id : '',
      participants: defaultParticipants(),
    });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (bill) => {
    setEditingBill(bill);
    setFormData({
      title: bill.title || '',
      totalAmount: bill.totalAmount || '',
      splitMethod: bill.splitMethod || 'Equal',
      paidBy: bill.paidBy || 'Me',
      accountId: bill.account?._id || bill.account || '',
      logAsExpense: false,
      category: bill.category || 'Shared Expense',
      date: bill.date ? new Date(bill.date).toISOString().split('T')[0] : initialForm.date,
      dueDate: bill.dueDate ? new Date(bill.dueDate).toISOString().split('T')[0] : '',
      note: bill.note || '',
      participants: (bill.participants || []).map((p) => ({
        name: p.name,
        contactInfo: p.contactInfo || '',
        isOwner: Boolean(p.isOwner),
        shareAmount: p.shareAmount ?? '',
        percentage: p.percentage ?? '',
        paidAmount: p.paidAmount ?? 0,
      })),
    });
    setIsFormOpen(true);
  };

  const addParticipantRow = () => {
    setFormData((prev) => ({
      ...prev,
      participants: [
        ...prev.participants,
        { name: '', contactInfo: '', isOwner: false, shareAmount: '', percentage: '' },
      ],
    }));
  };

  const removeParticipantRow = (index) => {
    setFormData((prev) => {
      if (prev.participants.length <= 1) return prev;
      const updated = prev.participants.filter((_, idx) => idx !== index);
      return { ...prev, participants: updated };
    });
  };

  const updateParticipantField = (index, field, value) => {
    setFormData((prev) => {
      const updated = prev.participants.map((p, idx) =>
        idx === index ? { ...p, [field]: value } : p
      );
      return { ...prev, participants: updated };
    });
  };

  const splitEvenlyIntoPercentages = () => {
    const count = formData.participants.length;
    if (!count) return;
    const base = Math.floor((100 / count) * 100) / 100;
    const last = Number((100 - base * (count - 1)).toFixed(2));
    setFormData((prev) => ({
      ...prev,
      participants: prev.participants.map((p, idx) => ({
        ...p,
        percentage: idx === count - 1 ? last : base,
      })),
    }));
  };

  const splitEvenlyIntoExact = () => {
    const total = Number(formData.totalAmount) || 0;
    const count = formData.participants.length;
    if (!count || total <= 0) return;
    const base = Math.floor((total / count) * 100) / 100;
    const last = Number((total - base * (count - 1)).toFixed(2));
    setFormData((prev) => ({
      ...prev,
      participants: prev.participants.map((p, idx) => ({
        ...p,
        shareAmount: idx === count - 1 ? last : base,
      })),
    }));
  };

  // Live allocation checker inside modal
  const totalNum = Number(formData.totalAmount) || 0;
  const participantCount = formData.participants.length;
  const equalPreview =
    totalNum > 0 && participantCount > 0 ? (totalNum / participantCount).toFixed(2) : '0.00';
  const exactSum = formData.participants.reduce(
    (sum, p) => sum + (Number(p.shareAmount) || 0),
    0
  );
  const pctSum = formData.participants.reduce(
    (sum, p) => sum + (Number(p.percentage) || 0),
    0
  );

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setNotification({ type: 'error', message: 'Please enter a split bill title.' });
      return;
    }
    if (totalNum <= 0) {
      setNotification({ type: 'error', message: 'Total amount must be greater than zero.' });
      return;
    }
    if (formData.participants.some((p) => !p.name.trim())) {
      setNotification({ type: 'error', message: 'Every participant needs a name.' });
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        title: formData.title.trim(),
        totalAmount: totalNum,
        splitMethod: formData.splitMethod,
        paidBy: formData.paidBy,
        accountId: formData.accountId || null,
        category: formData.category,
        date: formData.date,
        dueDate: formData.dueDate || null,
        note: formData.note.trim(),
        participants: formData.participants.map((p) => ({
          name: p.name.trim(),
          contactInfo: (p.contactInfo || '').trim(),
          isOwner: Boolean(p.isOwner),
          shareAmount: Number(p.shareAmount) || 0,
          percentage: Number(p.percentage) || 0,
          paidAmount: p.paidAmount || 0,
        })),
      };

      if (editingBill) {
        await updateSplitBill(editingBill._id, payload);
        setNotification({
          type: 'success',
          message: `Split bill "${formData.title.trim()}" updated!`,
        });
      } else {
        payload.logAsExpense = Boolean(
          formData.logAsExpense && formData.accountId && formData.paidBy === 'Me'
        );
        await createSplitBill(payload);
        setNotification({
          type: 'success',
          message: `Split bill "${formData.title.trim()}" created!`,
        });
      }

      setIsFormOpen(false);
      setEditingBill(null);
      fetchBills();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to save split bill.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenParticipantPay = (bill, participant) => {
    const remaining = Math.max(
      0,
      Number((participant.shareAmount - (participant.paidAmount || 0)).toFixed(2))
    );
    setPayingTarget({ bill, participant });
    setPayAmount(remaining);
  };

  const handleParticipantPaySubmit = async (e) => {
    e.preventDefault();
    if (!payingTarget) return;
    const amt = Number(payAmount);
    if (isNaN(amt) || amt <= 0) {
      setNotification({ type: 'error', message: 'Payment amount must be greater than zero.' });
      return;
    }

    try {
      setSubmittingPay(true);
      const res = await recordParticipantPayment(
        payingTarget.bill._id,
        payingTarget.participant._id,
        amt
      );
      setNotification({ type: 'success', message: res.message || 'Payment recorded!' });
      setPayingTarget(null);
      fetchBills();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to record payment.',
      });
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleSettleParticipant = async (billId, participantId) => {
    try {
      const res = await settleParticipant(billId, participantId);
      setNotification({ type: 'success', message: res.message || 'Participant settled!' });
      fetchBills();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to settle participant.',
      });
    }
  };

  const handleSettleEntireBill = async (billId) => {
    try {
      const res = await settleSplitBill(billId);
      setNotification({ type: 'success', message: res.message || 'Split bill settled!' });
      fetchBills();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to settle split bill.',
      });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingBill) return;
    try {
      await deleteSplitBill(deletingBill._id);
      setNotification({
        type: 'success',
        message: `Deleted split bill "${deletingBill.title}".`,
      });
      setDeletingBill(null);
      fetchBills();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to delete split bill.',
      });
    }
  };

  const payerChoices = [
    'Me',
    ...formData.participants
      .filter((p) => !p.isOwner && p.name.trim())
      .map((p) => p.name.trim()),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Toast Notification */}
      {notification.message && (
        <div
          className={`flex items-center justify-between p-4 rounded-2xl border text-sm font-medium shadow-lg backdrop-blur-md transition-all ${
            notification.type === 'error'
              ? 'bg-rose-50/90 dark:bg-rose-950/80 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-50/90 dark:bg-emerald-950/80 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.type === 'error' ? (
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-500" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-500" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification({ type: '', message: '' })}
            className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-6">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-500 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Split Bills &amp; Shared Expenses
              </h1>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60">
                Feature R18
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Divide group bills equally, by exact amounts, or by percentage and track individual pending balances
            </p>
          </div>
        </div>

        <button
          onClick={handleOpenCreate}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-indigo-500/25 transition-all transform active:scale-95 w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>New Split Bill</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Owed to You
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {formatMoney(summary.totalOwedToUser, preferredCurrency)}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Pending shares from friends on bills you paid
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              You Owe Others
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-500 flex items-center justify-center">
              <ArrowDownRight className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-black text-rose-600 dark:text-rose-400">
            {formatMoney(summary.totalUserOwes, preferredCurrency)}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Your unpaid shares on group bills
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Net Split Balance
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-500 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div
            className={`mt-3 text-2xl font-black ${
              summary.netSplitBalance >= 0
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {summary.netSplitBalance >= 0 ? '+' : ''}
            {formatMoney(summary.netSplitBalance, preferredCurrency)}
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            {summary.netSplitBalance >= 0 ? 'Overall net receivable' : 'Overall net payable'}
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Shared Bills
            </span>
            <div className="w-8 h-8 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 text-cyan-500 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white">
              {summary.openBillsCount}
            </span>
            <span className="text-xs text-slate-400">
              open ({summary.settledBillsCount} settled)
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Total volume: {formatMoney(summary.totalSharedVolume, preferredCurrency)}
          </p>
        </div>
      </div>

      {/* Friend-by-Friend Net Balances */}
      {summary.participantBalances && summary.participantBalances.length > 0 && (
        <div className="bg-white dark:bg-slate-900/90 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pending Balances by Participant
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {summary.participantBalances.map((person) => (
              <button
                key={person.name}
                type="button"
                onClick={() => setSearchTerm(person.name)}
                className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 hover:border-indigo-400 transition-all text-xs"
              >
                <span className="font-bold text-slate-800 dark:text-slate-100">{person.name}</span>
                <span
                  className={`font-black ${
                    person.net >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {person.net >= 0
                    ? `owes you ${formatMoney(person.net, preferredCurrency)}`
                    : `you owe ${formatMoney(Math.abs(person.net), preferredCurrency)}`}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900/90 p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col lg:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {['ALL', 'Pending', 'Partial', 'Settled'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  filterStatus === s
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {s === 'ALL' ? 'All Status' : s}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {[
              { key: 'ALL', label: 'Paid by Anyone' },
              { key: 'Me', label: 'Paid by Me' },
              { key: 'Others', label: 'Paid by Others' },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setFilterPaidBy(p.key)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  filterPaidBy === p.key
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search title, category, participant..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Split Bills List */}
      {loading ? (
        <div className="bg-white dark:bg-slate-900/90 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-12 flex flex-col items-center justify-center space-y-3">
          <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
          <p className="text-xs font-semibold text-slate-400">Loading split bills...</p>
        </div>
      ) : splitBills.length === 0 ? (
        <div className="bg-white dark:bg-slate-900/90 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-16 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-3xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 flex items-center justify-center mb-4">
            <Users className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            No split bills found
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mt-1">
            Split shared group dinners, trips, or rent bills among friends and track who has paid back.
          </p>
          <button
            onClick={handleOpenCreate}
            className="mt-5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-500/20"
          >
            + Create First Split Bill
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {splitBills.map((bill) => {
            const currency = bill.currency || bill.account?.currency || preferredCurrency;
            const totalSettled = (bill.participants || []).reduce(
              (acc, p) => acc + (Number(p.paidAmount) || 0),
              0
            );
            const progressPct =
              bill.totalAmount > 0
                ? Math.min(100, Math.round((totalSettled / bill.totalAmount) * 100))
                : 0;

            return (
              <div
                key={bill._id}
                className="bg-white dark:bg-slate-900/90 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                        {bill.title}
                      </h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          STATUS_BADGE[bill.status] || STATUS_BADGE.Pending
                        }`}
                      >
                        {bill.status}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {bill.splitMethod}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-indigo-500" />
                        {bill.date ? new Date(bill.date).toLocaleDateString() : '—'}
                      </span>
                      <span>·</span>
                      <span>{bill.category || 'Shared Expense'}</span>
                      <span>·</span>
                      <span>
                        Paid by{' '}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {bill.paidBy || 'Me'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-lg font-black text-slate-900 dark:text-white">
                      {formatMoney(bill.totalAmount, currency)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {progressPct}% settled
                    </div>
                  </div>
                </div>

                {bill.note && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 px-3 py-2 rounded-xl">
                    {bill.note}
                  </p>
                )}

                {/* Progress Bar */}
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      bill.status === 'Settled' ? 'bg-emerald-500' : 'bg-indigo-500'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {/* Participants List */}
                <div className="space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Participants ({bill.participants?.length || 0})
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden">
                    {(bill.participants || []).map((p) => {
                      const pending = Math.max(
                        0,
                        Number(((p.shareAmount || 0) - (p.paidAmount || 0)).toFixed(2))
                      );
                      return (
                        <div
                          key={p._id || p.name}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-slate-50/40 dark:bg-slate-800/20 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                                {p.name}
                              </span>
                              {p.isOwner && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                                  YOU
                                </span>
                              )}
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                  STATUS_BADGE[p.status] || STATUS_BADGE.Pending
                                }`}
                              >
                                {p.status}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              Share: {formatMoney(p.shareAmount, currency)} ({p.percentage || 0}%)
                              {p.status !== 'Settled' && (
                                <>
                                  {' · '}
                                  <span className="text-rose-500 font-semibold">
                                    Pending: {formatMoney(pending, currency)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {p.status !== 'Settled' && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleOpenParticipantPay(bill, p)}
                                className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 text-[11px] font-bold border border-indigo-200/60 dark:border-indigo-800/60"
                              >
                                Pay
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSettleParticipant(bill._id, p._id)}
                                title="Mark participant settled"
                                className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  <div>
                    {bill.status !== 'Settled' && (
                      <button
                        type="button"
                        onClick={() => handleSettleEntireBill(bill._id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 text-xs font-bold border border-emerald-200/60 dark:border-emerald-800/60 transition-all"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Settle All
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(bill)}
                      title="Edit Split Bill"
                      className="p-2 rounded-xl text-slate-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBill(bill)}
                      title="Delete Split Bill"
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Split Bill Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl p-6 shadow-2xl space-y-5 overflow-y-auto max-h-[92vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-500 flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingBill ? 'Edit Split Bill' : 'Create Split Bill'}
                </h3>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Bill Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Team Dinner, Trip Hotel"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Total Bill Amount ({preferredCurrency}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={formData.totalAmount}
                    onChange={(e) => setFormData({ ...formData, totalAmount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Split Method & Paid By */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Split Method
                  </label>
                  <select
                    value={formData.splitMethod}
                    onChange={(e) => setFormData({ ...formData, splitMethod: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="Equal">Equal Split</option>
                    <option value="Exact">Exact Amounts</option>
                    <option value="Percentage">By Percentage (%)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Paid By
                  </label>
                  <select
                    value={formData.paidBy}
                    onChange={(e) => setFormData({ ...formData, paidBy: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {payerChoices.map((choice) => (
                      <option key={choice} value={choice}>
                        {choice}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Participants Builder */}
              <div className="space-y-2.5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Participants ({participantCount})
                    </span>
                    <p className="text-[10px] text-slate-400">
                      {formData.splitMethod === 'Equal' &&
                        `Each pays ~${formatMoney(equalPreview, preferredCurrency)}`}
                      {formData.splitMethod === 'Exact' &&
                        `Allocated ${formatMoney(exactSum, preferredCurrency)} / ${formatMoney(
                          totalNum,
                          preferredCurrency
                        )}`}
                      {formData.splitMethod === 'Percentage' &&
                        `Allocated ${pctSum.toFixed(1)}% / 100%`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {formData.splitMethod === 'Exact' && totalNum > 0 && (
                      <button
                        type="button"
                        onClick={splitEvenlyIntoExact}
                        className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Auto-fill Equal
                      </button>
                    )}
                    {formData.splitMethod === 'Percentage' && (
                      <button
                        type="button"
                        onClick={splitEvenlyIntoPercentages}
                        className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Split % Evenly
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={addParticipantRow}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-500"
                    >
                      <UserPlus className="w-3 h-3" />
                      Add Person
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {formData.participants.map((p, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-5">
                        <input
                          type="text"
                          required
                          placeholder={p.isOwner ? 'Me' : 'Friend name'}
                          value={p.name}
                          onChange={(e) => updateParticipantField(idx, 'name', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="col-span-3">
                        <input
                          type="text"
                          placeholder="Contact (opt)"
                          value={p.contactInfo}
                          onChange={(e) =>
                            updateParticipantField(idx, 'contactInfo', e.target.value)
                          }
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
                        />
                      </div>

                      <div className="col-span-3">
                        {formData.splitMethod === 'Equal' ? (
                          <div className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 text-right">
                            {formatMoney(equalPreview, preferredCurrency)}
                          </div>
                        ) : formData.splitMethod === 'Exact' ? (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Share"
                            value={p.shareAmount}
                            onChange={(e) =>
                              updateParticipantField(idx, 'shareAmount', e.target.value)
                            }
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white text-right"
                          />
                        ) : (
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            placeholder="%"
                            value={p.percentage}
                            onChange={(e) =>
                              updateParticipantField(idx, 'percentage', e.target.value)
                            }
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white text-right"
                          />
                        )}
                      </div>

                      <div className="col-span-1 flex justify-end">
                        {formData.participants.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeParticipantRow(idx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dates & Optional Account */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Due Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Account (Optional)
                  </label>
                  <select
                    value={formData.accountId}
                    onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="">No account</option>
                    {accounts.map((acc) => (
                      <option key={acc._id} value={acc._id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!editingBill && formData.accountId && formData.paidBy === 'Me' && (
                <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 cursor-pointer text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Deduct full bill total from selected account &amp; log Expense transaction
                  </span>
                  <input
                    type="checkbox"
                    checked={formData.logAsExpense}
                    onChange={(e) => setFormData({ ...formData, logAsExpense: e.target.checked })}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                </label>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Note (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Receipt reference, restaurant or trip notes..."
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-lg shadow-indigo-500/25 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingBill ? 'Update Split Bill' : 'Create Split Bill'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Participant Payment Modal */}
      {payingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Record Payment — {payingTarget.participant.name}
              </h3>
              <button
                onClick={() => setPayingTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-xs flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">
                Pending on <strong className="text-slate-800 dark:text-white">{payingTarget.bill.title}</strong>
              </span>
              <span className="font-black text-indigo-600 dark:text-indigo-400">
                {formatMoney(
                  Math.max(
                    0,
                    payingTarget.participant.shareAmount - (payingTarget.participant.paidAmount || 0)
                  ),
                  payingTarget.bill.currency || preferredCurrency
                )}
              </span>
            </div>

            <form onSubmit={handleParticipantPaySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Amount Received / Paid *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={Math.max(
                    0.01,
                    Number(
                      (
                        payingTarget.participant.shareAmount -
                        (payingTarget.participant.paidAmount || 0)
                      ).toFixed(2)
                    )
                  )}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPayingTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPay}
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-lg shadow-indigo-500/25 disabled:opacity-50"
                >
                  {submittingPay ? 'Saving...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Delete Split Bill?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Are you sure you want to delete{' '}
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  &ldquo;{deletingBill.title}&rdquo;
                </span>
                ?
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingBill(null)}
                className="flex-1 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="flex-1 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl shadow-lg shadow-rose-500/20"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
