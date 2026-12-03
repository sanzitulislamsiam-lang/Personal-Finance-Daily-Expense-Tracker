import React, { useState, useEffect, useCallback } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import {
  LineChart as LineChartIcon,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Minus,
  CalendarClock,
  AlertCircle,
  Info,
  Target,
  Gauge,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrivacy, MASK } from '../context/PrivacyContext';
import { getForecast } from '../api/forecastApi';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const CONFIDENCE_STYLES = {
  low: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  medium: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  high: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
};

const BUDGET_STATUS = {
  exceeded: { label: 'Over budget', badge: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800', bar: 'bg-rose-500' },
  'at-risk': { label: 'Will exceed', badge: 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800', bar: 'bg-orange-500' },
  watch: { label: 'Close to limit', badge: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800', bar: 'bg-amber-500' },
  'on-track': { label: 'On track', badge: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800', bar: 'bg-emerald-500' },
};

const formatDay = (value) =>
  new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export default function Forecast() {
  const { user } = useAuth();
  const { formatMoney, balancesHidden } = usePrivacy();
  const currency = user?.preferredCurrency;

  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchForecast = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getForecast();
      setForecast(data);
    } catch (err) {
      // 423 (PIN required) is handled globally by the axios interceptor / PinLock
      setError(err.response?.data?.message || 'Failed to load the expense forecast');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchForecast();
  }, [fetchForecast]);

  const money = (value) => formatMoney(value, currency);

  const trendMeta = {
    rising: { Icon: TrendingUp, text: 'Spending is speeding up', color: 'text-rose-300' },
    falling: { Icon: TrendingDown, text: 'Spending is slowing down', color: 'text-emerald-300' },
    steady: { Icon: Minus, text: 'Spending is steady', color: 'text-slate-300' },
  };

  const hasData =
    forecast && (forecast.spentSoFar > 0 || forecast.upcomingBills.count > 0 || forecast.futureDatedTotal > 0);

  const monthProgress = forecast ? Math.round((forecast.daysElapsed / forecast.daysInMonth) * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-violet-950 to-slate-900 p-6 sm:p-8 text-white shadow-2xl border border-white/5">
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/15 border border-violet-400/25 text-violet-300 text-xs font-semibold">
              <LineChartIcon className="w-3.5 h-3.5" />
              Predictive Forecasting
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight">Expense Forecast</h1>
            <p className="text-xs text-slate-300 max-w-xl">
              Projects your total spending for{' '}
              {forecast ? `${MONTH_NAMES[forecast.month - 1]} ${forecast.year}` : 'this month'} from your daily
              spending velocity and the recurring bills still to come.
            </p>
          </div>

          <button
            onClick={fetchForecast}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white font-bold text-xs tracking-wider uppercase transition-all disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {forecast && (
          <>
            {/* KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8 pt-6 border-t border-white/10">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Projected Month-End</span>
                <div className="text-3xl font-black text-white mt-0.5">{money(forecast.projectedTotal)}</div>
                <span className="text-[10px] text-violet-300">
                  Likely {money(forecast.range.low)} – {money(forecast.range.high)}
                </span>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Spent So Far</span>
                <div className="text-2xl font-black text-white mt-0.5">{money(forecast.spentSoFar)}</div>
                <span className="text-[10px] text-slate-400">
                  Day {forecast.daysElapsed} of {forecast.daysInMonth}
                </span>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Daily Velocity</span>
                <div className="text-2xl font-black text-white mt-0.5">{money(forecast.dailyVelocity)}<span className="text-xs font-semibold text-slate-400"> /day</span></div>
                <span className={`inline-flex items-center gap-1 text-[10px] font-semibold ${trendMeta[forecast.velocityTrend].color}`}>
                  {React.createElement(trendMeta[forecast.velocityTrend].Icon, { className: 'w-3 h-3' })}
                  {trendMeta[forecast.velocityTrend].text} (last 7 days: {money(forecast.recentVelocity)}/day)
                </span>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Upcoming Bills</span>
                <div className="text-2xl font-black text-white mt-0.5">{money(forecast.upcomingBills.total)}</div>
                <span className="text-[10px] text-slate-400">
                  {forecast.upcomingBills.count} scheduled payment{forecast.upcomingBills.count === 1 ? '' : 's'} left
                </span>
              </div>
            </div>

            {/* Month progress + confidence */}
            <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1">
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400" style={{ width: `${monthProgress}%` }} />
                </div>
                <span className="text-[10px] text-slate-400">{monthProgress}% of the month has passed · {forecast.daysRemaining} days left</span>
              </div>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold capitalize ${CONFIDENCE_STYLES[forecast.confidence]}`}>
                <Gauge className="w-3.5 h-3.5" />
                {forecast.confidence} confidence
              </span>
            </div>
          </>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 rounded-2xl flex items-center gap-3 text-xs font-semibold border shadow-sm bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading */}
      {loading && !forecast && (
        <div className="text-center py-16 text-slate-400 animate-pulse text-sm">Calculating your forecast...</div>
      )}

      {/* Empty state */}
      {forecast && !hasData && (
        <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 text-center py-16 px-6 space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-3xl bg-violet-50 dark:bg-violet-950/40 text-violet-500 flex items-center justify-center mx-auto">
            <LineChartIcon className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">Nothing to forecast yet</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Log a few expenses this month and the forecast will predict where your spending is heading.
          </p>
        </div>
      )}

      {forecast && hasData && (
        <>
          {/* Chart */}
          <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">Cumulative spending this month</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Solid line = actual, dashed line = projected. Steps in the dashed line are upcoming bills.</p>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5"><span className="w-4 h-0.5 bg-emerald-500" />Actual</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-violet-500" />Projected</span>
              </div>
            </div>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={forecast.dailySeries} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.2} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94A3B8' }} tickLine={false} axisLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#94A3B8' }}
                    tickLine={false}
                    axisLine={false}
                    width={balancesHidden ? 16 : 56}
                    tickFormatter={(v) => (balancesHidden ? '' : v >= 1000 ? `${Math.round(v / 100) / 10}k` : v)}
                  />
                  <Tooltip
                    formatter={(value, name) => [balancesHidden ? MASK : money(value), name === 'actual' ? 'Actual' : 'Projected']}
                    labelFormatter={(day) => `${MONTH_NAMES[forecast.month - 1]} ${day}`}
                    contentStyle={{ borderRadius: 12, fontSize: 12 }}
                  />
                  <ReferenceLine x={forecast.daysElapsed} stroke="#94A3B8" strokeDasharray="4 4" label={{ value: 'Today', fontSize: 10, fill: '#94A3B8', position: 'top' }} />
                  <Line type="monotone" dataKey="actual" stroke="#10B981" strokeWidth={3} dot={false} connectNulls={false} />
                  <Line type="stepAfter" dataKey="projected" stroke="#8B5CF6" strokeWidth={3} strokeDasharray="6 5" dot={false} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Upcoming bills */}
            <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-violet-500" />
                <h2 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">Upcoming recurring bills</h2>
              </div>

              {forecast.upcomingBills.items.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                  No recurring bills left this month. Add some on the Recurring page to improve the forecast.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {forecast.upcomingBills.items.map((bill, i) => (
                    <li key={`${bill.scheduleId}-${i}`} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{bill.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {bill.overdue ? (
                            <span className="text-rose-500 font-semibold">Overdue (was due {formatDay(bill.dueDate)})</span>
                          ) : (
                            <>Due {formatDay(bill.date)}</>
                          )}{' '}
                          · {bill.frequency}
                          {!bill.autoProcess && ' · manual'}
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 whitespace-nowrap">{money(bill.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Budget outlook */}
            <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-indigo-500" />
                <h2 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">Budget outlook</h2>
              </div>

              {forecast.budgets.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                  Set category budgets to see which ones you are on course to exceed this month.
                </p>
              ) : (
                <div className="space-y-4">
                  {forecast.budgets.map((b) => {
                    const meta = BUDGET_STATUS[b.status];
                    const scale = Math.max(b.monthlyLimit, b.projected, b.spent) || 1;
                    return (
                      <div key={b.budgetId} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{b.category.name}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${meta.badge}`}>{meta.label}</span>
                        </div>
                        {/* bar: light = projected, solid = spent so far, tick = limit */}
                        <div className="relative h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className={`absolute inset-y-0 left-0 rounded-full ${meta.bar} opacity-30`} style={{ width: `${(b.projected / scale) * 100}%` }} />
                          <div className={`absolute inset-y-0 left-0 rounded-full ${meta.bar}`} style={{ width: `${(b.spent / scale) * 100}%` }} />
                          <div className="absolute inset-y-0 w-0.5 bg-slate-700 dark:bg-slate-200" style={{ left: `${Math.min(99, (b.monthlyLimit / scale) * 100)}%` }} />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Spent {money(b.spent)} · projected {money(b.projected)} of {money(b.monthlyLimit)}
                          {b.overBy > 0 && <span className="text-rose-500 font-semibold"> (over by {money(b.overBy)})</span>}
                          {b.safeDailySpend !== null && b.status !== 'exceeded' && (
                            <> · stay under {money(b.safeDailySpend)}/day to keep within budget</>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Category projections */}
          {forecast.categories.length > 0 && (
            <div className="bg-white dark:bg-[#121826] rounded-3xl border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">Projected spending by category</h2>
              <div className="space-y-3">
                {forecast.categories.map((c) => (
                  <div key={c.category._id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.category.color || '#94A3B8' }} />
                        {c.category.name}
                      </span>
                      <span className="font-extrabold text-slate-800 dark:text-slate-100">
                        {money(c.projected)} <span className="text-[10px] font-semibold text-slate-400">({c.share}%)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, c.share)}%`, backgroundColor: c.category.color || '#94A3B8' }} />
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Spent {money(c.spent)}
                      {c.upcoming > 0 && <> · {money(c.upcoming)} scheduled</>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* How it works */}
          <div className="flex gap-3 p-4 rounded-2xl bg-violet-50 dark:bg-violet-950/20 border border-violet-200/70 dark:border-violet-900/50 text-[11px] text-violet-900 dark:text-violet-200 leading-relaxed">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-violet-500" />
            <p>
              <strong>How this is calculated:</strong> projected total = spent so far + (daily velocity × days remaining) + upcoming
              recurring bills. Daily velocity is your everyday spending so far divided by the days elapsed. Recurring bills that were
              already paid are not part of the velocity, so they are never counted twice. The range compares your month-to-date average
              with your last 7 days. It is an estimate, not a guarantee.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
