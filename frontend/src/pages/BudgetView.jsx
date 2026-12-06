import React, { useState, useEffect } from 'react';
import {
  Target,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Tag,
  Wallet,
  TrendingDown,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getBudgets, saveBudget, updateBudget, deleteBudget } from '../api/budgetApi';
import { getCategories } from '../api/categoryApi';
import { formatCurrency } from '../utils/formatCurrency';
import BudgetAlertBanner from '../components/budgets/BudgetAlertBanner';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function BudgetView() {
  const { user } = useAuth();
  const now = new Date();

  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState({
    count: 0,
    totalBudgeted: 0,
    totalSpent: 0,
    totalRemaining: 0,
  });

  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState({ type: '', message: '' });
  const [isMasked, setIsMasked] = useState(user?.privacySettings?.maskBalances ?? false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const initialForm = {
    categoryId: '',
    monthlyLimit: '',
    notes: '',
  };
  const [formData, setFormData] = useState(initialForm);

  useEffect(() => {
    fetchCategoriesList();
  }, []);

  useEffect(() => {
    fetchBudgetsList();
  }, [month, year]);

  const fetchCategoriesList = async () => {
    try {
      const data = await getCategories({ type: 'Expense' });
      setCategories(Array.isArray(data) ? data : data.categories || []);
    } catch (err) {
      console.error('Failed to load expense categories:', err);
    }
  };

  const fetchBudgetsList = async () => {
    try {
      setLoading(true);
      const data = await getBudgets({ month, year });
      setBudgets(data.budgets || []);
      setSummary(
        data.summary || {
          count: 0,
          totalBudgeted: 0,
          totalSpent: 0,
          totalRemaining: 0,
        }
      );
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to load monthly budgets.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleOpenModal = (budget = null) => {
    if (budget) {
      setEditingBudget(budget);
      setFormData({
        categoryId: budget.category?._id || budget.category || '',
        monthlyLimit: budget.monthlyLimit || '',
        notes: budget.notes || '',
      });
    } else {
      setEditingBudget(null);
      setFormData({
        categoryId: categories.length > 0 ? categories[0]._id : '',
        monthlyLimit: '',
        notes: '',
      });
    }
    setIsModalOpen(true);
    setNotification({ type: '', message: '' });
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingBudget(null);
    setFormData(initialForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setNotification({ type: '', message: '' });

    try {
      if (editingBudget) {
        await updateBudget(editingBudget._id, {
          monthlyLimit: Number(formData.monthlyLimit),
          notes: formData.notes,
        });
        setNotification({ type: 'success', message: 'Monthly budget limit updated!' });
      } else {
        await saveBudget({
          categoryId: formData.categoryId,
          monthlyLimit: Number(formData.monthlyLimit),
          month,
          year,
          notes: formData.notes,
        });
        setNotification({ type: 'success', message: 'Category monthly budget saved!' });
      }
      handleCloseModal();
      fetchBudgetsList();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to save budget.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, categoryName) => {
    if (!window.confirm(`Remove monthly budget for "${categoryName}"?`)) return;
    try {
      await deleteBudget(id);
      setNotification({ type: 'success', message: `Budget for "${categoryName}" removed.` });
      fetchBudgetsList();
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to delete budget.',
      });
    }
  };

  const renderCategoryOptions = () => {
    const roots = categories.filter((c) => !c.parentCategory);
    const getSubs = (parentId) =>
      categories.filter((c) => (c.parentCategory?._id || c.parentCategory) === parentId);
    const orphans = categories.filter(
      (c) => c.parentCategory && !roots.some((r) => r._id === (c.parentCategory?._id || c.parentCategory))
    );

    if (roots.length === 0) {
      return categories.map((cat) => (
        <option key={cat._id} value={cat._id}>
          {cat.name}
        </option>
      ));
    }

    return (
      <>
        {roots.map((root) => {
          const subs = getSubs(root._id);
          if (subs.length === 0) {
            return (
              <option key={root._id} value={root._id}>
                {root.name}
              </option>
            );
          }
          return (
            <optgroup key={root._id} label={root.name}>
              <option value={root._id}>{root.name} (All {root.name})</option>
              {subs.map((sub) => (
                <option key={sub._id} value={sub._id}>
                  ↳ {sub.name}
                </option>
              ))}
            </optgroup>
          );
        })}
        {orphans.length > 0 && (
          <optgroup label="Other Subcategories">
            {orphans.map((sub) => (
              <option key={sub._id} value={sub._id}>
                ↳ {sub.name}
              </option>
            ))}
          </optgroup>
        )}
      </>
    );
  };

  const activeAlerts = budgets.filter((b) => b.alertLevel === 'warning' || b.alertLevel === 'exceeded');

  const overallPercent =
    summary.totalBudgeted > 0
      ? Math.min(100, Number(((summary.totalSpent / summary.totalBudgeted) * 100).toFixed(1)))
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 sm:p-8 text-white shadow-2xl border border-white/5">
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/25 text-indigo-300 text-xs font-semibold">
              <Target className="w-3.5 h-3.5" />
              Monthly Spending Limits
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">Category Budgets</h1>
            <p className="text-xs text-slate-300">
              Set and adjust monthly spending thresholds per expense category to keep spending on track.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Month / Year Switcher */}
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/10 rounded-xl px-2.5 py-1.5">
              <button
                onClick={handlePrevMonth}
                className="p-1 rounded-lg hover:bg-white/10 transition-colors"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold min-w-[115px] text-center">
                {MONTH_NAMES[month - 1]} {year}
              </span>
              <button
                onClick={handleNextMonth}
                className="p-1 rounded-lg hover:bg-white/10 transition-colors"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              onClick={() => handleOpenModal()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs tracking-wider uppercase shadow-lg shadow-emerald-500/25 transition-all hover:scale-105"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              Set Category Budget
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8 pt-6 border-t border-white/10">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Budgeted</span>
            <div className="text-2xl font-black text-white mt-0.5">
              {isMasked ? '••••••' : formatCurrency(summary.totalBudgeted, user?.preferredCurrency)}
            </div>
            <span className="text-[10px] text-indigo-300">{summary.count} categories configured</span>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Spent This Month</span>
            <div className="text-2xl font-black text-white mt-0.5">
              {isMasked ? '••••••' : formatCurrency(summary.totalSpent, user?.preferredCurrency)}
            </div>
            <span className="text-[10px] text-slate-400">{overallPercent}% of total budget</span>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Remaining</span>
            <div
              className={`text-2xl font-black mt-0.5 ${
                summary.totalRemaining < 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {isMasked ? '••••••' : formatCurrency(summary.totalRemaining, user?.preferredCurrency)}
            </div>
            <span className="text-[10px] text-slate-400">
              {summary.totalRemaining < 0 ? 'Over total budget' : 'Available to spend'}
            </span>
          </div>

          <div className="flex flex-col justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Privacy</span>
            <div className="text-sm font-bold text-slate-200 mt-0.5">
              {isMasked ? 'Amounts Hidden' : 'Amounts Visible'}
            </div>
            <button
              onClick={() => setIsMasked((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-300 hover:text-white w-fit mt-1"
            >
              {isMasked ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {isMasked ? 'Show amounts' : 'Mask amounts'}
            </button>
          </div>
        </div>
      </div>

      {/* Over-spend Alerts (80% & 100%) */}
      <BudgetAlertBanner
        alerts={activeAlerts}
        preferredCurrency={user?.preferredCurrency}
        isMasked={isMasked}
        showManageLink={false}
      />

      {/* Notification */}
      {notification.message && (
        <div
          className={`p-4 rounded-2xl flex items-center gap-3 text-xs font-semibold border shadow-sm ${
            notification.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-500" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="text-center py-16 text-slate-400 animate-pulse text-sm">
          Loading monthly budgets...
        </div>
      )}

      {/* Empty State */}
      {!loading && budgets.length === 0 && (
        <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 text-center py-16 px-6 space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-3xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 flex items-center justify-center mx-auto">
            <Wallet className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
            No Monthly Budgets for {MONTH_NAMES[month - 1]} {year}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Set spending limits for categories like Food & Dining, Groceries, or Transportation to track your monthly utilization.
          </p>
          <button
            onClick={() => handleOpenModal()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-md transition-all"
          >
            <Plus className="w-4 h-4" />
            Set First Category Budget
          </button>
        </div>
      )}

      {/* Budget Cards Grid */}
      {!loading && budgets.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {budgets.map((budget) => {
            const cat = budget.category || {};
            const catColor = cat.color || '#6366F1';
            const cappedWidth = Math.min(100, budget.percentage || 0);
            const isOver = budget.alertLevel === 'exceeded' || budget.percentage >= 100;
            const isWarning = !isOver && (budget.alertLevel === 'warning' || budget.percentage >= 80);

            return (
              <div
                key={budget._id}
                className={`bg-white dark:bg-[#121826] rounded-3xl border p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4 ${
                  isOver
                    ? 'border-rose-300 dark:border-rose-800/80'
                    : isWarning
                    ? 'border-amber-300 dark:border-amber-800/80'
                    : 'border-slate-200/80 dark:border-slate-800/80'
                }`}
              >
                <div className="space-y-4">
                  {/* Card Header */}
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      {cat.parentCategory?.name && (
                        <span className="block text-[10px] font-semibold text-slate-400">
                          {cat.parentCategory.name}
                        </span>
                      )}
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-white shadow-sm"
                        style={{ backgroundColor: catColor }}
                      >
                        <Tag className="w-3 h-3" />
                        {cat.name || 'Category'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenModal(budget)}
                        className="p-1.5 text-slate-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors"
                        title="Adjust Budget Limit"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(budget._id, cat.name || 'Category')}
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors"
                        title="Delete Budget"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Amounts */}
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Spent
                      </span>
                      <span className="text-lg font-black text-slate-900 dark:text-white">
                        {isMasked ? '••••' : formatCurrency(budget.spent, user?.preferredCurrency)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Monthly Limit
                      </span>
                      <span className="text-sm font-bold text-slate-600 dark:text-slate-300">
                        {isMasked ? '••••' : formatCurrency(budget.monthlyLimit, user?.preferredCurrency)}
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${cappedWidth}%`,
                          backgroundColor: isOver ? '#EF4444' : isWarning ? '#F59E0B' : catColor,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span
                        className={
                          isOver
                            ? 'text-rose-500 font-bold'
                            : isWarning
                            ? 'text-amber-500 font-bold'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {budget.percentage}% used {isOver ? '• Limit Exceeded' : isWarning ? '• 80%+ Alert' : ''}
                      </span>
                      <span className={isOver ? 'text-rose-500 font-bold' : 'text-emerald-600 dark:text-emerald-400'}>
                        {isMasked
                          ? '••••'
                          : isOver
                          ? `Over by ${formatCurrency(Math.abs(budget.remaining), user?.preferredCurrency)}`
                          : `${formatCurrency(budget.remaining, user?.preferredCurrency)} left`}
                      </span>
                    </div>
                  </div>
                </div>

                {budget.notes && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800 truncate">
                    {budget.notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Create / Adjust Budget */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingBudget ? 'Adjust Monthly Budget' : 'Set Category Budget'}
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {MONTH_NAMES[month - 1]} {year}
                </p>
              </div>
              <button
                onClick={handleCloseModal}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-sm font-bold w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Category Selector */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Expense Category *
                </label>
                <select
                  value={formData.categoryId}
                  onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                  disabled={Boolean(editingBudget)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white disabled:opacity-60"
                >
                  {renderCategoryOptions()}
                </select>
              </div>

              {/* Monthly Limit */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Monthly Limit ({user?.preferredCurrency || 'BDT'}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={formData.monthlyLimit}
                  onChange={(e) => setFormData({ ...formData, monthlyLimit: e.target.value })}
                  placeholder="e.g. 5000"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white placeholder-slate-400"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="e.g. Keep dining out under control"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white placeholder-slate-400"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold rounded-xl text-xs shadow-md shadow-emerald-500/20 transition-all hover:scale-105 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingBudget ? 'Update Limit' : 'Save Budget'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
