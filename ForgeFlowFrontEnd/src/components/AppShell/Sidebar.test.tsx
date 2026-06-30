import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Sidebar } from './Sidebar';

describe('Sidebar settings navigation', () => {
  it('shows Project Settings as the only Settings destination', () => {
    const onNavigate = vi.fn();
    render(
      <Sidebar
        activePage="Project Settings"
        sprint={{ name: 'Sprint 1', dateRange: 'Jun 1 - Jun 14', progress: 40 }}
        onNavigate={onNavigate}
        onAddSprint={vi.fn()}
      />,
    );

    const settingsSection = screen.getByText('Settings').parentElement;
    expect(settingsSection).not.toBeNull();
    expect(within(settingsSection as HTMLElement).getByRole('link', { name: /project settings/i })).toHaveClass('active');
    expect(screen.queryByRole('link', { name: /^environments$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^permissions$/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /project settings/i }));
    expect(onNavigate).toHaveBeenCalledWith('Project Settings');
  });
});
