import React, { useState, useEffect } from 'react';
import {
  Repeat,
  Plus,
  Play,
  Pause,
  Trash2,
  Edit3,
  Calendar,
  Clock,
  CreditCard,
  Tag,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  ArrowDownRight,
  ArrowUpRight,
  RefreshCw,
  Search,
  Filter,
  X,
  History,
  Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrivacy } from '../context/PrivacyContext';
import {
  getRecurringTransactions,
  createRecurringTransaction,
  updateRecurringTransaction,
  toggleRecurringStatus,
  processSingleRecurring,
  processDueRecurring,
  deleteRecurringTransaction,
} from '../api/recurringApi';
import { getAccounts } from '../api/accountApi';
import { getCategories } from '../api/categoryApi';
import { formatCurrency } from '../utils/formatCurrency';

export default function RecurringTransactions() {
  const { user } = useAuth();
  const { balancesHidden } = usePrivacy();

  const [schedules, setSchedules] = useState([]);
  const [metrics, setMetrics] = useState({
    total: 0,
    activeCount: 0,
    pausedCount: 0,
    completedCount: 0,
    upcomingDueCount: 0,
    monthlyExpenseCommitment: 0,
    monthlyIncomeCommitment: 0,
    netMonthlyCommitment: 0,
  });

  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState({ type: '', message: '' });

  // Filter State
  const [filterType, setFilterType] = useState('ALL'); // ALL, Expense, Income
  const [filterStatus, setFilterStatus] = useState('ALL'); // ALL, Active, Paused, Completed
  const [filterFrequency, setFilterFrequency] = useState('ALL'); // ALL, Daily, Weekly, Monthly, Yearly
  const [searchTerm, setSearchTerm] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [processingAll, setProcessingAll] = useState(false);

  // History slideout/modal
  const [viewingHistory, setViewingHistory] = useState(null);

  // Delete modal
  const [deletingSchedule, setDeletingSchedule] = useState(null);

  // Form State
  const initialForm = {
    title: '',
    type: 'Expense',
    amount: '',
    accountId: '',
    categoryId: '',
    frequency: 'Monthly',
    startDate: new Date().toISOString().split('T')[0],
    nextDueDate: new Date().toISOString().split('T')[0],
    endDate: '',
    autoProcess: true,
    note: '',
  };
  const [formData, setFormData] = useState(initialForm);

  useEffect(() => {
    loadAccountsAndCategories();
  }, []);

  useEffect(() => {
    fetchSchedules();
  }, [filterType, filterStatus, filterFrequency, searchTerm]);

  const loadAccountsAndCategories = async () => {
    try {
      const [accRes, catRes] = await Promise.all([
        getAccounts(),
        getCategories(),
      ]);
      setAccounts(accRes.accounts || []);
      setCategories(Array.isArray(catRes) ? catRes : catRes.categories || []);
    } catch (err) {
      console.error('Failed to load accounts/categories:', err);
    }
  };

  const fetchSchedules = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filterType !== 'ALL') params.type = filterType;
      if (filterStatus !== 'ALL') params.status = filterStatus;
      if (filterFrequency !== 'ALL') params.frequency = filterFrequency;
      if (searchTerm.trim()) params.search = searchTerm.trim();

      const data = await getRecurringTransactions(params);
      setSchedules(data.schedules || []);
      if (data.metrics) setMetrics(data.metrics);
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to fetch recurring transaction schedules.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingSchedule(null);
    setFormData({
      ...initialForm,
      accountId: accounts.length > 0 ? accounts[0]._id : '',
      categoryId: categories.length > 0 ? categories[0]._id : '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (schedule) => {
    setEditingSchedule(schedule);
    setFormData({
      title: schedule.title,
      type: schedule.type,
      amount: schedule.amount,
      accountId: schedule.account?._id || schedule.account,
      categoryId: schedule.category?._id || schedule.category,
      frequency: schedule.frequency,
      startDate: schedule.startDate ? new Date(schedule.startDate).toISOString().split('T')[0] : '',
      nextDueDate: schedule.nextDueDate ? new Date(schedule.nextDueDate).toISOString().split('T')[0] : '',
      endDate: schedule.endDate ? new Date(schedule.endDate).toISOString().split('T')[0] : '',
      autoProcess: schedule.autoProcess ?? true,
      note: schedule.note || '',
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setNotification({ type: 'error', message: 'Please provide a title for the schedule.' });
      return;
    }
    const numAmount = Number(formData.amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setNotification({ type: 'error', message: 'Amount must be greater than zero.' });
      return;
    }
    if (!formData.accountId) {
      setNotification({ type: 'error', message: 'Please select an account.' });
      return;
    }
    if (!formData.categoryId) {
      setNotification({ type: 'error', message: 'Please select a category.' });
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        title: formData.title.trim(),
        type: formData.type,
        amount: numAmount,
        accountId: formData.accountId,
        categoryId: formData.categoryId,
        frequency: formData.frequency,
        startDate: formData.startDate,
        nextDueDate: formData.nextDueDate,
        endDate: formData.endDate || null,
        autoProcess: formData.autoProcess,
        note: formData.note,
      };

      if (editingSchedule) {
        await updateRecurringTransaction(editingSchedule._id, payload);
        setNotification({
          type: 'success',
          message: `Recurring schedule "${formData.title}" updated successfully!`,
        });
      } else {
        await createRecurringTransaction(payload);
        setNotification({
          type: 'success',
          message: `New recurring schedule "${formData.title}" created successfully!`,
        });
      }

      setIsModalOpen(false);
      setEditingSchedule(null);
      fetchSchedules();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to save recurring schedule.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (id, currentStatus) => {
    try {
      await toggleRecurringStatus(id);
      const newStatus = currentStatus === 'Active' ? 'Paused' : 'Active';
      setNotification({
        type: 'success',
        message: `Schedule status updated to ${newStatus}.`,
      });
      fetchSchedules();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to change schedule status.',
      });
    }
  };

  const handleProcessNow = async (id, title) => {
    try {
      setProcessingId(id);
      const res = await processSingleRecurring(id);
      setNotification({
        type: 'success',
        message: res.message || `Successfully executed recurring schedule "${title}"!`,
      });
      fetchSchedules();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || `Failed to execute "${title}".`,
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleProcessAllDue = async () => {
    try {
      setProcessingAll(true);
      const res = await processDueRecurring();
      setNotification({
        type: 'success',
        message: res.message || 'All due recurring transactions processed!',
      });
      fetchSchedules();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to process due recurring schedules.',
      });
    } finally {
      setProcessingAll(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingSchedule) return;
    try {
      await deleteRecurringTransaction(deletingSchedule._id);
      setNotification({
        type: 'success',
        message: `Recurring schedule "${deletingSchedule.title}" deleted.`,
      });
      setDeletingSchedule(null);
      fetchSchedules();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to delete schedule.',
      });
    }
  };

  // Helper to determine due date badge styling and text
  const getDueStatusInfo = (nextDueDate) => {
    if (!nextDueDate) return { text: 'N/A', color: 'text-slate-400 bg-slate-100 dark:bg-slate-800' };

    const due = new Date(nextDueDate);
    due.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return {
        text: `Overdue by ${Math.abs(diffDays)} ${Math.abs(diffDays) === 1 ? 'day' : 'days'}`,
        color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50 border border-rose-200/60 dark:border-rose-900/60',
        isUrgent: true,
      };
    } else if (diffDays === 0) {
      return {
        text: 'Due Today',
        color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 border border-amber-200/60 dark:border-amber-900/60 font-bold',
        isUrgent: true,
      };
    } else if (diffDays <= 3) {
      return {
        text: `Due in ${diffDays} days`,
        color: 'text-amber-500 bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/50 dark:border-amber-900/40',
        isUrgent: false,
      };
    } else {
      return {
        text: `Due in ${diffDays} days`,
        color: 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80',
        isUrgent: false,
      };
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
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-600 via-indigo-600 to-indigo-500 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <Repeat className="w-6 h-6 animate-spin-slow" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Recurring Transactions
              </h1>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60">
                Feature R8
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Automate repeat expenses & incomes, manage frequencies, and control auto-execution schedules
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleProcessAllDue}
            disabled={processingAll || loading}
            className="px-4 py-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 text-xs font-bold flex items-center gap-2 transition-all shadow-xs disabled:opacity-50"
            title="Scan and immediately process all overdue or due-today recurring schedules"
          >
            <Sparkles className={`w-4 h-4 ${processingAll ? 'animate-spin' : ''}`} />
            <span>{processingAll ? 'Executing Due...' : 'Process Due Now'}</span>
          </button>

          <button
            onClick={handleOpenCreateModal}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-indigo-500/25 transition-all transform active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>New Schedule</span>
          </button>
        </div>
      </div>

      {/* Commitment Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Monthly Expense Commitments */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Monthly Outflow Commitment
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-500 flex items-center justify-center">
              <ArrowDownRight className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-rose-600 dark:text-rose-400">
              {balancesHidden ? '••••••' : formatCurrency(metrics.monthlyExpenseCommitment, user?.preferredCurrency)}
            </span>
            <span className="text-[11px] text-slate-400 ml-1.5 font-medium">/ month</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Normalized active subscription & bill dues
          </p>
        </div>

        {/* Monthly Inflow Commitments */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Monthly Inflow Commitment
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {balancesHidden ? '••••••' : formatCurrency(metrics.monthlyIncomeCommitment, user?.preferredCurrency)}
            </span>
            <span className="text-[11px] text-slate-400 ml-1.5 font-medium">/ month</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Expected repeating salary & retainer income
          </p>
        </div>

        {/* Active Schedules */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Active Schedules
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-500 flex items-center justify-center">
              <Repeat className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white">
              {metrics.activeCount}
            </span>
            <span className="text-xs text-slate-400">
              of {metrics.total} total ({metrics.pausedCount} paused)
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Automated background execution enabled
          </p>
        </div>

        {/* Upcoming Dues */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-xs relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Due Within 7 Days
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-500 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-600 dark:text-amber-400">
              {metrics.upcomingDueCount}
            </span>
            <span className="text-xs text-slate-400">schedules pending</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Approaching scheduled execution date
          </p>
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="bg-white dark:bg-slate-900/90 p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {/* Type Toggle */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl shrink-0">
            {['ALL', 'Expense', 'Income'].map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  filterType === t
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Status Toggle */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl shrink-0">
            {['ALL', 'Active', 'Paused'].map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  filterStatus === s
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {/* Frequency Dropdown */}
          <select
            value={filterFrequency}
            onChange={(e) => setFilterFrequency(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none"
          >
            <option value="ALL">All Frequencies</option>
            <option value="Daily">Daily</option>
            <option value="Weekly">Weekly</option>
            <option value="Monthly">Monthly</option>
            <option value="Yearly">Yearly</option>
          </select>
        </div>

        {/* Search */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search schedules..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>
      </div>

      {/* Schedules List / Table */}
      <div className="bg-white dark:bg-slate-900/90 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 space-y-3">
            <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
            <p className="text-xs font-semibold text-slate-400">Loading recurring schedules...</p>
          </div>
        ) : schedules.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-16 text-center">
            <div className="w-16 h-16 rounded-3xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 flex items-center justify-center mb-4">
              <Repeat className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              No recurring transactions found
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mt-1">
              Create a schedule for monthly rent, subscription bills, internet dues, or repeating salary inflows.
            </p>
            <button
              onClick={handleOpenCreateModal}
              className="mt-5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-500/20"
            >
              + Create First Schedule
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800/80 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 bg-slate-50/50 dark:bg-slate-800/30">
                  <th className="px-6 py-4">Title & Frequency</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">Account</th>
                  <th className="px-6 py-4">Next Due Date</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4">Status & Mode</th>
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {schedules.map((schedule) => {
                  const isIncome = schedule.type === 'Income';
                  const dueInfo = getDueStatusInfo(schedule.nextDueDate);
                  const isProcessing = processingId === schedule._id;

                  return (
                    <tr
                      key={schedule._id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      {/* Title & Frequency */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              isIncome
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500'
                                : 'bg-rose-50 dark:bg-rose-950/50 text-rose-500'
                            }`}
                          >
                            {isIncome ? (
                              <ArrowUpRight className="w-4 h-4" />
                            ) : (
                              <ArrowDownRight className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {schedule.title}
                              </span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {schedule.frequency}
                              </span>
                            </div>
                            {schedule.note && (
                              <p className="text-[11px] text-slate-400 mt-0.5 truncate max-w-xs">
                                {schedule.note}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          {schedule.category?.parentCategory && (
                            <span className="text-[10px] text-slate-400 font-medium">
                              {schedule.category.parentCategory.name} &gt;
                            </span>
                          )}
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-white shadow-xs w-fit"
                            style={{ backgroundColor: schedule.category?.color || '#6366F1' }}
                          >
                            <Tag className="w-3 h-3" />
                            {schedule.category?.name || 'General'}
                          </span>
                        </div>
                      </td>

                      {/* Account */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                          <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                          <span>{schedule.account?.name || 'Account'}</span>
                        </div>
                      </td>

                      {/* Next Due Date */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-semibold">
                            <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                            <span>
                              {schedule.nextDueDate
                                ? new Date(schedule.nextDueDate).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                  })
                                : 'No date'}
                            </span>
                          </div>
                          <span
                            className={`inline-block text-[10px] px-2 py-0.5 rounded-md font-bold ${dueInfo.color}`}
                          >
                            {dueInfo.text}
                          </span>
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="px-6 py-4 whitespace-nowrap font-black text-sm">
                        <span
                          className={
                            isIncome
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {balancesHidden
                            ? '••••••'
                            : `${isIncome ? '+' : '-'}${formatCurrency(
                                schedule.amount,
                                schedule.account?.currency || user?.preferredCurrency
                              )}`}
                        </span>
                      </td>

                      {/* Status & Mode */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1.5">
                          {/* Status toggle pill */}
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(schedule._id, schedule.status)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-all w-fit ${
                              schedule.status === 'Active'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60 hover:bg-emerald-100'
                                : schedule.status === 'Paused'
                                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60 hover:bg-amber-100'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {schedule.status === 'Active' ? (
                              <Play className="w-3 h-3 fill-current" />
                            ) : (
                              <Pause className="w-3 h-3 fill-current" />
                            )}
                            <span>{schedule.status}</span>
                          </button>

                          <span className="text-[10px] text-slate-400 font-medium">
                            {schedule.autoProcess ? '⚡ Auto-Execute' : '🔔 Manual Reminder'}
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Process Now button */}
                          <button
                            type="button"
                            onClick={() => handleProcessNow(schedule._id, schedule.title)}
                            disabled={isProcessing}
                            title="Execute this scheduled transaction immediately"
                            className="p-1.5 rounded-lg text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 border border-indigo-200/60 dark:border-indigo-800/60 transition-all font-bold text-xs flex items-center gap-1"
                          >
                            <Sparkles className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
                            <span className="hidden xl:inline text-[11px]">Execute Now</span>
                          </button>

                          {/* History log */}
                          {schedule.executionHistory && schedule.executionHistory.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setViewingHistory(schedule)}
                              title="View past execution history"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <History className="w-4 h-4" />
                            </button>
                          )}

                          {/* Edit button */}
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(schedule)}
                            title="Edit Schedule"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {/* Delete button */}
                          <button
                            type="button"
                            onClick={() => setDeletingSchedule(schedule)}
                            title="Delete Schedule"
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

      {/* Create / Edit Schedule Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-5 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-500 flex items-center justify-center">
                  <Repeat className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingSchedule ? 'Edit Recurring Schedule' : 'Create Recurring Schedule'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              {/* Type Switcher */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Transaction Type
                </label>
                <div className="grid grid-cols-2 gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, type: 'Expense' })}
                    className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      formData.type === 'Expense'
                        ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <ArrowDownRight className="w-3.5 h-3.5" />
                    <span>Expense (Outflow)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, type: 'Income' })}
                    className={`py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      formData.type === 'Income'
                        ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>Income (Inflow)</span>
                  </button>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Schedule Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Netflix Subscription, Apartment Rent, Monthly Salary"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Amount and Frequency Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Amount ({user?.preferredCurrency || 'BDT'}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Frequency *
                  </label>
                  <select
                    value={formData.frequency}
                    onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Daily">Daily</option>
                    <option value="Weekly">Weekly</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Yearly">Yearly</option>
                  </select>
                </div>
              </div>

              {/* Account and Category Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Account *
                  </label>
                  <select
                    value={formData.accountId}
                    onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    {accounts.map((acc) => (
                      <option key={acc._id} value={acc._id}>
                        {acc.name} ({formatCurrency(acc.balance, acc.currency)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Category *
                  </label>
                  <select
                    value={formData.categoryId}
                    onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    {categories.map((cat) => (
                      <option key={cat._id} value={cat._id}>
                        {cat.parentCategory ? `${cat.parentCategory.name} > ` : ''}
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Next Due Date & End Date Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Next Due Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.nextDueDate}
                    onChange={(e) => setFormData({ ...formData, nextDueDate: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    End Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Auto Process Toggle */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Auto-Execute on Due Date
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Background cron job automatically creates the transaction and updates balance
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={formData.autoProcess}
                  onChange={(e) => setFormData({ ...formData, autoProcess: e.target.checked })}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
              </div>

              {/* Note */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Note / Reference Description
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g., Account number, auto-renew notes..."
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-lg shadow-indigo-500/25 transition-all disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingSchedule ? 'Update Schedule' : 'Create Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Execution History Slideout / Modal */}
      {viewingHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-indigo-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Execution History: {viewingHistory.title}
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
              {viewingHistory.executionHistory?.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center italic">
                  No automated or manual execution runs recorded yet.
                </p>
              ) : (
                viewingHistory.executionHistory
                  .slice()
                  .reverse()
                  .map((log, index) => (
                    <div
                      key={index}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              log.status === 'Success' ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                            {log.status === 'Success' ? 'Auto Executed' : 'Execution Failed'}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400">
                          {log.message || 'Scheduled processing run'}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {new Date(log.processedDate).toLocaleString()}
                        </p>
                      </div>

                      <span className="text-xs font-black text-slate-900 dark:text-white">
                        {formatCurrency(log.amount, user?.preferredCurrency)}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingSchedule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Delete Recurring Schedule?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Are you sure you want to delete{' '}
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  "{deletingSchedule.title}"
                </span>
                ? Future automated transactions for this schedule will no longer be generated.
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingSchedule(null)}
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
