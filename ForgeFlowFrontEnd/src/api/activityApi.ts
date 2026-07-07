import api from './api';

export type ActivityActor = {
  id: number | null;
  display_name: string;
  email: string;
};

export type ActivityItem = {
  id: number;
  project: number;
  user: number | null;
  user_name: string;
  user_full_name: string;
  actor: ActivityActor;
  activity_type: string;
  action: string;
  description: string;
  summary: string;
  object_type: string;
  object_id: string;
  target_name: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type ActivityFilters = {
  search?: string;
  action?: string;
  object_type?: string;
  actor?: number | string;
  date_from?: string;
  date_to?: string;
  ordering?: 'created_at' | '-created_at';
  page?: number;
  page_size?: number;
};

export type PaginatedActivityResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: ActivityItem[];
};

export async function fetchProjectActivity(
  projectId: number,
  filters: ActivityFilters = {},
): Promise<PaginatedActivityResponse> {
  const params = new URLSearchParams();
  const normalized: ActivityFilters = {
    ordering: '-created_at',
    page: 1,
    page_size: 20,
    ...filters,
  };

  Object.entries(normalized).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    params.set(key, String(value));
  });

  const response = await api.get<PaginatedActivityResponse>(
    `/projects/${projectId}/activities/?${params.toString()}`,
  );
  return response.data;
}
