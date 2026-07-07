import type { Sprint } from '../../api/sprintsApi';
import type { Task } from '../../api/tasksApi';
import { formatSprintDate } from './dateFormatting';
import { getSprintProgress, getSprintTasks } from './sprintMetrics';

type SprintListProps = {
  sprints: Sprint[];
  selectedSprintId: number | null;
  tasks: Task[];
  onSelect: (sprint: Sprint) => void;
};

const formatDateRange = (sprint: Sprint) => `${formatSprintDate(sprint.start_date)} - ${formatSprintDate(sprint.end_date)}`;

export function SprintList({ sprints, selectedSprintId, tasks, onSelect }: SprintListProps) {
  return (
    <section className="ff-sprintspage-list-panel" aria-label="Sprint list">
      <div className="ff-uibuilder-panel-header">
        <h3>All Sprints</h3>
        <span className="ff-uibuilder-count">{sprints.length}</span>
      </div>

      {sprints.length === 0 ? (
        <div className="ff-uibuilder-state">
          <strong>No sprints yet</strong>
          <span>Use "New Sprint" to plan your first time-boxed work period.</span>
        </div>
      ) : (
        <div className="ff-sprintspage-list">
          {sprints.map((sprint) => {
            const sprintTasks = getSprintTasks(tasks, sprint.id);
            const progress = getSprintProgress(sprintTasks);
            const isSelected = selectedSprintId === sprint.id;

            return (
              <button
                className={`ff-sprintspage-row ${isSelected ? 'selected' : ''}`}
                key={sprint.id}
                type="button"
                onClick={() => onSelect(sprint)}
              >
                <span className="ff-sprintspage-row-main">
                  <strong>{sprint.name}</strong>
                  <span>{formatDateRange(sprint)}</span>
                </span>
                <span className="ff-sprintspage-row-meta">
                  <span>{sprintTasks.length} tasks</span>
                  <span>{progress}%</span>
                </span>
                <span className="ff-progress slim">
                  <span style={{ width: `${progress}%` }} />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default SprintList;
