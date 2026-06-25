import type { Task, TaskStatus } from '../../api/tasksApi';

export const sprintStatusOrder: TaskStatus[] = ['todo', 'in_progress', 'in_review', 'done'];

export const getSprintTasks = (tasks: Task[], sprintId: number | null) => (
  sprintId === null ? [] : tasks.filter((task) => task.sprint === sprintId)
);

export const getStatusCounts = (tasks: Task[]): Record<TaskStatus, number> => (
  sprintStatusOrder.reduce((counts, status) => {
    counts[status] = tasks.filter((task) => task.status === status).length;
    return counts;
  }, {
    todo: 0,
    in_progress: 0,
    in_review: 0,
    done: 0,
  } as Record<TaskStatus, number>)
);

export const getSprintProgress = (tasks: Task[]) => {
  if (tasks.length === 0) return 0;
  return Math.round((tasks.filter((task) => task.status === 'done').length / tasks.length) * 100);
};
