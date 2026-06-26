// api/generatorApi.ts
import axios from 'axios';
import api from './api';

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export type GeneratedFileCategory =
  | 'models' | 'serializers' | 'views' | 'urls' | 'admin' | 'tests'
  | 'frontend_api' | 'frontend_component';

export const BACKEND_CATEGORIES: GeneratedFileCategory[] = [
  'models', 'serializers', 'views', 'urls', 'admin', 'tests',
];

export const FRONTEND_CATEGORIES: GeneratedFileCategory[] = ['frontend_api', 'frontend_component'];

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

// ---------------------------------------------------------------------------
// Raw backend shapes (GeneratedFile model, flat) — shared by both the simple
// CodeGenerationPage flat-list view and GeneratedFilesPage's tree view below.
// ---------------------------------------------------------------------------

export type GeneratedFileSummary = {
  id: number;
  app_label: string;
  category: GeneratedFileCategory;
  path: string;
  updated_at?: string;
};

export type GeneratedFile = GeneratedFileSummary & {
  project: number;
  content: string;
  created_at?: string;
};

export type BackendGeneratedFileSummary = GeneratedFileSummary;
type BackendGeneratedFileDetail = GeneratedFile;

// ---------------------------------------------------------------------------
// IR types (project design graph) — used by CodeGenerationPage's Design Summary.
// ---------------------------------------------------------------------------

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

export type GeneratorIr = Record<string, unknown>;

// ---------------------------------------------------------------------------
// Validation — LegacyValidationIssue is the backend's raw {level, message}
// shape; ValidationIssue is the richer, frontend-only shape (severity/area/
// blocking) that GeneratedFilesPage and DeploymentPage are built around.
// ---------------------------------------------------------------------------

export type LegacyValidationIssue = { level: string; message: string };

export type ValidationIssueSeverity = 'error' | 'warning' | 'info';
export type ValidationIssueArea = 'models' | 'api' | 'ui' | 'workflow' | 'generator' | 'deployment';

export type ValidationIssue = {
  id: string;
  severity: ValidationIssueSeverity;
  area: ValidationIssueArea;
  message: string;
  blocking: boolean;
};

export type ValidationResult = {
  valid: boolean;
  errors: LegacyValidationIssue[];
  issues: ValidationIssue[];
};

type BackendValidationError = {
  level?: string;
  message?: string;
};

type BackendValidationResponse = {
  valid: boolean;
  errors?: BackendValidationError[];
};

function normalizeValidationSeverity(level?: string): ValidationIssueSeverity {
  if (level === 'warning') return 'warning';
  if (level === 'info') return 'info';
  return 'error';
}

function inferValidationArea(message: string): ValidationIssueArea {
  const lowered = message.toLowerCase();
  if (lowered.includes('model')) return 'models';
  if (lowered.includes('endpoint')) return 'api';
  if (lowered.includes('page') || lowered.includes('slug')) return 'ui';
  if (lowered.includes('workflow')) return 'workflow';
  return 'generator';
}

export function adaptValidationResponse(response: BackendValidationResponse): ValidationResult {
  const errors = (response.errors || []).map((error) => ({
    level: error.level || 'error',
    message: error.message || 'Generation validation issue.',
  }));
  const issues = errors.map((error, index) => {
    const severity = normalizeValidationSeverity(error.level);

    return {
      id: `validation-${index + 1}`,
      severity,
      area: inferValidationArea(error.message),
      message: error.message,
      blocking: severity === 'error',
    };
  });

  return {
    valid: response.valid && issues.every((issue) => !issue.blocking),
    errors,
    issues,
  };
}

// ---------------------------------------------------------------------------
// Generation targets / deployment readiness — used by DeploymentPage.
// ---------------------------------------------------------------------------

export type GenerationTarget = {
  django: boolean;
  react: boolean;
  docs: boolean;
  config: boolean;
};

export type GeneratedFileLanguage = 'python' | 'typescript' | 'tsx' | 'json' | 'markdown' | 'text';

export type GeneratedFileNode = {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  language?: GeneratedFileLanguage;
  size?: number;
  fileId?: number;
  children?: GeneratedFileNode[];
};

export type GeneratedFileContent = {
  id: string;
  path: string;
  language: GeneratedFileLanguage;
  content: string;
};

export type DeploymentReadinessStatus = 'ready' | 'needs_attention' | 'blocked';
export type DeploymentCheckStatus = 'passed' | 'warning' | 'failed';

export type DeploymentReadiness = {
  status: DeploymentReadinessStatus;
  checks: {
    id: string;
    label: string;
    status: DeploymentCheckStatus;
    detail: string;
  }[];
  environmentVariables: {
    key: string;
    required: boolean;
    example?: string;
    description: string;
  }[];
  setupCommands: string[];
  deploymentFiles: {
    name: string;
    path: string;
    purpose: string;
    included: boolean;
  }[];
};

const generatorBasePath = 'generator';
const generatorPaths = {
  ir: `${generatorBasePath}/ir/`,
  irValidate: `${generatorBasePath}/ir/validate/`,
  generate: `${generatorBasePath}/generate/`,
  files: `${generatorBasePath}/files/`,
  fileDetail: (fileId: number | string) => `${generatorBasePath}/files/${fileId}/`,
  export: `${generatorBasePath}/export/`,
};

const environmentVariables: DeploymentReadiness['environmentVariables'] = [
  {
    key: 'DJANGO_SECRET_KEY',
    required: true,
    example: 'replace-with-a-secure-secret-key',
    description: 'Secret key used by the generated Django project.',
  },
  {
    key: 'DATABASE_URL',
    required: true,
    example: 'postgres://user:password@localhost:5432/app_db',
    description: 'Database connection string for the deployed backend.',
  },
  {
    key: 'VITE_API_BASE_URL',
    required: true,
    example: 'https://api.example.com/api',
    description: 'Frontend API base URL used by the generated React app.',
  },
  {
    key: 'DJANGO_ALLOWED_HOSTS',
    required: false,
    example: 'example.com,api.example.com',
    description: 'Comma-separated hosts accepted by Django in deployed environments.',
  },
];

const setupCommands = [
  'python -m venv venv',
  'venv\\Scripts\\activate',
  'pip install -r requirements.txt',
  'python manage.py migrate',
  'python manage.py runserver',
  'npm install',
  'npm run dev',
];

const baseDeploymentFiles: DeploymentReadiness['deploymentFiles'] = [
  {
    name: 'README.md',
    path: 'docs/README.md',
    purpose: 'Generated setup and integration instructions.',
    included: false,
  },
  {
    name: 'requirements.txt',
    path: 'backend/requirements.txt',
    purpose: 'Python dependency list for a complete export package.',
    included: false,
  },
  {
    name: '.env.example',
    path: 'backend/.env.example',
    purpose: 'Safe backend environment variable examples.',
    included: false,
  },
  {
    name: 'package.json',
    path: 'frontend/package.json',
    purpose: 'Frontend package metadata for generated React output.',
    included: false,
  },
  {
    name: 'Frontend README',
    path: 'frontend/README.md',
    purpose: 'Placeholder guidance included with current ZIP exports.',
    included: false,
  },
  {
    name: 'Django app files',
    path: 'backend/<app>/',
    purpose: 'Generated models, serializers, views, urls, admin, and tests.',
    included: false,
  },
];

export function inferGeneratedFileLanguage(path: string): GeneratedFileLanguage {
  if (path.endsWith('.py')) return 'python';
  if (path.endsWith('.tsx')) return 'tsx';
  if (path.endsWith('.ts')) return 'typescript';
  if (path.endsWith('.json')) return 'json';
  if (path.endsWith('.md')) return 'markdown';
  return 'text';
}

function stringifyBackendDetail(detail: unknown): string | null {
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((item) => stringifyBackendDetail(item) || String(item)).join(' ');
  }
  if (detail && typeof detail === 'object') {
    const values = Object.values(detail as Record<string, unknown>)
      .map((value) => stringifyBackendDetail(value))
      .filter(Boolean);
    return values.length > 0 ? values.join(' ') : JSON.stringify(detail);
  }
  return null;
}

export function formatGeneratorApiError(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) return fallback;

  const status = error.response?.status;
  const method = error.config?.method?.toUpperCase();
  const url = error.config?.url;
  const responseData = error.response?.data;
  const backendDetail = stringifyBackendDetail(
    responseData && typeof responseData === 'object' && 'detail' in responseData
      ? (responseData as { detail?: unknown }).detail
      : responseData,
  );
  const requestLabel = [status, method, url].filter(Boolean).join(' ');

  if (backendDetail && requestLabel) return `${fallback} ${backendDetail} (${requestLabel}).`;
  if (backendDetail) return `${fallback} ${backendDetail}.`;
  if (requestLabel) return `${fallback} (${requestLabel}).`;
  return fallback;
}

function folderNode(path: string, name: string): GeneratedFileNode {
  return {
    id: path,
    name,
    path,
    type: 'folder',
    children: [],
  };
}

function sortTree(nodes: GeneratedFileNode[]): GeneratedFileNode[] {
  return nodes
    .map((node) => ({
      ...node,
      children: node.children ? sortTree(node.children) : undefined,
    }))
    .sort((left, right) => {
      if (left.type !== right.type) return left.type === 'folder' ? -1 : 1;
      return left.name.localeCompare(right.name);
    });
}

function rootNodeWithSortedChildren(root: GeneratedFileNode): GeneratedFileNode {
  return {
    ...root,
    children: sortTree(root.children || []),
  };
}

export function adaptGeneratedFileTree(files: BackendGeneratedFileSummary[]): GeneratedFileNode[] {
  const root = folderNode('backend', 'backend');

  files.forEach((file) => {
    const segments = file.path.split('/').filter(Boolean);
    let current = root;

    segments.forEach((segment, index) => {
      const isFile = index === segments.length - 1;
      const nodePath = ['backend', ...segments.slice(0, index + 1)].join('/');
      const children = current.children || [];
      let nextNode = children.find((child) => child.path === nodePath);

      if (!nextNode) {
        nextNode = isFile
          ? {
            id: String(file.id),
            name: segment,
            path: nodePath,
            type: 'file',
            language: inferGeneratedFileLanguage(file.path),
            fileId: file.id,
          }
          : folderNode(nodePath, segment);
        children.push(nextNode);
        current.children = children;
      }

      current = nextNode;
    });
  });

  return root.children?.length ? [rootNodeWithSortedChildren(root)] : [];
}

export function flattenGeneratedFiles(nodes: GeneratedFileNode[]): GeneratedFileNode[] {
  return nodes.flatMap((node) => (
    node.type === 'file'
      ? [node]
      : flattenGeneratedFiles(node.children || [])
  ));
}

// ---------------------------------------------------------------------------
// File tree grouping (flat, app-grouped) — used by CodeGenerationPage's
// simpler GeneratedFileTree/GeneratedFileViewer components.
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// API calls — simple/flat surface (CodeGenerationPage)
// ---------------------------------------------------------------------------

export async function getProjectIR(projectId: number): Promise<ProjectIR> {
  const response = await api.get<ProjectIR>('/generator/ir/', { params: { project_id: projectId } });
  return response.data;
}

export async function validateProjectIR(ir: ProjectIR): Promise<ValidationResult> {
  const response = await api.post<BackendValidationResponse>('/generator/ir/validate/', ir);
  return adaptValidationResponse(response.data);
}

export async function generateCode(projectId: number): Promise<GeneratedFileSummary[]> {
  const response = await api.post<GeneratedFileSummary[]>('/generator/generate/', { project_id: projectId });
  return response.data;
}

export async function getGeneratedFileSummaries(projectId: number): Promise<GeneratedFileSummary[]> {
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

// ---------------------------------------------------------------------------
// API calls — richer/tree surface (GeneratedFilesPage, DeploymentPage)
// ---------------------------------------------------------------------------

export async function getGeneratorIr(projectId: number | string): Promise<GeneratorIr> {
  const response = await api.get<GeneratorIr>(generatorPaths.ir, {
    params: {
      project_id: projectId,
    },
  });
  return response.data;
}

export async function validateProjectForGeneration(projectId: number | string): Promise<ValidationResult> {
  const ir = await getGeneratorIr(projectId);
  const response = await api.post<BackendValidationResponse>(generatorPaths.irValidate, ir);
  return adaptValidationResponse(response.data);
}

export async function generateProjectFiles(projectId: number | string): Promise<GeneratedFileNode[]> {
  const response = await api.post<BackendGeneratedFileSummary[]>(generatorPaths.generate, {
    project_id: projectId,
  });
  return adaptGeneratedFileTree(response.data);
}

export async function getGeneratedFiles(projectId: number | string): Promise<GeneratedFileNode[]> {
  const response = await api.get<BackendGeneratedFileSummary[]>(generatorPaths.files, {
    params: {
      project_id: projectId,
    },
  });
  return adaptGeneratedFileTree(response.data);
}

export async function getGeneratedFileContent(fileId: number | string): Promise<GeneratedFileContent> {
  const response = await api.get<BackendGeneratedFileDetail>(generatorPaths.fileDetail(fileId));
  return {
    id: String(response.data.id),
    path: `backend/${response.data.path}`,
    language: inferGeneratedFileLanguage(response.data.path),
    content: response.data.content,
  };
}

export async function downloadExportPackage(projectId: number | string, projectSlug: string): Promise<void> {
  const response = await api.get<Blob>(generatorPaths.export, {
    params: {
      project_id: projectId,
    },
    responseType: 'blob',
  });
  triggerBlobDownload(response.data, `${projectSlug || 'forgeflow-project'}-generated.zip`);
}

export async function getDeploymentReadiness(projectId: number | string): Promise<DeploymentReadiness> {
  const validation = await validateProjectForGeneration(projectId);
  let fileTree: GeneratedFileNode[] = [];
  let fileLoadWarning: string | null = null;

  try {
    fileTree = await getGeneratedFiles(projectId);
  } catch (error) {
    fileLoadWarning = formatGeneratorApiError(
      error,
      'Generated files could not be loaded for deployment readiness.',
    );
  }

  const files = flattenGeneratedFiles(fileTree);
  const generatedFileCount = files.length;
  const hasGeneratedFiles = generatedFileCount > 0;
  const blockingIssues = validation.issues.filter((issue) => issue.blocking);
  const warningIssues = validation.issues.filter((issue) => !issue.blocking);
  const hasCoreDjangoFiles = files.some((file) => file.path.endsWith('/models.py'))
    && files.some((file) => file.path.endsWith('/serializers.py'))
    && files.some((file) => file.path.endsWith('/views.py'))
    && files.some((file) => file.path.endsWith('/urls.py'));

  const status: DeploymentReadinessStatus = blockingIssues.length > 0
    ? 'blocked'
    : hasGeneratedFiles && validation.valid
      ? 'ready'
      : 'needs_attention';

  return {
    status,
    checks: [
      {
        id: 'validation',
        label: 'Project validates successfully',
        status: blockingIssues.length ? 'failed' : warningIssues.length ? 'warning' : 'passed',
        detail: blockingIssues.length
          ? `${blockingIssues.length} blocking validation issue${blockingIssues.length === 1 ? '' : 's'} must be fixed.`
          : warningIssues.length
            ? `${warningIssues.length} non-blocking validation warning${warningIssues.length === 1 ? '' : 's'} found.`
            : 'The project generation IR passes validation.',
      },
      {
        id: 'backend-files',
        label: 'Django backend files generated',
        status: fileLoadWarning ? 'warning' : hasCoreDjangoFiles ? 'passed' : hasGeneratedFiles ? 'warning' : 'failed',
        detail: fileLoadWarning || (hasCoreDjangoFiles
          ? 'Generated Django models, serializers, views, and urls are available.'
          : hasGeneratedFiles
            ? 'Some generated files exist, but the expected Django file set is incomplete.'
            : 'Generation has not run yet. Open Generated Files and run generation before preparing a deployment export.'),
      },
      {
        id: 'export-package',
        label: 'ZIP export available',
        status: hasGeneratedFiles ? 'passed' : 'failed',
        detail: hasGeneratedFiles
          ? 'The backend export endpoint can package the latest generated files.'
          : 'No export package is available until files are generated.',
      },
      {
        id: 'manual-deployment',
        label: 'Manual deployment guidance',
        status: 'warning',
        detail: 'ForgeFlow prepares files and setup guidance; one-click cloud deployment is outside the MVP.',
      },
    ],
    environmentVariables,
    setupCommands,
    deploymentFiles: baseDeploymentFiles.map((file) => {
      const included = file.path === 'backend/<app>/'
        ? hasGeneratedFiles
        : file.path === 'frontend/README.md' || file.path === 'docs/README.md'
          ? hasGeneratedFiles
          : files.some((generatedFile) => generatedFile.path === file.path);

      return {
        ...file,
        included,
      };
    }),
  };
}
