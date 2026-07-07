import { useCallback, useEffect, useState } from 'react';
import {
  createTask,
  getKanbanBoard,
  moveTask,
  updateTask,
  type CreateTaskPayload,
  type KanbanBoard,
  type Task,
  type TaskStatus,
} from '../api/tasksApi';
import { getSprints, type Sprint } from '../api/sprintsApi';
import { getTimelineEvents, type TimelineEvent } from '../api/timelineApi';
import { getMilestones, type Milestone } from '../api/milestonesApi';
import { getProjectMembers, type ProjectSummary, type TeamMember } from '../api/dashboardApi';
import { TaskCard } from '../components/Tasks/TaskCard';
import { TaskFormModal } from '../components/Tasks/TaskFormModal';

type KanbanBoardPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
};

export function KanbanBoardPage({ project, isReviewer = false }: KanbanBoardPageProps) {
  const projectId = project?.id;
  const [board, setBoard] = useState<KanbanBoard | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadBoard = useCallback(async () => {
    if (!projectId) {
      setBoard(null);
      setMembers([]);
      setSprints([]);
      setTimelineEvents([]);
      setMilestones([]);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const [nextBoard, nextMembers, nextSprints, nextPhases, nextMilestones] = await Promise.all([
        getKanbanBoard(projectId),
        getProjectMembers(projectId),
        getSprints(projectId),
        getTimelineEvents(projectId),
        getMilestones(projectId),
      ]);
      setBoard(nextBoard);
      setMembers(nextMembers);
      setSprints(nextSprints);
      setTimelineEvents(nextPhases);
      setMilestones(nextMilestones);
    } catch {
      setError('Unable to load the task board from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => { void loadBoard(); }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadBoard]);

  const handleCreateTask = async (payload: CreateTaskPayload) => {
    if (!projectId) return;
    setIsSubmitting(true);
    try {
      await createTask(projectId, payload);
      setIsFormOpen(false);
      setNotice('Task created.');
      setTimeout(() => setNotice(null), 3000);
      await loadBoard();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateTask = async (payload: CreateTaskPayload) => {
    if (!projectId || !editingTask) return;
    setIsSubmitting(true);
    try {
      await updateTask(projectId, editingTask.id, payload);
      setEditingTask(null);
      setNotice('Task updated.');
      setTimeout(() => setNotice(null), 3000);
      await loadBoard();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMoveTask = async (taskId: number, newStatus: TaskStatus) => {
    if (!projectId) return;
    try {
      await moveTask(projectId, { task_id: taskId, status: newStatus });
      await loadBoard();
    } catch {
      setNotice('Unable to move this task.');
      setTimeout(() => setNotice(null), 3000);
    }
  };

  if (!projectId) {
    return (
      <section className="ff-taskboard-page">
        <div className="ff-state-banner error">Select a project before opening the task board.</div>
      </section>
    );
  }

  return (
    <section className="ff-taskboard-page" aria-labelledby="kanban-title">
      <div className="ff-taskboard-header">
        <div>
          <span className="ff-feature-kicker">Delivery board</span>
          <h1 id="kanban-title">Tasks</h1>
          <p>Create tasks and track them across statuses for {project?.name || 'this project'}.</p>
        </div>
        <div className="ff-taskboard-actions">
          <button className="ff-button" type="button" onClick={loadBoard} disabled={isLoading}>
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
          {!isReviewer && (
            <button className="ff-button ff-button-primary" type="button" onClick={() => setIsFormOpen(true)}>
              Add Task
            </button>
          )}
        </div>
      </div>

      {(error || notice) && (
        <div className={`ff-state-banner ${error ? 'error' : ''}`}>
          <span>{error || notice}</span>
          {error && <button type="button" onClick={loadBoard}>Retry</button>}
        </div>
      )}

      {isLoading && !board ? (
        <div className="ff-state-banner">Loading task board...</div>
      ) : (
        <div className="ff-taskboard-grid">
          {(board?.columns || []).map((column) => (
            <div className={`ff-taskboard-column tone-${column.tone}`} key={column.id}>
              <div className="ff-taskboard-column-head">
                <strong>{column.title}</strong>
                <span>{column.count}</span>
              </div>
              <div className="ff-taskboard-column-body">
                {column.tasks.length === 0 ? (
                  <div className="ff-taskboard-empty">No tasks here yet.</div>
                ) : (
                  column.tasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      isReviewer={isReviewer}
                      onMove={(s) => void handleMoveTask(task.id, s)}
                      onEdit={() => setEditingTask(task)}
                    />
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {(isFormOpen || editingTask) && (
        <TaskFormModal
          task={editingTask}
          members={members}
          sprints={sprints}
          timelineEvents={timelineEvents}
          milestones={milestones}
          isSubmitting={isSubmitting}
          onClose={() => { setIsFormOpen(false); setEditingTask(null); }}
          onSubmit={editingTask ? handleUpdateTask : handleCreateTask}
        />
      )}
    </section>
  );
}

export default KanbanBoardPage;
