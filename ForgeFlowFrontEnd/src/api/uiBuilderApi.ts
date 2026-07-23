// api/uiBuilderApi.ts
import api from './api';

export type PageStatus = 'draft' | 'published' | 'archived';

export type ComponentType =
  | 'container'
  | 'row'
  | 'column'
  | 'table'
  | 'form'
  | 'card'
  | 'button'
  | 'input'
  | 'select'
  | 'checkbox'
  | 'radio'
  | 'image'
  | 'text'
  | 'chart'
  | 'tabs'
  | 'modal';

export type BindingType = 'field' | 'action' | 'state' | 'route' | 'context';

export type ComponentBinding = {
  id: number;
  component: number;
  component_type?: ComponentType;
  component_label?: string;
  page_id?: number;
  page_name?: string;
  binding_type: BindingType;
  binding_type_display?: string;
  source: string;
  property_name: string;
  settings: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
};

export type ComponentBindingPayload = {
  binding_type: BindingType;
  source: string;
  property_name: string;
  settings?: Record<string, unknown>;
};

export type PageComponent = {
  id: number;
  page?: number;
  component_id: string;
  component_type: ComponentType;
  component_type_display?: string;
  label: string;
  config?: Record<string, unknown>;
  order: number;
  parent?: number | null;
  children_count?: number;
  binding_count?: number;
  bindings?: ComponentBinding[];
  created_at?: string;
  updated_at?: string;
};

export type UIPage = {
  id: number;
  project: number | null;
  name: string;
  slug: string;
  description: string;
  status: PageStatus;
  status_display: string;
  metadata: Record<string, unknown>;
  component_count: number;
  components: PageComponent[];
  created_at: string;
  updated_at: string;
};

export type UIPageSummary = Omit<UIPage, 'components' | 'metadata'>;

// Lightweight page summary used by the data-binding workspace (UIBuilderPage +
// UIBuilderComponentList) — a leaner alternative to UIPageSummary that only
// requires the fields the binding workspace actually reads.
export type UIBuilderPage = {
  id: number;
  project: number | null;
  name: string;
  slug: string;
  status: PageStatus;
  status_display?: string;
  description?: string;
  component_count: number;
  created_at?: string;
  updated_at?: string;
};

const basePath = '/ui-builder';

// --- Pages ---

export async function getPages(params?: { project?: number; status?: PageStatus }): Promise<UIPageSummary[]> {
  const response = await api.get<UIPageSummary[]>(`${basePath}/pages/`, { params });
  return response.data;
}

export async function getPage(pageId: number): Promise<UIPage> {
  const response = await api.get<UIPage>(`${basePath}/pages/${pageId}/`);
  return response.data;
}

export async function getUIBuilderPages(projectId: number): Promise<UIBuilderPage[]> {
  const response = await api.get<UIBuilderPage[]>(`${basePath}/pages/`, { params: { project: projectId } });
  return response.data;
}

export type CreatePagePayload = {
  project?: number | null;
  name: string;
  slug: string;
  description?: string;
  status?: PageStatus;
};

export async function createPage(payload: CreatePagePayload): Promise<UIPage> {
  const response = await api.post<UIPage>(`${basePath}/pages/`, payload);
  return response.data;
}

export type UpdatePagePayload = Partial<CreatePagePayload>;

export async function updatePage(pageId: number, payload: UpdatePagePayload): Promise<UIPage> {
  const response = await api.patch<UIPage>(`${basePath}/pages/${pageId}/`, payload);
  return response.data;
}

export async function deletePage(pageId: number): Promise<void> {
  await api.delete(`${basePath}/pages/${pageId}/`);
}

// --- Page components (nested under a page) ---

export type CreateComponentPayload = {
  component_id: string;
  component_type: ComponentType;
  label?: string;
  config?: Record<string, unknown>;
  order?: number;
  parent?: number | null;
};

export async function getPageComponents(pageId: number): Promise<PageComponent[]> {
  const response = await api.get<PageComponent[]>(`${basePath}/pages/${pageId}/components/`);
  return response.data;
}

export async function getPageComponent(componentId: number): Promise<PageComponent> {
  const response = await api.get<PageComponent>(`${basePath}/components/${componentId}/`);
  return response.data;
}

export async function createPageComponent(
  pageId: number,
  payload: CreateComponentPayload
): Promise<PageComponent> {
  const response = await api.post<PageComponent>(`${basePath}/pages/${pageId}/components/`, payload);
  return response.data;
}

export type UpdateComponentPayload = Partial<Omit<CreateComponentPayload, 'component_id'>>;

export async function updatePageComponent(
  pageId: number,
  componentPk: number,
  payload: UpdateComponentPayload
): Promise<PageComponent> {
  const response = await api.patch<PageComponent>(
    `${basePath}/pages/${pageId}/components/${componentPk}/`,
    payload
  );
  return response.data;
}

export async function deletePageComponent(pageId: number, componentPk: number): Promise<void> {
  await api.delete(`${basePath}/pages/${pageId}/components/${componentPk}/`);
}

// --- Component bindings (nested under a component) ---

export async function getComponentBindings(componentId: number): Promise<ComponentBinding[]> {
  const response = await api.get<ComponentBinding[]>(`${basePath}/components/${componentId}/bindings/`);
  return response.data;
}

export async function createComponentBinding(
  componentId: number,
  payload: ComponentBindingPayload
): Promise<ComponentBinding> {
  const response = await api.post<ComponentBinding>(`${basePath}/components/${componentId}/bindings/`, payload);
  return response.data;
}

export async function updateComponentBinding(
  componentId: number,
  bindingId: number,
  payload: Partial<ComponentBindingPayload>
): Promise<ComponentBinding> {
  const response = await api.patch<ComponentBinding>(
    `${basePath}/components/${componentId}/bindings/${bindingId}/`,
    payload
  );
  return response.data;
}

export async function deleteComponentBinding(componentId: number, bindingId: number): Promise<void> {
  await api.delete(`${basePath}/components/${componentId}/bindings/${bindingId}/`);
}

// --- Utility ---

export const COMPONENT_TYPE_LABELS: Record<ComponentType, string> = {
  container: 'Container',
  row: 'Row',
  column: 'Column',
  table: 'Table',
  form: 'Form',
  card: 'Card',
  button: 'Button',
  input: 'Input',
  select: 'Select',
  checkbox: 'Checkbox',
  radio: 'Radio',
  image: 'Image',
  text: 'Text',
  chart: 'Chart',
  tabs: 'Tabs',
  modal: 'Modal',
};

export const COMPONENT_TYPE_OPTIONS: ComponentType[] = [
  'container', 'row', 'column', 'card', 'form', 'table', 'text', 'button',
  'input', 'select', 'checkbox', 'radio', 'image', 'chart', 'tabs', 'modal',
];

export async function getUIPagePreview(projectId: number, pageId: number): Promise<string> {
  const response = await api.get<{ content: string }>('/generator/page-preview/', { params: { project_id: projectId, page_id: pageId } });
  return response.data.content;
}

export function generateComponentId(componentType: ComponentType): string {
  return `${componentType}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
