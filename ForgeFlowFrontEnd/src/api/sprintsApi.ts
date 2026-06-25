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

export async function getSprints(projectId: number): Promise<Sprint[]> {
  const response = await api.get<Sprint[]>(`/projects/${projectId}/sprints/`);
  return response.data;
}
