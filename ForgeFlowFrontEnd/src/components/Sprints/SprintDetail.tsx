import type { Sprint } from '../../api/sprintsApi';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type Task,
  type TaskStatus,
} from '../../api/tasksApi';
import { formatSprintDate } from './dateFormatting';
import { getSprintProgress, getStatusCounts, sprintStatusOrder } from './sprintMetrics';

type SprintDetailProps = {
  sprint: Sprint | null;
  tasks: Task[];
  isReviewer: boolean;
  onEdit: (sprint: Sprint) => void;
  onDelete: (sprint: Sprint) => void;
};

const statusTone: Record<TaskStatus, string> = {
  todo: 'neutral',
  in_progress: 'blue',
  in_review: 'yellow',
  done: 'green',
};

const formatDueDate = (value: string | null) => {
  if (!value) return null;
  return formatSprintDate(value);
};

export function SprintDetail({ sprint, tasks, isReviewer, onEdit, onDelete }: SprintDetailProps) {
  if (!sprint) {
    return (
      <section className="ff-sprintspage-detail-panel">
        <div className="ff-uibuilder-state">Select a sprint to review its work.</div>
      </section>
    );
  }

  const progress = getSprintProgress(tasks);
  const counts = getStatusCounts(tasks);
  const doneCount = counts.done;

  return (
    <section className="ff-sprintspage-detail-panel" aria-label={`${sprint.name} details`}>
      <div className="ff-sprintspage-detail-head">
        <div>
          <span className="ff-feature-kicker">Selected sprint</span>
          <h2>{sprint.name}</h2>
          <p>
            {formatSprintDate(sprint.start_date, { month: 'short', day: 'numeric', year: 'numeric' })}
            {' - '}
            {formatSprintDate(sprint.end_date, { month: 'short', day: 'numeric', year: 'numeric' })}
          </p>
        </div>
        {!isReviewer && (
          <div className="ff-sprintspage-detail-actions">
            <button className="ff-button" type="button" onClick={() => onEdit(sprint)}>Edit</button>
            <button className="ff-button ff-button-danger" type="button" onClick={() => onDelete(sprint)}>Delete</button>
          </div>
        )}
      </div>

      {isReviewer && (
        <div className="ff-sprintspage-readonly-note">Reviewer access is read-only for sprint planning.</div>
      )}

      <div className="ff-sprintspage-progress-panel">
        <div>
          <span>Progress</span>
          <strong>{progress}%</strong>
        </div>
        <p>{doneCount} of {tasks.length} tasks done</p>
        <div className="ff-progress">
          <span style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="ff-sprintspage-breakdown" aria-label="Task status breakdown">
        {sprintStatusOrder.map((status) => (
          <div className={`ff-sprintspage-breakdown-card tone-${statusTone[status]}`} key={status}>
            <span>{TASK_STATUS_LABELS[status]}</span>
            <strong>{counts[status]}</strong>
          </div>
        ))}
      </div>

      <div className="ff-sprintspage-task-section">
        <div className="ff-uibuilder-panel-header">
          <h3>Sprint Tasks</h3>
          <span className="ff-uibuilder-count">{tasks.length}</span>
        </div>

        {tasks.length === 0 ? (
          <div className="ff-uibuilder-state">No tasks are assigned to this sprint yet.</div>
        ) : (
          <div className="ff-sprintspage-task-list">
            {tasks.map((task) => {
              const dueLabel = formatDueDate(task.due_date);

              return (
                <article className="ff-sprintspage-task-row" key={task.id}>
                  <span className={`ff-taskboard-priority ${task.priority}`}>
                    {TASK_PRIORITY_LABELS[task.priority]}
                  </span>
                  <div className="ff-sprintspage-task-body">
                    <strong>{task.title}</strong>
                    <span>{task.owner_full_name || task.owner_name || 'Unassigned'}</span>
                  </div>
                  <span className={`ff-sprintspage-status tone-${statusTone[task.status]}`}>
                    {TASK_STATUS_LABELS[task.status]}
                  </span>
                  <div className="ff-sprintspage-task-meta">
                    {task.estimate && <span>{task.estimate} pts</span>}
                    {dueLabel && <span>Due {dueLabel}</span>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default SprintDetail;
