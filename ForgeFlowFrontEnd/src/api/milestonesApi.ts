// api/milestonesApi.ts
import api from './api';

export type Milestone = {
  id: number;
  project: number;
  title: string;
  date: string;
  percent: number;
  tone: string;
  completed: boolean;
  task_count: number;
  done_count: number;
};

export type CreateMilestonePayload = {
  title: string;
  date: string;
  percent?: number;
  tone?: string;
  completed?: boolean;
};

export type UpdateMilestonePayload = Partial<CreateMilestonePayload>;

export async function getMilestones(projectId: number): Promise<Milestone[]> {
  const response = await api.get<Milestone[]>(`/projects/${projectId}/milestones/`);
  return response.data;
}

export async function createMilestone(projectId: number, payload: CreateMilestonePayload): Promise<Milestone> {
  const response = await api.post<Milestone>(`/projects/${projectId}/milestones/`, payload);
  return response.data;
}

export async function updateMilestone(
  projectId: number,
  milestoneId: number,
  payload: UpdateMilestonePayload
): Promise<Milestone> {
  const response = await api.patch<Milestone>(`/projects/${projectId}/milestones/${milestoneId}/`, payload);
  return response.data;
}

export async function deleteMilestone(projectId: number, milestoneId: number): Promise<void> {
  await api.delete(`/projects/${projectId}/milestones/${milestoneId}/`);
}
