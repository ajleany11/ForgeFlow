import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import {
  createRoute,
  deleteRoute,
  getRoutes,
  updateRoute,
  type RoutePayload,
} from './routesApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const payload: RoutePayload = {
  model: 4,
  url_pattern: '/orders/',
  methods: ['GET', 'POST'],
  description: 'Order collection endpoint.',
};

describe('routesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the route CRUD endpoints', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });
    vi.mocked(api.post).mockResolvedValue({ data: { id: 9 } });
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 9 } });
    vi.mocked(api.delete).mockResolvedValue({});

    await getRoutes();
    await createRoute(payload);
    await updateRoute(9, payload);
    await deleteRoute(9);

    expect(api.get).toHaveBeenCalledWith('/models-routing/routes/');
    expect(api.post).toHaveBeenCalledWith('/models-routing/routes/', payload);
    expect(api.patch).toHaveBeenCalledWith('/models-routing/routes/9/', payload);
    expect(api.delete).toHaveBeenCalledWith('/models-routing/routes/9/');
  });
});
