// components/Timeline/TimelineGantt.tsx
import type { TimelineEvent } from '../../api/timelineApi';

type TimelineGanttProps = {
  events: TimelineEvent[];
  isReviewer: boolean;
  onEdit: (event: TimelineEvent) => void;
};

const gridMarks = [0, 20, 40, 60, 80, 100];

const sortByStart = (events: TimelineEvent[]) => [...events].sort((a, b) => a.start - b.start);

export function TimelineGantt({ events, isReviewer, onEdit }: TimelineGanttProps) {
  const sorted = sortByStart(events);

  return (
    <section className="ff-timelinepage-panel" aria-label="Project timeline">
      <div className="ff-uibuilder-panel-header">
        <h3>Timeline</h3>
        <span className="ff-uibuilder-count">{events.length}</span>
      </div>

      {sorted.length === 0 ? (
        <div className="ff-uibuilder-state">
          <strong>No timeline phases yet</strong>
          {isReviewer
            ? <span>Timeline phases will appear here once they are created.</span>
            : <span>Click "Add Phase" to define how work flows across your project timeline.</span>}
        </div>
      ) : (
        <div className="ff-timelinepage-gantt">
          <div className="ff-timelinepage-gantt-head">
            <span className="ff-timelinepage-gantt-label-col" />
            {gridMarks.map((mark) => (
              <strong key={mark}>{mark}%</strong>
            ))}
          </div>
          {sorted.map((event) => (
            <div className="ff-timelinepage-gantt-row" key={event.id}>
              <button
                type="button"
                className="ff-timelinepage-gantt-label"
                onClick={() => (!isReviewer ? onEdit(event) : undefined)}
                disabled={isReviewer}
              >
                {event.label}
              </button>
              <div className="ff-timelinepage-gantt-track">
                <span
                  className="ff-timelinepage-gantt-bar"
                  style={{ left: `${event.start}%`, width: `${event.width}%`, background: event.color }}
                  title={`${event.label}: ${event.start}%–${event.start + event.width}%`}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default TimelineGantt;
