import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  SearchCheck,
  TrendingUp,
  TrendingDown,
  Wallet,
  ListFilter,
  CreditCard,
  Tag,
  Clock,
  Paperclip,
  ChevronLeft,
  ChevronRight,
  SearchX,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrivacy } from '../context/PrivacyContext';
import { searchTransactions, getSearchOptions } from '../api/searchApi';
import { getCategories } from '../api/categoryApi';
import { getAccounts } from '../api/accountApi';
import useDebounce from '../hooks/useDebounce';
import AdvancedSearchFilters, { PAYMENT_TYPES } from '../components/transactions/AdvancedSearchFilters';

const PAGE_SIZE = 20;

const INITIAL_FILTERS = {
  q: '',
  type: 'All',
  startDate: '',
  endDate: '',
  quickDate: 'all',
  categoryId: '',
  accountId: '',
  paymentTypes: [],
  minAmount: '',
  maxAmount: '',
  sortBy: 'date',
  sortOrder: 'desc',
  page: 1,
};

const EMPTY_SUMMARY = {
  count: 0,
  incomeCount: 0,
  expenseCount: 0,
  totalIncome: 0,
  totalExpense: 0,
  net: 0,
};

// Client-side check so we do not send requests the server would reject
export const validateFilters = (f) => {
  if (f.startDate && f.endDate && f.startDate > f.endDate) {
    return '"From Date" cannot be after "To Date".';
  }
  if (f.minAmount !== '' && f.maxAmount !== '' && Number(f.minAmount) > Number(f.maxAmount)) {
    return '"Min Amount" cannot be greater than "Max Amount".';
  }
  if ((f.minAmount !== '' && Number(f.minAmount) < 0) || (f.maxAmount !== '' && Number(f.maxAmount) < 0)) {
    return 'Amounts cannot be negative.';
  }
  return '';
};

// Turns the form state into the query-string params the API expects (empty ones are dropped)
export const buildParams = (f) => {
  const params = {
    q: f.q.trim(),
    type: f.type === 'All' ? '' : f.type,
    startDate: f.startDate,
    endDate: f.endDate,
    categoryId: f.categoryId,
    accountId: f.accountId,
    paymentType: f.paymentTypes.join(','),
    minAmount: f.minAmount,
    maxAmount: f.maxAmount,
    sortBy: f.sortBy,
    sortOrder: f.sortOrder,
    page: f.page,
    limit: PAGE_SIZE,
  };
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined));
};

export const countActiveFilters = (f) =>
  [
    f.q.trim() !== '',
    f.type !== 'All',
    Boolean(f.startDate || f.endDate),
    Boolean(f.categoryId),
    Boolean(f.accountId),
    f.paymentTypes.length > 0,
    f.minAmount !== '' || f.maxAmount !== '',
  ].filter(Boolean).length;

export default function AdvancedSearch() {
  const { user } = useAuth();
  const { formatMoney } = usePrivacy();
  const currency = user?.preferredCurrency;

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [paymentTypes, setPaymentTypes] = useState(PAYMENT_TYPES);

  const [results, setResults] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, limit: PAGE_SIZE });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Wait until the user stops typing before calling the API
  const debouncedFilters = useDebounce(filters, 400);
  const validationError = useMemo(() => validateFilters(filters), [filters]);
  const requestId = useRef(0);

  // Any change to a filter jumps back to page 1 (unless the change IS the page)
  const updateFilters = (patch) =>
    setFilters((prev) => ({ ...prev, page: 1, ...patch }));

  const resetFilters = () => setFilters(INITIAL_FILTERS);

  // Load dropdown data once (extra helpers must never break the page)
  useEffect(() => {
    (async () => {
      try {
        const [accRes, catRes, opts] = await Promise.all([
          getAccounts(),
          getCategories(),
          getSearchOptions().catch(() => null),
        ]);
        setAccounts(accRes?.accounts || []);
        setCategories(Array.isArray(catRes) ? catRes : catRes?.categories || []);
        if (opts?.paymentTypes?.length) setPaymentTypes(opts.paymentTypes);
      } catch (err) {
        console.error('Failed to load search filter options:', err);
      }
    })();
  }, []);

  // Run the search whenever the (debounced) filters change
  useEffect(() => {
    if (validateFilters(debouncedFilters)) return undefined;

    const id = ++requestId.current;
    setLoading(true);
    setError('');

    searchTransactions(buildParams(debouncedFilters))
      .then((data) => {
        if (id !== requestId.current) return; // an older request finished late - ignore it
        setResults(data.transactions || []);
        setSummary(data.summary || EMPTY_SUMMARY);
        setPagination(data.pagination || { page: 1, pages: 1, total: 0, limit: PAGE_SIZE });
      })
      .catch((err) => {
        if (id !== requestId.current) return;
        setResults([]);
        setError(err.response?.data?.message || 'Failed to search transactions.');
      })
      .finally(() => {
        if (id === requestId.current) setLoading(false);
      });

    return undefined;
  }, [debouncedFilters]);

  const activeCount = countActiveFilters(filters);
  const goToPage = (page) => setFilters((prev) => ({ ...prev, page }));

  const kpis = [
    {
      label: 'Matching Transactions',
      value: summary.count,
      note: `${summary.expenseCount} expense • ${summary.incomeCount} income`,
      icon: ListFilter,
      tone: 'bg-sky-50 dark:bg-sky-950/50 text-sky-500',
      text: 'text-slate-900 dark:text-white',
    },
    {
      label: 'Total Income',
      value: formatMoney(summary.totalIncome, currency),
      note: 'Of the matching results',
      icon: TrendingUp,
      tone: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500',
      text: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Total Expense',
      value: formatMoney(summary.totalExpense, currency),
      note: 'Of the matching results',
      icon: TrendingDown,
      tone: 'bg-red-50 dark:bg-red-950/50 text-red-500',
      text: 'text-red-600 dark:text-red-400',
    },
    {
      label: 'Net',
      value: formatMoney(summary.net, currency),
      note: 'Income minus expense',
      icon: Wallet,
      tone: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-500',
      text:
        summary.net < 0
          ? 'text-red-600 dark:text-red-400'
          : 'text-slate-900 dark:text-white',
    },
  ];

  const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const to = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-sky-600 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-sky-500/25">
          <SearchCheck className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Advanced Search
          </h1>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Feature R15 • Search every transaction by date, category, amount and payment type
          </p>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, note, icon: Icon, tone, text }) => (
          <div
            key={label}
            className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-sm"
          >
            <div className="flex justify-between items-start">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {label}
              </span>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${tone}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div className={`mt-3 text-2xl font-black tracking-tight ${text}`}>{value}</div>
            <p className="text-[10px] font-semibold text-slate-400 mt-1">{note}</p>
          </div>
        ))}
      </div>

      <AdvancedSearchFilters
        filters={filters}
        onChange={updateFilters}
        onReset={resetFilters}
        accounts={accounts}
        categories={categories}
        paymentTypes={paymentTypes}
        activeCount={activeCount}
        validationError={validationError}
      />

      {/* Results */}
      <div className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Results ({pagination.total})
          </h2>
          {pagination.total > 0 && (
            <span className="text-xs text-slate-400 font-medium">
              Showing {from}-{to} of {pagination.total}
            </span>
          )}
        </div>

        {error ? (
          <div className="p-6 flex items-center gap-2 text-xs font-semibold text-red-600 dark:text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        ) : loading ? (
          <div className="p-12 text-center text-slate-400 text-sm animate-pulse">Searching...</div>
        ) : results.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
              <SearchX className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-700 dark:text-slate-200">
              No transactions found
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {activeCount > 0
                ? 'Nothing matches your current filters. Try widening the date or amount range, or reset the filters.'
                : "You haven't logged any transactions yet."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-800/50 text-slate-400 font-semibold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3.5">Date & Time</th>
                  <th className="px-6 py-3.5">Type</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Account / Payment Type</th>
                  <th className="px-6 py-3.5">Notes</th>
                  <th className="px-6 py-3.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {results.map((tx) => {
                  const isIncome = tx.type === 'Income';
                  const txCurrency = tx.account?.currency || currency;
                  return (
                    <tr
                      key={tx._id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {new Date(tx.date).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {tx.time || '12:00'}
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold ${
                            isIncome
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              : 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                          }`}
                        >
                          {isIncome ? (
                            <TrendingUp className="w-3 h-3" />
                          ) : (
                            <TrendingDown className="w-3 h-3" />
                          )}
                          {tx.type}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-white shadow-sm"
                          style={{ backgroundColor: tx.category?.color || '#64748B' }}
                        >
                          <Tag className="w-3 h-3" />
                          {tx.category?.parentCategory?.name
                            ? `${tx.category.parentCategory.name} > `
                            : ''}
                          {tx.category?.name || 'General'}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-slate-400" />
                          <div>
                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                              {tx.account?.name || 'Deleted Account'}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {tx.account?.accountType || 'Account'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 max-w-xs">
                        <div className="text-slate-700 dark:text-slate-300 truncate">
                          {tx.note || <span className="text-slate-400 italic">No notes</span>}
                        </div>
                        {tx.tags?.length > 0 && (
                          <div className="flex items-center gap-1 mt-1 flex-wrap">
                            {tx.tags.map((t, i) => (
                              <span
                                key={i}
                                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-500"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                        {tx.receiptUrl && (
                          <a
                            href={tx.receiptUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            <Paperclip className="w-3 h-3" />
                            Receipt
                          </a>
                        )}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span
                          className={`font-extrabold text-sm ${
                            isIncome
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatMoney(tx.amount, txCurrency)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!error && pagination.pages > 1 && (
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() => goToPage(pagination.page - 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Page {pagination.page} of {pagination.pages}
            </span>
            <button
              type="button"
              disabled={pagination.page >= pagination.pages || loading}
              onClick={() => goToPage(pagination.page + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
