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
  FileText,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Info,
  Printer,
  CreditCard,
  Award,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrivacy, MASK } from '../context/PrivacyContext';
import { getMonthlyReport, getMonthlyHistory } from '../api/reportApi';

const MONTH_OPTIONS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const RATING_STYLES = {
  Excellent: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
  Good: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30',
  Fair: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
  'Needs Attention': 'bg-rose-500/20 text-rose-300 border-rose-400/30',
  'No Activity': 'bg-slate-500/20 text-slate-300 border-slate-400/30',
};

const BUDGET_BADGE = {
  'Within Budget': 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
  'Near Limit': 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400',
  Exceeded: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400',
  'No Budget': 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400',
};

const formatDelta = (pct, invertGood = false) => {
  if (pct === null || pct === undefined) return { text: 'New vs last month', cls: 'text-slate-300' };
  const sign = pct > 0 ? '+' : '';
  const good = invertGood ? pct <= 0 : pct >= 0;
  return {
    text: `${sign}${pct}% vs last month`,
    cls: good ? 'text-emerald-300' : 'text-rose-300',
  };
};

export default function MonthlyReports() {
  const { user } = useAuth();
  const { formatMoney, balancesHidden } = usePrivacy();
  const preferredCurrency = user?.preferredCurrency || 'BDT';

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReportData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [repData, histData] = await Promise.all([
        getMonthlyReport({ month: selectedMonth, year: selectedYear }),
        getMonthlyHistory({ months: 6, endMonth: selectedMonth, endYear: selectedYear }),
      ]);
      setReport(repData);
      setHistory(histData.history || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate monthly summary report.');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const shiftMonth = (delta) => {
    let m = selectedMonth + delta;
    let y = selectedYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setSelectedMonth(m);
    setSelectedYear(y);
  };

  const totals = report?.totals || {
    totalIncome: 0,
    totalExpense: 0,
    netSavings: 0,
    savingsRate: 0,
    expenseToIncomeRatio: 0,
    incomeCount: 0,
    expenseCount: 0,
    avgDailySpend: 0,
  };
  const mom = report?.momComparison || {};
  const health = report?.health || { score: 0, rating: 'No Activity', insights: [] };
  const expenseCategories = report?.expenseCategories || [];
  const incomeCategories = report?.incomeCategories || [];
  const accountBreakdown = report?.accountBreakdown || [];

  const incomeDelta = formatDelta(mom.incomeChangePct, false);
  const expenseDelta = formatDelta(mom.expenseChangePct, true);
  const savingsDelta = formatDelta(mom.savingsChangePct, false);

  const yearChoices = [];
  for (let y = now.getFullYear() - 3; y <= now.getFullYear() + 1; y++) {
    yearChoices.push(y);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 p-6 sm:p-8 text-white shadow-2xl border border-white/5">
        <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 text-xs font-semibold">
              <FileText className="w-3.5 h-3.5" />
              Feature R16 • Monthly Summary Reports
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">
              {report?.period?.label || `${MONTH_OPTIONS[selectedMonth - 1]} ${selectedYear}`} Report
            </h1>
            <p className="text-xs text-slate-300 max-w-xl">
              Automated financial health statement comparing Total Income, Total Expense, Net Savings, and monthly budget adherence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <div className="flex items-center gap-1 bg-white/10 rounded-xl p-1 border border-white/10">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                title="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="bg-transparent text-xs font-bold px-2 py-1 outline-none text-white [&>option]:text-slate-900"
              >
                {MONTH_OPTIONS.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="bg-transparent text-xs font-bold px-2 py-1 outline-none text-white [&>option]:text-slate-900"
              >
                {yearChoices.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                title="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-bold uppercase tracking-wider transition-all"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>

            <button
              type="button"
              onClick={fetchReportData}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider transition-all disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Core Income vs Expense vs Savings + Health Score */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8 pt-6 border-t border-white/10">
          <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
            <div className="flex items-center justify-between text-emerald-300 text-xs font-bold uppercase tracking-wider">
              <span>Total Income</span>
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="text-2xl font-black mt-2">
              {formatMoney(totals.totalIncome, preferredCurrency)}
            </div>
            <div className={`text-[11px] font-semibold mt-1 ${incomeDelta.cls}`}>
              {incomeDelta.text}
            </div>
          </div>

          <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
            <div className="flex items-center justify-between text-rose-300 text-xs font-bold uppercase tracking-wider">
              <span>Total Expense</span>
              <TrendingDown className="w-4 h-4" />
            </div>
            <div className="text-2xl font-black mt-2">
              {formatMoney(totals.totalExpense, preferredCurrency)}
            </div>
            <div className={`text-[11px] font-semibold mt-1 ${expenseDelta.cls}`}>
              {expenseDelta.text}
            </div>
          </div>

          <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
            <div className="flex items-center justify-between text-cyan-300 text-xs font-bold uppercase tracking-wider">
              <span>Net Savings</span>
              <PiggyBank className="w-4 h-4" />
            </div>
            <div
              className={`text-2xl font-black mt-2 ${
                totals.netSavings >= 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {totals.netSavings >= 0 ? '+' : ''}
              {formatMoney(totals.netSavings, preferredCurrency)}
            </div>
            <div className={`text-[11px] font-semibold mt-1 ${savingsDelta.cls}`}>
              Savings rate: {totals.savingsRate}% ({savingsDelta.text})
            </div>
          </div>

          <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
            <div className="flex items-center justify-between text-amber-300 text-xs font-bold uppercase tracking-wider">
              <span>Health Score</span>
              <Award className="w-4 h-4" />
            </div>
            <div className="flex items-baseline gap-2.5 mt-2">
              <span className="text-2xl font-black">
                {health.score}
                <span className="text-sm text-slate-400 font-bold">/100</span>
              </span>
              <span
                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                  RATING_STYLES[health.rating] || RATING_STYLES['No Activity']
                }`}
              >
                {health.rating}
              </span>
            </div>
            <div className="text-[11px] text-slate-300 mt-1">
              Avg daily spend: {formatMoney(totals.avgDailySpend, preferredCurrency)}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Automated Financial Health Insights */}
      <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Automated Financial Health Assessment
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Generated from savings ratio, cashflow surplus, budget discipline, and month-over-month trends
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {health.insights?.map((item, idx) => (
            <div
              key={idx}
              className={`p-4 rounded-2xl border text-xs space-y-1 ${
                item.type === 'positive'
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/70 dark:border-emerald-800/50'
                  : item.type === 'warning'
                  ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200/70 dark:border-amber-800/50'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                {item.type === 'positive' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : item.type === 'warning' ? (
                  <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                ) : (
                  <Info className="w-4 h-4 text-sky-500 shrink-0" />
                )}
                <span>{item.title}</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 6-Month Income vs Expense Chart + Rollup Table */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-xs space-y-4">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              6-Month Income vs. Expense Comparison
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Visualizing monthly inflow vs outflow leading up to {MONTH_OPTIONS[selectedMonth - 1]}
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={history} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
                <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: '#94A3B8' }} tickLine={false} axisLine={false} />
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
                    name === 'totalIncome' ? 'Income' : 'Expense',
                  ]}
                  contentStyle={{ borderRadius: 12, fontSize: 12 }}
                  labelStyle={{ color: '#0F172A', fontWeight: 700 }}
                />
                <Bar dataKey="totalIncome" fill="#10B981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="totalExpense" fill="#EF4444" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-xs space-y-4 overflow-hidden">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              6-Month Summary Ledger
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Click any month row to inspect its detailed report
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3">Month</th>
                  <th className="py-2.5 px-2 text-right">Income</th>
                  <th className="py-2.5 px-2 text-right">Expense</th>
                  <th className="py-2.5 px-2 text-right">Savings</th>
                  <th className="py-2.5 pl-2 text-right">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {history.map((row) => {
                  const isCurrent = row.month === selectedMonth && row.year === selectedYear;
                  return (
                    <tr
                      key={`${row.year}-${row.month}`}
                      onClick={() => {
                        setSelectedMonth(row.month);
                        setSelectedYear(row.year);
                      }}
                      className={`cursor-pointer transition-colors ${
                        isCurrent
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 font-bold'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2.5 pr-3 text-slate-800 dark:text-slate-100">
                        {row.label}
                      </td>
                      <td className="py-2.5 px-2 text-right text-emerald-600 dark:text-emerald-400">
                        {formatMoney(row.totalIncome, preferredCurrency)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-rose-600 dark:text-rose-400">
                        {formatMoney(row.totalExpense, preferredCurrency)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-bold ${
                          row.netSavings >= 0
                            ? 'text-slate-900 dark:text-white'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatMoney(row.netSavings, preferredCurrency)}
                      </td>
                      <td className="py-2.5 pl-2 text-right text-slate-500 dark:text-slate-400">
                        {row.savingsRate}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Category Breakdown vs Budget + Income Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Expense Categories vs Budget */}
        <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-xs space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Expense Categories vs. Monthly Budget
          </h2>
          {expenseCategories.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              No expense records in this month.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 px-2 text-right">Spent</th>
                    <th className="py-2.5 px-2 text-right">Budget</th>
                    <th className="py-2.5 pl-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {expenseCategories.map((cat) => (
                    <tr key={cat.categoryId}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className="font-bold text-slate-800 dark:text-slate-100">
                            {cat.name}
                          </span>
                          <span className="text-[10px] text-slate-400">({cat.percentage}%)</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-slate-900 dark:text-white">
                        {formatMoney(cat.amount, preferredCurrency)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-500">
                        {cat.budgetLimit ? formatMoney(cat.budgetLimit, preferredCurrency) : '—'}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            BUDGET_BADGE[cat.budgetStatus] || BUDGET_BADGE['No Budget']
                          }`}
                        >
                          {cat.budgetStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Income Sources & Account Cashflow */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Income Sources Breakdown
            </h2>
            {incomeCategories.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No income records in this month.
              </p>
            ) : (
              <div className="space-y-2.5">
                {incomeCategories.map((cat) => (
                  <div key={cat.categoryId} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        {cat.name}
                      </span>
                      <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                        {formatMoney(cat.amount, preferredCurrency)} ({cat.percentage}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${cat.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-indigo-500" />
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Account Cashflow Summary
              </h2>
            </div>
            {accountBreakdown.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No active accounts found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-2 pr-2">Account</th>
                      <th className="py-2 px-2 text-right">Inflow</th>
                      <th className="py-2 px-2 text-right">Outflow</th>
                      <th className="py-2 pl-2 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {accountBreakdown.map((acc) => (
                      <tr key={acc.accountId}>
                        <td className="py-2 pr-2 font-bold text-slate-800 dark:text-slate-100">
                          {acc.name}
                        </td>
                        <td className="py-2 px-2 text-right text-emerald-600 dark:text-emerald-400">
                          {formatMoney(acc.monthlyIncome, acc.currency)}
                        </td>
                        <td className="py-2 px-2 text-right text-rose-600 dark:text-rose-400">
                          {formatMoney(acc.monthlyExpense, acc.currency)}
                        </td>
                        <td className="py-2 pl-2 text-right font-bold text-slate-900 dark:text-white">
                          {formatMoney(acc.currentBalance, acc.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
