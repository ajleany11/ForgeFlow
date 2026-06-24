import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import {
  getApiEndpoint,
  getApiEndpoints,
  updateApiEndpoint,
  type UpdateApiEndpointPayload,
} from './apiDesignerApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

describe('apiDesignerApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches endpoints scoped to the active project', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });

    await getApiEndpoints(7);

    expect(api.get).toHaveBeenCalledWith('/api-designer/endpoints/', {
      params: {
        project: 7,
      },
    });
  });

  it('fetches endpoint detail by id', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { id: 12 } });

    await getApiEndpoint(12);

    expect(api.get).toHaveBeenCalledWith('/api-designer/endpoints/12/');
  });

  it('patches editable endpoint metadata', async () => {
    const payload: UpdateApiEndpointPayload = {
      name: 'Customer Detail',
      method: 'PATCH',
      path: '/api/customers/:id/',
      description: 'Update a customer record.',
    };
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 12, ...payload } });

    await updateApiEndpoint(12, payload);

    expect(api.patch).toHaveBeenCalledWith('/api-designer/endpoints/12/', payload);
  });
});
