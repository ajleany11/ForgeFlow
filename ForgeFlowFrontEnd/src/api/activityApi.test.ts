import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import { fetchProjectActivity } from './activityApi';

vi.mock('./api', () => ({
  default: { get: vi.fn() },
}));

describe('activityApi', () => {
  beforeEach(() => vi.clearAllMocks());

  it('serializes activity filters and always requests a paginated response', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { count: 0, next: null, previous: null, results: [] } });

    await fetchProjectActivity(7, {
      search: 'schema review',
      action: 'moved',
      object_type: 'task',
      actor: 12,
      date_from: '2026-06-01',
      date_to: '2026-06-30',
      page: 2,
      page_size: 10,
    });

    const requestUrl = vi.mocked(api.get).mock.calls[0][0] as string;
    const url = new URL(requestUrl, 'http://localhost');
    expect(url.pathname).toBe('/projects/7/activities/');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      ordering: '-created_at',
      page: '2',
      page_size: '10',
      search: 'schema review',
      action: 'moved',
      object_type: 'task',
      actor: '12',
      date_from: '2026-06-01',
      date_to: '2026-06-30',
    });
  });

  it('omits empty optional filters', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { count: 0, next: null, previous: null, results: [] } });

    await fetchProjectActivity(3, { search: '', action: undefined });

    const requestUrl = vi.mocked(api.get).mock.calls[0][0] as string;
    expect(requestUrl).not.toContain('search=');
    expect(requestUrl).not.toContain('action=');
    expect(requestUrl).toContain('page=1');
    expect(requestUrl).toContain('page_size=20');
  });
});
