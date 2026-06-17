import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import {
  createRelationship,
  deleteRelationship,
  getRelationships,
  updateRelationship,
  type RelationshipPayload,
} from './relationshipsApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const payload: RelationshipPayload = {
  from_model: 1,
  to_model: 2,
  relationship_type: 'fk',
  field_name: 'customer',
  required: true,
  help_text: 'Order owner.',
};

describe('relationshipsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the relationship CRUD endpoints', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });
    vi.mocked(api.post).mockResolvedValue({ data: { id: 7 } });
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 7 } });
    vi.mocked(api.delete).mockResolvedValue({});

    await getRelationships();
    await createRelationship(payload);
    await updateRelationship(7, payload);
    await deleteRelationship(7);

    expect(api.get).toHaveBeenCalledWith('/models-routing/relationships/');
    expect(api.post).toHaveBeenCalledWith('/models-routing/relationships/', payload);
    expect(api.patch).toHaveBeenCalledWith('/models-routing/relationships/7/', payload);
    expect(api.delete).toHaveBeenCalledWith('/models-routing/relationships/7/');
  });
});
