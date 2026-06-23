import { useState } from 'react';
import type { Activity, DashboardData, KanbanCard, ProjectSummary, TeamMember, TimelineRow } from '../api/dashboardApi';
import type { FeaturePageData, ModelDefinition, RouteDefinition } from '../api/featurePagesApi';
import { InviteTeamMemberModal } from '../components/Team/InviteTeamMemberModal';
import { ManageRolesModal } from '../components/Team/ManageRolesModal';

type WorkspaceLandingPageProps = {
  page: string;
  data: FeaturePageData | null;
  dashboardData: DashboardData;
  project: ProjectSummary | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onMembersChanged?: () => void;
};

type Metric = {
  label: string;
  value: string | number;
  detail: string;
};

type PageConfig = {
  kicker: string;
  title: string;
  summary: string;
  primaryAction: string;
  secondaryAction: string;
};

const pageConfigs: Record<string, PageConfig> = {
  'UI Builder': {
    kicker: 'Interface studio',
    title: 'UI Builder',
    summary: 'Plan screens, component structure, and model-bound interface work from one project overview.',
    primaryAction: 'Create Screen',
    secondaryAction: 'View Components',
  },
  Workflows: {
    kicker: 'Process orchestration',
    title: 'Workflows',
    summary: 'Track process definitions, validation readiness, and automation activity before opening the workflow canvas.',
    primaryAction: 'New Workflow',
    secondaryAction: 'Validate Flow',
  },
  'API Designer': {
    kicker: 'Contract design',
    title: 'API Designer',
    summary: 'Review endpoint coverage, route health, and schema readiness for generated Django REST APIs.',
    primaryAction: 'Create Endpoint',
    secondaryAction: 'Preview DRF Code',
  },
  Tasks: {
    kicker: 'Delivery queue',
    title: 'Tasks',
    summary: 'Understand open work, priority mix, ownership, and sprint load before drilling into task details.',
    primaryAction: 'Create Task',
    secondaryAction: 'Review Sprint',
  },
  'Kanban Board': {
    kicker: 'Flow of work',
    title: 'Kanban Board',
    summary: 'Scan work by status and spot bottlenecks across To Do, In Progress, Review, and Done.',
    primaryAction: 'Add Card',
    secondaryAction: 'Review Flow',
  },
  Timeline: {
    kicker: 'Delivery calendar',
    title: 'Timeline',
    summary: 'See planned phases, upcoming work, and schedule shape against the active sprint.',
    primaryAction: 'Add Timeline Item',
    secondaryAction: 'Review Dates',
  },
  Milestones: {
    kicker: 'Checkpoint planning',
    title: 'Milestones',
    summary: 'Track completion progress for major delivery checkpoints and upcoming targets.',
    primaryAction: 'Add Milestone',
    secondaryAction: 'Review Completion',
  },
  Discussions: {
    kicker: 'Team conversation',
    title: 'Discussions',
    summary: 'Use recent project activity as the conversation feed until dedicated discussion threads are available.',
    primaryAction: 'Start Discussion',
    secondaryAction: 'Review Activity',
  },
  Team: {
    kicker: 'People and roles',
    title: 'Team',
    summary: 'Review active project members, role coverage, and ownership signals for the current workspace.',
    primaryAction: 'Invite Member',
    secondaryAction: 'Manage Roles',
  },
};

const formatModelName = (model: ModelDefinition) => `${model.app_label}.${model.name}`;
const routeMethodCount = (routes: RouteDefinition[]) => new Set(routes.flatMap((route) => route.methods)).size;
const latestModels = (models: ModelDefinition[]) => [...models].sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || '')).slice(0, 4);
const allKanbanCards = (dashboardData: DashboardData) => dashboardData.kanbanColumns.flatMap((column) => (
  column.cards.map((card) => ({ ...card, status: column.title }))
));

const metadataNumber = (data: FeaturePageData | null, key: string) => {
  const value = data?.metadata.stats?.[key];
  return typeof value === 'number' ? value : 0;
};

function getMetrics(page: string, data: FeaturePageData | null, dashboardData: DashboardData): Metric[] {
  const models = data?.models || [];
  const routes = data?.routes || [];
  const totalFields = models.reduce((sum, model) => sum + model.fields.length, 0);

  switch (page) {
    case 'UI Builder':
      return [
        { label: 'Pages', value: metadataNumber(data, 'pages'), detail: 'screens in builder inventory' },
        { label: 'Components', value: metadataNumber(data, 'components'), detail: 'tracked UI components' },
        { label: 'Models', value: models.length, detail: `${totalFields} bindable fields` },
        { label: 'Routes', value: routes.length, detail: 'available API bindings' },
      ];
    case 'Workflows':
      return [
        { label: 'Activities', value: dashboardData.activities.length, detail: 'recent project events' },
        { label: 'Graph changes', value: dashboardData.graphChanges.length, detail: 'architecture signals' },
        { label: 'Sprint', value: dashboardData.sprint.progress, detail: `${dashboardData.sprint.name} progress` },
        { label: 'Open tasks', value: dashboardData.stats.openTasks, detail: 'work that may need routing' },
      ];
    case 'API Designer':
      return [
        { label: 'Endpoints', value: metadataNumber(data, 'endpoints'), detail: 'scoped API endpoints' },
        { label: 'Schemas', value: metadataNumber(data, 'schemas'), detail: 'reusable contracts' },
        { label: 'Routes', value: routes.length, detail: `${routeMethodCount(routes)} methods covered` },
        { label: 'Models', value: models.length, detail: 'source data models' },
      ];
    case 'Tasks':
      return [
        { label: 'Open', value: dashboardData.stats.openTasks, detail: `${dashboardData.stats.totalTasks} total tasks` },
        { label: 'High', value: dashboardData.stats.highTasks, detail: 'high priority' },
        { label: 'Medium', value: dashboardData.stats.mediumTasks, detail: 'medium priority' },
        { label: 'Low', value: dashboardData.stats.lowTasks, detail: 'low priority' },
      ];
    case 'Kanban Board':
      return dashboardData.kanbanColumns.map((column) => ({
        label: column.title,
        value: column.count,
        detail: `${column.cards.length} preview cards`,
      }));
    case 'Timeline':
      return [
        { label: 'Phases', value: dashboardData.timelineRows.length, detail: 'timeline rows' },
        { label: 'Sprint', value: dashboardData.sprint.progress, detail: dashboardData.sprint.dateRange },
        { label: 'Progress', value: `${dashboardData.project.progress}%`, detail: dashboardData.project.estimatedCompletion },
        { label: 'Milestones', value: dashboardData.stats.totalMilestones, detail: 'linked checkpoints' },
      ];
    case 'Milestones':
      return [
        { label: 'Completed', value: dashboardData.stats.completedMilestones, detail: 'finished checkpoints' },
        { label: 'Total', value: dashboardData.stats.totalMilestones, detail: 'planned milestones' },
        { label: 'Progress', value: `${dashboardData.project.progress}%`, detail: 'project completion' },
        { label: 'Open tasks', value: dashboardData.stats.openTasks, detail: 'remaining work' },
      ];
    case 'Discussions':
      return [
        { label: 'Activity', value: dashboardData.activities.length, detail: 'conversation feed items' },
        { label: 'Notifications', value: dashboardData.navigation.notificationCount, detail: 'items needing attention' },
        { label: 'Team', value: dashboardData.stats.activeTeamMembers, detail: 'active members' },
        { label: 'Sprint', value: dashboardData.sprint.progress, detail: dashboardData.sprint.name },
      ];
    case 'Team':
      return [
        { label: 'Members', value: dashboardData.stats.activeTeamMembers, detail: 'active project members' },
        { label: 'Owner', value: dashboardData.user.initials, detail: dashboardData.user.displayName || dashboardData.user.username },
        { label: 'Open tasks', value: dashboardData.stats.openTasks, detail: 'shared workload' },
        { label: 'Progress', value: `${dashboardData.project.progress}%`, detail: dashboardData.project.estimatedCompletion },
      ];
    default:
      return [];
  }
}

function WorkspaceMetricGrid({ metrics }: { metrics: Metric[] }) {
  return (
    <div className="ff-workspace-metrics">
      {metrics.map((metric) => (
        <section className="ff-card ff-workspace-metric" key={metric.label}>
          <span>{metric.label}</span>
          <strong>{metric.value}</strong>
          <p>{metric.detail}</p>
        </section>
      ))}
    </div>
  );
}

function CompactList<T>({
  title,
  count,
  items,
  emptyText,
  renderItem,
}: {
  title: string;
  count?: number;
  items: T[];
  emptyText: string;
  renderItem: (item: T, index: number) => React.ReactNode;
}) {
  return (
    <section className="ff-card ff-workspace-panel">
      <div className="ff-section-header">
        <h2>{title}</h2>
        {typeof count === 'number' && <span>{count}</span>}
      </div>
      <div className="ff-workspace-list">
        {items.length > 0 ? items.map(renderItem) : <div className="ff-empty-state">{emptyText}</div>}
      </div>
    </section>
  );
}

function KanbanPreview({ dashboardData }: { dashboardData: DashboardData }) {
  return (
    <section className="ff-card ff-workspace-panel ff-workspace-panel-wide">
      <div className="ff-section-header">
        <h2>Board Preview</h2>
        <span>{dashboardData.stats.totalTasks}</span>
      </div>
      <div className="ff-workspace-kanban">
        {dashboardData.kanbanColumns.map((column) => (
          <div className={`ff-kanban-column ${column.tone}`} key={column.title}>
            <div className="ff-kanban-head">
              <strong>{column.title}</strong>
              <span>{column.count}</span>
            </div>
            {column.cards.length > 0 ? column.cards.map((card) => (
              <article className="ff-kanban-item" key={`${column.title}-${card.title}`}>
                <strong>{card.title}</strong>
                <div>
                  <span className={`ff-priority ${card.tone}`}>{card.priority}</span>
                  <span>{card.owner}</span>
                </div>
              </article>
            )) : <div className="ff-workspace-empty-column">No cards</div>}
          </div>
        ))}
      </div>
    </section>
  );
}

function TimelinePreview({ rows }: { rows: TimelineRow[] }) {
  return (
    <section className="ff-card ff-workspace-panel ff-workspace-panel-wide">
      <div className="ff-section-header">
        <h2>Timeline Preview</h2>
        <span>{rows.length}</span>
      </div>
      {rows.length > 0 ? (
        <div className="ff-workspace-timeline">
          <div className="ff-timeline-head">
            <span>Phase</span>
            {['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7'].map((week) => <strong key={week}>{week}</strong>)}
          </div>
          {rows.map((row) => (
            <div className="ff-timeline-row" key={row.label}>
              <span>{row.label}</span>
              <div className="ff-timeline-track">
                <div className="ff-timeline-bar" style={{ left: `${row.start}%`, width: `${row.width}%`, background: row.color }} />
              </div>
            </div>
          ))}
        </div>
      ) : <div className="ff-empty-state">No timeline rows have been created yet.</div>}
    </section>
  );
}

function ActivityItem({ activity }: { activity: Activity }) {
  return (
    <article>
      <span className="ff-workspace-avatar" style={{ background: activity.color }}>{activity.avatar}</span>
      <div>
        <strong>{activity.name}</strong>
        <p>{activity.action}</p>
      </div>
      <span className={`ff-tag ${activity.tagTone}`}>{activity.tag}</span>
    </article>
  );
}

function TeamMemberCard({ member, index }: { member: TeamMember; index: number }) {
  const displayName = member.full_name || member.username || `Team member ${index + 1}`;
  return (
    <article>
      <span className="ff-workspace-avatar" style={{ background: member.color }}>{member.initials}</span>
      <div>
        <strong>{displayName}</strong>
        <p>{member.role || member.email || 'Project member'}</p>
      </div>
    </article>
  );
}

function renderWorkspaceContent(page: string, data: FeaturePageData | null, dashboardData: DashboardData) {
  const models = data?.models || [];
  const routes = data?.routes || [];
  const cards = allKanbanCards(dashboardData);

  switch (page) {
    case 'UI Builder':
      return (
        <div className="ff-workspace-grid">
          <CompactList
            title="Binding Context"
            count={models.length}
            items={latestModels(models)}
            emptyText="No models are available for UI binding yet."
            renderItem={(model) => (
              <article key={model.id}>
                <strong>{formatModelName(model)}</strong>
                <p>{model.description || `${model.fields.length} bindable fields`}</p>
              </article>
            )}
          />
          <CompactList
            title="Route Sources"
            count={routes.length}
            items={routes.slice(0, 4)}
            emptyText="No routes are available for component bindings yet."
            renderItem={(route) => (
              <article key={route.id}>
                <strong>{route.url_pattern}</strong>
                <p>{route.methods.join(', ')} for {route.model_name}</p>
              </article>
            )}
          />
          <CompactList
            title="Screen Inventory"
            count={metadataNumber(data, 'pages')}
            items={['Dashboard', 'List page', 'Create/Edit form', 'Detail view']}
            emptyText="No screens have been drafted yet."
            renderItem={(item) => (
              <article key={item}>
                <strong>{item}</strong>
                <p>Recommended screen type for the current app structure.</p>
              </article>
            )}
          />
        </div>
      );
    case 'Workflows':
      return (
        <div className="ff-workspace-grid">
          <CompactList
            title="Validation Readiness"
            items={['Start and end nodes', 'Disconnected steps', 'Cycle detection', 'Simulation path']}
            emptyText="No workflow checks available."
            renderItem={(item) => (
              <article key={item}>
                <strong>{item}</strong>
                <p>Supported by the workflow validation and simulation endpoints.</p>
              </article>
            )}
          />
          <CompactList
            title="Recent Activity"
            count={dashboardData.activities.length}
            items={dashboardData.activities.slice(0, 4)}
            emptyText="No workflow-related activity yet."
            renderItem={(activity) => <ActivityItem activity={activity} key={`${activity.name}-${activity.time}`} />}
          />
          <CompactList
            title="Graph Changes"
            count={dashboardData.graphChanges.length}
            items={dashboardData.graphChanges.slice(0, 4)}
            emptyText="No graph changes have been recorded."
            renderItem={(change) => (
              <article key={`${change.title}-${change.time}`}>
                <strong>{change.title}</strong>
                <p>{change.author} · {change.time}</p>
              </article>
            )}
          />
        </div>
      );
    case 'API Designer':
      return (
        <div className="ff-workspace-grid">
          <CompactList
            title="Route Coverage"
            count={routes.length}
            items={routes.slice(0, 6)}
            emptyText="No routes have been registered yet."
            renderItem={(route) => (
              <article key={route.id}>
                <strong>{route.url_pattern}</strong>
                <p>{route.methods.join(', ')} · {route.model_name}</p>
              </article>
            )}
          />
          <CompactList
            title="DRF Preview Inputs"
            count={models.length}
            items={latestModels(models)}
            emptyText="No models are ready for DRF preview yet."
            renderItem={(model) => (
              <article key={model.id}>
                <strong>{model.name}Serializer</strong>
                <p>{model.fields.length} fields from {model.app_label}.{model.name}</p>
              </article>
            )}
          />
          <CompactList
            title="Contract Actions"
            items={['Generate endpoints from routes', 'Attach request schema', 'Attach response schema', 'Preview router registration']}
            emptyText="No contract actions available."
            renderItem={(item) => (
              <article key={item}>
                <strong>{item}</strong>
                <p>Use this when moving from route metadata to API code.</p>
              </article>
            )}
          />
        </div>
      );
    case 'Tasks':
      return (
        <div className="ff-workspace-grid">
          <CompactList
            title="Recent Task Cards"
            count={cards.length}
            items={cards.slice(0, 6)}
            emptyText="No task cards are available yet."
            renderItem={(card: KanbanCard & { status: string }) => (
              <article key={`${card.status}-${card.title}`}>
                <strong>{card.title}</strong>
                <p>{card.status} · {card.priority} · {card.owner}</p>
              </article>
            )}
          />
          <CompactList
            title="Priority Mix"
            items={[
              `High priority: ${dashboardData.stats.highTasks}`,
              `Medium priority: ${dashboardData.stats.mediumTasks}`,
              `Low priority: ${dashboardData.stats.lowTasks}`,
            ]}
            emptyText="No priority data available."
            renderItem={(item) => (
              <article key={item}>
                <strong>{item}</strong>
                <p>Use this to balance sprint risk.</p>
              </article>
            )}
          />
          <CompactList
            title="Sprint Context"
            items={[dashboardData.sprint.name, dashboardData.sprint.dateRange, `${dashboardData.sprint.progress}% sprint progress`]}
            emptyText="No sprint data available."
            renderItem={(item) => (
              <article key={item}>
                <strong>{item}</strong>
                <p>Current planning signal for task work.</p>
              </article>
            )}
          />
        </div>
      );
    case 'Kanban Board':
      return (
        <div className="ff-workspace-grid">
          <KanbanPreview dashboardData={dashboardData} />
        </div>
      );
    case 'Timeline':
      return (
        <div className="ff-workspace-grid">
          <TimelinePreview rows={dashboardData.timelineRows} />
          <CompactList
            title="Upcoming Milestones"
            count={dashboardData.milestones.length}
            items={dashboardData.milestones.slice(0, 4)}
            emptyText="No milestones are linked to the timeline yet."
            renderItem={(milestone) => (
              <article key={milestone.title}>
                <strong>{milestone.title}</strong>
                <p>{milestone.date} · {milestone.percent}% complete</p>
              </article>
            )}
          />
        </div>
      );
    case 'Milestones':
      return (
        <div className="ff-workspace-grid">
          <CompactList
            title="Milestone Progress"
            count={dashboardData.milestones.length}
            items={dashboardData.milestones}
            emptyText="No milestones have been created yet."
            renderItem={(milestone) => (
              <article className="ff-workspace-progress-item" key={milestone.title}>
                <strong>{milestone.title}</strong>
                <p>{milestone.date}</p>
                <div className="ff-progress"><span style={{ width: `${milestone.percent}%`, background: milestone.tone }} /></div>
              </article>
            )}
          />
          <TimelinePreview rows={dashboardData.timelineRows.slice(0, 4)} />
        </div>
      );
    case 'Discussions':
      return (
        <div className="ff-workspace-grid">
          <CompactList
            title="Discussion Feed"
            count={dashboardData.activities.length}
            items={dashboardData.activities}
            emptyText="No discussion-style activity has been recorded yet."
            renderItem={(activity) => <ActivityItem activity={activity} key={`${activity.name}-${activity.time}-${activity.action}`} />}
          />
          <CompactList
            title="Conversation Channels"
            items={['Model changes', 'Task updates', 'Build events', 'Comments and assignments']}
            emptyText="No channels available."
            renderItem={(item) => (
              <article key={item}>
                <strong>{item}</strong>
                <p>Activity category available from the current project feed.</p>
              </article>
            )}
          />
        </div>
      );
    case 'Team':
      return (
        <div className="ff-workspace-grid">
          <CompactList
            title="Project Members"
            count={dashboardData.teamMembers.length}
            items={dashboardData.teamMembers}
            emptyText="No team members are available yet."
            renderItem={(member, index) => <TeamMemberCard member={member} index={index} key={`${member.initials}-${index}`} />}
          />
          <CompactList
            title="Ownership Signals"
            items={[
              `Current user: ${dashboardData.user.displayName || dashboardData.user.username}`,
              `Role: ${dashboardData.user.role}`,
              `Project: ${dashboardData.project.name}`,
              `Active sprint: ${dashboardData.sprint.name}`,
            ]}
            emptyText="No ownership data available."
            renderItem={(item) => (
              <article key={item}>
                <strong>{item}</strong>
                <p>Current project context.</p>
              </article>
            )}
          />
          <CompactList
            title="Recent Collaboration"
            count={dashboardData.activities.length}
            items={dashboardData.activities.slice(0, 4)}
            emptyText="No recent team activity yet."
            renderItem={(activity) => <ActivityItem activity={activity} key={`${activity.name}-${activity.time}`} />}
          />
        </div>
      );
    default:
      return null;
  }
}

export function WorkspaceLandingPage({
  page,
  data,
  dashboardData,
  project,
  isLoading,
  error,
  onRetry,
  onMembersChanged,
}: WorkspaceLandingPageProps) {
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isManageRolesOpen, setIsManageRolesOpen] = useState(false);
  const config = pageConfigs[page];
  const projectName = dashboardData.project.name || project?.name || 'Current project';
  const status = data?.metadata.status || 'ready';
  const description = data?.metadata.description || config.summary;
  const metrics = getMetrics(page, data, dashboardData);
  const projectId = dashboardData.project.id || project?.id;
  const isTeamPage = page === 'Team';
  const isOwner = dashboardData.teamMembers.some(
    (member) => member.user_id === dashboardData.user.id && member.role === 'owner'
  );

  return (
    <div className="ff-workspace-page">
      {isLoading && <div className="ff-state-banner">Loading {config.title} data...</div>}
      {error && (
        <div className="ff-state-banner error">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      )}

      <section className="ff-workspace-hero">
        <div>
          <span className="ff-feature-kicker">{config.kicker}</span>
          <h1>{config.title}</h1>
          <p>{description}</p>
        </div>
        <div className="ff-feature-actions">
          <button
            className="ff-button ff-button-primary"
            type="button"
            disabled={isTeamPage && !projectId}
            onClick={isTeamPage ? () => setIsInviteModalOpen(true) : undefined}
          >
            {config.primaryAction}
          </button>
          <button
            className="ff-button ff-button-secondary"
            type="button"
            disabled={isTeamPage && (!projectId || !isOwner)}
            title={isTeamPage && !isOwner ? 'Only project owners can manage team roles' : undefined}
            onClick={isTeamPage ? () => setIsManageRolesOpen(true) : undefined}
          >
            {config.secondaryAction}
          </button>
        </div>
      </section>

      {isInviteModalOpen && projectId && (
        <InviteTeamMemberModal
          projectId={projectId}
          onClose={() => setIsInviteModalOpen(false)}
          onInvited={() => onMembersChanged?.()}
        />
      )}

      {isManageRolesOpen && projectId && isOwner && (
        <ManageRolesModal
          projectId={projectId}
          members={dashboardData.teamMembers}
          currentUserId={dashboardData.user.id}
          onClose={() => setIsManageRolesOpen(false)}
          onChanged={() => onMembersChanged?.()}
        />
      )}

      <div className="ff-workspace-strip">
        <div>
          <span>Backend status</span>
          <strong>{status}</strong>
        </div>
        <div>
          <span>Project</span>
          <strong>{projectName}</strong>
        </div>
        <div>
          <span>Sprint</span>
          <strong>{dashboardData.sprint.name}</strong>
        </div>
      </div>

      <WorkspaceMetricGrid metrics={metrics} />
      {renderWorkspaceContent(page, data, dashboardData)}
    </div>
  );
}

export default WorkspaceLandingPage;
