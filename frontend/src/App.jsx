import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { PrivacyProvider } from './context/PrivacyContext';
import Navbar from './components/common/Navbar';
import Sidebar from './components/common/Sidebar';
import ProtectedRoute from './components/common/ProtectedRoute';
import PinLock from './components/common/PinLock';
import Profile from './pages/Profile';
import Accounts from './pages/Accounts';
import ExpenseLog from './pages/ExpenseLog';
import IncomeLog from './pages/IncomeLog';
import Categories from './pages/Categories';
import BudgetView from './pages/BudgetView';
import Goals from './pages/Goals';
import RecurringTransactions from './pages/RecurringTransactions';
import Forecast from './pages/Forecast';
import AdvancedSearch from './pages/AdvancedSearch';
import AuditLog from './pages/AuditLog';
import Debts from './pages/Debts';
import Analytics from './pages/Analytics';
import SplitBills from './pages/SplitBills';
import MonthlyReports from './pages/MonthlyReports';
import ExportData from './pages/ExportData';
import Reminders from './pages/Reminders';
import Login from './pages/Login';

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <ThemeProvider>
      <AuthProvider>
        <PrivacyProvider>
          <Router>
            <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex font-sans transition-colors duration-300">
              <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
              <div className="flex-1 flex flex-col min-w-0">
                <Navbar onMenuClick={() => setSidebarOpen(true)} />
                <main className="flex-1">
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <Profile />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/accounts"
                    element={
                      <ProtectedRoute>
                        <PinLock section="accounts">
                          <Accounts />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/expenses"
                    element={
                      <ProtectedRoute>
                        <PinLock section="transactions">
                          <ExpenseLog />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/income"
                    element={
                      <ProtectedRoute>
                        <PinLock section="transactions">
                          <IncomeLog />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/categories"
                    element={
                      <ProtectedRoute>
                        <Categories />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/budgets"
                    element={
                      <ProtectedRoute>
                        <PinLock section="budgets">
                          <BudgetView />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/goals"
                    element={
                      <ProtectedRoute>
                        <PinLock section="goals">
                          <Goals />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/recurring"
                    element={
                      <ProtectedRoute>
                        <PinLock section="transactions">
                          <RecurringTransactions />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/forecast"
                    element={
                      <ProtectedRoute>
                        <PinLock section="analytics">
                          <Forecast />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/search"
                    element={
                      <ProtectedRoute>
                        <PinLock section="transactions">
                          <AdvancedSearch />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/activity"
                    element={
                      <ProtectedRoute>
                        <AuditLog />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/debts"
                    element={
                      <ProtectedRoute>
                        <PinLock section="debts">
                          <Debts />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/analytics"
                    element={
                      <ProtectedRoute>
                        <PinLock section="analytics">
                          <Analytics />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/split-bills"
                    element={
                      <ProtectedRoute>
                        <PinLock section="transactions">
                          <SplitBills />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/reports"
                    element={
                      <ProtectedRoute>
                        <PinLock section="analytics">
                          <MonthlyReports />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/export"
                    element={
                      <ProtectedRoute>
                        <PinLock section="analytics">
                          <ExportData />
                        </PinLock>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/reminders"
                    element={
                      <ProtectedRoute>
                        <Reminders />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/" element={<Navigate to="/accounts" replace />} />
                </Routes>
                </main>
              </div>
            </div>
          </Router>
        </PrivacyProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
