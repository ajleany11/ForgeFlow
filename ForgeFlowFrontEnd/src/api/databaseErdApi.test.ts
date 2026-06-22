import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import { getDatabaseErd } from './databaseErdApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
  },
}));

const mockedGet = vi.mocked(api.get);

describe('getDatabaseErd', () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  it('requests the ERD endpoint for the active project', async () => {
    const erdData = {
      project: { id: 7, name: 'Demo Project', slug: 'demo-project' },
      nodes: [],
      edges: [],
      metadata: {
        model_count: 0,
        relationship_count: 0,
        canvas_positions_applied: false,
      },
    };
    mockedGet.mockResolvedValueOnce({ data: erdData });

    const result = await getDatabaseErd(7);

    expect(mockedGet).toHaveBeenCalledWith('/architecture/erd/', {
      params: {
        project: 7,
      },
    });
    expect(result).toEqual(erdData);
  });
});
