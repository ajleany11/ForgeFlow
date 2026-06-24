// api/uiBuilderApi.ts
import api from './api';

export type PageStatus = 'draft' | 'published' | 'archived';

export type ComponentType =
  | 'container'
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
  | 'tabs';

export type PageComponent = {
  id: number;
  page: number;
  component_id: string;
  component_type: ComponentType;
  component_type_display: string;
  label: string;
  config: Record<string, unknown>;
  order: number;
  parent: number | null;
  children_count: number;
  created_at: string;
  updated_at: string;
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

// --- Utility ---

export const COMPONENT_TYPE_LABELS: Record<ComponentType, string> = {
  container: 'Container',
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
};

export const COMPONENT_TYPE_OPTIONS: ComponentType[] = [
  'container', 'card', 'form', 'table', 'text', 'button',
  'input', 'select', 'checkbox', 'radio', 'image', 'chart', 'tabs',
];

export function generateComponentId(componentType: ComponentType): string {
  return `${componentType}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
