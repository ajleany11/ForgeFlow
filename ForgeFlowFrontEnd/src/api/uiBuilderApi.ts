import api from './api';

export type UIBuilderPage = {
  id: number;
  project: number | null;
  name: string;
  slug: string;
  description?: string;
  status: string;
  status_display?: string;
  metadata?: Record<string, unknown>;
  component_count?: number;
  created_at?: string;
  updated_at?: string;
};

export type PageComponent = {
  id: number;
  page?: number;
  component_id: string;
  component_type: string;
  component_type_display?: string;
  label?: string;
  config?: Record<string, unknown>;
  order?: number;
  parent?: number | null;
  children_count?: number;
  binding_count?: number;
  bindings?: ComponentBinding[];
  created_at?: string;
  updated_at?: string;
};

export type ComponentBinding = {
  id: number;
  component: number;
  component_type?: string;
  component_label?: string;
  page_id?: number;
  page_name?: string;
  binding_type: 'field' | 'action' | 'state' | 'route' | 'context';
  binding_type_display?: string;
  source: string;
  property_name: string;
  settings: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
};

export type ComponentBindingPayload = {
  binding_type: ComponentBinding['binding_type'];
  source: string;
  property_name: string;
  settings: Record<string, unknown>;
};

export type CreatePageComponentPayload = {
  component_id: string;
  component_type: string;
  label?: string;
  config?: Record<string, unknown>;
  order?: number;
  parent?: number | null;
};

const pagesPath = '/ui-builder/pages/';
const pageComponentsPath = (pageId: number | string) => `${pagesPath}${pageId}/components/`;
const componentPath = (componentId: number | string) => `/ui-builder/components/${componentId}/`;
const componentBindingsPath = (componentId: number | string) => `${componentPath(componentId)}bindings/`;
const componentBindingPath = (componentId: number | string, bindingId: number | string) => (
  `${componentBindingsPath(componentId)}${bindingId}/`
);

export async function getUIBuilderPages(projectId: number | string): Promise<UIBuilderPage[]> {
  const response = await api.get<UIBuilderPage[]>(pagesPath, {
    params: { project: projectId },
  });
  return response.data;
}

export async function getPageComponents(pageId: number | string): Promise<PageComponent[]> {
  const response = await api.get<PageComponent[]>(pageComponentsPath(pageId));
  return response.data;
}

export async function getPageComponent(componentId: number | string): Promise<PageComponent> {
  const response = await api.get<PageComponent>(componentPath(componentId));
  return response.data;
}

export async function createPageComponent(
  pageId: number | string,
  payload: CreatePageComponentPayload,
): Promise<PageComponent> {
  const response = await api.post<PageComponent>(pageComponentsPath(pageId), payload);
  return response.data;
}

export async function getComponentBindings(componentId: number | string): Promise<ComponentBinding[]> {
  const response = await api.get<ComponentBinding[]>(componentBindingsPath(componentId));
  return response.data;
}

export async function createComponentBinding(
  componentId: number | string,
  payload: ComponentBindingPayload,
): Promise<ComponentBinding> {
  const response = await api.post<ComponentBinding>(componentBindingsPath(componentId), payload);
  return response.data;
}

export async function updateComponentBinding(
  componentId: number | string,
  bindingId: number | string,
  payload: ComponentBindingPayload,
): Promise<ComponentBinding> {
  const response = await api.patch<ComponentBinding>(componentBindingPath(componentId, bindingId), payload);
  return response.data;
}

export async function deleteComponentBinding(
  componentId: number | string,
  bindingId: number | string,
): Promise<void> {
  await api.delete(componentBindingPath(componentId, bindingId));
}
