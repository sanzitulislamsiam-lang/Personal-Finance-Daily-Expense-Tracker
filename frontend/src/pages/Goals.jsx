import React, { useState, useEffect } from 'react';
import {
  PiggyBank,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Wallet,
  TrendingUp,
  Eye,
  EyeOff,
  History,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Target,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrivacy } from '../context/PrivacyContext';
import {
  getGoals,
  createGoal,
  updateGoal,
  deleteGoal,
  addGoalContribution,
  deleteGoalContribution,
} from '../api/goalApi';
import { getAccounts } from '../api/accountApi';
import { formatCurrency } from '../utils/formatCurrency';

const GOAL_CATEGORIES = [
  'Emergency Fund',
  'Travel',
  'Gadget',
  'Education',
  'Home',
  'Investment',
  'Other',
];

export default function Goals() {
  const { user } = useAuth();
  const { balancesHidden } = usePrivacy();

  const [goals, setGoals] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState({
    totalGoals: 0,
    completedGoals: 0,
    activeGoals: 0,
    totalTarget: 0,
    totalSaved: 0,
    totalRemaining: 0,
    overallPercentage: 0,
  });

  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all'); // all | active | completed
  const [notification, setNotification] = useState({ type: '', message: '' });
  const [isMasked, setIsMasked] = useState(
    (user?.privacySettings?.maskBalances || balancesHidden) ?? false
  );
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);

  // Create/Edit Goal Modal
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [submittingGoal, setSubmittingGoal] = useState(false);
  const initialGoalForm = {
    name: '',
    targetAmount: '',
    currentAmount: '',
    targetDate: '',
    category: 'Emergency Fund',
    notes: '',
  };
  const [goalForm, setGoalForm] = useState(initialGoalForm);

  // Contribution Modal
  const [contributingGoal, setContributingGoal] = useState(null);
  const [submittingContribution, setSubmittingContribution] = useState(false);
  const initialContribForm = {
    amount: '',
    accountId: '',
    date: new Date().toISOString().split('T')[0],
    note: '',
  };
  const [contribForm, setContribForm] = useState(initialContribForm);

  useEffect(() => {
    setIsMasked((user?.privacySettings?.maskBalances || balancesHidden) ?? false);
  }, [balancesHidden, user]);

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const [goalsRes, accountsRes] = await Promise.all([
        getGoals(),
        getAccounts().catch(() => ({ accounts: [] })),
      ]);
      setGoals(goalsRes.goals || []);
      setSummary(
        goalsRes.summary || {
          totalGoals: 0,
          completedGoals: 0,
          activeGoals: 0,
          totalTarget: 0,
          totalSaved: 0,
          totalRemaining: 0,
          overallPercentage: 0,
        }
      );
      setAccounts(accountsRes.accounts || []);
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to load savings goals.',
      });
    } finally {
      setLoading(false);
    }
  };

  const formatMoney = (amount) => {
    if (isMasked) return '••••••';
    return formatCurrency(amount, user?.preferredCurrency);
  };

  const openCreateModal = () => {
    setEditingGoal(null);
    setGoalForm(initialGoalForm);
    setIsGoalModalOpen(true);
  };

  const openEditModal = (goal) => {
    setEditingGoal(goal);
    setGoalForm({
      name: goal.name,
      targetAmount: goal.targetAmount,
      currentAmount: goal.currentAmount,
      targetDate: goal.targetDate ? new Date(goal.targetDate).toISOString().split('T')[0] : '',
      category: goal.category || 'Other',
      notes: goal.notes || '',
    });
    setIsGoalModalOpen(true);
  };

  const handleGoalSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmittingGoal(true);
      if (editingGoal) {
        await updateGoal(editingGoal._id, {
          name: goalForm.name,
          targetAmount: Number(goalForm.targetAmount),
          targetDate: goalForm.targetDate || null,
          category: goalForm.category,
          notes: goalForm.notes,
        });
        setNotification({ type: 'success', message: 'Savings goal updated successfully!' });
      } else {
        await createGoal({
          name: goalForm.name,
          targetAmount: Number(goalForm.targetAmount),
          currentAmount: Number(goalForm.currentAmount) || 0,
          targetDate: goalForm.targetDate || null,
          category: goalForm.category,
          notes: goalForm.notes,
        });
        setNotification({ type: 'success', message: 'New savings goal created!' });
      }
      setIsGoalModalOpen(false);
      await loadInitialData();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to save savings goal.',
      });
    } finally {
      setSubmittingGoal(false);
    }
  };

  const handleDeleteGoal = async (goal) => {
    if (!window.confirm(`Delete savings goal "${goal.name}"?`)) return;
    try {
      await deleteGoal(goal._id);
      setNotification({ type: 'success', message: `"${goal.name}" deleted.` });
      await loadInitialData();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to delete savings goal.',
      });
    }
  };

  const openContributeModal = (goal) => {
    setContributingGoal(goal);
    setContribForm({
      ...initialContribForm,
      date: new Date().toISOString().split('T')[0],
    });
  };

  const handleContributeSubmit = async (e) => {
    e.preventDefault();
    if (!contributingGoal) return;
    try {
      setSubmittingContribution(true);
      const res = await addGoalContribution(contributingGoal._id, {
        amount: Number(contribForm.amount),
        accountId: contribForm.accountId || null,
        date: contribForm.date,
        note: contribForm.note,
      });
      setNotification({
        type: 'success',
        message: res.message || 'Contribution recorded!',
      });
      setContributingGoal(null);
      await loadInitialData();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to record contribution.',
      });
    } finally {
      setSubmittingContribution(false);
    }
  };

  const handleDeleteContribution = async (goalId, contributionId) => {
    try {
      await deleteGoalContribution(goalId, contributionId);
      setNotification({ type: 'success', message: 'Contribution removed.' });
      await loadInitialData();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to remove contribution.',
      });
    }
  };

  const filteredGoals = goals.filter((g) => {
    if (filterStatus === 'active') return !g.isCompleted;
    if (filterStatus === 'completed') return g.isCompleted;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-900 via-[#0E172A] to-emerald-950/60 dark:from-[#0E1322] dark:via-[#111932] dark:to-emerald-950/40 rounded-3xl p-6 sm:p-8 border border-slate-800/80 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <PiggyBank className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Savings Goal Tracker
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Set target savings milestones and record contributions toward each goal.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMasked((prev) => !prev)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 text-xs font-semibold border border-slate-700 transition"
            title={isMasked ? 'Show amounts' : 'Mask amounts'}
          >
            {isMasked ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {isMasked ? 'Unmask' : 'Mask'}
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-bold shadow-lg shadow-emerald-500/25 transition"
          >
            <Plus className="w-4 h-4" />
            New Savings Goal
          </button>
        </div>
      </div>

      {/* Notification Banner */}
      {notification.message && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-sm font-medium ${
            notification.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification({ type: '', message: '' })}
            className="text-xs opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Total Saved</span>
            <PiggyBank className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-2">
            {formatMoney(summary.totalSaved)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Across {summary.totalGoals} {summary.totalGoals === 1 ? 'goal' : 'goals'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Total Target</span>
            <Target className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">
            {formatMoney(summary.totalTarget)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Combined savings milestone</p>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Remaining</span>
            <Wallet className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">
            {formatMoney(summary.totalRemaining)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Needed to hit all targets</p>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Overall Progress</span>
            <TrendingUp className="w-4 h-4 text-cyan-500" />
          </div>
          <p className="text-2xl font-extrabold text-cyan-600 dark:text-cyan-400 mt-2">
            {summary.overallPercentage}%
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {summary.completedGoals} completed • {summary.activeGoals} active
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-2">
        {[
          { key: 'all', label: `All (${goals.length})` },
          { key: 'active', label: `Active (${summary.activeGoals})` },
          { key: 'completed', label: `Completed (${summary.completedGoals})` },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterStatus(tab.key)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              filterStatus === tab.key
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Goals Grid */}
      {loading ? (
        <div className="bg-white dark:bg-[#111827] rounded-2xl p-12 text-center border border-slate-200 dark:border-slate-800 text-slate-400">
          Loading savings goals...
        </div>
      ) : filteredGoals.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] rounded-2xl p-12 text-center border border-slate-200 dark:border-slate-800 space-y-3">
          <PiggyBank className="w-10 h-10 text-emerald-500 mx-auto opacity-80" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            No savings goals found
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Create a goal like "Emergency Fund" or "New Laptop" to track your progress and record contributions.
          </p>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition"
          >
            <Plus className="w-4 h-4" />
            Create Your First Goal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredGoals.map((goal) => {
            const isExpanded = expandedHistoryId === goal._id;
            return (
              <div
                key={goal._id}
                className={`bg-white dark:bg-[#111827] rounded-2xl p-6 border shadow-sm transition space-y-4 ${
                  goal.isCompleted
                    ? 'border-emerald-500/50 dark:border-emerald-500/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                        {goal.category}
                      </span>
                      {goal.isCompleted ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                          <Sparkles className="w-3 h-3" />
                          Goal Reached
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                          In Progress
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-2">
                      {goal.name}
                    </h3>
                    {goal.targetDate && (
                      <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                        <Calendar className="w-3.5 h-3.5" />
                        Target date: {new Date(goal.targetDate).toLocaleDateString()}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openEditModal(goal)}
                      className="p-2 rounded-lg text-slate-400 hover:text-indigo-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      title="Edit goal"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteGoal(goal)}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      title="Delete goal"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Amounts */}
                <div className="flex items-end justify-between">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Saved
                    </span>
                    <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                      {formatMoney(goal.currentAmount)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Target
                    </span>
                    <p className="text-base font-bold text-slate-700 dark:text-slate-200">
                      {formatMoney(goal.targetAmount)}
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        goal.isCompleted
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                          : 'bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-500'
                      }`}
                      style={{ width: `${goal.percentage}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs mt-1.5">
                    <span className="font-bold text-slate-600 dark:text-slate-300">
                      {goal.percentage}% complete
                    </span>
                    <span className="text-slate-500">
                      {goal.isCompleted
                        ? 'Target achieved!'
                        : `${formatMoney(goal.remainingAmount)} left`}
                    </span>
                  </div>
                </div>

                {goal.notes && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-xl px-3 py-2">
                    {goal.notes}
                  </p>
                )}

                {/* Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() =>
                      setExpandedHistoryId(isExpanded ? null : goal._id)
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition"
                  >
                    <History className="w-3.5 h-3.5" />
                    {goal.contributions?.length || 0} Contributions
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <button
                    onClick={() => openContributeModal(goal)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Contribution
                  </button>
                </div>

                {/* Expandable Contribution History */}
                {isExpanded && (
                  <div className="pt-2 space-y-2 border-t border-slate-100 dark:border-slate-800">
                    {!goal.contributions || goal.contributions.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">
                        No contributions recorded yet.
                      </p>
                    ) : (
                      goal.contributions.map((c) => (
                        <div
                          key={c._id}
                          className="flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-xl"
                        >
                          <div>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              +{formatMoney(c.amount)}
                            </span>
                            {c.account?.name && (
                              <span className="text-slate-500 ml-2">
                                from {c.account.name}
                              </span>
                            )}
                            {c.note && (
                              <span className="text-slate-400 ml-2">• {c.note}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-slate-400">
                              {new Date(c.date).toLocaleDateString()}
                            </span>
                            <button
                              onClick={() => handleDeleteContribution(goal._id, c._id)}
                              className="text-slate-400 hover:text-red-500 transition"
                              title="Remove contribution"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      {isGoalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#111827] rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
            </h2>
            <form onSubmit={handleGoalSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Goal Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Emergency Fund"
                  value={goalForm.name}
                  onChange={(e) => setGoalForm({ ...goalForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                    Target Amount *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    placeholder="50000"
                    value={goalForm.targetAmount}
                    onChange={(e) =>
                      setGoalForm({ ...goalForm, targetAmount: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {!editingGoal && (
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                      Initial Saved
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0"
                      value={goalForm.currentAmount}
                      onChange={(e) =>
                        setGoalForm({ ...goalForm, currentAmount: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                    Category
                  </label>
                  <select
                    value={goalForm.category}
                    onChange={(e) => setGoalForm({ ...goalForm, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {GOAL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={goalForm.targetDate}
                    onChange={(e) =>
                      setGoalForm({ ...goalForm, targetDate: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Notes
                </label>
                <textarea
                  rows="2"
                  placeholder="Optional savings plan notes..."
                  value={goalForm.notes}
                  onChange={(e) => setGoalForm({ ...goalForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsGoalModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingGoal}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold disabled:opacity-50"
                >
                  {submittingGoal ? 'Saving...' : editingGoal ? 'Save Changes' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Contribution Modal */}
      {contributingGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#111827] rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Contribute to {contributingGoal.name}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Remaining: {formatMoney(contributingGoal.remainingAmount)}
              </p>
            </div>
            <form onSubmit={handleContributeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Contribution Amount *
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  placeholder="1000"
                  value={contribForm.amount}
                  onChange={(e) =>
                    setContribForm({ ...contribForm, amount: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Deduct from Account (Optional)
                </label>
                <select
                  value={contribForm.accountId}
                  onChange={(e) =>
                    setContribForm({ ...contribForm, accountId: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">Manual entry (no account deduction)</option>
                  {accounts.map((acc) => (
                    <option key={acc._id} value={acc._id}>
                      {acc.name} ({formatMoney(acc.balance)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={contribForm.date}
                  onChange={(e) =>
                    setContribForm({ ...contribForm, date: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Note
                </label>
                <input
                  type="text"
                  placeholder="e.g., Monthly salary allocation"
                  value={contribForm.note}
                  onChange={(e) =>
                    setContribForm({ ...contribForm, note: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setContributingGoal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingContribution}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold disabled:opacity-50"
                >
                  {submittingContribution ? 'Recording...' : 'Record Contribution'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
