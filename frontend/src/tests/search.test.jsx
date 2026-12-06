import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { preferredCurrency: 'BDT' } }),
}));
vi.mock('../context/PrivacyContext', () => ({
  MASK: '••••••',
  usePrivacy: () => ({ balancesHidden: false, formatMoney: (v) => `৳${v}` }),
}));
vi.mock('../api/searchApi', () => ({
  searchTransactions: vi.fn(),
  getSearchOptions: vi.fn(),
}));
vi.mock('../api/accountApi', () => ({ getAccounts: vi.fn() }));
vi.mock('../api/categoryApi', () => ({ getCategories: vi.fn() }));

import { searchTransactions, getSearchOptions } from '../api/searchApi';
import { getAccounts } from '../api/accountApi';
import { getCategories } from '../api/categoryApi';
import AdvancedSearch, { buildParams, validateFilters, countActiveFilters } from '../pages/AdvancedSearch';
import { getQuickRange } from '../components/transactions/AdvancedSearchFilters';

const response = {
  transactions: [
    {
      _id: 't1', type: 'Expense', amount: 450, date: '2026-12-03T10:00:00.000Z', time: '10:00',
      note: 'Lunch with team', tags: ['food'],
      category: { _id: 'c1', name: 'Food & Dining', color: '#f00' },
      account: { _id: 'a1', name: 'My Wallet', accountType: 'Cash', currency: 'BDT' },
    },
    {
      _id: 't2', type: 'Income', amount: 30000, date: '2026-12-01T10:00:00.000Z', time: '09:00',
      note: 'December salary', tags: [],
      category: { _id: 'c2', name: 'Salary', color: '#0a0' },
      account: { _id: 'a2', name: 'City Bank', accountType: 'Bank', currency: 'BDT' },
    },
  ],
  summary: { count: 2, incomeCount: 1, expenseCount: 1, totalIncome: 30000, totalExpense: 450, net: 29550 },
  pagination: { page: 1, limit: 20, total: 2, pages: 1 },
};

const lastParams = () => searchTransactions.mock.calls.at(-1)[0];

beforeEach(() => {
  vi.clearAllMocks();
  searchTransactions.mockResolvedValue(response);
  getSearchOptions.mockResolvedValue({ paymentTypes: ['Cash', 'Bank', 'Mobile Wallet', 'Credit Card'] });
  getAccounts.mockResolvedValue({ accounts: [{ _id: 'a1', name: 'My Wallet', accountType: 'Cash' }] });
  getCategories.mockResolvedValue([{ _id: 'c1', name: 'Food & Dining' }]);
});

describe('R15 helpers', () => {
  const base = {
    q: '', type: 'All', startDate: '', endDate: '', quickDate: 'all', categoryId: '', accountId: '',
    paymentTypes: [], minAmount: '', maxAmount: '', sortBy: 'date', sortOrder: 'desc', page: 1,
  };

  test('buildParams drops empty values and joins payment types', () => {
    expect(buildParams(base)).toEqual({ sortBy: 'date', sortOrder: 'desc', page: 1, limit: 20 });
    expect(
      buildParams({ ...base, q: ' rent ', type: 'Expense', paymentTypes: ['Cash', 'Bank'], minAmount: '100' })
    ).toMatchObject({ q: 'rent', type: 'Expense', paymentType: 'Cash,Bank', minAmount: '100' });
  });

  test('validateFilters catches reversed dates and amounts', () => {
    expect(validateFilters({ ...base, startDate: '2026-12-10', endDate: '2026-12-01' })).toMatch(/From Date/);
    expect(validateFilters({ ...base, minAmount: '500', maxAmount: '100' })).toMatch(/Min Amount/);
    expect(validateFilters(base)).toBe('');
  });

  test('countActiveFilters counts each group once', () => {
    expect(countActiveFilters(base)).toBe(0);
    expect(
      countActiveFilters({ ...base, q: 'x', startDate: '2026-12-01', endDate: '2026-12-31', minAmount: '1', maxAmount: '9' })
    ).toBe(3);
  });

  test('quick date ranges use local calendar days', () => {
    const today = new Date(2026, 11, 15);
    expect(getQuickRange('today', today)).toEqual({ startDate: '2026-12-15', endDate: '2026-12-15' });
    expect(getQuickRange('7days', today)).toEqual({ startDate: '2026-12-09', endDate: '2026-12-15' });
    expect(getQuickRange('month', today)).toEqual({ startDate: '2026-12-01', endDate: '2026-12-15' });
    expect(getQuickRange('lastMonth', today)).toEqual({ startDate: '2026-11-01', endDate: '2026-11-30' });
    expect(getQuickRange('all', today)).toEqual({ startDate: '', endDate: '' });
  });
});

describe('R15 Advanced Search page', () => {
  test('loads every transaction first and shows summary totals', async () => {
    render(<AdvancedSearch />);
    await waitFor(() => expect(screen.getByText('Lunch with team')).toBeTruthy());
    expect(screen.getByText('December salary')).toBeTruthy();
    expect(screen.getByText('৳29550')).toBeTruthy(); // net
    expect(lastParams()).toEqual({ sortBy: 'date', sortOrder: 'desc', page: 1, limit: 20 });
  });

  test('payment type chip and amount range are sent to the API', async () => {
    render(<AdvancedSearch />);
    await waitFor(() => expect(screen.getByText('Lunch with team')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Mobile Wallet' }));
    fireEvent.change(screen.getByLabelText('Min Amount'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Max Amount'), { target: { value: '900' } });

    await waitFor(
      () => expect(lastParams()).toMatchObject({ paymentType: 'Mobile Wallet', minAmount: '100', maxAmount: '900' }),
      { timeout: 2000 }
    );
  });

  test('typing a keyword is debounced into one request', async () => {
    render(<AdvancedSearch />);
    await waitFor(() => expect(searchTransactions).toHaveBeenCalledTimes(1));

    const box = screen.getByLabelText('Search keyword');
    fireEvent.change(box, { target: { value: 'r' } });
    fireEvent.change(box, { target: { value: 're' } });
    fireEvent.change(box, { target: { value: 'rent' } });

    await waitFor(() => expect(lastParams().q).toBe('rent'), { timeout: 2000 });
    expect(searchTransactions).toHaveBeenCalledTimes(2);
  });

  test('invalid amount range shows a message and does not call the API', async () => {
    render(<AdvancedSearch />);
    await waitFor(() => expect(searchTransactions).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Min Amount'), { target: { value: '500' } });
    fireEvent.change(screen.getByLabelText('Max Amount'), { target: { value: '100' } });

    expect(screen.getByRole('alert').textContent).toMatch(/Min Amount/);
    await new Promise((r) => setTimeout(r, 700));
    expect(searchTransactions).toHaveBeenCalledTimes(1);
  });

  test('shows an empty state when nothing matches', async () => {
    searchTransactions.mockResolvedValue({
      transactions: [],
      summary: { count: 0, incomeCount: 0, expenseCount: 0, totalIncome: 0, totalExpense: 0, net: 0 },
      pagination: { page: 1, limit: 20, total: 0, pages: 1 },
    });
    render(<AdvancedSearch />);
    await waitFor(() => expect(screen.getByText('No transactions found')).toBeTruthy());
  });

  test('shows the server error message', async () => {
    searchTransactions.mockRejectedValue({ response: { data: { message: 'boom' } } });
    render(<AdvancedSearch />);
    await waitFor(() => expect(screen.getByText('boom')).toBeTruthy());
  });

  test('Reset Filters clears everything', async () => {
    render(<AdvancedSearch />);
    await waitFor(() => expect(screen.getByText('Lunch with team')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Cash' }));
    fireEvent.click(screen.getByRole('button', { name: /Reset Filters/ }));
    await waitFor(() => expect(lastParams()).toEqual({ sortBy: 'date', sortOrder: 'desc', page: 1, limit: 20 }), {
      timeout: 2000,
    });
  });
});
