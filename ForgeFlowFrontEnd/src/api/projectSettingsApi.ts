import api from './api';

export type ProjectEnvironmentKey = 'development' | 'staging' | 'production';

export type ProjectEnvironmentSettings = {
  url: string;
  description: string;
};

export type ProjectEnvironments = Record<ProjectEnvironmentKey, ProjectEnvironmentSettings>;

export type ProjectSettings = {
  project: number;
  name: string;
  description: string;
  backend_target: string;
  django_version: string;
  frontend_framework: string;
  api_style: string;
  database_target: string;
  start_date: string | null;
  target_end_date: string | null;
  environments: ProjectEnvironments;
  updated_at: string;
};

export type UpdateProjectSettingsPayload = Omit<ProjectSettings, 'project' | 'updated_at'>;

const settingsPath = (projectId: number) => `/projects/${projectId}/settings/`;

export async function getProjectSettings(projectId: number): Promise<ProjectSettings> {
  const response = await api.get<ProjectSettings>(settingsPath(projectId));
  return response.data;
}

export async function updateProjectSettings(
  projectId: number,
  payload: UpdateProjectSettingsPayload,
): Promise<ProjectSettings> {
  const response = await api.patch<ProjectSettings>(settingsPath(projectId), payload);
  return response.data;
}

export async function deleteProject(projectId: number): Promise<void> {
  await api.delete(`/projects/${projectId}/`);
}
