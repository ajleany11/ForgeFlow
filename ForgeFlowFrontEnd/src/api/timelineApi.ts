import api from './api';

export type TimelineEvent = {
  id: number;
  project: number;
  label: string;
  start_date: string; // ISO date — YYYY-MM-DD
  end_date: string;   // ISO date — YYYY-MM-DD
  color: string;
};

export type CreateTimelineEventPayload = {
  label: string;
  start_date: string;
  end_date: string;
  color?: string;
};

export type UpdateTimelineEventPayload = Partial<CreateTimelineEventPayload>;

export async function getTimelineEvents(projectId: number): Promise<TimelineEvent[]> {
  const response = await api.get<TimelineEvent[]>(`/projects/${projectId}/timeline/`);
  return response.data;
}

export async function createTimelineEvent(
  projectId: number,
  payload: CreateTimelineEventPayload
): Promise<TimelineEvent> {
  const response = await api.post<TimelineEvent>(`/projects/${projectId}/timeline/`, payload);
  return response.data;
}

export async function updateTimelineEvent(
  projectId: number,
  eventId: number,
  payload: UpdateTimelineEventPayload
): Promise<TimelineEvent> {
  const response = await api.patch<TimelineEvent>(`/projects/${projectId}/timeline/${eventId}/`, payload);
  return response.data;
}

export async function deleteTimelineEvent(projectId: number, eventId: number): Promise<void> {
  await api.delete(`/projects/${projectId}/timeline/${eventId}/`);
}
