import React from 'react';
import {
  Blocks,
  CheckCircle2,
  CheckSquare,
  Clock3,
  Flag,
  GitBranch,
  Loader2,
  Network,
  Route,
  Users,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { DashboardData, TimelineRow, TimelineSprint } from '../api/dashboardApi';

// ─── Timeline date helpers (dashboard preview) ────────────────────────────────
function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function timelinePct(iso: string, minMs: number, spanMs: number): number {
  if (spanMs === 0) return 0;
  return Math.max(0, Math.min(100, ((parseIso(iso).getTime() - minMs) / spanMs) * 100));
}

function buildDashboardTicks(
  rows: TimelineRow[],
  sprints: TimelineSprint[],
  count = 6,
): Array<{ pct: number; label: string }> {
  const all: Date[] = [
    ...rows.flatMap((r) => [parseIso(r.start_date), parseIso(r.end_date)]),
    ...sprints.flatMap((s) => [parseIso(s.start_date), parseIso(s.end_date)]),
  ];
  if (all.length === 0) return [];
  const minMs = Math.min(...all.map((d) => d.getTime()));
  const maxMs = Math.max(...all.map((d) => d.getTime()));
  const span = maxMs - minMs;
  return Array.from({ length: count }, (_, i) => {
    const frac = i / (count - 1);
    const d = new Date(minMs + span * frac);
    return {
      pct: frac * 100,
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    };
  });
}

type DashboardProps = {
  data: DashboardData;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onLogout: () => void;
  onNavigate: (page: string) => void;
  onOpenCreateProject: () => void;
};

const Avatar: React.FC<{ label: string; color: string; small?: boolean }> = ({ label, color, small }) => (
  <span className={small ? 'ff-avatar ff-avatar-small' : 'ff-avatar'} style={{ background: color }}>
    {label}
  </span>
);

const StatCard: React.FC<{
  title: string;
  value: string;
  detail: React.ReactNode;
  footer?: React.ReactNode;
  accent?: React.ReactNode;
}> = ({ title, value, detail, footer, accent }) => (
  <section className="ff-card ff-stat-card">
    <div className="ff-card-title">{title}</div>
    <div className="ff-stat-body">
      <div>
        <strong className="ff-stat-value">{value}</strong>
        <span className="ff-stat-detail">{detail}</span>
      </div>
      {accent}
    </div>
    {footer}
  </section>
);

const EmptyState: React.FC<{ message: string }> = ({ message }) => (
  <div className="ff-empty-state">{message}</div>
);

type QuickActionItem = {
  id: string;
  kicker: string;
  title: string;
  description: string;
  page: string;
  ctaLabel: string;
};

const ALL_QUICK_STEPS: QuickActionItem[] = [
  {
    id: 'models',
    kicker: 'Step 1 · Data layer',
    title: 'Design your data models',
    description: 'Define models, fields, and relationships — everything else generates from here.',
    page: 'Models & Routing',
    ctaLabel: 'Open Models →',
  },
  {
    id: 'architecture',
    kicker: 'Step 2 · System design',
    title: 'Map your architecture',
    description: 'Drag components onto the canvas to visualise how your system fits together.',
    page: 'Architecture',
    ctaLabel: 'Open Canvas →',
  },
  {
    id: 'ui',
    kicker: 'Step 3 · Interface',
    title: 'Build your UI pages',
    description: 'Create pages and arrange components for each screen in your app.',
    page: 'UI Builder',
    ctaLabel: 'Open UI Builder →',
  },
  {
    id: 'tasks',
    kicker: 'Step 4 · Planning',
    title: 'Create your first task',
    description: 'Break work into tasks and track them on the Kanban board.',
    page: 'Tasks',
    ctaLabel: 'Open Board →',
  },
  {
    id: 'milestones',
    kicker: 'Step 5 · Planning',
    title: 'Set a project milestone',
    description: 'Mark key delivery checkpoints so the whole team knows what to aim for.',
    page: 'Milestones',
    ctaLabel: 'Add Milestone →',
  },
  {
    id: 'timeline',
    kicker: 'Step 6 · Planning',
    title: 'Map out your timeline',
    description: 'Add project phases and see how your work is spread across time.',
    page: 'Timeline',
    ctaLabel: 'Open Timeline →',
  },
  {
    id: 'team',
    kicker: 'Step 7 · Collaboration',
    title: 'Invite your team',
    description: 'Add developers and reviewers so they can collaborate on this project.',
    page: 'Team',
    ctaLabel: 'Invite Team →',
  },
];

const quickStepIcons: Record<string, LucideIcon> = {
  models: Route,
  architecture: Network,
  ui: Blocks,
  tasks: CheckSquare,
  milestones: Flag,
  timeline: Clock3,
  team: Users,
};

function getPendingSteps(data: DashboardData): QuickActionItem[] {
  const { stats } = data;

  const doneIds = new Set<string>();
  if (stats.totalModels > 0) doneIds.add('models');
  if (stats.hasArchitecture) doneIds.add('architecture');
  if (stats.totalPages > 0) doneIds.add('ui');
  if (stats.totalTasks > 0) doneIds.add('tasks');
  if (stats.totalMilestones > 0) doneIds.add('milestones');
  if (data.timelineRows.length > 0) doneIds.add('timeline');
  if (stats.activeTeamMembers > 1) doneIds.add('team');

  return ALL_QUICK_STEPS.filter((step) => !doneIds.has(step.id));
}

const QuickActions: React.FC<{ data: DashboardData; onNavigate: (page: string) => void }> = ({ data, onNavigate }) => {
  const pending = getPendingSteps(data);
  if (pending.length === 0) return null;

  return (
    <section className="ff-card ff-quick-actions" aria-labelledby="quick-actions-title">
      <div className="ff-section-header">
        <div>
          <span className="ff-feature-kicker">Get started</span>
          <h2 id="quick-actions-title">Your next steps</h2>
        </div>
        <span className="ff-quick-actions-tally">{pending.length} remaining</span>
      </div>
      <div className="ff-quick-actions-grid">
        {pending.slice(0, 4).map((step) => {
          const StepIcon = quickStepIcons[step.id] || CheckCircle2;

          return (
            <div className="ff-quick-action-card" key={step.id}>
              <span className="ff-quick-action-step" aria-hidden="true"><StepIcon size={16} /></span>
              <div className="ff-quick-action-body">
                <span className="ff-feature-kicker">{step.kicker}</span>
                <strong>{step.title}</strong>
                <p>{step.description}</p>
              </div>
              <button
                className="ff-button ff-button-primary ff-quick-action-btn"
                type="button"
                onClick={() => onNavigate(step.page)}
              >
                {step.ctaLabel}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export const Dashboard: React.FC<DashboardProps> = ({
  data,
  isLoading,
  error,
  onRetry,
  onLogout,
  onNavigate,
  onOpenCreateProject,
}) => {
  const { project, stats } = data;
  const displayName = data.user.displayName || data.user.firstName || data.user.username;
  const moreTeamMembers = Math.max(stats.activeTeamMembers - data.teamMembers.length, 0);
  const columnCount = (title: string) => data.kanbanColumns.find((column) => column.title === title)?.count || 0;
  const todoTasks = columnCount('To Do') || stats.openTasks;
  const inProgressTasks = columnCount('In Progress');
  const inReviewTasks = columnCount('In Review');
  const doneTasks = columnCount('Done');
  const totalTasks = stats.totalTasks || todoTasks + inProgressTasks + inReviewTasks + doneTasks;
  const todoEnd = totalTasks ? (todoTasks / totalTasks) * 100 : 0;
  const progressEnd = totalTasks ? todoEnd + (inProgressTasks / totalTasks) * 100 : 0;
  const reviewEnd = totalTasks ? progressEnd + (inReviewTasks / totalTasks) * 100 : 0;
  const donutBackground = `conic-gradient(#aeb5c5 0 ${todoEnd}%, #6a45d8 ${todoEnd}% ${progressEnd}%, #f7b538 ${progressEnd}% ${reviewEnd}%, #45b965 ${reviewEnd}% 100%)`;

  return (
    <div className="ff-dashboard">
      {isLoading && <div className="ff-state-banner">Loading dashboard data...</div>}
      {error && (
        <div className="ff-state-banner error">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      )}

      <div className="ff-dashboard-top">
        <div>
          <h1>Hello, {displayName}!</h1>
          <p>Here's what's happening with {project.name || 'your project'} today.</p>
        </div>
        <div className="ff-dashboard-actions">
          <button className="ff-button ff-button-secondary" type="button" onClick={() => onNavigate('Project Settings')}>Project Settings</button>
          <button className="ff-button ff-button-primary" type="button" onClick={onOpenCreateProject}>+ New</button>
          <button className="ff-button ff-button-danger" type="button" onClick={onLogout}>Log Out</button>
        </div>
      </div>

      <div className="ff-stats-grid">
        <StatCard
          title="Project Progress"
          value={`${project.progress}%`}
          detail={<span className="ff-chip green">{project.weeklyProgressChange > 0 ? '+' : ''}{project.weeklyProgressChange}% this week</span>}
          footer={<><div className="ff-progress"><span style={{ width: `${project.progress}%` }} /></div><p className="ff-card-note">Estimated completion: {project.estimatedCompletion}</p></>}
        />
        <StatCard
          title="Open Tasks"
          value={`${stats.openTasks}`}
          detail={`of ${stats.totalTasks}`}
          footer={<div className="ff-task-legend"><span className="red-dot" />{stats.highTasks} High <span className="yellow-dot" />{stats.mediumTasks} Medium <span className="green-dot" />{stats.lowTasks} Low</div>}
        />
        <StatCard
          title="Milestones"
          value={`${stats.completedMilestones} / ${stats.totalMilestones}`}
          detail="completed"
          accent={<div className="ff-ring" />}
          footer={<p className="ff-card-note">Next: {data.milestones[0]?.title || 'No milestones'} <span>{data.milestones[0]?.date || ''}</span></p>}
        />
        <StatCard
          title="Team Members"
          value={`${stats.activeTeamMembers}`}
          detail="active"
          footer={
            <>
              {data.teamMembers.length > 0 ? (
                <div className="ff-avatar-stack">
                  {data.teamMembers.map((member) => <Avatar key={`${member.initials}-${member.color}`} label={member.initials} color={member.color} small />)}
                  {moreTeamMembers > 0 && <span className="ff-avatar ff-avatar-small ff-avatar-more">+{moreTeamMembers}</span>}
                </div>
              ) : (
                <p className="ff-card-note">No team members yet</p>
              )}
              <a className="ff-link" href="#team" onClick={(e) => { e.preventDefault(); onNavigate('Team'); }}>View team {'->'}</a>
            </>
          }
        />
        <StatCard
          title="Build Status"
          value={stats.buildStatus}
          detail={stats.buildDetail || (stats.totalTasks > 0
            ? `${Math.round(((stats.totalTasks - stats.openTasks) / stats.totalTasks) * 100)}% tasks complete`
            : 'No tasks yet'
          )}
          accent={
            <div className={`ff-build-icon ${stats.buildStatus === 'Passed' ? 'passed' : stats.buildStatus === 'Failed' ? 'failed' : 'running'}`}>
              {stats.buildStatus === 'Passed'
                ? <CheckCircle2 size={28} strokeWidth={1.8} />
                : stats.buildStatus === 'Failed'
                  ? <XCircle size={28} strokeWidth={1.8} />
                  : <Loader2 size={28} strokeWidth={1.8} className="ff-spin" />}
            </div>
          }
          footer={
            <>
              <p className="ff-card-note">Last build: {stats.lastBuildLabel}</p>
              <a className="ff-link" href="#tasks" onClick={(e) => { e.preventDefault(); onNavigate('Tasks'); }}>View tasks {'->'}</a>
            </>
          }
        />
      </div>

      <QuickActions data={data} onNavigate={onNavigate} />

      <div className="ff-dashboard-grid">
        <section className="ff-card ff-activity-card">
          <div className="ff-section-header">
            <h2>Recent Activity</h2>
            <button type="button" className="ff-mini-button" onClick={() => onNavigate('Activity')}>All Activity</button>
          </div>
          <div className="ff-activity-list">
            {data.activities.length > 0 ? data.activities.map((activity) => (
              <div className="ff-activity-item" key={`${activity.name}-${activity.time}-${activity.action}`}>
                <Avatar label={activity.avatar} color={activity.color} />
                <div>
                  <strong>{activity.name}</strong> {activity.action}
                  <p>{activity.time}</p>
                </div>
                <span className={`ff-tag ${activity.tagTone}`}>{activity.tag}</span>
              </div>
            )) : <EmptyState message="No activity yet." />}
          </div>
          <a className="ff-link" href="#activity" onClick={() => onNavigate('Activity')}>View all activity {'->'}</a>
        </section>

        <section className="ff-card ff-timeline-card">
          <div className="ff-section-header">
            <h2>Project Timeline (Overview)</h2>
          </div>
          {(() => {
            const allRows = data.timelineRows ?? [];
            const allSprints = data.timelineSprints ?? [];
            const hasData = allRows.length > 0 || allSprints.length > 0;
            if (!hasData) return <EmptyState message="No timeline items yet. Add phases or sprints to see them here." />;

            const allDates = [
              ...allRows.flatMap((r) => [parseIso(r.start_date), parseIso(r.end_date)]),
              ...allSprints.flatMap((s) => [parseIso(s.start_date), parseIso(s.end_date)]),
            ];
            const minMs = Math.min(...allDates.map((d) => d.getTime()));
            const spanMs = Math.max(...allDates.map((d) => d.getTime())) - minMs;
            const toPct = (iso: string) => timelinePct(iso, minMs, spanMs);
            const ticks = buildDashboardTicks(allRows, allSprints);

            return (
              <div className="ff-timeline">
                <div className="ff-timeline-head">
                  <span />
                  <div className="ff-timeline-axis">
                    {ticks.map((t) => <span key={t.pct} style={{ left: `${t.pct}%` }}>{t.label}</span>)}
                  </div>
                </div>
                {allSprints.map((s) => (
                  <div className="ff-timeline-row ff-timeline-row--sprint" key={s.label}>
                    <span>{s.label}</span>
                    <div className="ff-timeline-track">
                      <span
                        className="ff-timeline-bar ff-timeline-bar--sprint"
                        style={{ left: `${toPct(s.start_date)}%`, width: `${Math.max(1, toPct(s.end_date) - toPct(s.start_date))}%` }}
                        title={`${s.label}: ${s.start_date} → ${s.end_date}`}
                      />
                    </div>
                  </div>
                ))}
                {allRows.map((row) => (
                  <div className="ff-timeline-row" key={row.label}>
                    <span>{row.label}</span>
                    <div className="ff-timeline-track">
                      <span
                        className="ff-timeline-bar"
                        style={{ left: `${toPct(row.start_date)}%`, width: `${Math.max(1, toPct(row.end_date) - toPct(row.start_date))}%`, background: row.color }}
                        title={`${row.label}: ${row.start_date} → ${row.end_date}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
          <a className="ff-link" href="#timeline" onClick={(e) => { e.preventDefault(); onNavigate('Timeline'); }}>View full timeline {'->'}</a>
        </section>

        <section className="ff-card ff-milestone-card">
          <h2>Upcoming Milestones</h2>
          <div className="ff-milestone-list">
            {data.milestones.length > 0 ? data.milestones.map((milestone) => {
              const pct = milestone.task_count > 0
                ? Math.round((milestone.done_count / milestone.task_count) * 100)
                : milestone.percent;
              return (
                <div className="ff-milestone-item" key={milestone.title}>
                  <span className="ff-milestone-icon" style={{ color: milestone.tone }}><Flag size={18} aria-hidden="true" /></span>
                  <div>
                    <strong>{milestone.title}</strong>
                    <p>{milestone.date}</p>
                    {milestone.task_count > 0 && (
                      <small style={{ color: 'var(--ff-muted)', fontSize: '11px' }}>
                        {milestone.done_count}/{milestone.task_count} tasks
                      </small>
                    )}
                  </div>
                  <span>{pct}%</span>
                  <div className="ff-progress slim"><span style={{ width: `${pct}%`, background: milestone.tone }} /></div>
                </div>
              );
            }) : <EmptyState message="No milestones yet." />}
          </div>
          <a className="ff-link" href="#milestones" onClick={(e) => { e.preventDefault(); onNavigate('Milestones'); }}>View all milestones {'->'}</a>
        </section>

        <section className="ff-card ff-task-card">
          <h2>Task Overview</h2>
          <div className="ff-task-overview">
            <div className="ff-donut" style={{ background: donutBackground }}><strong>{totalTasks}</strong><span>Total</span></div>
            <div className="ff-task-breakdown">
              <span><i className="square todo" />{todoTasks} To Do</span>
              <span><i className="square progress" />{inProgressTasks} In Progress</span>
              <span><i className="square review" />{inReviewTasks} In Review</span>
              <span><i className="square done" />{doneTasks} Done</span>
            </div>
          </div>
          <a className="ff-link" href="#tasks" onClick={(e) => { e.preventDefault(); onNavigate('Tasks'); }}>View all tasks {'->'}</a>
        </section>

        <section className="ff-card ff-kanban-card">
          <h2>Kanban Snapshot</h2>
          <div className="ff-kanban">
            {data.kanbanColumns.length > 0 ? data.kanbanColumns.map((column) => (
              <div className={`ff-kanban-column ${column.tone}`} key={column.title}>
                <div className="ff-kanban-head"><strong>{column.title}</strong><span>{column.count}</span></div>
                {column.cards.length > 0 ? column.cards.map((card) => (
                  <article className="ff-kanban-item" key={card.title}>
                    <strong>{card.title}</strong>
                    <div><span className={`ff-priority ${card.tone}`}>{card.priority}</span><span>{card.owner}</span></div>
                  </article>
                )) : <EmptyState message="No cards." />}
              </div>
            )) : <EmptyState message="No kanban columns yet." />}
          </div>
          <a className="ff-link" href="#kanban" onClick={(e) => { e.preventDefault(); onNavigate('Tasks'); }}>View full board {'->'}</a>
        </section>

        <section className="ff-card ff-graph-card">
          <h2>Recent Graph Changes</h2>
          <div className="ff-graph-list">
            {data.graphChanges.length > 0 ? data.graphChanges.map((change, index) => {
              const isLatest = index === 0;
              const itemContent = (
                <>
                  <span className="ff-graph-icon" style={{ color: change.tone }}><GitBranch size={18} aria-hidden="true" /></span>
                  <div>
                    <strong>{change.title}</strong>
                    <p>{change.time}</p>
                  </div>
                  {isLatest ? <span className="ff-tag purple">Latest</span> : <span>by {change.author}</span>}
                </>
              );

              return isLatest ? (
                <a
                  className="ff-graph-item ff-graph-item-active"
                  href="#designer"
                  key={`${change.title}-${change.time}`}
                  onClick={(e) => { e.preventDefault(); onNavigate('Architecture'); }}
                >
                  {itemContent}
                </a>
              ) : (
                <div className="ff-graph-item" key={`${change.title}-${change.time}`}>
                  {itemContent}
                </div>
              );
            }) : <EmptyState message="No graph changes yet." />}
          </div>
          <a className="ff-link" href="#designer" onClick={(e) => { e.preventDefault(); onNavigate('Architecture'); }}>View Designer {'->'}</a>
        </section>
      </div>
    </div>
  );
};
