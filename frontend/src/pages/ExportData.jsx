import React, { useState, useEffect, useCallback } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  FileJson,
  Calendar,
  Filter,
  CheckCircle2,
  AlertCircle,
  Layers,
  Target,
  PiggyBank,
  Receipt,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePrivacy } from '../context/PrivacyContext';
import { getExportPreview, downloadExportFile } from '../api/exportApi';
import { formatCurrency } from '../utils/formatCurrency';

const DATASETS = [
  {
    key: 'transactions',
    title: 'Transactions',
    desc: 'All logged expenses & income with categories, accounts, notes, and tags.',
    icon: Receipt,
    color: 'text-emerald-500',
  },
  {
    key: 'budgets',
    title: 'Monthly Budgets',
    desc: 'Category-wise monthly spending limits and budget notes.',
    icon: Target,
    color: 'text-indigo-500',
  },
  {
    key: 'goals',
    title: 'Savings Goals',
    desc: 'Target savings milestones, progress percentages, and completion status.',
    icon: PiggyBank,
    color: 'text-cyan-500',
  },
  {
    key: 'summary',
    title: 'Full Financial Summary',
    desc: 'Combined snapshot of net worth, accounts, budgets, goals, and cash flow.',
    icon: Layers,
    color: 'text-violet-500',
  },
];

export default function ExportData() {
  const { user } = useAuth();
  const { balancesHidden } = usePrivacy();

  const [dataset, setDataset] = useState('transactions');
  const [txType, setTxType] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [downloadingFormat, setDownloadingFormat] = useState('');
  const [notification, setNotification] = useState({ type: '', message: '' });

  const fetchPreview = useCallback(async () => {
    try {
      setLoadingPreview(true);
      const params = { dataset };
      if (dataset === 'transactions' || dataset === 'summary') {
        if (txType !== 'all') params.type = txType;
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }
      const data = await getExportPreview(params);
      setPreview(data);
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to load export preview.',
      });
    } finally {
      setLoadingPreview(false);
    }
  }, [dataset, txType, startDate, endDate]);

  useEffect(() => {
    fetchPreview();
  }, [fetchPreview]);

  const handleDownload = async (format) => {
    try {
      setDownloadingFormat(format);
      setNotification({ type: '', message: '' });
      const params = {};
      if (dataset === 'transactions' || dataset === 'summary') {
        if (txType !== 'all') params.type = txType;
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }
      const filename = await downloadExportFile(dataset, format, params);
      setNotification({
        type: 'success',
        message: `Downloaded ${filename} successfully!`,
      });
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || `Failed to export ${format.toUpperCase()} file.`,
      });
    } finally {
      setDownloadingFormat('');
    }
  };

  const formatMoney = (val) => {
    if (balancesHidden) return '••••••';
    return formatCurrency(val || 0, user?.preferredCurrency);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-900 via-[#0E172A] to-indigo-950/60 dark:from-[#0E1322] dark:via-[#111932] dark:to-indigo-950/40 rounded-3xl p-6 sm:p-8 border border-slate-800/80 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Download className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Data Export Center
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Download your financial records in CSV, PDF, or JSON format for backups or reporting.
            </p>
          </div>
        </div>
      </div>

      {/* Notification */}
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

      {/* Dataset Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {DATASETS.map((item) => {
          const Icon = item.icon;
          const selected = dataset === item.key;
          return (
            <button
              key={item.key}
              onClick={() => setDataset(item.key)}
              className={`text-left p-5 rounded-2xl border transition-all ${
                selected
                  ? 'bg-emerald-500/10 dark:bg-emerald-500/15 border-emerald-500 shadow-md'
                  : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <Icon className={`w-5 h-5 ${item.color}`} />
                {selected && (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500 text-white">
                    Selected
                  </span>
                )}
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {item.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {item.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters (shown for Transactions & Summary) */}
      {(dataset === 'transactions' || dataset === 'summary') && (
        <div className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
            <Filter className="w-3.5 h-3.5" />
            Optional Date &amp; Type Filters
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                Transaction Type
              </label>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">All (Expenses &amp; Income)</option>
                <option value="Expense">Expenses Only</option>
                <option value="Income">Income Only</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                Start Date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                End Date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Preview & Download Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Live Preview */}
        <div className="lg:col-span-2 bg-white dark:bg-[#111827] rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Export Preview
            </h2>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {loadingPreview ? '...' : `${preview?.count || 0} records`}
            </span>
          </div>

          {loadingPreview ? (
            <p className="text-sm text-slate-400 py-6">Loading preview...</p>
          ) : !preview || preview.count === 0 ? (
            <p className="text-sm text-slate-400 py-6">
              No records match the current selection.
            </p>
          ) : (
            <>
              {preview.dataset === 'transactions' && (
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <div className="text-slate-500 font-bold uppercase">Income</div>
                    <div className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {formatMoney(preview.totals.totalIncome)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                    <div className="text-slate-500 font-bold uppercase">Expense</div>
                    <div className="text-sm font-extrabold text-red-600 dark:text-red-400 mt-0.5">
                      {formatMoney(preview.totals.totalExpense)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                    <div className="text-slate-500 font-bold uppercase">Net</div>
                    <div className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">
                      {formatMoney(preview.totals.net)}
                    </div>
                  </div>
                </div>
              )}

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {preview.sample?.map((row) => (
                  <div
                    key={row.id}
                    className="py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {row.label}
                      </span>
                      <span className="text-slate-400 ml-2">
                        {row.period} {row.account ? `• ${row.account}` : ''}
                      </span>
                    </div>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {row.type === 'Expense' ? '-' : ''}
                      {formatMoney(row.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Download Format Buttons */}
        <div className="bg-white dark:bg-[#111827] rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white mb-1">
              Download Format
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Choose a file format to download immediately.
            </p>
          </div>

          <div className="space-y-3">
            <button
              onClick={() => handleDownload('csv')}
              disabled={Boolean(downloadingFormat)}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-md shadow-emerald-500/20 transition disabled:opacity-50"
            >
              <span className="flex items-center gap-2.5">
                <FileSpreadsheet className="w-4 h-4" />
                {downloadingFormat === 'csv' ? 'Exporting CSV...' : 'Download CSV'}
              </span>
              <span className="text-[11px] opacity-80">.csv</span>
            </button>

            <button
              onClick={() => handleDownload('pdf')}
              disabled={Boolean(downloadingFormat)}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-bold shadow-md shadow-indigo-500/20 transition disabled:opacity-50"
            >
              <span className="flex items-center gap-2.5">
                <FileText className="w-4 h-4" />
                {downloadingFormat === 'pdf' ? 'Generating PDF...' : 'Download PDF'}
              </span>
              <span className="text-[11px] opacity-80">.pdf</span>
            </button>

            <button
              onClick={() => handleDownload('json')}
              disabled={Boolean(downloadingFormat)}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold border border-slate-700 transition disabled:opacity-50"
            >
              <span className="flex items-center gap-2.5">
                <FileJson className="w-4 h-4" />
                {downloadingFormat === 'json' ? 'Exporting JSON...' : 'Download JSON'}
              </span>
              <span className="text-[11px] opacity-80">.json</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
