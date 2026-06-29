import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getProjectSettings,
  updateProjectSettings,
  type ProjectSettings,
} from '../api/projectSettingsApi';
import { ProjectSettingsPage } from './ProjectSettingsPage';

vi.mock('../api/projectSettingsApi', () => ({
  getProjectSettings: vi.fn(),
  updateProjectSettings: vi.fn(),
}));

const currentProject = {
  id: 7,
  name: 'ForgeFlow Demo',
  slug: 'forgeflow-demo',
};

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
  updated_at: '2026-06-29T12:00:00Z',
};

describe('ProjectSettingsPage', () => {
  const onProjectSaved = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getProjectSettings).mockResolvedValue(settings);
    vi.mocked(updateProjectSettings).mockResolvedValue(settings);
  });

  it('loads backend settings into the three form sections', async () => {
    let resolveSettings: (value: ProjectSettings) => void = () => undefined;
    vi.mocked(getProjectSettings).mockReturnValueOnce(new Promise((resolve) => {
      resolveSettings = resolve;
    }));
    render(<ProjectSettingsPage project={currentProject} onProjectSaved={onProjectSaved} />);

    await waitFor(() => expect(getProjectSettings).toHaveBeenCalledWith(7));
    expect(screen.getByText('Loading project settings...')).toBeInTheDocument();
    resolveSettings(settings);
    expect(await screen.findByDisplayValue('ForgeFlow Demo')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Project Details' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Stack Settings' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Timeline' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Django REST Framework')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Settings' })).toBeDisabled();
  });

  it('saves edited values, adopts the response, and refreshes shared project state', async () => {
    const saved = {
      ...settings,
      name: 'Renamed Project',
      database_target: 'PostgreSQL-compatible',
    };
    vi.mocked(updateProjectSettings).mockResolvedValue(saved);
    render(<ProjectSettingsPage project={currentProject} onProjectSaved={onProjectSaved} />);
    const nameInput = await screen.findByLabelText('Project name');

    fireEvent.change(nameInput, { target: { value: ' Renamed Project ' } });
    fireEvent.change(screen.getByLabelText('Database target'), {
      target: { value: 'PostgreSQL-compatible' },
    });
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
    }));
    expect(await screen.findByText('Project settings saved.')).toBeInTheDocument();
    expect(nameInput).toHaveValue('Renamed Project');
    expect(onProjectSaved).toHaveBeenCalledTimes(1);
  });

  it('resets unsaved edits to the last server snapshot', async () => {
    render(<ProjectSettingsPage project={currentProject} onProjectSaved={onProjectSaved} />);
    const nameInput = await screen.findByLabelText('Project name');
    fireEvent.change(nameInput, { target: { value: 'Unsaved name' } });

    fireEvent.click(screen.getByRole('button', { name: 'Reset Changes' }));

    expect(nameInput).toHaveValue('ForgeFlow Demo');
    expect(updateProjectSettings).not.toHaveBeenCalled();
  });

  it('refreshes settings from the backend', async () => {
    render(<ProjectSettingsPage project={currentProject} onProjectSaved={onProjectSaved} />);
    await screen.findByDisplayValue('ForgeFlow Demo');

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    await waitFor(() => expect(getProjectSettings).toHaveBeenCalledTimes(2));
  });

  it('shows client validation errors without sending invalid input', async () => {
    render(<ProjectSettingsPage project={currentProject} onProjectSaved={onProjectSaved} />);
    const backendInput = await screen.findByLabelText('Backend target');
    fireEvent.change(backendInput, { target: { value: ' ' } });
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByLabelText('Target end date'), { target: { value: '2026-09-30' } });

    fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    expect(await screen.findByText('Backend target is required.')).toBeInTheDocument();
    expect(screen.getByText('Target end date must be on or after the start date.')).toBeInTheDocument();
    expect(updateProjectSettings).not.toHaveBeenCalled();
  });

  it('preserves edits and maps serializer errors after a failed save', async () => {
    vi.mocked(updateProjectSettings).mockRejectedValueOnce({
      isAxiosError: true,
      response: { data: { django_version: ['Enter a valid version target.'] } },
    });
    render(<ProjectSettingsPage project={currentProject} onProjectSaved={onProjectSaved} />);
    const versionInput = await screen.findByLabelText('Django version');
    fireEvent.change(versionInput, { target: { value: 'custom-version' } });

    fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    expect(await screen.findByText('Enter a valid version target.')).toBeInTheDocument();
    expect(versionInput).toHaveValue('custom-version');
    expect(onProjectSaved).not.toHaveBeenCalled();
  });

  it('renders reviewer settings as read-only', async () => {
    render(
      <ProjectSettingsPage
        project={currentProject}
        isReviewer
        onProjectSaved={onProjectSaved}
      />,
    );

    expect(await screen.findByLabelText('Project name')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save Settings' })).toBeDisabled();
    expect(screen.getByText('Reviewers can view project settings but cannot edit them.')).toBeInTheDocument();
  });

  it('shows a no-project state without requesting settings', () => {
    render(<ProjectSettingsPage project={null} onProjectSaved={onProjectSaved} />);

    expect(screen.getByText('Select a project before opening Project Settings.')).toBeInTheDocument();
    expect(getProjectSettings).not.toHaveBeenCalled();
  });
});
