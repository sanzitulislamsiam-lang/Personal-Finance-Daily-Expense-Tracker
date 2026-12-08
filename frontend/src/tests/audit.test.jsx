import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, test, expect, beforeEach } from 'vitest';

vi.mock('../api/auditApi', () => ({ getAuditLogs: vi.fn() }));

import { getAuditLogs } from '../api/auditApi';
import AuditLog from '../pages/AuditLog';

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
describe('R20 activity history page', () => {
  const log = (over = {}) => ({
    _id: 'l1',
    action: 'CREATE',
    entityType: 'Account',
    description: 'Created account "Brac Bank"',
    changedFields: [],
    timestamp: new Date().toISOString(),
    ...over,
  });

  test('renders the entries with action, description and changed fields', async () => {
    getAuditLogs.mockResolvedValue({
      logs: [log(), log({ _id: 'l2', action: 'UPDATE', description: 'Updated account "Brac Bank"', changedFields: ['name', 'balance'] })],
      page: 1,
      pages: 1,
      total: 2,
    });
    render(<AuditLog />);
    expect(await screen.findByText('Created account "Brac Bank"')).toBeInTheDocument();
    expect(screen.getByText('Updated account "Brac Bank"')).toBeInTheDocument();
    expect(screen.getByText(/changed: name, balance/)).toBeInTheDocument();
    expect(screen.getByText('2 entries')).toBeInTheDocument();
  });

  test('filters are sent to the API and can be cleared', async () => {
    getAuditLogs.mockResolvedValue({ logs: [log()], page: 1, pages: 1, total: 1 });
    render(<AuditLog />);
    await screen.findByText('Created account "Brac Bank"');

    await userEvent.selectOptions(screen.getByLabelText('Filter by action'), 'DELETE');
    await waitFor(() =>
      expect(getAuditLogs).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'DELETE', page: 1 }))
    );
    await userEvent.selectOptions(screen.getByLabelText('Filter by type'), 'Account');
    await waitFor(() =>
      expect(getAuditLogs).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'DELETE', entityType: 'Account' }))
    );

    await userEvent.click(screen.getByText('Clear filters'));
    await waitFor(() =>
      expect(getAuditLogs).toHaveBeenLastCalledWith(expect.objectContaining({ action: '', entityType: '' }))
    );
  });

  test('search waits for typing to stop, then asks the API', async () => {
    getAuditLogs.mockResolvedValue({ logs: [], page: 1, pages: 1, total: 0 });
    render(<AuditLog />);
    await screen.findByText(/No activity yet/);
    await userEvent.type(screen.getByLabelText('Search activity'), 'bkash');
    await waitFor(() => expect(getAuditLogs).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'bkash' })));
    expect(getAuditLogs.mock.calls.filter(([p]) => p.search === 'b' || p.search === 'bk')).toHaveLength(0);
  });

  test('pagination buttons change the page', async () => {
    getAuditLogs.mockResolvedValue({ logs: [log()], page: 1, pages: 3, total: 40 });
    render(<AuditLog />);
    await screen.findByText('Created account "Brac Bank"');
    expect(screen.getByLabelText('Previous page')).toBeDisabled();

    await userEvent.click(screen.getByLabelText('Next page'));
    await waitFor(() => expect(getAuditLogs).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));
  });

  test('empty-with-filters message and error message', async () => {
    getAuditLogs.mockResolvedValueOnce({ logs: [log()], page: 1, pages: 1, total: 1 });
    render(<AuditLog />);
    await screen.findByText('Created account "Brac Bank"');

    getAuditLogs.mockResolvedValue({ logs: [], page: 1, pages: 1, total: 0 });
    await userEvent.selectOptions(screen.getByLabelText('Filter by action'), 'LOGIN');
    expect(await screen.findByText('No activity matches these filters.')).toBeInTheDocument();

    getAuditLogs.mockRejectedValue({ response: { data: { message: 'action must be one of: ...' } } });
    await userEvent.selectOptions(screen.getByLabelText('Filter by action'), 'UPDATE');
    expect(await screen.findByText(/action must be one of/)).toBeInTheDocument();
  });
});

