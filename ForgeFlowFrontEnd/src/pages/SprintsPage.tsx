import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createSprint,
  deleteSprint,
  getSprints,
  updateSprint,
  type CreateSprintPayload,
  type Sprint,
} from '../api/sprintsApi';
import { getTasks, type Task } from '../api/tasksApi';
import type { ProjectSummary } from '../api/dashboardApi';
import { SprintDetail } from '../components/Sprints/SprintDetail';
import { SprintFormModal } from '../components/Sprints/SprintFormModal';
import { SprintList } from '../components/Sprints/SprintList';
import { getSprintTasks } from '../components/Sprints/sprintMetrics';

type SprintsPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
  autoOpenCreate?: boolean;
  onAutoOpenCreateHandled?: () => void;
};

export function SprintsPage({
  project,
  isReviewer = false,
  autoOpenCreate = false,
  onAutoOpenCreateHandled,
}: SprintsPageProps) {
  const projectId = project?.id;
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedSprintId, setSelectedSprintId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSprint, setEditingSprint] = useState<Sprint | null>(null);
  const [deletingSprint, setDeletingSprint] = useState<Sprint | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadSprintData = useCallback(async () => {
    if (!projectId) {
      setSprints([]);
      setTasks([]);
      setSelectedSprintId(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const [nextSprints, nextTasks] = await Promise.all([
        getSprints(projectId),
        getTasks(projectId),
      ]);
      setSprints(nextSprints);
      setTasks(nextTasks);
      setSelectedSprintId((current) => {
        if (current && nextSprints.some((sprint) => sprint.id === current)) return current;
        return nextSprints[0]?.id ?? null;
      });
    } catch {
      setError('Unable to load sprints from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadSprintData();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadSprintData]);

  useEffect(() => {
    if (!autoOpenCreate || isReviewer) return;
    const timeoutId = window.setTimeout(() => {
      setIsFormOpen(true);
      onAutoOpenCreateHandled?.();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [autoOpenCreate, isReviewer, onAutoOpenCreateHandled]);

  const selectedSprint = useMemo(
    () => sprints.find((sprint) => sprint.id === selectedSprintId) || null,
    [selectedSprintId, sprints]
  );
  const selectedSprintTasks = useMemo(
    () => getSprintTasks(tasks, selectedSprint?.id ?? null),
    [selectedSprint?.id, tasks]
  );

  const showNotice = (message: string) => {
    setNotice(message);
    setTimeout(() => setNotice(null), 3000);
  };

  const handleCreateSprint = async (payload: CreateSprintPayload) => {
    if (!projectId) return;
    setIsSubmitting(true);
    try {
      const created = await createSprint(projectId, payload);
      setIsFormOpen(false);
      setSelectedSprintId(created.id);
      showNotice('Sprint created.');
      await loadSprintData();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateSprint = async (payload: CreateSprintPayload) => {
    if (!projectId || !editingSprint) return;
    setIsSubmitting(true);
    try {
      const updated = await updateSprint(projectId, editingSprint.id, payload);
      setEditingSprint(null);
      setSelectedSprintId(updated.id);
      showNotice('Sprint updated.');
      await loadSprintData();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSprint = async () => {
    if (!projectId || !deletingSprint) return;
    setIsSubmitting(true);
    try {
      await deleteSprint(projectId, deletingSprint.id);
      setDeletingSprint(null);
      showNotice('Sprint deleted.');
      await loadSprintData();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!projectId) {
    return (
      <section className="ff-sprintspage-page">
        <div className="ff-state-banner error">Select a project before opening Sprints.</div>
      </section>
    );
  }

  return (
    <section className="ff-sprintspage-page" aria-labelledby="sprints-title">
      <div className="ff-sprintspage-header">
        <div>
          <span className="ff-feature-kicker">Delivery planning</span>
          <h1 id="sprints-title">Sprints</h1>
          <p>Plan time-boxed work and review task progress for {project?.name || 'this project'}.</p>
        </div>
        <div className="ff-sprintspage-actions">
          <button className="ff-button" type="button" onClick={loadSprintData} disabled={isLoading}>
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
          {!isReviewer && (
            <button className="ff-button ff-button-primary" type="button" onClick={() => setIsFormOpen(true)}>
              New Sprint
            </button>
          )}
        </div>
      </div>

      {(error || notice) && (
        <div className={`ff-state-banner ${error ? 'error' : ''}`}>
          <span>{error || notice}</span>
          {error && <button type="button" onClick={loadSprintData}>Retry</button>}
        </div>
      )}

      {isLoading && sprints.length === 0 ? (
        <div className="ff-state-banner">Loading sprints...</div>
      ) : (
        <div className="ff-sprintspage-layout">
          <SprintList
            sprints={sprints}
            selectedSprintId={selectedSprintId}
            tasks={tasks}
            onSelect={(sprint) => setSelectedSprintId(sprint.id)}
          />
          <SprintDetail
            sprint={selectedSprint}
            tasks={selectedSprintTasks}
            isReviewer={isReviewer}
            onEdit={(sprint) => setEditingSprint(sprint)}
            onDelete={(sprint) => setDeletingSprint(sprint)}
          />
        </div>
      )}

      {(isFormOpen || editingSprint) && (
        <SprintFormModal
          sprint={editingSprint}
          isSubmitting={isSubmitting}
          onClose={() => {
            setIsFormOpen(false);
            setEditingSprint(null);
          }}
          onSubmit={editingSprint ? handleUpdateSprint : handleCreateSprint}
        />
      )}

      {deletingSprint && (
        <div className="ff-model-dialog-layer" role="presentation">
          <button
            aria-label="Close delete sprint dialog"
            className="ff-model-dialog-backdrop"
            disabled={isSubmitting}
            type="button"
            onClick={() => setDeletingSprint(null)}
          />
          <div className="ff-model-dialog ff-sprintspage-delete-dialog" role="dialog" aria-labelledby="delete-sprint-title">
            <div>
              <span className="ff-model-dialog-kicker">Delete sprint</span>
              <h2 id="delete-sprint-title">Delete {deletingSprint.name}?</h2>
              <p>Tasks assigned to this sprint will remain in the project without a sprint.</p>
            </div>
            <div className="ff-model-dialog-actions">
              <button className="ff-button ff-button-secondary" disabled={isSubmitting} type="button" onClick={() => setDeletingSprint(null)}>
                Cancel
              </button>
              <button className="ff-button ff-button-danger" disabled={isSubmitting} type="button" onClick={handleDeleteSprint}>
                {isSubmitting ? 'Deleting...' : 'Delete Sprint'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default SprintsPage;
