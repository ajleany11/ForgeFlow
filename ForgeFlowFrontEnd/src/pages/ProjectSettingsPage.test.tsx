import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProjectMembers, removeProjectMember, updateProjectMemberRole } from '../api/dashboardApi';
import { getProjectSettings, updateProjectSettings, type ProjectSettings } from '../api/projectSettingsApi';
import { ProjectSettingsPage } from './ProjectSettingsPage';

vi.mock('../api/projectSettingsApi', () => ({
  getProjectSettings: vi.fn(),
  updateProjectSettings: vi.fn(),
}));

vi.mock('../api/dashboardApi', async () => {
  const actual = await vi.importActual<typeof import('../api/dashboardApi')>('../api/dashboardApi');
  return {
    ...actual,
    getProjectMembers: vi.fn(),
    removeProjectMember: vi.fn(),
    updateProjectMemberRole: vi.fn(),
  };
});

const currentProject = { id: 7, name: 'ForgeFlow Demo', slug: 'forgeflow-demo' };

const settings: ProjectSettings = {
  project: 7,
  name: 'ForgeFlow Demo',
  description: 'Visual application builder',
  backend_target: 'Django',
  django_version: '6.0.6',
  frontend_framework: 'React TypeScript',
  api_style: 'Django REST Framework',
  database_target: 'SQLite/PostgreSQL-compatible',
  start_date: null,
  target_end_date: null,
  environments: {
    development: { url: '', description: '' },
    staging: { url: '', description: '' },
    production: { url: '', description: '' },
  },
  updated_at: '2026-06-29T12:00:00Z',
};

const members = [
  { id: 1, user_id: 10, username: 'owner', email: 'owner@example.com', full_name: 'Project Owner', initials: 'PO', color: '#6546d8', role: 'owner' },
  { id: 2, user_id: 20, username: 'developer', email: 'dev@example.com', full_name: 'Project Developer', initials: 'PD', color: '#2cad5f', role: 'developer' },
];

describe('ProjectSettingsPage', () => {
  const onProjectSaved = vi.fn();
  const onProjectDeleted = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getProjectSettings).mockResolvedValue(settings);
    vi.mocked(updateProjectSettings).mockResolvedValue(settings);
    vi.mocked(getProjectMembers).mockResolvedValue(members);
    window.history.replaceState({}, '', '/');
  });

  it('loads settings and renders all four query-linked tabs', async () => {
    render(<ProjectSettingsPage project={currentProject} onProjectSaved={onProjectSaved} onProjectDeleted={onProjectDeleted} />);

    expect(await screen.findByDisplayValue('ForgeFlow Demo')).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getByRole('heading', { name: 'Project Details' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Timeline' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /stack/i }));
    expect(screen.getByRole('heading', { name: 'Stack Settings' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Django REST Framework')).toBeInTheDocument();
    expect(window.location.search).toBe('?tab=stack');
  });

  it('saves edits across tabs and refreshes shared project state', async () => {
    const saved = { ...settings, name: 'Renamed Project', database_target: 'PostgreSQL-compatible' };
    vi.mocked(updateProjectSettings).mockResolvedValue(saved);
    render(<ProjectSettingsPage project={currentProject} onProjectSaved={onProjectSaved} onProjectDeleted={onProjectDeleted} />);

    fireEvent.change(await screen.findByLabelText('Project name'), { target: { value: ' Renamed Project ' } });
    fireEvent.click(screen.getByRole('tab', { name: /stack/i }));
    fireEvent.change(screen.getByLabelText('Database target'), { target: { value: 'PostgreSQL-compatible' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    await waitFor(() => expect(updateProjectSettings).toHaveBeenCalledWith(7, {
      name: 'Renamed Project',
      description: 'Visual application builder',
      backend_target: 'Django',
      django_version: '6.0.6',
      frontend_framework: 'React TypeScript',
      api_style: 'Django REST Framework',
      database_target: 'PostgreSQL-compatible',
      start_date: null,
      target_end_date: null,
      environments: settings.environments,
    }));
    expect(await screen.findByText('Project settings saved.')).toBeInTheDocument();
    expect(onProjectSaved).toHaveBeenCalledTimes(1);
  });

  it('resets unsaved edits to the last server snapshot', async () => {
    render(<ProjectSettingsPage project={currentProject} onProjectSaved={onProjectSaved} onProjectDeleted={onProjectDeleted} />);
    const nameInput = await screen.findByLabelText('Project name');
    fireEvent.change(nameInput, { target: { value: 'Unsaved name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Changes' }));

    expect(nameInput).toHaveValue('ForgeFlow Demo');
    expect(updateProjectSettings).not.toHaveBeenCalled();
  });

  it('validates required fields, dates, and environment URLs before saving', async () => {
    render(<ProjectSettingsPage project={currentProject} onProjectSaved={onProjectSaved} onProjectDeleted={onProjectDeleted} />);
    await screen.findByLabelText('Project name');
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByLabelText('Target end date'), { target: { value: '2026-09-30' } });
    fireEvent.click(screen.getByRole('tab', { name: /stack/i }));
    fireEvent.change(screen.getByLabelText('Backend target'), { target: { value: ' ' } });
    fireEvent.click(screen.getByRole('tab', { name: /environments/i }));
    fireEvent.change(screen.getAllByLabelText('Application URL')[1], { target: { value: 'not-a-url' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    expect(await screen.findByText('Enter a valid HTTP or HTTPS URL.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /general/i }));
    expect(screen.getByText('Target end date must be on or after the start date.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /stack/i }));
    expect(screen.getByText('Backend target is required.')).toBeInTheDocument();
    expect(updateProjectSettings).not.toHaveBeenCalled();
  });

  it('renders reviewer settings as read-only', async () => {
    render(
      <ProjectSettingsPage project={currentProject} currentUserRole="reviewer" isReviewer onProjectSaved={onProjectSaved} onProjectDeleted={onProjectDeleted} />,
    );

    expect(await screen.findByLabelText('Project name')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save Settings' })).toBeDisabled();
    expect(screen.getByText('Reviewers can view project settings but cannot edit them.')).toBeInTheDocument();
  });

  it('edits and persists fixed environment configuration', async () => {
    const saved = {
      ...settings,
      environments: {
        ...settings.environments,
        staging: { url: 'https://staging.example.com', description: 'Shared review environment' },
      },
    };
    vi.mocked(updateProjectSettings).mockResolvedValue(saved);
    window.history.replaceState({}, '', '/?tab=environments#project-settings');
    render(<ProjectSettingsPage project={currentProject} onProjectSaved={onProjectSaved} onProjectDeleted={onProjectDeleted} />);

    const urlInputs = await screen.findAllByLabelText('Application URL');
    const descriptions = screen.getAllByLabelText('Description');
    fireEvent.change(urlInputs[1], { target: { value: 'https://staging.example.com' } });
    fireEvent.change(descriptions[1], { target: { value: 'Shared review environment' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    await waitFor(() => expect(updateProjectSettings).toHaveBeenCalledWith(7, expect.objectContaining({ environments: saved.environments })));
  });

  it('renders owner member controls and protects the last owner', async () => {
    window.history.replaceState({}, '', '/?tab=permissions#project-settings');
    render(
      <ProjectSettingsPage project={currentProject} currentUserId={10} currentUserRole="owner" onProjectSaved={onProjectSaved} onProjectDeleted={onProjectDeleted} />,
    );

    expect(await screen.findByText('Project Owner (you)')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Role for Project Owner' })).toBeDisabled();
    const developerRole = screen.getByRole('combobox', { name: 'Role for Project Developer' });
    expect(developerRole).toBeEnabled();
    fireEvent.change(developerRole, { target: { value: 'reviewer' } });
    await waitFor(() => expect(updateProjectMemberRole).toHaveBeenCalledWith(7, 2, 'reviewer'));
  });

  it('shows disabled member controls to non-owners', async () => {
    window.history.replaceState({}, '', '/?tab=permissions#project-settings');
    render(
      <ProjectSettingsPage project={currentProject} currentUserId={20} currentUserRole="developer" onProjectSaved={onProjectSaved} onProjectDeleted={onProjectDeleted} />,
    );

    expect(await screen.findByText(/only project owners can invite/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Invite Member' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Role for Project Developer' })).toBeDisabled();
    expect(removeProjectMember).not.toHaveBeenCalled();
  });

  it('shows a no-project state without requesting settings', () => {
    render(<ProjectSettingsPage project={null} onProjectSaved={onProjectSaved} onProjectDeleted={onProjectDeleted} />);
    expect(screen.getByText('Select a project before opening Project Settings.')).toBeInTheDocument();
    expect(getProjectSettings).not.toHaveBeenCalled();
  });
});
