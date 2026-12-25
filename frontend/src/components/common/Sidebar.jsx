import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  CreditCard,
  TrendingDown,
  TrendingUp,
  Repeat,
  SearchCheck,
  FolderTree,
  Target,
  PiggyBank,
  ArrowLeftRight,
  BarChart3,
  LineChart,
  Users,
  FileText,
  Download,
  BellRing,
  History,
  User,
  X,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/accounts', label: 'Accounts', icon: CreditCard, color: 'text-emerald-500' },
    ],
  },
  {
    label: 'Transactions',
    items: [
      { to: '/expenses', label: 'Expenses', icon: TrendingDown, color: 'text-red-500' },
      { to: '/income', label: 'Income', icon: TrendingUp, color: 'text-emerald-500' },
      { to: '/recurring', label: 'Recurring', icon: Repeat, color: 'text-indigo-500' },
      { to: '/split-bills', label: 'Split Bills', icon: Users, color: 'text-indigo-500' },
      { to: '/search', label: 'Search', icon: SearchCheck, color: 'text-sky-500' },
      { to: '/categories', label: 'Categories', icon: FolderTree, color: 'text-emerald-500' },
    ],
  },
  {
    label: 'Planning',
    items: [
      { to: '/budgets', label: 'Budgets', icon: Target, color: 'text-indigo-500' },
      { to: '/goals', label: 'Goals', icon: PiggyBank, color: 'text-emerald-500' },
      { to: '/debts', label: 'Lend & Borrow', icon: ArrowLeftRight, color: 'text-teal-500' },
      { to: '/reminders', label: 'Reminders', icon: BellRing, color: 'text-emerald-500' },
    ],
  },
  {
    label: 'Insights',
    items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3, color: 'text-indigo-500' },
      { to: '/reports', label: 'Reports', icon: FileText, color: 'text-emerald-500' },
      { to: '/export', label: 'Export Data', icon: Download, color: 'text-indigo-500' },
      { to: '/forecast', label: 'Forecast', icon: LineChart, color: 'text-violet-500' },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/activity', label: 'Activity Log', icon: History, color: 'text-emerald-500' },
      { to: '/profile', label: 'Profile & Security', icon: User, color: 'text-emerald-500' },
    ],
  },
];

export default function Sidebar({ isOpen, onClose }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return null;

  const isActive = (path) => location.pathname === path;

  const renderLinks = () => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            {group.label}
          </div>
          <div className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    active
                      ? 'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${item.color}`} />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  const BrandLogo = () => (
    <Link to="/accounts" onClick={onClose} className="flex items-center gap-2.5 group">
      <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-cyan-500 flex items-center justify-center p-2 shadow-lg shadow-emerald-500/25 group-hover:scale-105 transition-transform border border-white/20 shrink-0">
        <svg viewBox="0 0 36 36" fill="none" className="w-full h-full">
          <path
            d="M3 18 L10 18 L15 8 L21 26 L27 13 L31 18 L34 18"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M27 6 L28.2 9.5 L32 10.7 L28.2 11.9 L27 15.4 L25.8 11.9 L22 10.7 L25.8 9.5 Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>
      <div className="whitespace-nowrap">
        <span className="font-extrabold text-slate-900 dark:text-white tracking-tight text-base">
          Finance<span className="text-emerald-500">Pulse</span>
        </span>
        <span className="block text-[9px] font-bold text-slate-400 dark:text-slate-500 -mt-1 uppercase tracking-widest">
          Personal Wealth
        </span>
      </div>
    </Link>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-white/80 dark:bg-[#0E1322]/90 backdrop-blur-xl border-r border-slate-200/80 dark:border-slate-800/80 sticky top-0 h-screen z-40">
        <div className="h-16 px-4 flex items-center border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
          <BrandLogo />
        </div>
        {renderLinks()}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white dark:bg-[#0E1322] border-r border-slate-200 dark:border-slate-800 flex flex-col h-full z-10 shadow-2xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
              <BrandLogo />
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderLinks()}
          </aside>
        </div>
      )}
    </>
  );
}
