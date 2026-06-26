// api/generatorApi.ts
import api from './api';

export type GeneratedFileCategory =
  | 'models' | 'serializers' | 'views' | 'urls' | 'admin' | 'tests'
  | 'frontend_api' | 'frontend_component';

export const BACKEND_CATEGORIES: GeneratedFileCategory[] = [
  'models', 'serializers', 'views', 'urls', 'admin', 'tests',
];

export const FRONTEND_CATEGORIES: GeneratedFileCategory[] = ['frontend_api', 'frontend_component'];

export type GeneratedFileSummary = {
  id: number;
  app_label: string;
  category: GeneratedFileCategory;
  path: string;
  updated_at: string;
};

export type GeneratedFile = GeneratedFileSummary & {
  project: number;
  content: string;
  created_at: string;
};

export type IRField = {
  id: number;
  name: string;
  field_type: string;
  required: boolean;
  unique: boolean;
  default: string;
  help_text: string;
  order: number;
};

export type IRRelationship = {
  id: number;
  from_model_id: number;
  to_model_id: number;
  relationship_type: string;
  field_name: string;
  required: boolean;
  help_text: string;
};

export type IRModel = {
  id: number;
  name: string;
  app_label: string;
  description: string;
  fields: IRField[];
  relationships: IRRelationship[];
};

export type IRRoute = {
  id: number;
  model_id: number;
  url_pattern: string;
  methods: string[];
  description: string;
};

export type IREndpoint = {
  id: number;
  name: string;
  path: string;
  method: string;
  description: string;
  route_definition_id: number | null;
};

export type IRPage = {
  id: number;
  name: string;
  slug: string;
  description: string;
  status: string;
  components: unknown[];
};

export type IRWorkflow = {
  id: number;
  name: string;
  description: string;
  status: string;
  nodes: unknown[];
  edges: unknown[];
};

export type ProjectIR = {
  project: { id: number; name: string; slug: string; description: string };
  models: IRModel[];
  routes: IRRoute[];
  endpoints: IREndpoint[];
  pages: IRPage[];
  workflows: IRWorkflow[];
};

export type ValidationIssue = { level: string; message: string };

export type ValidationResult = {
  valid: boolean;
  errors: ValidationIssue[];
};

export async function getProjectIR(projectId: number): Promise<ProjectIR> {
  const response = await api.get<ProjectIR>('/generator/ir/', { params: { project_id: projectId } });
  return response.data;
}

export async function validateProjectIR(ir: ProjectIR): Promise<ValidationResult> {
  const response = await api.post<ValidationResult>('/generator/ir/validate/', ir);
  return response.data;
}

export async function generateCode(projectId: number): Promise<GeneratedFileSummary[]> {
  const response = await api.post<GeneratedFileSummary[]>('/generator/generate/', { project_id: projectId });
  return response.data;
}

export async function getGeneratedFiles(projectId: number): Promise<GeneratedFileSummary[]> {
  const response = await api.get<GeneratedFileSummary[]>('/generator/files/', { params: { project_id: projectId } });
  return response.data;
}

export async function getGeneratedFile(fileId: number): Promise<GeneratedFile> {
  const response = await api.get<GeneratedFile>(`/generator/files/${fileId}/`);
  return response.data;
}

export async function exportGeneratedCode(projectId: number): Promise<Blob> {
  const response = await api.get(`/generator/export/`, {
    params: { project_id: projectId },
    responseType: 'blob',
  });
  return response.data;
}

export const CATEGORY_LABELS: Record<GeneratedFileCategory, string> = {
  models: 'Models',
  serializers: 'Serializers',
  views: 'Views',
  urls: 'URLs',
  admin: 'Admin',
  tests: 'Tests',
  frontend_api: 'API Clients',
  frontend_component: 'Components',
};

export const CATEGORY_ORDER: GeneratedFileCategory[] = [
  ...BACKEND_CATEGORIES, ...FRONTEND_CATEGORIES,
];

export function fileBaseName(path: string): string {
  return path.split('/').pop() ?? path;
}

export type AppFileGroup = { appLabel: string; files: GeneratedFileSummary[] };

function groupByApp(files: GeneratedFileSummary[]): AppFileGroup[] {
  const byApp = new Map<string, GeneratedFileSummary[]>();
  for (const file of files) {
    const bucket = byApp.get(file.app_label) ?? [];
    bucket.push(file);
    byApp.set(file.app_label, bucket);
  }
  return Array.from(byApp.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([appLabel, appFiles]) => ({
      appLabel,
      files: [...appFiles].sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)),
    }));
}

export function groupFilesBySection(files: GeneratedFileSummary[]): { backend: AppFileGroup[]; frontend: AppFileGroup[] } {
  const isFrontend = (file: GeneratedFileSummary) => FRONTEND_CATEGORIES.includes(file.category);
  return {
    backend: groupByApp(files.filter((f) => !isFrontend(f))),
    frontend: groupByApp(files.filter(isFrontend)),
  };
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
