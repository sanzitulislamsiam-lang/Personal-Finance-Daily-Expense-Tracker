import React from 'react';
import { Search, X, RotateCcw, SlidersHorizontal } from 'lucide-react';

export const PAYMENT_TYPES = ['Cash', 'Bank', 'Mobile Wallet', 'Credit Card'];

const labelCls =
  'block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1';
const inputCls =
  'w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 placeholder-slate-400';

const pad = (n) => String(n).padStart(2, '0');
// Local-date "YYYY-MM-DD" (toISOString() would shift the day for users ahead of UTC, e.g. Dhaka)
const toLocalISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const QUICK_DATES = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: '7days', label: 'Last 7 Days' },
  { id: 'month', label: 'This Month' },
  { id: 'lastMonth', label: 'Last Month' },
  { id: 'year', label: 'This Year' },
];

export const getQuickRange = (id, today = new Date()) => {
  const y = today.getFullYear();
  const m = today.getMonth();
  switch (id) {
    case 'today':
      return { startDate: toLocalISO(today), endDate: toLocalISO(today) };
    case '7days': {
      const past = new Date(y, m, today.getDate() - 6);
      return { startDate: toLocalISO(past), endDate: toLocalISO(today) };
    }
    case 'month':
      return { startDate: toLocalISO(new Date(y, m, 1)), endDate: toLocalISO(today) };
    case 'lastMonth':
      return {
        startDate: toLocalISO(new Date(y, m - 1, 1)),
        endDate: toLocalISO(new Date(y, m, 0)),
      };
    case 'year':
      return { startDate: toLocalISO(new Date(y, 0, 1)), endDate: toLocalISO(today) };
    default:
      return { startDate: '', endDate: '' };
  }
};

export default function AdvancedSearchFilters({
  filters,
  onChange,
  onReset,
  accounts = [],
  categories = [],
  paymentTypes = PAYMENT_TYPES,
  activeCount = 0,
  validationError = '',
}) {
  const togglePayment = (type) => {
    const has = filters.paymentTypes.includes(type);
    onChange({
      paymentTypes: has
        ? filters.paymentTypes.filter((p) => p !== type)
        : [...filters.paymentTypes, type],
    });
  };

  const pickQuickDate = (id) => onChange({ ...getQuickRange(id), quickDate: id });

  const renderCategoryOptions = () => {
    const idOf = (c) => c.parentCategory?._id || c.parentCategory;
    const roots = categories.filter((c) => !c.parentCategory);
    const subsOf = (id) => categories.filter((c) => idOf(c) === id);
    const orphans = categories.filter(
      (c) => c.parentCategory && !roots.some((r) => r._id === idOf(c))
    );

    return (
      <>
        {roots.map((root) => {
          const subs = subsOf(root._id);
          if (subs.length === 0) {
            return (
              <option key={root._id} value={root._id}>
                {root.name}
              </option>
            );
          }
          return (
            <optgroup key={root._id} label={root.name}>
              <option value={root._id}>All {root.name}</option>
              {subs.map((sub) => (
                <option key={sub._id} value={sub._id}>
                  ↳ {sub.name}
                </option>
              ))}
            </optgroup>
          );
        })}
        {orphans.map((sub) => (
          <option key={sub._id} value={sub._id}>
            ↳ {sub.name}
          </option>
        ))}
      </>
    );
  };

  return (
    <div className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-4">
      {/* Keyword + type */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            aria-label="Search keyword"
            value={filters.q}
            onChange={(e) => onChange({ q: e.target.value })}
            placeholder="Search by note, tag, category or account name..."
            className={`${inputCls} pl-10 pr-9 py-2.5 text-sm`}
          />
          {filters.q && (
            <button
              type="button"
              aria-label="Clear keyword"
              onClick={() => onChange({ q: '' })}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl self-start">
          {[
            { id: 'All', label: 'All' },
            { id: 'Expense', label: 'Expenses' },
            { id: 'Income', label: 'Income' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange({ type: t.id })}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                filters.type === t.id
                  ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quick date pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {QUICK_DATES.map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => pickQuickDate(pill.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              filters.quickDate === pill.id
                ? 'bg-sky-500 text-white shadow-sm shadow-sky-500/20'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Detailed filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
        <div>
          <label htmlFor="r15-from" className={labelCls}>From Date</label>
          <input
            id="r15-from"
            type="date"
            value={filters.startDate}
            onChange={(e) => onChange({ startDate: e.target.value, quickDate: 'custom' })}
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="r15-to" className={labelCls}>To Date</label>
          <input
            id="r15-to"
            type="date"
            value={filters.endDate}
            onChange={(e) => onChange({ endDate: e.target.value, quickDate: 'custom' })}
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="r15-min" className={labelCls}>Min Amount</label>
          <input
            id="r15-min"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder="0"
            value={filters.minAmount}
            onChange={(e) => onChange({ minAmount: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="r15-max" className={labelCls}>Max Amount</label>
          <input
            id="r15-max"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder="No limit"
            value={filters.maxAmount}
            onChange={(e) => onChange({ maxAmount: e.target.value })}
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="r15-category" className={labelCls}>Category</label>
          <select
            id="r15-category"
            value={filters.categoryId}
            onChange={(e) => onChange({ categoryId: e.target.value })}
            className={inputCls}
          >
            <option value="">All Categories</option>
            {renderCategoryOptions()}
          </select>
        </div>
        <div>
          <label htmlFor="r15-account" className={labelCls}>Account</label>
          <select
            id="r15-account"
            value={filters.accountId}
            onChange={(e) => onChange({ accountId: e.target.value })}
            className={inputCls}
          >
            <option value="">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc._id} value={acc._id}>
                {acc.name} ({acc.accountType})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="r15-sort" className={labelCls}>Sort By</label>
          <select
            id="r15-sort"
            value={`${filters.sortBy}:${filters.sortOrder}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(':');
              onChange({ sortBy, sortOrder });
            }}
            className={inputCls}
          >
            <option value="date:desc">Date (newest first)</option>
            <option value="date:asc">Date (oldest first)</option>
            <option value="amount:desc">Amount (high to low)</option>
            <option value="amount:asc">Amount (low to high)</option>
          </select>
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={onReset}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        </div>
      </div>

      {/* Payment type chips */}
      <div>
        <span className={labelCls}>Payment Type</span>
        <div className="flex flex-wrap gap-2">
          {paymentTypes.map((type) => {
            const active = filters.paymentTypes.includes(type);
            return (
              <button
                key={type}
                type="button"
                aria-pressed={active}
                onClick={() => togglePayment(type)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                  active
                    ? 'bg-sky-500 text-white border-sky-500 shadow-sm shadow-sky-500/20'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                }`}
              >
                {type}
              </button>
            );
          })}
        </div>
      </div>

      {validationError ? (
        <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
          {validationError}
        </p>
      ) : (
        <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
          <SlidersHorizontal className="w-3 h-3" />
          {activeCount === 0
            ? 'No filters applied - showing every transaction.'
            : `${activeCount} filter${activeCount > 1 ? 's' : ''} applied.`}
        </p>
      )}
    </div>
  );
}
