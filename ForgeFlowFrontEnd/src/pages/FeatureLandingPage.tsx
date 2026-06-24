import React from 'react';
import type { FeaturePageData, ModelDefinition, RelationshipDefinition, RouteDefinition } from '../api/featurePagesApi';
import type { DashboardData, ProjectSummary } from '../api/dashboardApi';
import { ModelCatalog } from '../components/Models/ModelCatalog';
import { WorkspaceLandingPage } from './WorkspaceLandingPage';

type FeatureLandingPageProps = {
  page: string;
  data: FeaturePageData | null;
  dashboardData: DashboardData;
  project: ProjectSummary | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onMembersChanged?: () => void;
  isReviewer?: boolean;
};

type PageCopy = {
  kicker: string;
  title: string;
  summary: string;
  primaryAction: string;
  secondaryAction: string;
  focus: string[];
};

const pageCopy: Record<string, PageCopy> = {
  Architecture: {
    kicker: 'System blueprint',
    title: 'Architecture',
    summary: 'Shape the product structure from live project models, service boundaries, and backend route coverage.',
    primaryAction: 'Open Canvas',
    secondaryAction: 'Review Graph',
    focus: ['Domain map', 'Service contracts', 'Dependency health'],
  },
  'Models & Routing': {
    kicker: 'Data and endpoints',
    title: 'Models & Routing',
    summary: 'Manage model definitions, fields, relationships, and generated route patterns from one backend-backed workspace.',
    primaryAction: 'Add Model',
    secondaryAction: 'Validate Schema',
    focus: ['Model catalog', 'Route coverage', 'Relationship map'],
  },
  'UI Builder': {
    kicker: 'Interface studio',
    title: 'UI Builder',
    summary: 'Compose screens using the active project structure so UI work stays aligned with the backend data model.',
    primaryAction: 'Create Screen',
    secondaryAction: 'View Components',
    focus: ['Screen inventory', 'Bound data sources', 'Component states'],
  },
  Workflows: {
    kicker: 'Process orchestration',
    title: 'Workflows',
    summary: 'Turn project events, model changes, and API actions into clear automation paths for your team.',
    primaryAction: 'New Workflow',
    secondaryAction: 'Inspect Runs',
    focus: ['Triggers', 'Approval steps', 'Run history'],
  },
  'API Designer': {
    kicker: 'Contract design',
    title: 'API Designer',
    summary: 'Design and review API resources from the live route definitions already registered in the backend.',
    primaryAction: 'Create Endpoint',
    secondaryAction: 'Export Spec',
    focus: ['Endpoint catalog', 'Method coverage', 'Contract notes'],
  },
};

const fallbackCopy: PageCopy = {
  kicker: 'Workspace',
  title: 'ForgeFlow',
  summary: 'Use live project data to plan, design, and ship the next slice of your application.',
  primaryAction: 'Create Item',
  secondaryAction: 'Review Data',
  focus: ['Live data', 'Project context', 'Team activity'],
};

const workspaceLandingPages = new Set([
  'UI Builder',
  'Workflows',
  'API Designer',
  'Tasks',
  'Kanban Board',
  'Timeline',
  'Milestones',
  'Discussions',
  'Team',
]);

const formatModelName = (model: ModelDefinition) => `${model.app_label}.${model.name}`;

const latestModels = (models: ModelDefinition[]) => [...models]
  .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''))
  .slice(0, 4);

const routeMethodCount = (routes: RouteDefinition[]) => new Set(routes.flatMap((route) => route.methods)).size;

const relationshipLabel = (relationship: RelationshipDefinition) => (
  `${relationship.from_model_name} -> ${relationship.to_model_name}`
);

const formatDateTime = (value?: string) => {
  if (!value) return 'Not available';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const FeatureLandingPage: React.FC<FeatureLandingPageProps> = ({
  page,
  data,
  dashboardData,
  project,
  isLoading,
  error,
  onRetry,
  onMembersChanged,
  isReviewer,
}) => {
  const copy = pageCopy[page] || fallbackCopy;
  const models = data?.models || [];
  const relationships = data?.relationships || [];
  const routes = data?.routes || [];
  const projectName = dashboardData.project.name || 'Current project';
  const status = data?.metadata.status || 'connecting';
  const description = data?.metadata.description || copy.summary;
  const totalFields = models.reduce((sum, model) => sum + model.fields.length, 0);
  const settings = project?.settings || {};
  const settingsEntries = Object.entries(settings).filter(([, value]) => value !== null && value !== undefined);

  if (page === 'Models & Routing') {
    return (
      <ModelCatalog
        models={models}
        relationships={relationships}
        routes={routes}
        currentProject={project}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
        isReviewer={isReviewer}
      />
    );
  }

  if (page === 'Project Settings') {
    return (
      <div className="ff-feature-page">
        {isLoading && <div className="ff-state-banner">Loading project settings...</div>}
        {error && (
          <div className="ff-state-banner error">
            <span>{error}</span>
            <button type="button" onClick={onRetry}>Retry</button>
          </div>
        )}

        <section className="ff-feature-hero">
          <div>
            <span className="ff-feature-kicker">Project control</span>
            <h1>Project Settings</h1>
            <p>{project?.description || `Review live configuration, ownership, progress, and delivery health for ${projectName}.`}</p>
          </div>
          <div className="ff-feature-actions">
            <button className="ff-button ff-button-primary" type="button">Edit Project</button>
            <button className="ff-button ff-button-secondary" type="button" onClick={onRetry}>Refresh</button>
          </div>
        </section>

        <div className="ff-feature-strip">
          <div>
            <span>Project</span>
            <strong>{projectName}</strong>
          </div>
          <div>
            <span>Slug</span>
            <strong>{dashboardData.project.slug}</strong>
          </div>
          <div>
            <span>Owner</span>
            <strong>{project?.created_by_username || dashboardData.user.displayName || dashboardData.user.username}</strong>
          </div>
        </div>

        <div className="ff-feature-metrics">
          <section className="ff-card ff-feature-metric">
            <span>Progress</span>
            <strong>{dashboardData.project.progress}%</strong>
            <p>{dashboardData.project.estimatedCompletion}</p>
          </section>
          <section className="ff-card ff-feature-metric">
            <span>Open Tasks</span>
            <strong>{dashboardData.stats.openTasks}</strong>
            <p>{dashboardData.stats.totalTasks} total tasks</p>
          </section>
          <section className="ff-card ff-feature-metric">
            <span>Team</span>
            <strong>{dashboardData.stats.activeTeamMembers}</strong>
            <p>active project members</p>
          </section>
          <section className="ff-card ff-feature-metric">
            <span>Milestones</span>
            <strong>{dashboardData.stats.completedMilestones}/{dashboardData.stats.totalMilestones}</strong>
            <p>completed</p>
          </section>
        </div>

        <div className="ff-settings-grid">
          <section className="ff-card ff-feature-panel ff-settings-panel-wide">
            <div className="ff-section-header">
              <h2>Configuration</h2>
              <span>{settingsEntries.length}</span>
            </div>
            <div className="ff-settings-list">
              {settingsEntries.length > 0 ? settingsEntries.map(([key, value]) => (
                <article key={key}>
                  <span>{key}</span>
                  <strong>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</strong>
                </article>
              )) : <div className="ff-empty-state">No custom project settings have been saved yet.</div>}
            </div>
          </section>

          <section className="ff-card ff-feature-panel">
            <div className="ff-section-header">
              <h2>Timeline</h2>
            </div>
            <div className="ff-settings-list">
              <article>
                <span>Created</span>
                <strong>{formatDateTime(project?.created_at)}</strong>
              </article>
              <article>
                <span>Updated</span>
                <strong>{formatDateTime(project?.updated_at)}</strong>
              </article>
              <article>
                <span>Sprint</span>
                <strong>{dashboardData.sprint.name}</strong>
              </article>
            </div>
          </section>

          <section className="ff-card ff-feature-panel">
            <div className="ff-section-header">
              <h2>Delivery Health</h2>
            </div>
            <div className="ff-settings-list">
              <article>
                <span>Build</span>
                <strong>{dashboardData.stats.buildStatus}</strong>
              </article>
              <article>
                <span>Last build</span>
                <strong>{dashboardData.stats.lastBuildLabel}</strong>
              </article>
              <article>
                <span>Notifications</span>
                <strong>{dashboardData.navigation.notificationCount}</strong>
              </article>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (workspaceLandingPages.has(page)) {
    return (
      <WorkspaceLandingPage
        page={page}
        data={data}
        dashboardData={dashboardData}
        project={project}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
        onMembersChanged={onMembersChanged}
      />
    );
  }

  return (
    <div className="ff-feature-page">
      {isLoading && <div className="ff-state-banner">Loading {copy.title} data...</div>}
      {error && (
        <div className="ff-state-banner error">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      )}

      <section className="ff-feature-hero">
        <div>
          <span className="ff-feature-kicker">{copy.kicker}</span>
          <h1>{copy.title}</h1>
          <p>{description}</p>
        </div>
        <div className="ff-feature-actions">
          <button className="ff-button ff-button-primary" type="button">{copy.primaryAction}</button>
          <button className="ff-button ff-button-secondary" type="button">{copy.secondaryAction}</button>
        </div>
      </section>

      <div className="ff-feature-strip">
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

      <div className="ff-feature-metrics">
        <section className="ff-card ff-feature-metric">
          <span>Models</span>
          <strong>{models.length}</strong>
          <p>{totalFields} fields available</p>
        </section>
        <section className="ff-card ff-feature-metric">
          <span>Relationships</span>
          <strong>{relationships.length}</strong>
          <p>{relationships.filter((item) => item.relationship_type === 'fk').length} foreign keys</p>
        </section>
        <section className="ff-card ff-feature-metric">
          <span>Routes</span>
          <strong>{routes.length}</strong>
          <p>{routeMethodCount(routes)} HTTP methods covered</p>
        </section>
        <section className="ff-card ff-feature-metric">
          <span>Progress</span>
          <strong>{dashboardData.project.progress}%</strong>
          <p>{dashboardData.project.estimatedCompletion}</p>
        </section>
      </div>

      <div className="ff-feature-grid">
        <section className="ff-card ff-feature-panel">
          <div className="ff-section-header">
            <h2>Focus Areas</h2>
          </div>
          <div className="ff-feature-focus-list">
            {copy.focus.map((item) => <span key={item}>{item}</span>)}
          </div>
        </section>

        <section className="ff-card ff-feature-panel">
          <div className="ff-section-header">
            <h2>Live Models</h2>
            <span>{models.length}</span>
          </div>
          <div className="ff-feature-list">
            {models.length > 0 ? latestModels(models).map((model) => (
              <article key={model.id}>
                <strong>{formatModelName(model)}</strong>
                <p>{model.description || `${model.fields.length} fields defined`}</p>
              </article>
            )) : <div className="ff-empty-state">No models have been added yet.</div>}
          </div>
        </section>

        <section className="ff-card ff-feature-panel">
          <div className="ff-section-header">
            <h2>Routing Snapshot</h2>
            <span>{routes.length}</span>
          </div>
          <div className="ff-feature-list">
            {routes.length > 0 ? routes.slice(0, 4).map((route) => (
              <article key={route.id}>
                <strong>{route.url_pattern}</strong>
                <p>{route.methods.join(', ') || 'No methods'} for {route.model_name}</p>
              </article>
            )) : <div className="ff-empty-state">No routes have been registered yet.</div>}
          </div>
        </section>

        <section className="ff-card ff-feature-panel">
          <div className="ff-section-header">
            <h2>Relationships</h2>
            <span>{relationships.length}</span>
          </div>
          <div className="ff-feature-list">
            {relationships.length > 0 ? relationships.slice(0, 4).map((relationship) => (
              <article key={relationship.id}>
                <strong>{relationshipLabel(relationship)}</strong>
                <p>{relationship.relationship_type.toUpperCase()} {relationship.field_name || 'relationship'}</p>
              </article>
            )) : <div className="ff-empty-state">No relationships have been mapped yet.</div>}
          </div>
        </section>
      </div>
    </div>
  );
};

export default FeatureLandingPage;
