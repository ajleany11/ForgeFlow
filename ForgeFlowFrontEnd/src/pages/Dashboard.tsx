import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CreateProjectPayload, DashboardData, ProjectSummary } from '../api/dashboardApi';

type DashboardProps = {
  data: DashboardData;
  projects: ProjectSummary[];
  currentProject: ProjectSummary | null;
  isLoading: boolean;
  isSwitchingProject: boolean;
  error: string | null;
  onRetry: () => void;
  onLogout: () => void;
  onNavigate: (page: string) => void;
  onCreateProject: (payload: CreateProjectPayload) => Promise<void>;
  onSwitchProject: (projectSlug: string) => Promise<void>;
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

const slugifyProjectName = (value: string) => value
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

export const Dashboard: React.FC<DashboardProps> = ({
  data,
  projects,
  currentProject,
  isLoading,
  isSwitchingProject,
  error,
  onRetry,
  onLogout,
  onNavigate,
  onCreateProject,
  onSwitchProject,
}) => {
  const { project, stats } = data;
  const projectSwitcherRef = useRef<HTMLDivElement | null>(null);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [isProjectSwitcherOpen, setIsProjectSwitcherOpen] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectSlug, setProjectSlug] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [hasEditedSlug, setHasEditedSlug] = useState(false);
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [createProjectError, setCreateProjectError] = useState<string | null>(null);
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
  const trimmedProjectName = useMemo(() => projectName.trim(), [projectName]);
  const trimmedProjectSlug = useMemo(() => projectSlug.trim(), [projectSlug]);
  const currentProjectSlug = currentProject?.slug || project.slug;

  useEffect(() => {
    if (!isProjectSwitcherOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (projectSwitcherRef.current?.contains(event.target as Node)) return;
      setIsProjectSwitcherOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsProjectSwitcherOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isProjectSwitcherOpen]);

  const resetCreateProjectForm = () => {
    setProjectName('');
    setProjectSlug('');
    setProjectDescription('');
    setHasEditedSlug(false);
    setCreateProjectError(null);
  };

  const openCreateProjectModal = () => {
    resetCreateProjectForm();
    setIsCreateProjectOpen(true);
  };

  const closeCreateProjectModal = () => {
    if (isCreatingProject) return;
    setIsCreateProjectOpen(false);
    resetCreateProjectForm();
  };

  const handleProjectNameChange = (value: string) => {
    setProjectName(value);
    if (!hasEditedSlug) {
      setProjectSlug(slugifyProjectName(value));
    }
  };

  const handleCreateProjectSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateProjectError(null);

    if (!trimmedProjectName || !trimmedProjectSlug) {
      setCreateProjectError('Project name and slug are required.');
      return;
    }

    setIsCreatingProject(true);

    try {
      await onCreateProject({
        name: trimmedProjectName,
        slug: trimmedProjectSlug,
        description: projectDescription.trim(),
        settings: {},
      });
      setIsCreateProjectOpen(false);
      resetCreateProjectForm();
    } catch (createError) {
      console.error('Unable to create project:', createError);
      setCreateProjectError('Unable to create project. Check the name and slug, then try again.');
    } finally {
      setIsCreatingProject(false);
    }
  };

  const handleProjectSwitch = async (projectSlug: string) => {
    if (!projectSlug || projectSlug === currentProjectSlug || isSwitchingProject) return;

    try {
      await onSwitchProject(projectSlug);
      setIsProjectSwitcherOpen(false);
    } catch {
      // App owns the dashboard error banner for project switch failures.
    }
  };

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
          <div className="ff-project-switcher" ref={projectSwitcherRef}>
            <button
              aria-expanded={isProjectSwitcherOpen}
              className="ff-button ff-button-secondary ff-project-switcher-button"
              disabled={isSwitchingProject}
              type="button"
              onClick={() => setIsProjectSwitcherOpen((isOpen) => !isOpen)}
            >
              {isSwitchingProject ? 'Switching...' : 'Switch Projects'}
              <span aria-hidden="true"></span>
            </button>
            {isProjectSwitcherOpen && (
              <section className="ff-project-switcher-menu" aria-label="Switch projects">
                <div className="ff-project-switcher-header">
                  <strong>Switch projects</strong>
                  <span>{projects.length} available</span>
                </div>
                <div className="ff-project-switcher-list">
                  {projects.length > 0 ? projects.map((availableProject) => {
                    const isActiveProject = availableProject.slug === currentProjectSlug;
                    const secondaryText = availableProject.description || availableProject.slug;

                    return (
                      <button
                        className={isActiveProject ? 'ff-project-switcher-item active' : 'ff-project-switcher-item'}
                        disabled={isActiveProject || isSwitchingProject}
                        key={availableProject.slug}
                        type="button"
                        onClick={() => void handleProjectSwitch(availableProject.slug)}
                      >
                        <span className="ff-project-switcher-initial">{availableProject.name.slice(0, 1).toUpperCase() || 'P'}</span>
                        <span>
                          <strong>{availableProject.name}</strong>
                          <small>{secondaryText}</small>
                        </span>
                        {isActiveProject && <em>Current</em>}
                      </button>
                    );
                  }) : (
                    <div className="ff-project-switcher-empty">No projects available.</div>
                  )}
                </div>
              </section>
            )}
          </div>
          <button className="ff-button ff-button-primary" type="button" onClick={openCreateProjectModal}>+ New</button>
          <button className="ff-button ff-button-danger" type="button" onClick={onLogout}>Log Out</button>
        </div>
      </div>

      {isCreateProjectOpen && (
        <div className="ff-project-dialog-layer" role="presentation">
          <button
            aria-label="Close project creation dialog"
            className="ff-project-dialog-backdrop"
            disabled={isCreatingProject}
            type="button"
            onClick={closeCreateProjectModal}
          />
          <form className="ff-project-dialog" onSubmit={handleCreateProjectSubmit}>
            <div>
              <span className="ff-project-dialog-kicker">New project</span>
              <h2>Create project</h2>
              <p>Set up a project workspace for models, tasks, timelines, and generated output.</p>
            </div>
            <label>
              <span>Project name</span>
              <input
                aria-invalid={createProjectError && !trimmedProjectName ? 'true' : 'false'}
                autoFocus
                disabled={isCreatingProject}
                placeholder="Inventory Automation"
                required
                value={projectName}
                onChange={(event) => handleProjectNameChange(event.target.value)}
              />
            </label>
            <label>
              <span>Slug</span>
              <input
                aria-invalid={createProjectError && !trimmedProjectSlug ? 'true' : 'false'}
                disabled={isCreatingProject}
                placeholder="inventory-automation"
                required
                value={projectSlug}
                onChange={(event) => {
                  setHasEditedSlug(true);
                  setProjectSlug(slugifyProjectName(event.target.value));
                }}
              />
            </label>
            <label>
              <span>Description</span>
              <textarea
                disabled={isCreatingProject}
                placeholder="Describe the business goal or delivery scope."
                value={projectDescription}
                onChange={(event) => setProjectDescription(event.target.value)}
              />
            </label>
            {createProjectError && <div className="ff-project-form-error">{createProjectError}</div>}
            <div className="ff-project-dialog-actions">
              <button className="ff-button ff-button-secondary" disabled={isCreatingProject} type="button" onClick={closeCreateProjectModal}>Cancel</button>
              <button className="ff-button ff-button-primary" disabled={isCreatingProject} type="submit">
                {isCreatingProject ? 'Creating...' : 'Create project'}
              </button>
            </div>
          </form>
        </div>
      )}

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
          detail=""
          accent={<div className="ff-build-icon">{stats.buildStatus === 'Passed' ? 'OK' : stats.buildStatus === 'Running' ? '...' : '!'}</div>}
          footer={<p className="ff-card-note">Last build: {stats.lastBuildLabel}</p>}
        />
      </div>

      <div className="ff-dashboard-grid">
        <section className="ff-card ff-activity-card">
          <div className="ff-section-header">
            <h2>Recent Activity</h2>
            <button type="button" className="ff-mini-button">All Activity</button>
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
          <a className="ff-link" href="#activity">View all activity {'->'}</a>
        </section>

        <section className="ff-card ff-timeline-card">
          <div className="ff-section-header">
            <h2>Project Timeline (Overview)</h2>
            <div className="ff-toolbar"><button type="button">Weeks</button><button type="button">Filter</button><button type="button">Full</button></div>
          </div>
          <div className="ff-timeline">
            <div className="ff-timeline-head"><span /><span>Jun 24</span><span>Jul 1</span><span>Jul 8</span><span>Jul 15</span><span>Jul 22</span><span>Jul 29</span><span>Aug 5</span></div>
            {data.timelineRows.length > 0 ? data.timelineRows.map((row) => (
              <div className="ff-timeline-row" key={row.label}>
                <span>{row.label}</span>
                <div className="ff-timeline-track">
                  <span className="ff-timeline-bar" style={{ left: `${row.start}%`, width: `${row.width}%`, background: row.color }} />
                </div>
              </div>
            )) : <EmptyState message="No timeline items yet." />}
          </div>
          <a className="ff-link" href="#timeline" onClick={(e) => { e.preventDefault(); onNavigate('Timeline'); }}>View full timeline {'->'}</a>
        </section>

        <section className="ff-card ff-milestone-card">
          <h2>Upcoming Milestones</h2>
          <div className="ff-milestone-list">
            {data.milestones.length > 0 ? data.milestones.map((milestone) => (
              <div className="ff-milestone-item" key={milestone.title}>
                <span className="ff-milestone-icon" style={{ color: milestone.tone }}>M</span>
                <div>
                  <strong>{milestone.title}</strong>
                  <p>{milestone.date}</p>
                </div>
                <span>{milestone.percent}%</span>
                <div className="ff-progress slim"><span style={{ width: `${milestone.percent}%`, background: milestone.tone }} /></div>
              </div>
            )) : <EmptyState message="No milestones yet." />}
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
            {data.graphChanges.length > 0 ? data.graphChanges.map((change) => (
              <div className="ff-graph-item" key={`${change.title}-${change.time}`}>
                <span className="ff-graph-icon" style={{ color: change.tone }}>G</span>
                <div>
                  <strong>{change.title}</strong>
                  <p>{change.time}</p>
                </div>
                <span>by {change.author}</span>
              </div>
            )) : <EmptyState message="No graph changes yet." />}
          </div>
          <a className="ff-link" href="#designer">View Designer {'->'}</a>
        </section>
      </div>
    </div>
  );
};
