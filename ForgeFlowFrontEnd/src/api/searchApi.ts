import api from './api';

export type SearchResultKind =
  | 'project'
  | 'model'
  | 'route'
  | 'ui_page'
  | 'api_endpoint'
  | 'workflow'
  | 'task'
  | 'discussion'
  | 'team_member';

export type SearchResult = {
  kind: SearchResultKind;
  id: number;
  label: string;
  detail: string;
  projectId?: number;
};

export type SearchResultCategoryKey =
  | 'projects'
  | 'models_routing'
  | 'ui_pages'
  | 'api_endpoints'
  | 'workflows'
  | 'tasks'
  | 'discussions'
  | 'team_members';

export type SearchResultCategory = {
  key: SearchResultCategoryKey;
  label: string;
  page: string;
  results: SearchResult[];
};

type RawSearchResult = {
  id: number;
  label: string;
  detail?: string;
  kind?: string;
  project_id?: number;
  projectId?: number;
};

type RawSearchResponse = {
  query: string;
  projects?: RawSearchResult[];
  models_routing?: RawSearchResult[];
  ui_pages?: RawSearchResult[];
  api_endpoints?: RawSearchResult[];
  workflows?: RawSearchResult[];
  tasks?: RawSearchResult[];
  discussions?: RawSearchResult[];
  team_members?: RawSearchResult[];
};

const VALID_KINDS: SearchResultKind[] = [
  'project',
  'model',
  'route',
  'ui_page',
  'api_endpoint',
  'workflow',
  'task',
  'discussion',
  'team_member',
];

function isSearchResultKind(kind: string | undefined): kind is SearchResultKind {
  return Boolean(kind && VALID_KINDS.includes(kind as SearchResultKind));
}

function normalizeResults(
  results: RawSearchResult[] | undefined,
  fallbackKind: SearchResultKind
): SearchResult[] {
  return (results ?? []).map((entry) => ({
    id: entry.id,
    label: entry.label,
    detail: entry.detail ?? '',
    kind: isSearchResultKind(entry.kind) ? entry.kind : fallbackKind,
    projectId: entry.projectId ?? entry.project_id,
  }));
}

function buildSearchCategories(data: RawSearchResponse): SearchResultCategory[] {
  const categories: SearchResultCategory[] = [
    {
      key: 'projects',
      label: 'Projects',
      page: 'Projects',
      results: normalizeResults(data.projects, 'project'),
    },
    {
      key: 'models_routing',
      label: 'Models & Routing',
      page: 'Models & Routing',
      results: normalizeResults(data.models_routing, 'model'),
    },
    {
      key: 'ui_pages',
      label: 'UI Pages',
      page: 'UI Builder',
      results: normalizeResults(data.ui_pages, 'ui_page'),
    },
    {
      key: 'api_endpoints',
      label: 'API Endpoints',
      page: 'API Designer',
      results: normalizeResults(data.api_endpoints, 'api_endpoint'),
    },
    {
      key: 'workflows',
      label: 'Workflows',
      page: 'Workflow Designer',
      results: normalizeResults(data.workflows, 'workflow'),
    },
    {
      key: 'tasks',
      label: 'Tasks',
      page: 'Tasks',
      results: normalizeResults(data.tasks, 'task'),
    },
    {
      key: 'discussions',
      label: 'Discussions',
      page: 'Discussions',
      results: normalizeResults(data.discussions, 'discussion'),
    },
    {
      key: 'team_members',
      label: 'Team',
      page: 'Team',
      results: normalizeResults(data.team_members, 'team_member'),
    },
  ];

  return categories.filter((category) => category.results.length > 0);
}

export async function searchProject(
  projectId: number,
  query: string
): Promise<SearchResultCategory[]> {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return [];
  }

  const response = await api.get<RawSearchResponse>(`/projects/${projectId}/search/`, {
    params: { q: trimmedQuery },
  });

  return buildSearchCategories(response.data);
}