import type { TimelineEvent } from '../../api/timelineApi';
import type { Sprint } from '../../api/sprintsApi';
import type { Milestone } from '../../api/milestonesApi';
import type { Task } from '../../api/tasksApi';
import { CheckCircle2, Circle, CircleDot, LoaderCircle, type LucideIcon } from 'lucide-react';

type TimelineGanttProps = {
  events: TimelineEvent[];
  sprints: Sprint[];
  milestones: Milestone[];
  tasks: Task[];
  isReviewer: boolean;
  onEdit: (event: TimelineEvent) => void;
};

// ─── Date math helpers ────────────────────────────────────────────────────────

function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function formatLabel(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function computeRange(
  events: TimelineEvent[],
  sprints: Sprint[],
  milestones: Milestone[],
  tasks: Task[],
): [Date, Date] {
  const dates: Date[] = [];
  for (const e of events) { dates.push(parseDate(e.start_date), parseDate(e.end_date)); }
  for (const s of sprints) { dates.push(parseDate(s.start_date), parseDate(s.end_date)); }
  for (const m of milestones) { dates.push(parseDate(m.date)); }
  for (const t of tasks) { if (t.due_date) dates.push(parseDate(t.due_date)); }

  if (dates.length === 0) {
    const now = new Date();
    return [now, addDays(now, 30)];
  }
  const min = new Date(Math.min(...dates.map((d) => d.getTime())));
  const max = new Date(Math.max(...dates.map((d) => d.getTime())));
  return [addDays(min, -3), addDays(max, 3)];
}

function pct(date: Date, rangeStart: Date, rangeEnd: Date): number {
  const span = rangeEnd.getTime() - rangeStart.getTime();
  if (span === 0) return 0;
  return Math.max(0, Math.min(100, ((date.getTime() - rangeStart.getTime()) / span) * 100));
}

function buildTicks(rangeStart: Date, rangeEnd: Date, count = 5): Array<{ pct: number; label: string }> {
  const span = rangeEnd.getTime() - rangeStart.getTime();
  return Array.from({ length: count }, (_, i) => {
    const fraction = i / (count - 1);
    return { pct: fraction * 100, label: formatLabel(new Date(rangeStart.getTime() + span * fraction)) };
  });
}

const PRIORITY_COLOR: Record<string, string> = {
  high: '#ef476f',
  medium: '#f7b538',
  low: '#34d399',
};

const STATUS_ICON: Record<string, LucideIcon> = {
  todo: Circle,
  in_progress: LoaderCircle,
  in_review: CircleDot,
  done: CheckCircle2,
};

// ─── Sprint completion derived from tasks ─────────────────────────────────────

function sprintCompletion(sprint: Sprint, tasks: Task[]): number {
  const sprintTasks = tasks.filter((t) => t.sprint === sprint.id);
  if (sprintTasks.length === 0) return sprint.progress; // fall back to manual value
  const done = sprintTasks.filter((t) => t.status === 'done').length;
  return Math.round((done / sprintTasks.length) * 100);
}

// ─── Component ────────────────────────────────────────────────────────────────

export function TimelineGantt({ events, sprints, milestones, tasks, isReviewer, onEdit }: TimelineGanttProps) {
  const isEmpty = events.length === 0 && sprints.length === 0 && milestones.length === 0;

  if (isEmpty) {
    return (
      <section className="ff-timelinepage-panel" aria-label="Project timeline">
        <div className="ff-uibuilder-panel-header">
          <h3>Timeline</h3>
          <span className="ff-uibuilder-count">0</span>
        </div>
        <div className="ff-uibuilder-state">
          <strong>No timeline data yet</strong>
          {isReviewer
            ? <span>Timeline phases will appear here once they are created.</span>
            : <span>Add a phase, or create sprints and milestones — they will appear here automatically.</span>}
        </div>
      </section>
    );
  }

  const [rangeStart, rangeEnd] = computeRange(events, sprints, milestones, tasks);
  const ticks = buildTicks(rangeStart, rangeEnd);

  const pos = (iso: string) => pct(parseDate(iso), rangeStart, rangeEnd);
  const barWidth = (startIso: string, endIso: string) =>
    Math.max(1, pct(parseDate(endIso), rangeStart, rangeEnd) - pct(parseDate(startIso), rangeStart, rangeEnd));

  // Group tasks by their timeline_event id (null = unphased)
  const tasksByPhase = new Map<number, Task[]>();
  const unphasedTasks: Task[] = [];
  for (const t of tasks) {
    if (t.timeline_event !== null) {
      const arr = tasksByPhase.get(t.timeline_event) ?? [];
      arr.push(t);
      tasksByPhase.set(t.timeline_event, arr);
    } else {
      unphasedTasks.push(t);
    }
  }

  return (
    <section className="ff-timelinepage-panel" aria-label="Project timeline">
      <div className="ff-uibuilder-panel-header">
        <h3>Timeline</h3>
        <span className="ff-uibuilder-count">{events.length}</span>
      </div>

      <div className="ff-timelinepage-gantt">
        {/* Date axis */}
        <div className="ff-timelinepage-gantt-head">
          <span className="ff-timelinepage-gantt-label-col" />
          <div className="ff-timelinepage-gantt-axis">
            {ticks.map((tick) => (
              <strong key={tick.pct} style={{ left: `${tick.pct}%` }}>{tick.label}</strong>
            ))}
          </div>
        </div>

        {/* Sprint reference rows */}
        {sprints.length > 0 && (
          <div className="ff-timelinepage-gantt-section-label">Sprints</div>
        )}
        {sprints.map((sprint) => {
          const completion = sprintCompletion(sprint, tasks);
          const sprintTaskCount = tasks.filter((t) => t.sprint === sprint.id).length;
          const sprintDone = tasks.filter((t) => t.sprint === sprint.id && t.status === 'done').length;
          const tooltip = sprintTaskCount > 0
            ? `${sprint.name}: ${sprint.start_date} → ${sprint.end_date} · ${sprintDone}/${sprintTaskCount} tasks done (${completion}%)`
            : `${sprint.name}: ${sprint.start_date} → ${sprint.end_date} · no tasks`;
          return (
            <div className="ff-timelinepage-gantt-row ff-timelinepage-gantt-row--sprint" key={sprint.id}>
              <span className="ff-timelinepage-gantt-label ff-timelinepage-gantt-label--ref">
                {sprint.name}
                <span className="ff-timelinepage-sprint-pct">{completion}%</span>
              </span>
              <div className="ff-timelinepage-gantt-track">
                <span
                  className="ff-timelinepage-gantt-bar ff-timelinepage-gantt-bar--sprint"
                  style={{ left: `${pos(sprint.start_date)}%`, width: `${barWidth(sprint.start_date, sprint.end_date)}%` }}
                  title={tooltip}
                >
                  <span className="ff-timelinepage-gantt-bar-fill" style={{ width: `${completion}%` }} />
                </span>
              </div>
            </div>
          );
        })}

        {/* Phase rows with tasks underneath */}
        {events.length > 0 && (
          <div className="ff-timelinepage-gantt-section-label">Phases</div>
        )}
        {events.map((event) => {
          const phaseTasks = tasksByPhase.get(event.id) ?? [];
          const left = pos(event.start_date);
          const width = barWidth(event.start_date, event.end_date);
          return (
            <div key={event.id} className="ff-timelinepage-phase-group">
              {/* Phase bar row */}
              <div className="ff-timelinepage-gantt-row">
                <button
                  type="button"
                  className="ff-timelinepage-gantt-label"
                  onClick={() => (!isReviewer ? onEdit(event) : undefined)}
                  disabled={isReviewer}
                  title={isReviewer ? undefined : 'Click to edit'}
                >
                  {event.label}
                  {phaseTasks.length > 0 && (
                    <span className="ff-timelinepage-phase-task-count">{phaseTasks.length}</span>
                  )}
                </button>
                <div className="ff-timelinepage-gantt-track">
                  <span
                    className="ff-timelinepage-gantt-bar"
                    style={{ left: `${left}%`, width: `${width}%`, background: event.color }}
                    title={`${event.label}: ${event.start_date} → ${event.end_date}`}
                  />
                </div>
              </div>

              {/* Task rows under this phase */}
              {phaseTasks.map((task) => {
                const StatusIcon = STATUS_ICON[task.status] ?? Circle;

                return (
                  <div className="ff-timelinepage-gantt-row ff-timelinepage-gantt-row--task" key={task.id}>
                    <span className="ff-timelinepage-gantt-label ff-timelinepage-task-label">
                      <span style={{ color: PRIORITY_COLOR[task.priority] ?? '#aaa' }}>
                        <StatusIcon size={14} aria-hidden="true" />
                      </span>
                      {task.title}
                      {task.estimate && (
                        <span className="ff-timelinepage-task-est">{task.estimate}h</span>
                      )}
                    </span>
                    <div className="ff-timelinepage-gantt-track ff-timelinepage-gantt-track--task">
                      {task.due_date && (
                        <span
                          className="ff-timelinepage-task-due-marker"
                          style={{ left: `${pos(task.due_date)}%`, '--task-color': PRIORITY_COLOR[task.priority] ?? '#aaa' } as React.CSSProperties}
                          title={`Due: ${task.due_date}`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}

        {/* Milestone markers */}
        {milestones.length > 0 && (
          <>
            <div className="ff-timelinepage-gantt-section-label">Milestones</div>
            <div className="ff-timelinepage-gantt-row ff-timelinepage-gantt-row--milestones">
              <span className="ff-timelinepage-gantt-label ff-timelinepage-gantt-label--ref" />
              <div className="ff-timelinepage-gantt-track ff-timelinepage-gantt-track--milestones">
                {milestones.map((m) => (
                  <span
                    key={m.id}
                    className={`ff-timelinepage-milestone-marker${m.completed ? ' ff-timelinepage-milestone-marker--done' : ''}`}
                    style={{ left: `${pos(m.date)}%`, '--m-color': m.tone } as React.CSSProperties}
                    title={`${m.title} — ${m.date}${m.completed ? ' (completed)' : ''}`}
                  >
                    <span className="ff-timelinepage-milestone-label">{m.title}</span>
                  </span>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Unphased tasks with due dates shown below everything else */}
        {unphasedTasks.some((t) => t.due_date) && (
          <>
            <div className="ff-timelinepage-gantt-section-label">Unphased tasks</div>
            {unphasedTasks.filter((t) => t.due_date).map((task) => {
              const StatusIcon = STATUS_ICON[task.status] ?? Circle;

              return (
                <div className="ff-timelinepage-gantt-row ff-timelinepage-gantt-row--task" key={task.id}>
                  <span className="ff-timelinepage-gantt-label ff-timelinepage-task-label">
                    <span style={{ color: PRIORITY_COLOR[task.priority] ?? '#aaa' }}>
                      <StatusIcon size={14} aria-hidden="true" />
                    </span>
                    {task.title}
                    {task.estimate && (
                      <span className="ff-timelinepage-task-est">{task.estimate}h</span>
                    )}
                  </span>
                  <div className="ff-timelinepage-gantt-track ff-timelinepage-gantt-track--task">
                    <span
                      className="ff-timelinepage-task-due-marker"
                      style={{ left: `${pos(task.due_date!)}%`, '--task-color': PRIORITY_COLOR[task.priority] ?? '#aaa' } as React.CSSProperties}
                      title={`Due: ${task.due_date}`}
                    />
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
    </section>
  );
}

export default TimelineGantt;
