// api/gitIntegrationApi.ts
import api from './api';

export type GitProvider = 'github' | 'gitlab' | 'bitbucket' | 'other';

export type GitSyncStatus = '' | 'success' | 'error';

export type GitCommitInfo = {
  sha: string;
  message: string;
  author: string | null;
  date: string | null;
  url: string;
};

export type GitSyncData = {
  full_name?: string;
  html_url?: string;
  description?: string | null;
  default_branch?: string;
  stargazers_count?: number;
  open_issues_count?: number;
  pushed_at?: string;
  last_commit?: GitCommitInfo | null;
};

export type GitIntegration = {
  id: number;
  project: number;
  provider: GitProvider;
  provider_display: string;
  repository_url: string;
  default_branch: string;
  has_access_token: boolean;
  connected_by: number | null;
  connected_by_username: string | null;
  connected_at: string;
  updated_at: string;
  last_synced_at: string | null;
  last_sync_status: GitSyncStatus;
  last_sync_error: string;
  sync_data: GitSyncData;
};

export type ConnectRepositoryPayload = {
  project: number;
  provider: GitProvider;
  repository_url: string;
  default_branch?: string;
  access_token?: string;
};

export type UpdateRepositoryPayload = Partial<Omit<ConnectRepositoryPayload, 'project'>>;

const basePath = '/git-integration';

export async function getGitIntegration(projectId: number): Promise<GitIntegration | null> {
  const response = await api.get<GitIntegration[]>(`${basePath}/`, { params: { project: projectId } });
  return response.data[0] ?? null;
}

export async function connectRepository(payload: ConnectRepositoryPayload): Promise<GitIntegration> {
  const response = await api.post<GitIntegration>(`${basePath}/`, payload);
  return response.data;
}

export async function updateRepository(id: number, payload: UpdateRepositoryPayload): Promise<GitIntegration> {
  const response = await api.patch<GitIntegration>(`${basePath}/${id}/`, payload);
  return response.data;
}

export async function disconnectRepository(id: number): Promise<void> {
  await api.delete(`${basePath}/${id}/`);
}

export async function syncRepository(id: number): Promise<GitIntegration> {
  const response = await api.post<GitIntegration>(`${basePath}/${id}/sync/`);
  return response.data;
}

export const PROVIDER_LABELS: Record<GitProvider, string> = {
  github: 'GitHub',
  gitlab: 'GitLab',
  bitbucket: 'Bitbucket',
  other: 'Other',
};

export const PROVIDER_OPTIONS: GitProvider[] = ['github', 'gitlab', 'bitbucket', 'other'];
