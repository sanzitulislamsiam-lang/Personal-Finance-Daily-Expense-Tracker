import React, { useState } from 'react';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { usePrivacy, MASK } from '../../context/PrivacyContext';

export default function TrendLineGraph({
  trends = { granularity: 'daily', points: [] },
  granularity,
  onGranularityChange,
  preferredCurrency = 'BDT',
}) {
  const { formatMoney, balancesHidden } = usePrivacy();
  const [chartMode, setChartMode] = useState('line'); // 'line' | 'area'
  const [visibleSeries, setVisibleSeries] = useState({
    income: true,
    expense: true,
    net: false,
  });

  const points = trends?.points || [];
  const activeGranularity = granularity || trends?.granularity || 'daily';

  const toggleSeries = (key) => {
    setVisibleSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Ensure at least one series stays visible
      if (!next.income && !next.expense && !next.net) return prev;
      return next;
    });
  };

  const renderChart = () => {
    const commonChildren = (
      <>
        <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: '#94A3B8' }}
          tickLine={false}
          axisLine={false}
          minTickGap={16}
        />
        <YAxis
          tick={{ fontSize: 11, fill: '#94A3B8' }}
          tickLine={false}
          axisLine={false}
          width={balancesHidden ? 18 : 56}
          tickFormatter={(v) =>
            balancesHidden
              ? ''
              : Math.abs(v) >= 1000
              ? `${Math.round(v / 100) / 10}k`
              : v
          }
        />
        <Tooltip
          formatter={(value, name) => [
            balancesHidden ? MASK : formatMoney(value, preferredCurrency),
            name === 'income' ? 'Income' : name === 'expense' ? 'Expense' : 'Net Savings',
          ]}
          contentStyle={{ borderRadius: 12, fontSize: 12 }}
        />
      </>
    );

    if (chartMode === 'area') {
      return (
        <AreaChart data={points} margin={{ top: 8, right: 14, left: 0, bottom: 0 }}>
          {commonChildren}
          {visibleSeries.income && (
            <Area
              type="monotone"
              dataKey="income"
              stroke="#10B981"
              fill="#10B981"
              fillOpacity={0.18}
              strokeWidth={2.5}
            />
          )}
          {visibleSeries.expense && (
            <Area
              type="monotone"
              dataKey="expense"
              stroke="#EF4444"
              fill="#EF4444"
              fillOpacity={0.16}
              strokeWidth={2.5}
            />
          )}
          {visibleSeries.net && (
            <Area
              type="monotone"
              dataKey="net"
              stroke="#6366F1"
              fill="#6366F1"
              fillOpacity={0.14}
              strokeWidth={2.5}
            />
          )}
        </AreaChart>
      );
    }

    return (
      <LineChart data={points} margin={{ top: 8, right: 14, left: 0, bottom: 0 }}>
        {commonChildren}
        {visibleSeries.income && (
          <Line
            type="monotone"
            dataKey="income"
            stroke="#10B981"
            strokeWidth={3}
            dot={points.length <= 31 ? { r: 2.5 } : false}
            activeDot={{ r: 5 }}
          />
        )}
        {visibleSeries.expense && (
          <Line
            type="monotone"
            dataKey="expense"
            stroke="#EF4444"
            strokeWidth={3}
            dot={points.length <= 31 ? { r: 2.5 } : false}
            activeDot={{ r: 5 }}
          />
        )}
        {visibleSeries.net && (
          <Line
            type="monotone"
            dataKey="net"
            stroke="#6366F1"
            strokeWidth={2.5}
            strokeDasharray="5 4"
            dot={false}
            activeDot={{ r: 4 }}
          />
        )}
      </LineChart>
    );
  };

  return (
    <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-xs space-y-4">
      {/* Header & Interactive Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-500 flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Income &amp; Spending Trends
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {activeGranularity === 'monthly' ? 'Monthly cashflow progression' : 'Daily cashflow progression'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Granularity Toggle */}
          {onGranularityChange && (
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {['daily', 'monthly'].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onGranularityChange(g)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition-all ${
                    activeGranularity === g
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          )}

          {/* Chart Style Toggle */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {['line', 'area'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setChartMode(m)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition-all ${
                  chartMode === m
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Series Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'income', label: 'Income', dot: 'bg-emerald-500' },
          { key: 'expense', label: 'Expense', dot: 'bg-rose-500' },
          { key: 'net', label: 'Net Savings', dot: 'bg-indigo-500' },
        ].map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => toggleSeries(s.key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border transition-all ${
              visibleSeries[s.key]
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                : 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 border-slate-200 dark:border-slate-700'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${s.dot}`} />
            {s.label}
          </button>
        ))}
      </div>

      {/* Chart Area */}
      {points.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 text-center">
          <TrendingUp className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-2" />
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
            No trend data available for this range
          </p>
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {renderChart()}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
