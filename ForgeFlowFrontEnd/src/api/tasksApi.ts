// api/tasksApi.ts
import api from './api';

export type TaskStatus = 'todo' | 'in_progress' | 'in_review' | 'done';
export type TaskPriority = 'high' | 'medium' | 'low';

export type Task = {
  id: number;
  project: number;
  owner: number | null;
  owner_name: string | null;
  owner_full_name: string | null;
  sprint: number | null;
  sprint_name: string | null;
  timeline_event: number | null;
  timeline_event_label: string | null;
  milestone: number | null;
  milestone_title: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  status_display: string;
  priority: TaskPriority;
  priority_display: string;
  estimate: string | null;
  labels: string[];
  due_date: string | null;
  position: number;
  created_at: string;
  updated_at: string;
};

export type KanbanColumn = {
  id: TaskStatus;
  title: string;
  tone: string;
  count: number;
  tasks: Task[];
};

export type KanbanBoard = {
  columns: KanbanColumn[];
};

// Mirrors the backend's ALLOWED_STATUS_TRANSITIONS (projects/views.py) — moves
// are forward/backward by one step only. The backend is authoritative; this is
// just used to only show valid destinations in the UI.
export const ALLOWED_STATUS_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  todo: ['in_progress'],
  in_progress: ['todo', 'in_review'],
  in_review: ['in_progress', 'done'],
  done: ['in_review'],
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export type CreateTaskPayload = {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  owner?: number | null;
  sprint?: number | null;
  timeline_event?: number | null;
  milestone?: number | null;
  estimate?: number | null;
  labels?: string[];
  due_date?: string | null;
};

export type UpdateTaskPayload = Partial<CreateTaskPayload>;

export async function getKanbanBoard(projectId: number): Promise<KanbanBoard> {
  const response = await api.get<KanbanBoard>(`/projects/${projectId}/kanban/`);
  return response.data;
}

export async function moveTask(
  projectId: number,
  payload: { task_id: number; status: TaskStatus; position?: number }
): Promise<Task> {
  const response = await api.post<Task>(`/projects/${projectId}/kanban/move/`, payload);
  return response.data;
}

export async function getTasks(projectId: number): Promise<Task[]> {
  const response = await api.get<Task[]>(`/projects/${projectId}/tasks/`);
  return response.data;
}

export async function createTask(projectId: number, payload: CreateTaskPayload): Promise<Task> {
  const response = await api.post<Task>(`/projects/${projectId}/tasks/`, payload);
  return response.data;
}

export async function updateTask(
  projectId: number,
  taskId: number,
  payload: UpdateTaskPayload
): Promise<Task> {
  const response = await api.patch<Task>(`/projects/${projectId}/tasks/${taskId}/`, payload);
  return response.data;
}

export async function deleteTask(projectId: number, taskId: number): Promise<void> {
  await api.delete(`/projects/${projectId}/tasks/${taskId}/`);
}
