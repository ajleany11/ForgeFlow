// components/Tasks/TaskCard.tsx
import {
  ALLOWED_STATUS_TRANSITIONS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type Task,
  type TaskStatus,
} from '../../api/tasksApi';

type TaskCardProps = {
  task: Task;
  isReviewer: boolean;
  onMove: (status: TaskStatus) => void;
  onEdit: () => void;
};

const formatDueDate = (value: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export function TaskCard({ task, isReviewer, onMove, onEdit }: TaskCardProps) {
  const nextStatuses = ALLOWED_STATUS_TRANSITIONS[task.status];
  const dueLabel = formatDueDate(task.due_date);

  return (
    <article className="ff-taskboard-card">
      <div className="ff-taskboard-card-head">
        <span className={`ff-taskboard-priority ${task.priority}`}>{TASK_PRIORITY_LABELS[task.priority]}</span>
        {!isReviewer && (
          <button
            className="ff-taskboard-edit"
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${task.title}`}
          >
            Edit
          </button>
        )}
      </div>

      <strong className="ff-taskboard-title">{task.title}</strong>

      {task.labels.length > 0 && (
        <div className="ff-taskboard-labels">
          {task.labels.map((label) => (
            <span className="ff-taskboard-label" key={label}>{label}</span>
          ))}
        </div>
      )}

      <div className="ff-taskboard-meta">
        <span>{task.owner_full_name || task.owner_name || 'Unassigned'}</span>
        {task.sprint_name && <span>{task.sprint_name}</span>}
        {task.estimate && <span>{task.estimate} pts</span>}
        {dueLabel && <span>Due {dueLabel}</span>}
      </div>

      {!isReviewer && nextStatuses.length > 0 && (
        <div className="ff-taskboard-move-actions">
          {nextStatuses.map((status) => (
            <button
              key={status}
              type="button"
              className="ff-button ff-button-small"
              onClick={() => onMove(status)}
            >
              → {TASK_STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export default TaskCard;
