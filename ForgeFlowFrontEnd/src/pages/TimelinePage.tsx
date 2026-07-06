import { useCallback, useEffect, useState } from 'react';
import {
  createTimelineEvent,
  getTimelineEvents,
  updateTimelineEvent,
  type CreateTimelineEventPayload,
  type TimelineEvent,
} from '../api/timelineApi';
import { getSprints, type Sprint } from '../api/sprintsApi';
import { getMilestones, type Milestone } from '../api/milestonesApi';
import { getTasks, type Task } from '../api/tasksApi';
import type { ProjectSummary } from '../api/dashboardApi';
import { TimelineGantt } from '../components/Timeline/TimelineGantt';
import { TimelineFormModal } from '../components/Timeline/TimelineFormModal';

type TimelinePageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
  isActive?: boolean;
};

export function TimelinePage({ project, isReviewer = false, isActive = false }: TimelinePageProps) {
  const projectId = project?.id;
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<TimelineEvent | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    if (!projectId) {
      setEvents([]);
      setSprints([]);
      setMilestones([]);
      setTasks([]);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const [nextEvents, nextSprints, nextMilestones, nextTasks] = await Promise.all([
        getTimelineEvents(projectId),
        getSprints(projectId),
        getMilestones(projectId),
        getTasks(projectId),
      ]);
      setEvents(nextEvents);
      setSprints(nextSprints);
      setMilestones(nextMilestones);
      setTasks(nextTasks);
    } catch {
      setError('Unable to load the timeline from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  // Re-fetch on mount and every time the page becomes active (navigating back
  // from another page with the same projectId must still see fresh sprint data).
  useEffect(() => {
    if (!isActive) return;
    const id = window.setTimeout(() => { void loadAll(); }, 0);
    return () => window.clearTimeout(id);
  }, [isActive, loadAll]);

  const handleCreateEvent = async (payload: CreateTimelineEventPayload) => {
    if (!projectId) return;
    setIsSubmitting(true);
    try {
      await createTimelineEvent(projectId, payload);
      setIsFormOpen(false);
      setNotice('Phase added.');
      setTimeout(() => setNotice(null), 3000);
      await loadAll();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateEvent = async (payload: CreateTimelineEventPayload) => {
    if (!projectId || !editingEvent) return;
    setIsSubmitting(true);
    try {
      await updateTimelineEvent(projectId, editingEvent.id, payload);
      setEditingEvent(null);
      setNotice('Phase updated.');
      setTimeout(() => setNotice(null), 3000);
      await loadAll();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!projectId) {
    return (
      <section className="ff-timelinepage-page">
        <div className="ff-state-banner error">Select a project before opening the Timeline.</div>
      </section>
    );
  }

  return (
    <section className="ff-timelinepage-page" aria-labelledby="timeline-title">
      <div className="ff-timelinepage-header">
        <div>
          <span className="ff-feature-kicker">Project phases</span>
          <h1 id="timeline-title">Timeline</h1>
          <p>
            Phases, sprints, and milestones across {project?.name || 'this project'}'s timeline.
          </p>
        </div>
        <div className="ff-timelinepage-actions">
          <button className="ff-button" type="button" onClick={loadAll} disabled={isLoading}>
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
          {!isReviewer && (
            <button className="ff-button ff-button-primary" type="button" onClick={() => setIsFormOpen(true)}>
              Add Phase
            </button>
          )}
        </div>
      </div>

      {(error || notice) && (
        <div className={`ff-state-banner ${error ? 'error' : ''}`}>
          <span>{error || notice}</span>
          {error && <button type="button" onClick={loadAll}>Retry</button>}
        </div>
      )}

      {isLoading && events.length === 0 ? (
        <div className="ff-state-banner">Loading timeline...</div>
      ) : (
        <TimelineGantt
          events={events}
          sprints={sprints}
          milestones={milestones}
          tasks={tasks}
          isReviewer={isReviewer}
          onEdit={(event) => setEditingEvent(event)}
        />
      )}

      {(isFormOpen || editingEvent) && (
        <TimelineFormModal
          event={editingEvent}
          isSubmitting={isSubmitting}
          onClose={() => { setIsFormOpen(false); setEditingEvent(null); }}
          onSubmit={editingEvent ? handleUpdateEvent : handleCreateEvent}
        />
      )}
    </section>
  );
}

export default TimelinePage;
