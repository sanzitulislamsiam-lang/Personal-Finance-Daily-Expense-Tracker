import React, { useState, useEffect } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Trash2,
  Edit3,
  Calendar,
  CreditCard,
  AlertCircle,
  CheckCircle2,
  Search,
  X,
  History,
  Check,
  Phone,
  RefreshCw,
  Clock,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrivacy } from '../context/PrivacyContext';
import {
  getDebts,
  createDebt,
  updateDebt,
  recordDebtPayment,
  settleDebt,
  deleteDebt,
} from '../api/debtApi';
import { getAccounts } from '../api/accountApi';

export const getDueBadge = (dueDate, status) => {
  if (status === 'Settled') {
    return {
      text: 'Settled',
      className: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/60 dark:border-emerald-800/60',
    };
  }
  if (!dueDate) {
    return {
      text: 'No due date',
      className: 'text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800',
    };
  }

  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    return {
      text: `Overdue by ${overdueDays} ${overdueDays === 1 ? 'day' : 'days'}`,
      className: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200/60 dark:border-rose-800/60',
    };
  }
  if (diffDays === 0) {
    return {
      text: 'Due Today',
      className: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border border-amber-200/60 dark:border-amber-800/60',
    };
  }
  if (diffDays <= 3) {
    return {
      text: `Due in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}`,
      className: 'text-amber-600 dark:text-amber-400 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/50 dark:border-amber-800/40',
    };
  }
  return {
    text: `Due in ${diffDays} days`,
    className: 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800',
  };
};

export default function Debts() {
  const { user } = useAuth();
  const { formatMoney } = usePrivacy();
  const preferredCurrency = user?.preferredCurrency || 'BDT';

  const [debts, setDebts] = useState([]);
  const [summary, setSummary] = useState({
    totalRecords: 0,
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
  });
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState({ type: '', message: '' });

  // Filters
  const [filterType, setFilterType] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Create / Edit Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const initialForm = {
    type: 'Lent',
    personName: '',
    contactInfo: '',
    amount: '',
    accountId: '',
    updateAccountBalance: false,
    date: new Date().toISOString().split('T')[0],
    dueDate: '',
    note: '',
  };
  const [formData, setFormData] = useState(initialForm);

  // Payment Modal
  const [payingDebt, setPayingDebt] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    accountId: '',
    updateAccountBalance: false,
    date: new Date().toISOString().split('T')[0],
    note: '',
  });
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // History & Delete Modals
  const [viewingHistory, setViewingHistory] = useState(null);
  const [deletingDebt, setDeletingDebt] = useState(null);
  const [settlingId, setSettlingId] = useState(null);

  useEffect(() => {
    loadAccounts();
  }, []);

  useEffect(() => {
    fetchDebtsData();
  }, [filterType, filterStatus, overdueOnly, searchTerm]);

  const loadAccounts = async () => {
    try {
      const res = await getAccounts();
      setAccounts(res.accounts || []);
    } catch (err) {
      console.error('Failed to load accounts for debts:', err);
    }
  };

  const fetchDebtsData = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filterType !== 'ALL') params.type = filterType;
      if (filterStatus !== 'ALL') params.status = filterStatus;
      if (overdueOnly) params.overdueOnly = 'true';
      if (searchTerm.trim()) params.search = searchTerm.trim();

      const data = await getDebts(params);
      setDebts(data.debts || []);
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to fetch lend & borrow records.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingDebt(null);
    setFormData({
      ...initialForm,
      accountId: accounts.length > 0 ? accounts[0]._id : '',
    });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (debt) => {
    setEditingDebt(debt);
    setFormData({
      type: debt.type,
      personName: debt.personName || '',
      contactInfo: debt.contactInfo || '',
      amount: debt.amount,
      accountId: debt.account?._id || debt.account || '',
      updateAccountBalance: false,
      date: debt.date ? new Date(debt.date).toISOString().split('T')[0] : initialForm.date,
      dueDate: debt.dueDate ? new Date(debt.dueDate).toISOString().split('T')[0] : '',
      note: debt.note || '',
    });
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.personName.trim()) {
      setNotification({ type: 'error', message: 'Please enter the person or institution name.' });
      return;
    }
    const numAmount = Number(formData.amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setNotification({ type: 'error', message: 'Amount must be greater than zero.' });
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        type: formData.type,
        personName: formData.personName.trim(),
        contactInfo: formData.contactInfo.trim(),
        amount: numAmount,
        accountId: formData.accountId || null,
        date: formData.date,
        dueDate: formData.dueDate || null,
        note: formData.note.trim(),
      };

      if (editingDebt) {
        await updateDebt(editingDebt._id, payload);
        setNotification({
          type: 'success',
          message: `Record for "${formData.personName.trim()}" updated successfully!`,
        });
      } else {
        payload.updateAccountBalance = Boolean(formData.updateAccountBalance && formData.accountId);
        await createDebt(payload);
        setNotification({
          type: 'success',
          message: `${formData.type === 'Lent' ? 'Money lent' : 'Borrowed debt'} record added successfully!`,
        });
      }

      setIsFormOpen(false);
      setEditingDebt(null);
      await Promise.all([fetchDebtsData(), loadAccounts()]);
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to save lend/borrow record.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenPayment = (debt) => {
    const remaining = Math.max(0, Number((debt.amount - (debt.paidAmount || 0)).toFixed(2)));
    setPayingDebt(debt);
    setPaymentForm({
      amount: remaining,
      accountId: debt.account?._id || accounts[0]?._id || '',
      updateAccountBalance: false,
      date: new Date().toISOString().split('T')[0],
      note: '',
    });
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    if (!payingDebt) return;

    const payAmount = Number(paymentForm.amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      setNotification({ type: 'error', message: 'Payment amount must be greater than zero.' });
      return;
    }

    try {
      setSubmittingPayment(true);
      const res = await recordDebtPayment(payingDebt._id, {
        amount: payAmount,
        date: paymentForm.date,
        accountId: paymentForm.accountId || null,
        updateAccountBalance: Boolean(paymentForm.updateAccountBalance && paymentForm.accountId),
        note: paymentForm.note.trim(),
      });

      setNotification({
        type: 'success',
        message: res.message || 'Repayment recorded successfully!',
      });
      setPayingDebt(null);
      await Promise.all([fetchDebtsData(), loadAccounts()]);
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to record repayment.',
      });
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleQuickSettle = async (debt) => {
    try {
      setSettlingId(debt._id);
      const res = await settleDebt(debt._id, {});
      setNotification({
        type: 'success',
        message: res.message || `"${debt.personName}" marked as settled.`,
      });
      fetchDebtsData();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to settle record.',
      });
    } finally {
      setSettlingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingDebt) return;
    try {
      await deleteDebt(deletingDebt._id);
      setNotification({
        type: 'success',
        message: `Record for "${deletingDebt.personName}" deleted.`,
      });
      setDeletingDebt(null);
      fetchDebtsData();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to delete record.',
      });
    }
  };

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
            className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-6">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-teal-600 via-emerald-500 to-cyan-500 text-white flex items-center justify-center shadow-lg shadow-teal-500/25">
            <ArrowLeftRight className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Lend &amp; Borrow Tracker
              </h1>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border border-teal-200/60 dark:border-teal-800/60">
                Feature R13
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Track money lent to friends, borrowed debts, installment repayments, and due dates
            </p>
          </div>
        </div>

        <button
          onClick={handleOpenCreate}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-teal-500/25 transition-all transform active:scale-95 w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>Add Lend / Borrow</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Receivable (Lent Out)
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {formatMoney(summary.totalLentOutstanding, preferredCurrency)}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Recovered: {formatMoney(summary.totalLentRecovered, preferredCurrency)} of{' '}
            {formatMoney(summary.totalLent, preferredCurrency)}
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Payable (Borrowed)
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-500 flex items-center justify-center">
              <ArrowDownRight className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-rose-600 dark:text-rose-400">
              {formatMoney(summary.totalBorrowedOutstanding, preferredCurrency)}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Repaid: {formatMoney(summary.totalBorrowedRepaid, preferredCurrency)} of{' '}
            {formatMoney(summary.totalBorrowed, preferredCurrency)}
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Net Debt Position
            </span>
            <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-500 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span
              className={`text-2xl font-black ${
                summary.netPosition >= 0
                  ? 'text-teal-600 dark:text-teal-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {summary.netPosition >= 0 ? '+' : ''}
              {formatMoney(summary.netPosition, preferredCurrency)}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            {summary.netPosition >= 0 ? 'Net owed to you' : 'Net you owe others'}
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Open &amp; Overdue
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-500 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white">
              {summary.pendingCount + summary.partialCount}
            </span>
            <span className="text-xs text-slate-400">
              open ({summary.settledCount} settled)
            </span>
          </div>
          <p
            className={`text-[10px] mt-1 font-semibold ${
              summary.overdueCount > 0 ? 'text-rose-500' : 'text-slate-400'
            }`}
          >
            {summary.overdueCount > 0
              ? `${summary.overdueCount} record(s) overdue`
              : 'All open due dates on track'}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white dark:bg-slate-900/90 p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col lg:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {['ALL', 'Lent', 'Borrowed'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  filterType === t
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t === 'ALL' ? 'All Types' : t}
              </button>
            ))}
          </div>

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

          <button
            type="button"
            onClick={() => setOverdueOnly((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              overdueOnly
                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-300 dark:border-rose-800'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            Overdue Only
          </button>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search person, contact, note..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-teal-500 transition-colors"
          />
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-white dark:bg-slate-900/90 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 space-y-3">
            <RefreshCw className="w-8 h-8 text-teal-500 animate-spin" />
            <p className="text-xs font-semibold text-slate-400">Loading lend &amp; borrow records...</p>
          </div>
        ) : debts.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-16 text-center">
            <div className="w-16 h-16 rounded-3xl bg-teal-50 dark:bg-teal-950/40 text-teal-500 flex items-center justify-center mb-4">
              <ArrowLeftRight className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              No lend or borrow records found
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mt-1">
              Keep track of money you lent to friends or loans borrowed from others along with partial repayments.
            </p>
            <button
              onClick={handleOpenCreate}
              className="mt-5 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition-all shadow-md shadow-teal-500/20"
            >
              + Add First Record
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800/80 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 bg-slate-50/50 dark:bg-slate-800/30">
                  <th className="px-6 py-4">Person / Source</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Repayment Progress</th>
                  <th className="px-6 py-4">Dates &amp; Due Status</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {debts.map((debt) => {
                  const isLent = debt.type === 'Lent';
                  const paid = Number(debt.paidAmount) || 0;
                  const total = Number(debt.amount) || 0;
                  const remaining = Math.max(0, Number((total - paid).toFixed(2)));
                  const percent = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
                  const dueBadge = getDueBadge(debt.dueDate, debt.status);
                  const rowCurrency = debt.account?.currency || preferredCurrency;

                  return (
                    <tr
                      key={debt._id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      {/* Person / Source */}
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-900 dark:text-white text-sm">
                          {debt.personName}
                        </div>
                        {debt.contactInfo && (
                          <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
                            <Phone className="w-3 h-3" />
                            <span>{debt.contactInfo}</span>
                          </div>
                        )}
                        {debt.account && (
                          <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-0.5">
                            <CreditCard className="w-3 h-3" />
                            <span>{debt.account.name}</span>
                          </div>
                        )}
                        {debt.note && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-xs truncate">
                            {debt.note}
                          </p>
                        )}
                      </td>

                      {/* Type */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                            isLent
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60'
                              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/60'
                          }`}
                        >
                          {isLent ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          {isLent ? 'Lent' : 'Borrowed'}
                        </span>
                      </td>

                      {/* Amount & Progress */}
                      <td className="px-6 py-4 min-w-[200px]">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-black text-sm text-slate-900 dark:text-white">
                            {formatMoney(remaining, rowCurrency)}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            of {formatMoney(total, rowCurrency)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              debt.status === 'Settled'
                                ? 'bg-emerald-500'
                                : isLent
                                ? 'bg-teal-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1">
                          {percent}% {isLent ? 'received' : 'repaid'} ({formatMoney(paid, rowCurrency)})
                        </div>
                      </td>

                      {/* Dates */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-teal-500" />
                          <span>
                            {debt.date
                              ? new Date(debt.date).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })
                              : '—'}
                          </span>
                        </div>
                        {debt.dueDate && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Due:{' '}
                            {new Date(debt.dueDate).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </div>
                        )}
                        <span
                          className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${dueBadge.className}`}
                        >
                          {dueBadge.text}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            debt.status === 'Settled'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60'
                              : debt.status === 'Partial'
                              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {debt.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {debt.status !== 'Settled' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenPayment(debt)}
                                title="Record partial or full payment"
                                className="px-2.5 py-1 rounded-lg text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/40 border border-teal-200/60 dark:border-teal-800/60 font-bold text-[11px] transition-all"
                              >
                                Pay
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickSettle(debt)}
                                disabled={settlingId === debt._id}
                                title="Mark as Settled"
                                className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors disabled:opacity-50"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          {debt.payments && debt.payments.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setViewingHistory(debt)}
                              title="View repayment history"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <History className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleOpenEdit(debt)}
                            title="Edit Record"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingDebt(debt)}
                            title="Delete Record"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Debt Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-5 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-500 flex items-center justify-center">
                  <ArrowLeftRight className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingDebt ? 'Edit Lend / Borrow Record' : 'New Lend / Borrow Record'}
                </h3>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              {/* Type Toggle */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Record Type
                </label>
                <div className="grid grid-cols-2 gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, type: 'Lent' })}
                    className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      formData.type === 'Lent'
                        ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>Money Lent (Owed to me)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, type: 'Borrowed' })}
                    className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      formData.type === 'Borrowed'
                        ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <ArrowDownRight className="w-3.5 h-3.5" />
                    <span>Borrowed (I owe)</span>
                  </button>
                </div>
              </div>

              {/* Person & Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Person / Source Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Rahim, BRAC Loan"
                    value={formData.personName}
                    onChange={(e) => setFormData({ ...formData, personName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Contact Info (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Phone or email"
                    value={formData.contactInfo}
                    onChange={(e) => setFormData({ ...formData, contactInfo: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              {/* Amount & Account */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Amount ({preferredCurrency}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Linked Account (Optional)
                  </label>
                  <select
                    value={formData.accountId}
                    onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
                  >
                    <option value="">No account linked</option>
                    {accounts.map((acc) => (
                      <option key={acc._id} value={acc._id}>
                        {acc.name} ({formatMoney(acc.balance, acc.currency)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!editingDebt && formData.accountId && (
                <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 cursor-pointer">
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Adjust Account Balance Now
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {formData.type === 'Lent'
                        ? 'Deduct lent amount from selected account'
                        : 'Credit borrowed amount into selected account'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={formData.updateAccountBalance}
                    onChange={(e) =>
                      setFormData({ ...formData, updateAccountBalance: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
                  />
                </label>
              )}

              {/* Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Repayment Due Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              {/* Note */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Note
                </label>
                <textarea
                  rows={2}
                  placeholder="Reason or repayment agreement details..."
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-500 rounded-xl shadow-lg shadow-teal-500/25 transition-all disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingDebt ? 'Update Record' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {payingDebt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Record {payingDebt.type === 'Lent' ? 'Repayment Received' : 'Debt Payment'}
              </h3>
              <button
                onClick={() => setPayingDebt(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-xs flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">
                Remaining for <strong className="text-slate-800 dark:text-white">{payingDebt.personName}</strong>
              </span>
              <span className="font-black text-teal-600 dark:text-teal-400">
                {formatMoney(
                  Math.max(0, payingDebt.amount - (payingDebt.paidAmount || 0)),
                  payingDebt.account?.currency || preferredCurrency
                )}
              </span>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Payment Amount *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={Math.max(0.01, Number((payingDebt.amount - (payingDebt.paidAmount || 0)).toFixed(2)))}
                  required
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentForm.date}
                    onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Account
                  </label>
                  <select
                    value={paymentForm.accountId}
                    onChange={(e) => setPaymentForm({ ...paymentForm, accountId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="">None</option>
                    {accounts.map((acc) => (
                      <option key={acc._id} value={acc._id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {paymentForm.accountId && (
                <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 cursor-pointer text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {payingDebt.type === 'Lent'
                      ? 'Credit repayment to account balance'
                      : 'Deduct repayment from account balance'}
                  </span>
                  <input
                    type="checkbox"
                    checked={paymentForm.updateAccountBalance}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, updateAccountBalance: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-teal-600"
                  />
                </label>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Paid via bKash"
                  value={paymentForm.note}
                  onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingDebt(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPayment}
                  className="px-5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-500 rounded-xl shadow-lg shadow-teal-500/25 disabled:opacity-50"
                >
                  {submittingPayment ? 'Recording...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment History Modal */}
      {viewingHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-teal-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Repayment History: {viewingHistory.personName}
                </h3>
              </div>
              <button
                onClick={() => setViewingHistory(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 flex-1 pr-1">
              {viewingHistory.payments
                ?.slice()
                .reverse()
                .map((p, idx) => (
                  <div
                    key={p._id || idx}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {p.date ? new Date(p.date).toLocaleDateString() : 'Payment'}
                      </div>
                      {p.account?.name && (
                        <div className="text-[10px] text-slate-400">Account: {p.account.name}</div>
                      )}
                      {p.note && <div className="text-[10px] text-slate-400">{p.note}</div>}
                    </div>
                    <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                      {formatMoney(p.amount, p.account?.currency || preferredCurrency)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingDebt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Delete Lend / Borrow Record?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Are you sure you want to delete the record for{' '}
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  &ldquo;{deletingDebt.personName}&rdquo;
                </span>
                ?
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingDebt(null)}
                className="flex-1 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="flex-1 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl shadow-lg shadow-rose-500/20 transition-all"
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
