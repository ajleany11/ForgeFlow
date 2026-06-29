import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import {
  getProjectSettings,
  updateProjectSettings,
  type UpdateProjectSettingsPayload,
} from './projectSettingsApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

describe('projectSettingsApi', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches settings from the nested project endpoint', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { project: 7 } });

    await getProjectSettings(7);

    expect(api.get).toHaveBeenCalledWith('/projects/7/settings/');
  });

  it('patches settings through the nested project endpoint', async () => {
    const payload: UpdateProjectSettingsPayload = {
      name: 'ForgeFlow',
      description: 'Visual builder',
      backend_target: 'Django',
      django_version: '6.0.6',
      frontend_framework: 'React TypeScript',
      api_style: 'Django REST Framework',
      database_target: 'PostgreSQL-compatible',
      start_date: '2026-07-01',
      target_end_date: '2026-09-30',
      environments: {
        development: { url: '', description: '' },
        staging: { url: 'https://staging.example.com', description: 'Shared review' },
        production: { url: '', description: '' },
      },
    };
    vi.mocked(api.patch).mockResolvedValue({ data: { project: 7, ...payload } });

    await updateProjectSettings(7, payload);

    expect(api.patch).toHaveBeenCalledWith('/projects/7/settings/', payload);
  });
});
