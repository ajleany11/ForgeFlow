import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import {
  createModelDefinition,
  deleteModelDefinition,
  getModelDefinitions,
  updateModelDefinition,
  type ModelDefinitionPayload,
} from './modelsApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const payload: ModelDefinitionPayload = {
  name: 'Order',
  app_label: 'sales',
  description: 'Customer order records.',
  project: 7,
};

describe('modelsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the model CRUD endpoints', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });
    vi.mocked(api.post).mockResolvedValue({ data: { id: 4 } });
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 4 } });
    vi.mocked(api.delete).mockResolvedValue({});

    await getModelDefinitions(7);
    await createModelDefinition(payload);
    await updateModelDefinition(4, payload);
    await deleteModelDefinition(4);

    expect(api.get).toHaveBeenCalledWith('/models-routing/models/', { params: { project: 7 } });
    expect(api.post).toHaveBeenCalledWith('/models-routing/models/', payload);
    expect(api.patch).toHaveBeenCalledWith('/models-routing/models/4/', payload);
    expect(api.delete).toHaveBeenCalledWith('/models-routing/models/4/');
  });
});
