import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { vi, describe, test, expect } from 'vitest';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { preferredCurrency: 'BDT' } }),
}));
vi.mock('../context/PrivacyContext', () => ({
  MASK: '••••••',
  usePrivacy: () => ({ balancesHidden: false, formatMoney: (v) => `৳${v}` }),
}));
vi.mock('../api/forecastApi', () => ({
  getForecast: vi.fn(),
}));

import { getForecast } from '../api/forecastApi';
import Forecast from '../pages/Forecast';

global.ResizeObserver = global.ResizeObserver || class { observe() {} unobserve() {} disconnect() {} };

const base = {
  month: 12, year: 2026, daysInMonth: 31, daysElapsed: 15, daysRemaining: 16,
  spentSoFar: 2500, dailyVelocity: 100, recentVelocity: 150, velocityTrend: 'rising',
  projectedTotal: 4900, range: { low: 4900, high: 5300 }, confidence: 'medium',
  futureDatedTotal: 0,
  upcomingBills: { count: 1, total: 500, overdueCount: 0, items: [
    { scheduleId: 's1', title: 'Netflix', amount: 500, frequency: 'Monthly', autoProcess: true,
      dueDate: '2026-12-25T00:00:00.000Z', date: '2026-12-25T00:00:00.000Z', overdue: false },
  ] },
  categories: [{ category: { _id: 'c1', name: 'Food', color: '#f00' }, spent: 1500, upcoming: 0, projected: 3100, share: 63 }],
  budgets: [{ budgetId: 'b1', category: { _id: 'c1', name: 'Food' }, monthlyLimit: 2500, spent: 1500,
    projected: 3100, projectedPercent: 124, overBy: 600, safeDailySpend: 62.5, status: 'at-risk' }],
  dailySeries: Array.from({ length: 31 }, (_, i) => ({ day: i + 1, actual: i < 15 ? i * 100 : null, projected: i >= 14 ? i * 150 : null })),
};

describe('R9 Forecast page', () => {
  test('shows projected total, upcoming bill and budget warning', async () => {
    getForecast.mockResolvedValue(base);
    render(<Forecast />);
    await waitFor(() => expect(screen.getByText('৳4900')).toBeTruthy());
    expect(screen.getByText('Netflix')).toBeTruthy();
    expect(screen.getByText('Will exceed')).toBeTruthy();
    expect(screen.getByText(/medium confidence/i)).toBeTruthy();
  });

  test('shows empty state when there is nothing to forecast', async () => {
    getForecast.mockResolvedValue({ ...base, spentSoFar: 0, upcomingBills: { count: 0, total: 0, items: [] }, categories: [], budgets: [] });
    render(<Forecast />);
    await waitFor(() => expect(screen.getByText('Nothing to forecast yet')).toBeTruthy());
  });

  test('shows an error message when the request fails', async () => {
    getForecast.mockRejectedValue({ response: { data: { message: 'boom' } } });
    render(<Forecast />);
    await waitFor(() => expect(screen.getByText('boom')).toBeTruthy());
  });
});
