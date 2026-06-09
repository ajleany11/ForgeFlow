import React from 'react';

type DashboardProps = {
  onLogout: () => void;
};

type Activity = {
  avatar: string;
  color: string;
  name: string;
  action: string;
  time: string;
  tag: string;
  tagTone: string;
};

type Milestone = {
  title: string;
  date: string;
  percent: number;
  tone: string;
};

type KanbanCard = {
  title: string;
  priority: string;
  owner: string;
  tone: string;
};

type KanbanColumn = {
  title: string;
  count: number;
  tone: string;
  cards: KanbanCard[];
};

const activities: Activity[] = [
  { avatar: 'SH', color: '#f5b8a9', name: 'Sarah', action: 'updated the Order model', time: '2 minutes ago', tag: 'Models', tagTone: 'purple' },
  { avatar: 'MK', color: '#d9b195', name: 'Mark', action: 'created Dashboard page', time: '25 minutes ago', tag: 'UI Builder', tagTone: 'green' },
  { avatar: 'JL', color: '#f2a78a', name: 'You', action: 'connected Order -> Payment', time: '45 minutes ago', tag: 'Models', tagTone: 'purple' },
  { avatar: 'LR', color: '#c99b79', name: 'Lisa', action: 'completed task: Setup CI Pipeline', time: '1 hour ago', tag: 'Tasks', tagTone: 'blue' },
  { avatar: 'CI', color: '#6d55d8', name: 'Build #1024', action: 'completed successfully', time: '2 hours ago', tag: 'Build', tagTone: 'green' },
];

const milestones: Milestone[] = [
  { title: 'API Integration', date: 'Jul 20, 2024', percent: 60, tone: '#6a45d8' },
  { title: 'User Management', date: 'Jul 28, 2024', percent: 30, tone: '#6a45d8' },
  { title: 'Frontend Complete', date: 'Aug 12, 2024', percent: 15, tone: '#527fdc' },
  { title: 'Testing Complete', date: 'Aug 20, 2024', percent: 0, tone: '#8c5cf6' },
  { title: 'Deployment', date: 'Aug 28, 2024', percent: 0, tone: '#4cbf7c' },
];

const kanbanColumns: KanbanColumn[] = [
  {
    title: 'To Do',
    count: 24,
    tone: 'neutral',
    cards: [
      { title: 'Implement export functionality', priority: 'Medium', owner: 'Lisa', tone: 'yellow' },
      { title: 'Add data validation for forms', priority: 'Low', owner: 'Mark', tone: 'green' },
    ],
  },
  {
    title: 'In Progress',
    count: 18,
    tone: 'blue',
    cards: [
      { title: 'Build Order API endpoints', priority: 'High', owner: 'Jeremy', tone: 'red' },
      { title: 'Create Dashboard UI', priority: 'Medium', owner: 'Sarah', tone: 'yellow' },
    ],
  },
  {
    title: 'In Review',
    count: 14,
    tone: 'yellow',
    cards: [
      { title: 'User authentication flow', priority: 'High', owner: 'Mark', tone: 'red' },
      { title: 'Payment integration', priority: 'Medium', owner: 'Lisa', tone: 'yellow' },
    ],
  },
  {
    title: 'Done',
    count: 12,
    tone: 'green',
    cards: [
      { title: 'Setup project repository', priority: 'Low', owner: 'Jeremy', tone: 'green' },
      { title: 'Configure database connection', priority: 'Low', owner: 'Sarah', tone: 'green' },
    ],
  },
];

const graphChanges = [
  { title: 'Order model updated', author: 'Sarah', time: '2 minutes ago', tone: '#6a45d8' },
  { title: 'Payment entity added', author: 'Jeremy', time: '1 hour ago', tone: '#2cad5f' },
  { title: 'User -> Role relationship added', author: 'Mark', time: '3 hours ago', tone: '#6a45d8' },
  { title: 'Order -> Payment connection added', author: 'Lisa', time: '5 hours ago', tone: '#2cad5f' },
];

const timelineRows = [
  { label: 'Requirements', start: 23, width: 18, color: '#55b95e' },
  { label: 'Database Design', start: 33, width: 19, color: '#56bb62' },
  { label: 'Backend Development', start: 42, width: 34, color: '#6d4bd6' },
  { label: 'API Integration', start: 63, width: 25, color: '#3578d8' },
  { label: 'Frontend Development', start: 49, width: 39, color: '#f6b73d' },
  { label: 'Testing', start: 78, width: 22, color: '#24b8bf' },
  { label: 'Deployment', start: 89, width: 11, color: '#aeb5c5' },
];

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

export const Dashboard: React.FC<DashboardProps> = ({ onLogout }) => {
  return (
    <div className="ff-dashboard">
      <div className="ff-dashboard-top">
        <div>
          <h1>Good morning, Jeremy!</h1>
          <p>Here's what's happening with your project today.</p>
        </div>
        <div className="ff-dashboard-actions">
          <button className="ff-button ff-button-secondary" type="button">Project Settings</button>
          <button className="ff-button ff-button-primary" type="button">+ New</button>
          <button className="ff-button ff-button-danger" type="button" onClick={onLogout}>Log Out</button>
        </div>
      </div>

      <div className="ff-stats-grid">
        <StatCard
          title="Project Progress"
          value="62%"
          detail={<span className="ff-chip green">+8% this week</span>}
          footer={<><div className="ff-progress"><span style={{ width: '62%' }} /></div><p className="ff-card-note">Estimated completion: Aug 28, 2024</p></>}
        />
        <StatCard
          title="Open Tasks"
          value="24"
          detail="of 68"
          footer={<div className="ff-task-legend"><span className="red-dot" />8 High <span className="yellow-dot" />10 Medium <span className="green-dot" />6 Low</div>}
        />
        <StatCard
          title="Milestones"
          value="3 / 7"
          detail="completed"
          accent={<div className="ff-ring" />}
          footer={<p className="ff-card-note">Next: API Integration <span>Jul 20, 2024</span></p>}
        />
        <StatCard
          title="Team Members"
          value="6"
          detail="active"
          footer={<div className="ff-avatar-stack"><Avatar label="SH" color="#f5b8a9" small /><Avatar label="MK" color="#d9b195" small /><Avatar label="JL" color="#f2a78a" small /><Avatar label="LR" color="#c99b79" small /><span className="ff-avatar ff-avatar-small ff-avatar-more">+2</span></div>}
        />
        <StatCard
          title="Build Status"
          value="Passed"
          detail=""
          accent={<div className="ff-build-icon">✓</div>}
          footer={<p className="ff-card-note">Last build: 2 hours ago</p>}
        />
      </div>

      <div className="ff-dashboard-grid">
        <section className="ff-card ff-activity-card">
          <div className="ff-section-header">
            <h2>Recent Activity</h2>
            <button type="button" className="ff-mini-button">All Activity</button>
          </div>
          <div className="ff-activity-list">
            {activities.map((activity) => (
              <div className="ff-activity-item" key={`${activity.name}-${activity.time}`}>
                <Avatar label={activity.avatar} color={activity.color} />
                <div>
                  <strong>{activity.name}</strong> {activity.action}
                  <p>{activity.time}</p>
                </div>
                <span className={`ff-tag ${activity.tagTone}`}>{activity.tag}</span>
              </div>
            ))}
          </div>
          <a className="ff-link" href="#activity">View all activity {'->'}</a>
        </section>

        <section className="ff-card ff-timeline-card">
          <div className="ff-section-header">
            <h2>Project Timeline (Overview)</h2>
            <div className="ff-toolbar"><button type="button">Weeks</button><button type="button">Filter</button><button type="button">Full</button></div>
          </div>
          <div className="ff-timeline">
            <div className="ff-timeline-head"><span /><span>Jun 24</span><span>Jul 1</span><span>Jul 8</span><span>Jul 15</span><span>Jul 22</span><span>Jul 29</span><span>Aug 5</span></div>
            {timelineRows.map((row) => (
              <div className="ff-timeline-row" key={row.label}>
                <span>{row.label}</span>
                <div className="ff-timeline-track">
                  <span className="ff-timeline-bar" style={{ left: `${row.start}%`, width: `${row.width}%`, background: row.color }} />
                </div>
              </div>
            ))}
          </div>
          <a className="ff-link" href="#timeline">View full timeline {'->'}</a>
        </section>

        <section className="ff-card ff-milestone-card">
          <h2>Upcoming Milestones</h2>
          <div className="ff-milestone-list">
            {milestones.map((milestone) => (
              <div className="ff-milestone-item" key={milestone.title}>
                <span className="ff-milestone-icon" style={{ color: milestone.tone }}>◆</span>
                <div>
                  <strong>{milestone.title}</strong>
                  <p>{milestone.date}</p>
                </div>
                <span>{milestone.percent}%</span>
                <div className="ff-progress slim"><span style={{ width: `${milestone.percent}%`, background: milestone.tone }} /></div>
              </div>
            ))}
          </div>
          <a className="ff-link" href="#milestones">View all milestones {'->'}</a>
        </section>

        <section className="ff-card ff-task-card">
          <h2>Task Overview</h2>
          <div className="ff-task-overview">
            <div className="ff-donut"><strong>68</strong><span>Total</span></div>
            <div className="ff-task-breakdown">
              <span><i className="square todo" />24 To Do</span>
              <span><i className="square progress" />18 In Progress</span>
              <span><i className="square review" />14 In Review</span>
              <span><i className="square done" />12 Done</span>
            </div>
          </div>
          <a className="ff-link" href="#tasks">View all tasks {'->'}</a>
        </section>

        <section className="ff-card ff-kanban-card">
          <h2>Kanban Snapshot</h2>
          <div className="ff-kanban">
            {kanbanColumns.map((column) => (
              <div className={`ff-kanban-column ${column.tone}`} key={column.title}>
                <div className="ff-kanban-head"><strong>{column.title}</strong><span>{column.count}</span></div>
                {column.cards.map((card) => (
                  <article className="ff-kanban-item" key={card.title}>
                    <strong>{card.title}</strong>
                    <div><span className={`ff-priority ${card.tone}`}>{card.priority}</span><span>{card.owner}</span></div>
                  </article>
                ))}
              </div>
            ))}
          </div>
          <a className="ff-link" href="#kanban">View full board {'->'}</a>
        </section>

        <section className="ff-card ff-graph-card">
          <h2>Recent Graph Changes</h2>
          <div className="ff-graph-list">
            {graphChanges.map((change) => (
              <div className="ff-graph-item" key={change.title}>
                <span className="ff-graph-icon" style={{ color: change.tone }}>⌘</span>
                <div>
                  <strong>{change.title}</strong>
                  <p>{change.time}</p>
                </div>
                <span>by {change.author}</span>
              </div>
            ))}
          </div>
          <a className="ff-link" href="#designer">View Designer {'->'}</a>
        </section>
      </div>
    </div>
  );
};
