// api/sprintsApi.ts
import api from './api';

export type Sprint = {
  id: number;
  project: number;
  name: string;
  start_date: string;
  end_date: string;
  progress: number;
};

export type CreateSprintPayload = {
  name: string;
  start_date: string;
  end_date: string;
  progress?: number;
};

export type UpdateSprintPayload = Partial<CreateSprintPayload>;

export async function getSprints(projectId: number): Promise<Sprint[]> {
  const response = await api.get<Sprint[]>(`/projects/${projectId}/sprints/`);
  return response.data;
}

export async function createSprint(projectId: number, payload: CreateSprintPayload): Promise<Sprint> {
  const response = await api.post<Sprint>(`/projects/${projectId}/sprints/`, payload);
  return response.data;
}

export async function updateSprint(
  projectId: number,
  sprintId: number,
  payload: UpdateSprintPayload
): Promise<Sprint> {
  const response = await api.patch<Sprint>(`/projects/${projectId}/sprints/${sprintId}/`, payload);
  return response.data;
}

export async function deleteSprint(projectId: number, sprintId: number): Promise<void> {
  await api.delete(`/projects/${projectId}/sprints/${sprintId}/`);
}
