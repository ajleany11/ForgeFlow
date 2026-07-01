import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Sidebar } from './Sidebar';

const navigationLabels = [
  'Dashboard',
  'Architecture',
  'Models & Routing',
  'Database Explorer',
  'UI Builder',
  'Workflows',
  'API Designer',
  'Tasks',
  'Sprints',
  'Timeline',
  'Milestones',
  'Discussions',
  'Activity',
  'Team',
  'Code Generation',
  'Git Integration',
  'Deployments',
  'Project Settings',
] as const;

const renderSidebar = (onNavigate = vi.fn()) => {
  render(
    <Sidebar
      activePage="Project Settings"
      sprint={{ name: 'Sprint 1', dateRange: 'Jun 1 - Jun 14', progress: 40 }}
      currentProjectId={null}
      onNavigate={onNavigate}
      onAddSprint={vi.fn()}
    />,
  );

  return onNavigate;
};

describe('Sidebar settings navigation', () => {
  it('uses the ForgeFlow mark and preserves Dashboard navigation from the brand button', () => {
    const onNavigate = renderSidebar();

    const mark = screen.getByRole('img', { name: 'ForgeFlow logo mark' });
    expect(mark).toHaveStyle({ width: '40px', height: '40px' });

    fireEvent.click(screen.getByRole('button', { name: /forgeflow logo mark forgeflow/i }));
    expect(onNavigate).toHaveBeenCalledWith('Dashboard');
  });

  it('shows Project Settings as the only Settings destination', () => {
    const onNavigate = renderSidebar();

    const settingsSection = screen.getByText('Settings').parentElement;
    expect(settingsSection).not.toBeNull();
    expect(within(settingsSection as HTMLElement).getByRole('link', { name: /project settings/i })).toHaveClass('active');
    expect(screen.queryByRole('link', { name: /^environments$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^permissions$/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /project settings/i }));
    expect(onNavigate).toHaveBeenCalledWith('Project Settings');
  });

  it('renders a lucide icon beside every unchanged navigation label', () => {
    renderSidebar();

    expect(screen.getByText('Design')).toBeInTheDocument();
    expect(screen.getByText('Collaboration')).toBeInTheDocument();
    expect(screen.getByText('Development')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();

    navigationLabels.forEach((label) => {
      const link = screen.getByRole('link', { name: label });
      expect(link.querySelector('svg.ff-nav-icon[aria-hidden="true"]')).not.toBeNull();
      expect(within(link).getByText(label)).toHaveClass('ff-nav-text');
    });

    expect(document.querySelectorAll('.ff-sidebar-nav a svg.ff-nav-icon')).toHaveLength(navigationLabels.length);
    ['Home', 'Arch', 'Data', 'DB', 'UI', 'Flow', 'API', 'Task', 'Spr', 'Time', 'Mil', 'Chat', 'Act', 'Code', 'Git', 'Ship', 'Set'].forEach((abbreviation) => {
      expect(screen.queryByText(abbreviation)).not.toBeInTheDocument();
    });
  });

  it('keeps every navigation item wired to its existing page identifier', () => {
    const onNavigate = renderSidebar();

    navigationLabels.forEach((label) => {
      fireEvent.click(screen.getByRole('link', { name: label }));
      expect(onNavigate).toHaveBeenLastCalledWith(label);
    });
  });
});
