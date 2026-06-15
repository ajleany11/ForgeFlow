import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import { getFeaturePageData } from './featurePagesApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
  },
}));

const mockedGet = vi.mocked(api.get);

describe('getFeaturePageData', () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedGet
      .mockResolvedValueOnce({ data: { page: 'Models & Routing', status: 'ready', description: 'Live metadata' } })
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [] });
  });

  it('requests the authenticated ModelDefinition endpoint', async () => {
    await getFeaturePageData('Models & Routing');

    expect(mockedGet).toHaveBeenCalledWith('/models-routing/models/');
    expect(mockedGet).toHaveBeenCalledTimes(4);
  });
});
