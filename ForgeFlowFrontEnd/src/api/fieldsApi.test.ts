import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import {
  createModelField,
  deleteModelField,
  getModelFields,
  updateModelField,
  type FieldPayload,
} from './fieldsApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const payload: FieldPayload = {
  name: 'email',
  field_type: 'email',
  required: true,
  unique: true,
  default: '',
  help_text: 'Primary contact address.',
  order: 0,
};

describe('fieldsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the nested field CRUD endpoints', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });
    vi.mocked(api.post).mockResolvedValue({ data: { id: 2 } });
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 2 } });
    vi.mocked(api.delete).mockResolvedValue({});

    await getModelFields(4);
    await createModelField(4, payload);
    await updateModelField(4, 2, payload);
    await deleteModelField(4, 2);

    expect(api.get).toHaveBeenCalledWith('/models-routing/models/4/fields/');
    expect(api.post).toHaveBeenCalledWith('/models-routing/models/4/fields/', payload);
    expect(api.patch).toHaveBeenCalledWith('/models-routing/models/4/fields/2/', payload);
    expect(api.delete).toHaveBeenCalledWith('/models-routing/models/4/fields/2/');
  });
});
