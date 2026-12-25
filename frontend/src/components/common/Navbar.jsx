import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { usePrivacy } from '../../context/PrivacyContext';
import NotificationBell from './NotificationBell';
import { LogOut, Sun, Moon, Eye, EyeOff, Lock, Menu } from 'lucide-react';

const PAGE_TITLES = {
  '/accounts': 'Accounts & Balances',
  '/expenses': 'Daily Expense Tracker',
  '/income': 'Income Log',
  '/categories': 'Categories & Subcategories',
  '/budgets': 'Monthly Budgets',
  '/goals': 'Savings Goal Tracker',
  '/recurring': 'Recurring Transactions',
  '/split-bills': 'Split Bills & Shared Expenses',
  '/forecast': 'Expense Forecast',
  '/search': 'Advanced Search & Filter',
  '/debts': 'Lend & Borrow Tracker',
  '/analytics': 'Visual Analytics',
  '/reports': 'Monthly Summary Reports',
  '/export': 'Data Export Center',
  '/reminders': 'Automated Reminders',
  '/activity': 'Activity & Audit Log',
  '/profile': 'Profile & Security',
};

export default function Navbar({ onMenuClick }) {
  const { user, logoutUser } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { balancesHidden, toggleBalances, hasActiveLocks, isUnlocked, lockNow } = usePrivacy();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logoutUser();
    navigate('/login');
  };

  const pageTitle = PAGE_TITLES[location.pathname] || 'FinancePulse';

  return (
    <header className="bg-white/70 dark:bg-[#0E1322]/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 sticky top-0 z-30 transition-colors duration-300">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center gap-4">
          {/* Left: Mobile Menu + Brand OR Desktop Page Title */}
          <div className="flex items-center gap-3 min-w-0">
            {user && (
              <button
                onClick={onMenuClick}
                className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}

            {/* Mobile / Logged-out Brand */}
            <Link
              to={user ? '/accounts' : '/login'}
              className={`flex items-center gap-2.5 group ${user ? 'lg:hidden' : ''}`}
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-cyan-500 flex items-center justify-center p-2 shadow-lg shadow-emerald-500/25 border border-white/20 shrink-0">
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
              <span className="font-extrabold text-slate-900 dark:text-white tracking-tight text-base whitespace-nowrap">
                Finance<span className="text-emerald-500">Pulse</span>
              </span>
            </Link>

            {/* Desktop Current Page Label */}
            {user && (
              <h2 className="hidden lg:block text-sm font-bold text-slate-700 dark:text-slate-200 truncate">
                {pageTitle}
              </h2>
            )}
          </div>

          {/* Right: Controls & User */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-amber-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all border border-slate-200 dark:border-slate-700"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            {user && (
              <button
                onClick={toggleBalances}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all border border-slate-200 dark:border-slate-700"
                title={balancesHidden ? 'Show balances' : 'Hide balances'}
                aria-label={balancesHidden ? 'Show balances' : 'Hide balances'}
              >
                {balancesHidden ? (
                  <EyeOff className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            )}

            {/* R19: reminder bell */}
            {user && <NotificationBell />}

            {user && hasActiveLocks && isUnlocked && (
              <button
                onClick={lockNow}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/50 transition-all border border-amber-200 dark:border-amber-800/60 text-xs font-bold whitespace-nowrap"
                title="Lock protected sections now"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lock now</span>
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/profile"
                  className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-colors border border-transparent hover:border-slate-200/60 dark:hover:border-slate-700/60"
                >
                  <div className="relative shrink-0">
                    <img
                      src={
                        user.avatar ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150'
                      }
                      alt="avatar"
                      className="w-8 h-8 rounded-full object-cover ring-2 ring-emerald-500/20"
                    />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-white dark:ring-slate-900"></span>
                  </div>
                  <div className="hidden sm:block text-left whitespace-nowrap">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight">
                      {user.name}
                    </div>
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                      Standard Plan
                    </div>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-200/60 dark:border-emerald-800/60 ml-1 whitespace-nowrap">
                    {user.preferredCurrency || 'BDT'}
                  </span>
                </Link>

                <button
                  onClick={handleLogout}
                  title="Sign out"
                  className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="text-xs font-semibold px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl hover:shadow-md hover:shadow-emerald-500/20 transition-all whitespace-nowrap"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
