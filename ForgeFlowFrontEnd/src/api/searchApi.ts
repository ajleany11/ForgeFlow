import api from './api';

export type SearchResultKind = 'model' | 'route' | 'task' | 'discussion' | 'team_member';

export type SearchResult = {
  kind: SearchResultKind;
  id: number;
  label: string;
  detail: string;
};

export type SearchResultCategory = {
  key: 'models_routing' | 'tasks' | 'discussions' | 'team_members';
  label: string;
  page: string;
  results: SearchResult[];
};

type RawSearchResult = { id: number; label: string; detail: string; kind?: string };

type RawSearchResponse = {
  query: string;
  models_routing: RawSearchResult[];
  tasks: RawSearchResult[];
  discussions: RawSearchResult[];
  team_members: RawSearchResult[];
};

export async function searchProject(projectId: number, query: string): Promise<SearchResultCategory[]> {
  const response = await api.get<RawSearchResponse>(`/projects/${projectId}/search/`, {
    params: { q: query },
  });
  const data = response.data;

  const categories: SearchResultCategory[] = [
    {
      key: 'models_routing',
      label: 'Models & Routing',
      page: 'Models & Routing',
      results: data.models_routing.map((entry) => ({ ...entry, kind: (entry.kind as SearchResultKind) || 'model' })),
    },
    {
      key: 'tasks',
      label: 'Tasks',
      page: 'Tasks',
      results: data.tasks.map((entry) => ({ ...entry, kind: 'task' as const })),
    },
    {
      key: 'discussions',
      label: 'Discussions',
      page: 'Discussions',
      results: data.discussions.map((entry) => ({ ...entry, kind: 'discussion' as const })),
    },
    {
      key: 'team_members',
      label: 'Team',
      page: 'Team',
      results: data.team_members.map((entry) => ({ ...entry, kind: 'team_member' as const })),
    },
  ];

  return categories.filter((category) => category.results.length > 0);
}
