// components/Milestones/MilestoneList.tsx
import type { Milestone } from '../../api/milestonesApi';

type MilestoneListProps = {
  milestones: Milestone[];
  isReviewer: boolean;
  onEdit: (milestone: Milestone) => void;
};

const formatDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const sortByDate = (milestones: Milestone[]) => [...milestones].sort((a, b) => a.date.localeCompare(b.date));

export function MilestoneList({ milestones, isReviewer, onEdit }: MilestoneListProps) {
  const sorted = sortByDate(milestones);

  return (
    <section className="ff-milestonespage-list-panel" aria-label="Milestone list">
      <div className="ff-uibuilder-panel-header">
        <h3>Milestones</h3>
        <span className="ff-uibuilder-count">{milestones.length}</span>
      </div>

      {sorted.length === 0 ? (
        <div className="ff-uibuilder-state">
          <strong>No milestones yet</strong>
          {isReviewer
            ? <span>Milestones will appear here once they are created.</span>
            : <span>Click "Add Milestone" to mark a key delivery checkpoint.</span>}
        </div>
      ) : (
        <div className="ff-milestonespage-list">
          {sorted.map((milestone) => (
            <article className="ff-milestonespage-row" key={milestone.id}>
              <span
                className={`ff-milestonespage-dot ${milestone.completed ? 'completed' : ''}`}
                style={{ borderColor: milestone.tone, background: milestone.completed ? milestone.tone : 'transparent' }}
              />
              <div className="ff-milestonespage-row-body">
                <strong>{milestone.title}</strong>
                <span>{formatDate(milestone.date)}</span>
                <div className="ff-progress slim">
                  <span style={{ width: `${milestone.percent}%`, background: milestone.tone }} />
                </div>
              </div>
              <span className="ff-milestonespage-percent">{milestone.percent}%</span>
              {!isReviewer && (
                <button className="ff-milestonespage-edit" type="button" onClick={() => onEdit(milestone)}>
                  Edit
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default MilestoneList;
