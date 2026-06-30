import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fallbackDashboardData } from '../api/dashboardApi';
import { Dashboard } from './Dashboard';

describe('Dashboard activity navigation', () => {
  it('opens the full Activity page from both dashboard controls', () => {
    const onNavigate = vi.fn();
    render(
      <Dashboard
        data={fallbackDashboardData}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
        onLogout={vi.fn()}
        onNavigate={onNavigate}
        onOpenCreateProject={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'All Activity' }));
    fireEvent.click(screen.getByRole('link', { name: /view all activity/i }));

    expect(onNavigate).toHaveBeenCalledTimes(2);
    expect(onNavigate).toHaveBeenNthCalledWith(1, 'Activity');
    expect(onNavigate).toHaveBeenNthCalledWith(2, 'Activity');
  });
});
