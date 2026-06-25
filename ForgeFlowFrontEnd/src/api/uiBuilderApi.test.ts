import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import {
  createComponentBinding,
  createPageComponent,
  deleteComponentBinding,
  getComponentBindings,
  getPageComponent,
  getPageComponents,
  getUIBuilderPages,
  updateComponentBinding,
} from './uiBuilderApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('uiBuilderApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches pages scoped to a project', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });

    await getUIBuilderPages(7);

    expect(api.get).toHaveBeenCalledWith('/ui-builder/pages/', { params: { project: 7 } });
  });

  it('fetches page components and component detail', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });

    await getPageComponents(3);
    await getPageComponent(9);

    expect(api.get).toHaveBeenCalledWith('/ui-builder/pages/3/components/');
    expect(api.get).toHaveBeenCalledWith('/ui-builder/components/9/');
  });

  it('creates a page component for manual QA', async () => {
    const payload = { component_id: 'orders-table', component_type: 'table' as const, label: 'Orders' };
    vi.mocked(api.post).mockResolvedValue({ data: { id: 9, ...payload } });

    await createPageComponent(3, payload);

    expect(api.post).toHaveBeenCalledWith('/ui-builder/pages/3/components/', payload);
  });

  it('manages nested component bindings', async () => {
    const payload = {
      binding_type: 'field' as const,
      source: 'model:2',
      property_name: 'rows',
      settings: { sourceKind: 'model' },
    };
    vi.mocked(api.get).mockResolvedValue({ data: [] });
    vi.mocked(api.post).mockResolvedValue({ data: { id: 4, ...payload } });
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 4, ...payload } });
    vi.mocked(api.delete).mockResolvedValue({ data: {} });

    await getComponentBindings(9);
    await createComponentBinding(9, payload);
    await updateComponentBinding(9, 4, payload);
    await deleteComponentBinding(9, 4);

    expect(api.get).toHaveBeenCalledWith('/ui-builder/components/9/bindings/');
    expect(api.post).toHaveBeenCalledWith('/ui-builder/components/9/bindings/', payload);
    expect(api.patch).toHaveBeenCalledWith('/ui-builder/components/9/bindings/4/', payload);
    expect(api.delete).toHaveBeenCalledWith('/ui-builder/components/9/bindings/4/');
  });
});
