import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  BarChart3,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  AlertCircle,
  CreditCard,
  Flame,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrivacy, MASK } from '../context/PrivacyContext';
import { getAnalyticsDashboard } from '../api/analyticsApi';
import { getAccounts } from '../api/accountApi';
import SpendingPieChart from '../components/analytics/SpendingPieChart';
import TrendLineGraph from '../components/analytics/TrendLineGraph';

const PERIOD_OPTIONS = [
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: 'month', label: 'This Month' },
  { key: '90d', label: '90 Days' },
  { key: '6m', label: '6 Months' },
  { key: '1y', label: '1 Year' },
  { key: 'all', label: 'All Time' },
  { key: 'custom', label: 'Custom' },
];

export default function Analytics() {
  const { user } = useAuth();
  const { formatMoney, balancesHidden } = usePrivacy();
  const preferredCurrency = user?.preferredCurrency || 'BDT';

  const [period, setPeriod] = useState('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [accountId, setAccountId] = useState('');
  const [granularity, setGranularity] = useState('');

  const [accounts, setAccounts] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getAccounts()
      .then((res) => setAccounts(res.accounts || []))
      .catch(() => {});
  }, []);

  const fetchDashboard = useCallback(async () => {
    if (period === 'custom' && startDate && endDate && startDate > endDate) {
      setError('Start date cannot be after end date.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const params = { period };
      if (period === 'custom') {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }
      if (accountId) params.accountId = accountId;
      if (granularity) params.granularity = granularity;

      const data = await getAnalyticsDashboard(params);
      setDashboard(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load visual analytics.');
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate, accountId, granularity]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handlePeriodChange = (nextPeriod) => {
    setPeriod(nextPeriod);
    setGranularity(''); // Let backend auto-select optimal granularity unless explicitly toggled
  };

  const summary = dashboard?.summary || {
    totalIncome: 0,
    totalExpense: 0,
    netSavings: 0,
    savingsRate: 0,
    transactionCount: 0,
    incomeCount: 0,
    expenseCount: 0,
    avgExpense: 0,
    totalAccountBalance: 0,
  };

  const accountComparison = dashboard?.accountComparison || [];
  const topExpenses = dashboard?.topExpenses || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 sm:p-8 text-white shadow-2xl border border-white/5">
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/25 text-indigo-300 text-xs font-semibold">
              <BarChart3 className="w-3.5 h-3.5" />
              Feature R14 • Visual Analytics Dashboard
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">Financial Analytics</h1>
            <p className="text-xs text-slate-300 max-w-xl">
              Explore interactive category pie charts, income vs. expense trend graphs, and account cashflow breakdowns.
            </p>
          </div>

          <button
            onClick={fetchDashboard}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white font-bold text-xs tracking-wider uppercase transition-all disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Summary KPIs inside Banner */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8 pt-6 border-t border-white/10">
          <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
            <div className="flex items-center justify-between text-emerald-300 text-xs font-bold uppercase tracking-wider">
              <span>Total Income</span>
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="text-2xl font-black mt-2">
              {formatMoney(summary.totalIncome, preferredCurrency)}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              {summary.incomeCount} inflow transaction(s)
            </div>
          </div>

          <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
            <div className="flex items-center justify-between text-rose-300 text-xs font-bold uppercase tracking-wider">
              <span>Total Expense</span>
              <TrendingDown className="w-4 h-4" />
            </div>
            <div className="text-2xl font-black mt-2">
              {formatMoney(summary.totalExpense, preferredCurrency)}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              Avg {formatMoney(summary.avgExpense, preferredCurrency)} / {summary.expenseCount} expense(s)
            </div>
          </div>

          <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
            <div className="flex items-center justify-between text-indigo-300 text-xs font-bold uppercase tracking-wider">
              <span>Net Cashflow</span>
              <PiggyBank className="w-4 h-4" />
            </div>
            <div
              className={`text-2xl font-black mt-2 ${
                summary.netSavings >= 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {summary.netSavings >= 0 ? '+' : ''}
              {formatMoney(summary.netSavings, preferredCurrency)}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              Savings rate: {summary.savingsRate}%
            </div>
          </div>

          <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
            <div className="flex items-center justify-between text-cyan-300 text-xs font-bold uppercase tracking-wider">
              <span>Total Balance</span>
              <Wallet className="w-4 h-4" />
            </div>
            <div className="text-2xl font-black mt-2">
              {formatMoney(summary.totalAccountBalance, preferredCurrency)}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              Across {accounts.length} active account(s)
            </div>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-[#121826] p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => handlePeriodChange(opt.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  period === opt.key
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none"
            >
              <option value="">All Accounts</option>
              {accounts.map((acc) => (
                <option key={acc._id} value={acc._id}>
                  {acc.name} ({acc.accountType})
                </option>
              ))}
            </select>
          </div>
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Calendar className="w-4 h-4 text-indigo-500" />
              <span className="font-bold">Custom Range:</span>
            </div>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
            />
          </div>
        )}
      </div>

      {/* Error Alert */}
      {error && (
        <div className="flex items-center gap-2.5 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Primary Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <TrendLineGraph
          trends={dashboard?.trends}
          granularity={granularity}
          onGranularityChange={setGranularity}
          preferredCurrency={preferredCurrency}
        />

        <SpendingPieChart
          expenseBreakdown={dashboard?.expenseBreakdown}
          incomeBreakdown={dashboard?.incomeBreakdown}
          preferredCurrency={preferredCurrency}
        />
      </div>

      {/* Secondary Insights Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Account Comparison Bar Chart */}
        <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 text-cyan-500 flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Account Cashflow Comparison
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Income vs. spending per payment account
                </p>
              </div>
            </div>
          </div>

          {accountComparison.length === 0 ? (
            <p className="text-xs text-slate-400 py-10 text-center">
              No account activity recorded yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={accountComparison} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} tickLine={false} axisLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                    tickLine={false}
                    axisLine={false}
                    width={balancesHidden ? 18 : 56}
                    tickFormatter={(v) => (balancesHidden ? '' : v >= 1000 ? `${Math.round(v / 100) / 10}k` : v)}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      balancesHidden ? MASK : formatMoney(value, preferredCurrency),
                      name === 'income' ? 'Income' : 'Expense',
                    ]}
                    contentStyle={{ borderRadius: 12, fontSize: 12 }}
                  />
                  <Bar dataKey="income" fill="#10B981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" fill="#EF4444" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Top Expenses in Period */}
        <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-500 flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Top Expenses in Period
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Highest single spending transactions
              </p>
            </div>
          </div>

          {topExpenses.length === 0 ? (
            <p className="text-xs text-slate-400 py-10 text-center">
              No expenses logged during this timeframe.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {topExpenses.map((exp, idx) => (
                <li key={exp._id || idx} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-black text-slate-500 flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {exp.note || exp.category?.name || 'Expense'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {exp.category?.name || 'General'} ·{' '}
                        {exp.account?.name || 'Account'} ·{' '}
                        {exp.date ? new Date(exp.date).toLocaleDateString() : ''}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-black text-rose-600 dark:text-rose-400 shrink-0">
                    {formatMoney(exp.amount, exp.account?.currency || preferredCurrency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
