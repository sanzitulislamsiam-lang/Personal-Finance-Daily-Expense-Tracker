import React, { useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { PieChart as PieChartIcon } from 'lucide-react';
import { usePrivacy, MASK } from '../../context/PrivacyContext';

const FALLBACK_COLORS = [
  '#6366F1',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#06B6D4',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
];

export default function SpendingPieChart({
  expenseBreakdown = { total: 0, breakdown: [] },
  incomeBreakdown = { total: 0, breakdown: [] },
  preferredCurrency = 'BDT',
}) {
  const { formatMoney, balancesHidden } = usePrivacy();
  const [activeType, setActiveType] = useState('Expense');
  const [hoveredId, setHoveredId] = useState(null);

  const currentData = activeType === 'Income' ? incomeBreakdown : expenseBreakdown;
  const items = currentData?.breakdown || [];
  const total = currentData?.total || 0;

  return (
    <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
      {/* Header & Expense/Income Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-500 flex items-center justify-center">
            <PieChartIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Category Breakdown
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {activeType === 'Expense' ? 'Where your money goes' : 'Sources of your income'}
            </p>
          </div>
        </div>

        <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {['Expense', 'Income'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveType(t)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                activeType === t
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 text-center">
          <PieChartIcon className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-2" />
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
            No {activeType.toLowerCase()} transactions in this period
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Try expanding the date range or switching accounts
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          {/* Donut Chart */}
          <div className="relative h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={items}
                  dataKey="amount"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={90}
                  paddingAngle={2}
                  onMouseEnter={(_, idx) => setHoveredId(items[idx]?.categoryId || null)}
                  onMouseLeave={() => setHoveredId(null)}
                >
                  {items.map((entry, idx) => (
                    <Cell
                      key={entry.categoryId}
                      fill={entry.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length]}
                      stroke="transparent"
                      opacity={hoveredId && hoveredId !== entry.categoryId ? 0.45 : 1}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name, props) => [
                    balancesHidden
                      ? `${MASK} (${props?.payload?.percentage || 0}%)`
                      : `${formatMoney(value, preferredCurrency)} (${props?.payload?.percentage || 0}%)`,
                    name,
                  ]}
                  contentStyle={{ borderRadius: 12, fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Center Total Label */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                Total {activeType}
              </span>
              <span className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                {formatMoney(total, preferredCurrency)}
              </span>
            </div>
          </div>

          {/* Interactive Legend List */}
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {items.map((item, idx) => {
              const color = item.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
              const isHighlighted = hoveredId === item.categoryId;

              return (
                <div
                  key={item.categoryId}
                  onMouseEnter={() => setHoveredId(item.categoryId)}
                  onMouseLeave={() => setHoveredId(null)}
                  className={`p-2.5 rounded-2xl border transition-all cursor-default ${
                    isHighlighted
                      ? 'bg-slate-50 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700'
                      : 'border-slate-100 dark:border-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {item.name}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">({item.count})</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {formatMoney(item.amount, preferredCurrency)}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 ml-1.5">
                        {item.percentage}%
                      </span>
                    </div>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-1.5 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${item.percentage}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
