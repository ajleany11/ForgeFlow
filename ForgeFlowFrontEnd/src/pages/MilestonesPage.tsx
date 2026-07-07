// pages/MilestonesPage.tsx
import { useCallback, useEffect, useState } from 'react';
import {
  createMilestone,
  getMilestones,
  updateMilestone,
  type CreateMilestonePayload,
  type Milestone,
} from '../api/milestonesApi';
import type { ProjectSummary } from '../api/dashboardApi';
import { MilestoneList } from '../components/Milestones/MilestoneList';
import { MilestoneTimeline } from '../components/Milestones/MilestoneTimeline';
import { MilestoneFormModal } from '../components/Milestones/MilestoneFormModal';

type MilestonesPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
  isActive?: boolean;
};

export function MilestonesPage({ project, isReviewer = false, isActive = false }: MilestonesPageProps) {
  const projectId = project?.id;
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadMilestones = useCallback(async () => {
    if (!projectId) {
      setMilestones([]);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const next = await getMilestones(projectId);
      setMilestones(next);
    } catch {
      setError('Unable to load milestones from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (!isActive) return;
    const timeoutId = window.setTimeout(() => { void loadMilestones(); }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [isActive, loadMilestones]);

  const handleCreateMilestone = async (payload: CreateMilestonePayload) => {
    if (!projectId) return;
    setIsSubmitting(true);
    try {
      await createMilestone(projectId, payload);
      setIsFormOpen(false);
      setNotice('Milestone created.');
      setTimeout(() => setNotice(null), 3000);
      await loadMilestones();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateMilestone = async (payload: CreateMilestonePayload) => {
    if (!projectId || !editingMilestone) return;
    setIsSubmitting(true);
    try {
      await updateMilestone(projectId, editingMilestone.id, payload);
      setEditingMilestone(null);
      setNotice('Milestone updated.');
      setTimeout(() => setNotice(null), 3000);
      await loadMilestones();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!projectId) {
    return (
      <section className="ff-milestonespage-page">
        <div className="ff-state-banner error">Select a project before opening Milestones.</div>
      </section>
    );
  }

  return (
    <section className="ff-milestonespage-page" aria-labelledby="milestones-title">
      <div className="ff-milestonespage-header">
        <div>
          <span className="ff-feature-kicker">Delivery checkpoints</span>
          <h1 id="milestones-title">Milestones</h1>
          <p>Track key checkpoints and see them laid out on a timeline for {project?.name || 'this project'}.</p>
        </div>
        <div className="ff-milestonespage-actions">
          <button className="ff-button" type="button" onClick={loadMilestones} disabled={isLoading}>
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
          {!isReviewer && (
            <button className="ff-button ff-button-primary" type="button" onClick={() => setIsFormOpen(true)}>
              Add Milestone
            </button>
          )}
        </div>
      </div>

      {(error || notice) && (
        <div className={`ff-state-banner ${error ? 'error' : ''}`}>
          <span>{error || notice}</span>
          {error && <button type="button" onClick={loadMilestones}>Retry</button>}
        </div>
      )}

      {isLoading && milestones.length === 0 ? (
        <div className="ff-state-banner">Loading milestones...</div>
      ) : (
        <div className="ff-milestonespage-layout">
          <MilestoneList
            milestones={milestones}
            isReviewer={isReviewer}
            onEdit={(milestone) => setEditingMilestone(milestone)}
          />
          <MilestoneTimeline milestones={milestones} />
        </div>
      )}

      {(isFormOpen || editingMilestone) && (
        <MilestoneFormModal
          milestone={editingMilestone}
          isSubmitting={isSubmitting}
          onClose={() => {
            setIsFormOpen(false);
            setEditingMilestone(null);
          }}
          onSubmit={editingMilestone ? handleUpdateMilestone : handleCreateMilestone}
        />
      )}
    </section>
  );
}

export default MilestonesPage;
