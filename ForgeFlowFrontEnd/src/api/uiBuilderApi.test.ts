import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import {
  createComponentBinding,
  createPage,
  createPageComponent,
  deleteComponentBinding,
  deletePage,
  deletePageComponent,
  getComponentBindings,
  getPage,
  getPageComponent,
  getPageComponents,
  getPages,
  getUIBuilderPages,
  updateComponentBinding,
  updatePage,
  updatePageComponent,
  type ComponentBindingPayload,
  type CreateComponentPayload,
  type CreatePagePayload,
  type UpdateComponentPayload,
  type UpdatePagePayload,
} from './uiBuilderApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const pagePayload: CreatePagePayload = {
  project: 7,
  name: 'Customer Dashboard',
  slug: 'customer-dashboard',
  description: 'Customer metrics.',
  status: 'draft',
};

const componentPayload: CreateComponentPayload = {
  component_id: 'table-orders',
  component_type: 'table',
  label: 'Orders Table',
  parent: null,
  order: 0,
  config: { density: 'compact' },
};

const updateComponentPayload: UpdateComponentPayload = {
  label: 'Recent Orders',
  order: 1,
  parent: null,
  config: { density: 'comfortable' },
};

const updatePagePayload: UpdatePagePayload = {
  name: 'Customer Workspace',
  description: 'Updated dashboard.',
  status: 'published',
};

const bindingPayload: ComponentBindingPayload = {
  binding_type: 'field',
  source: 'Order.total',
  property_name: 'rows',
  settings: { limit: 10 },
};

describe('uiBuilderApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses the page CRUD endpoints', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });
    vi.mocked(api.post).mockResolvedValue({ data: { id: 11 } });
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 11 } });
    vi.mocked(api.delete).mockResolvedValue({});

    await getPages({ project: 7, status: 'draft' });
    await getPage(11);
    await getUIBuilderPages(7);
    await createPage(pagePayload);
    await updatePage(11, updatePagePayload);
    await deletePage(11);

    expect(api.get).toHaveBeenCalledWith('/ui-builder/pages/', { params: { project: 7, status: 'draft' } });
    expect(api.get).toHaveBeenCalledWith('/ui-builder/pages/11/');
    expect(api.get).toHaveBeenCalledWith('/ui-builder/pages/', { params: { project: 7 } });
    expect(api.post).toHaveBeenCalledWith('/ui-builder/pages/', pagePayload);
    expect(api.patch).toHaveBeenCalledWith('/ui-builder/pages/11/', updatePagePayload);
    expect(api.delete).toHaveBeenCalledWith('/ui-builder/pages/11/');
  });

  it('uses the nested page component endpoints', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });
    vi.mocked(api.post).mockResolvedValue({ data: { id: 21 } });
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 21 } });
    vi.mocked(api.delete).mockResolvedValue({});

    await getPageComponents(11);
    await getPageComponent(21);
    await createPageComponent(11, componentPayload);
    await updatePageComponent(11, 21, updateComponentPayload);
    await deletePageComponent(11, 21);

    expect(api.get).toHaveBeenCalledWith('/ui-builder/pages/11/components/');
    expect(api.get).toHaveBeenCalledWith('/ui-builder/components/21/');
    expect(api.post).toHaveBeenCalledWith('/ui-builder/pages/11/components/', componentPayload);
    expect(api.patch).toHaveBeenCalledWith('/ui-builder/pages/11/components/21/', updateComponentPayload);
    expect(api.delete).toHaveBeenCalledWith('/ui-builder/pages/11/components/21/');
  });

  it('uses the nested component binding endpoints', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });
    vi.mocked(api.post).mockResolvedValue({ data: { id: 31 } });
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 31 } });
    vi.mocked(api.delete).mockResolvedValue({});

    await getComponentBindings(21);
    await createComponentBinding(21, bindingPayload);
    await updateComponentBinding(21, 31, { property_name: 'items' });
    await deleteComponentBinding(21, 31);

    expect(api.get).toHaveBeenCalledWith('/ui-builder/components/21/bindings/');
    expect(api.post).toHaveBeenCalledWith('/ui-builder/components/21/bindings/', bindingPayload);
    expect(api.patch).toHaveBeenCalledWith('/ui-builder/components/21/bindings/31/', { property_name: 'items' });
    expect(api.delete).toHaveBeenCalledWith('/ui-builder/components/21/bindings/31/');
  });
});
