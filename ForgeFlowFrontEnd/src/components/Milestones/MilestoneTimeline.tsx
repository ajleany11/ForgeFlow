// components/Milestones/MilestoneTimeline.tsx
import type { Milestone } from '../../api/milestonesApi';

type MilestoneTimelineProps = {
  milestones: Milestone[];
};

const formatDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const sortByDate = (milestones: Milestone[]) => [...milestones].sort((a, b) => a.date.localeCompare(b.date));

export function MilestoneTimeline({ milestones }: MilestoneTimelineProps) {
  const sorted = sortByDate(milestones);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <section className="ff-milestonespage-timeline-panel" aria-label="Milestone timeline">
      <div className="ff-uibuilder-panel-header">
        <h3>Timeline</h3>
        <span className="ff-uibuilder-count">{milestones.length}</span>
      </div>

      {sorted.length === 0 ? (
        <div className="ff-uibuilder-state">
          <strong>No milestones to plot</strong>
          <span>Milestones will appear on this timeline once they are created.</span>
        </div>
      ) : (
        <ol className="ff-milestonespage-timeline">
          {sorted.map((milestone) => {
            const isPast = milestone.date < today;
            return (
              <li key={milestone.id} className="ff-milestonespage-timeline-entry">
                <span
                  className={`ff-milestonespage-timeline-marker ${milestone.completed ? 'completed' : ''}`}
                  style={{ borderColor: milestone.tone, background: milestone.completed ? milestone.tone : 'transparent' }}
                />
                <div className="ff-milestonespage-timeline-content">
                  <div className="ff-milestonespage-timeline-heading">
                    <strong>{milestone.title}</strong>
                    <time>{formatDate(milestone.date)}</time>
                  </div>
                  <span className={`ff-milestonespage-timeline-status ${milestone.completed ? 'completed' : isPast ? 'overdue' : 'upcoming'}`}>
                    {milestone.completed ? 'Completed' : isPast ? 'Overdue' : 'Upcoming'} · {milestone.percent}%
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export default MilestoneTimeline;
