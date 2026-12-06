import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, AlertOctagon, X, ArrowRight } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';

export default function BudgetAlertBanner({
  alerts = [],
  preferredCurrency = 'BDT',
  isMasked = false,
  showManageLink = true,
}) {
  const [dismissed, setDismissed] = useState(false);

  if (!alerts || alerts.length === 0 || dismissed) {
    return null;
  }

  const exceededAlerts = alerts.filter((a) => a.alertLevel === 'exceeded');
  const warningAlerts = alerts.filter((a) => a.alertLevel === 'warning');

  return (
    <div className="space-y-3">
      {/* Critical 100%+ Over-spend Alert */}
      {exceededAlerts.length > 0 && (
        <div className="relative rounded-2xl border border-rose-300 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/40 p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex-shrink-0">
                <AlertOctagon className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-800 dark:text-rose-300">
                    Budget Limit Exceeded (100%+)
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white">
                    {exceededAlerts.length} {exceededAlerts.length === 1 ? 'Category' : 'Categories'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {exceededAlerts.map((item) => (
                    <div
                      key={item._id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-rose-200 dark:border-rose-800/60 text-[11px] font-semibold text-rose-900 dark:text-rose-200"
                    >
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: item.category?.color || '#EF4444' }}
                      />
                      <span>{item.category?.name || 'Category'}</span>
                      <span className="font-extrabold text-rose-600 dark:text-rose-400">
                        ({item.percentage}%)
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        — {isMasked ? '••••' : formatCurrency(item.spent, preferredCurrency)} /{' '}
                        {isMasked ? '••••' : formatCurrency(item.monthlyLimit, preferredCurrency)}
                      </span>
                    </div>
                  ))}
                </div>
                {showManageLink && (
                  <Link
                    to="/budgets"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:underline pt-0.5"
                  >
                    Review budgets <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>

            <button
              onClick={() => setDismissed(true)}
              className="p-1 rounded-lg text-rose-400 hover:text-rose-600 dark:hover:text-rose-200 transition-colors"
              title="Dismiss Alerts"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Warning 80%–99.9% Alert */}
      {warningAlerts.length > 0 && (
        <div className="relative rounded-2xl border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/35 p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                    Approaching Monthly Limit (80%+)
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-slate-950">
                    {warningAlerts.length} {warningAlerts.length === 1 ? 'Category' : 'Categories'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {warningAlerts.map((item) => (
                    <div
                      key={item._id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800/60 text-[11px] font-semibold text-amber-900 dark:text-amber-200"
                    >
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: item.category?.color || '#F59E0B' }}
                      />
                      <span>{item.category?.name || 'Category'}</span>
                      <span className="font-extrabold text-amber-600 dark:text-amber-400">
                        ({item.percentage}%)
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        — {isMasked ? '••••' : formatCurrency(item.spent, preferredCurrency)} /{' '}
                        {isMasked ? '••••' : formatCurrency(item.monthlyLimit, preferredCurrency)}
                      </span>
                    </div>
                  ))}
                </div>
                {showManageLink && (
                  <Link
                    to="/budgets"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline pt-0.5"
                  >
                    Adjust limits <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>

            {exceededAlerts.length === 0 && (
              <button
                onClick={() => setDismissed(true)}
                className="p-1 rounded-lg text-amber-500 hover:text-amber-700 dark:hover:text-amber-200 transition-colors"
                title="Dismiss Alerts"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
