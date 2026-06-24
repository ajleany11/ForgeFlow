import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardData, ProjectSummary } from '../api/dashboardApi';
import type { FeaturePageData } from '../api/featurePagesApi';
import {
  createComponentBinding,
  deleteComponentBinding,
  getComponentBindings,
  getPageComponents,
  getUIBuilderPages,
  updateComponentBinding,
  type ComponentBinding,
  type PageComponent,
  type UIBuilderPage as UIBuilderPageSummary,
} from '../api/uiBuilderApi';
import { UIBuilderPage } from './UIBuilderPage';

vi.mock('../api/uiBuilderApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/uiBuilderApi')>()),
  createComponentBinding: vi.fn(),
  deleteComponentBinding: vi.fn(),
  getComponentBindings: vi.fn(),
  getPageComponents: vi.fn(),
  getUIBuilderPages: vi.fn(),
  updateComponentBinding: vi.fn(),
}));

const project: ProjectSummary = {
  id: 7,
  name: 'Demo Project',
  slug: 'demo-project',
};

const dashboardData = {
  project: {
    name: 'Demo Project',
    slug: 'demo-project',
    progress: 0,
    estimatedCompletion: 'N/A',
    weeklyProgressChange: 0,
  },
  user: {
    id: 1,
    username: 'tester',
    email: 'test@example.com',
    role: 'Project Owner',
    displayName: 'Test User',
    initials: 'TU',
  },
  stats: {
    openTasks: 0,
    totalTasks: 0,
    highTasks: 0,
    mediumTasks: 0,
    lowTasks: 0,
    completedMilestones: 0,
    totalMilestones: 0,
    activeTeamMembers: 1,
    buildStatus: 'Passed',
    lastBuildLabel: 'now',
  },
  activities: [],
  milestones: [],
  kanbanColumns: [],
  graphChanges: [],
  timelineRows: [],
  teamMembers: [],
  sprint: { name: 'Sprint 1', dateRange: 'Now', progress: 0 },
  navigation: { activePage: 'UI Builder', notificationCount: 0 },
} satisfies DashboardData;

const featureData: FeaturePageData = {
  metadata: { page: 'UI Builder', status: 'ready', description: 'UI Builder' },
  models: [
    {
      id: 2,
      project: 7,
      name: 'Customer',
      app_label: 'sales',
      description: 'Customers',
      fields: [
        { id: 21, model: 2, name: 'name', field_type: 'char', required: true, unique: false, default: '', help_text: '', order: 0 },
        { id: 22, model: 2, name: 'email', field_type: 'email', required: false, unique: true, default: '', help_text: '', order: 1 },
      ],
    },
  ],
  relationships: [],
  routes: [
    {
      id: 5,
      model: 2,
      model_name: 'Customer',
      model_app_label: 'sales',
      project: 7,
      url_pattern: '/customers/',
      methods: ['GET'],
    },
  ],
};

const pages: UIBuilderPageSummary[] = [
  { id: 1, project: 7, name: 'Dashboard', slug: 'dashboard', status: 'draft', component_count: 3 },
];

const components: PageComponent[] = [
  { id: 10, component_id: 'customers-table', component_type: 'table', label: 'Customers Table', order: 0, binding_count: 0 },
  { id: 11, component_id: 'customer-form', component_type: 'form', label: 'Customer Form', order: 1, binding_count: 0 },
  { id: 12, component_id: 'hero-copy', component_type: 'text', label: 'Hero Copy', order: 2, binding_count: 0 },
];

const existingBinding: ComponentBinding = {
  id: 99,
  component: 10,
  binding_type: 'field',
  source: 'model:2',
  property_name: 'rows',
  settings: {
    sourceKind: 'model',
    modelId: 2,
    modelName: 'sales.Customer',
    fields: ['name'],
    componentType: 'table',
  },
};

const renderPage = (overrides: Partial<ComponentProps<typeof UIBuilderPage>> = {}) => render(
  <UIBuilderPage
    project={project}
    data={featureData}
    dashboardData={dashboardData}
    isLoading={false}
    error={null}
    onRetry={vi.fn()}
    isReviewer={false}
    {...overrides}
  />,
);

describe('UIBuilderPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getUIBuilderPages).mockResolvedValue(pages);
    vi.mocked(getPageComponents).mockResolvedValue(components);
    vi.mocked(getComponentBindings).mockResolvedValue([]);
    vi.mocked(createComponentBinding).mockResolvedValue({ ...existingBinding, id: 100 });
    vi.mocked(updateComponentBinding).mockResolvedValue(existingBinding);
    vi.mocked(deleteComponentBinding).mockResolvedValue();
  });

  it('shows a project-required state without loading pages', () => {
    renderPage({ project: null });

    expect(screen.getByText(/select a project before opening ui builder/i)).toBeInTheDocument();
    expect(getUIBuilderPages).not.toHaveBeenCalled();
  });

  it('loads pages and components for the active project', async () => {
    renderPage();

    await waitFor(() => expect(getPageComponents).toHaveBeenCalledWith(1));
    const navigation = screen.getByLabelText('UI Builder pages and components');
    expect(within(navigation).getByText('Customers Table')).toBeInTheDocument();
    expect(getUIBuilderPages).toHaveBeenCalledWith(7);
  });

  it('shows a no-pages state', async () => {
    vi.mocked(getUIBuilderPages).mockResolvedValue([]);

    renderPage();

    expect(await screen.findByText(/no ui builder pages/i)).toBeInTheDocument();
  });

  it('shows binding controls only for table and form components', async () => {
    renderPage();

    await waitFor(() => expect(getPageComponents).toHaveBeenCalledWith(1));
    const navigation = screen.getByLabelText('UI Builder pages and components');
    fireEvent.click(within(navigation).getByText('Hero Copy'));

    expect(screen.getByText(/select a table or form component/i)).toBeInTheDocument();
  });

  it('creates a model binding for a table component', async () => {
    renderPage();

    await waitFor(() => expect(getComponentBindings).toHaveBeenCalledWith(10));
    const controls = screen.getByLabelText('Data binding controls');
    fireEvent.click(within(controls).getByLabelText(/name/i));
    fireEvent.click(screen.getByRole('button', { name: /save binding/i }));

    await waitFor(() => {
      expect(createComponentBinding).toHaveBeenCalledWith(10, {
        binding_type: 'field',
        source: 'model:2',
        property_name: 'rows',
        settings: {
          sourceKind: 'model',
          modelId: 2,
          modelName: 'sales.Customer',
          fields: ['name'],
          componentType: 'table',
        },
      });
    });
    expect(await screen.findByText(/binding saved successfully/i)).toBeInTheDocument();
  });

  it('creates a route binding and warns for GET-only form routes', async () => {
    renderPage();

    await waitFor(() => expect(getPageComponents).toHaveBeenCalledWith(1));
    const navigation = screen.getByLabelText('UI Builder pages and components');
    fireEvent.click(within(navigation).getByText('Customer Form'));
    const controls = screen.getByLabelText('Data binding controls');
    fireEvent.click(within(controls).getByRole('button', { name: /^route$/i }));
    expect(screen.getByText(/may be read-only/i)).toBeInTheDocument();
    fireEvent.click(within(controls).getByLabelText(/email/i));
    fireEvent.click(screen.getByRole('button', { name: /save binding/i }));

    await waitFor(() => {
      expect(createComponentBinding).toHaveBeenCalledWith(11, expect.objectContaining({
        binding_type: 'route',
        source: 'route:5',
        property_name: 'submitAction',
      }));
    });
  });

  it('prefills and updates an existing binding instead of creating a duplicate', async () => {
    vi.mocked(getComponentBindings).mockResolvedValue([existingBinding]);

    renderPage();

    await waitFor(() => expect(getComponentBindings).toHaveBeenCalledWith(10));
    const controls = screen.getByLabelText('Data binding controls');
    expect(within(controls).getByLabelText(/name/i)).toBeChecked();
    fireEvent.click(within(controls).getByLabelText(/email/i));
    fireEvent.click(screen.getByRole('button', { name: /save binding/i }));

    await waitFor(() => {
      expect(updateComponentBinding).toHaveBeenCalledWith(10, 99, expect.objectContaining({
        source: 'model:2',
        property_name: 'rows',
      }));
    });
    expect(createComponentBinding).not.toHaveBeenCalled();
  });

  it('clears an existing binding', async () => {
    vi.mocked(getComponentBindings).mockResolvedValue([existingBinding]);

    renderPage();

    await screen.findByText('model:2');
    fireEvent.click(screen.getByRole('button', { name: /clear binding/i }));

    await waitFor(() => expect(deleteComponentBinding).toHaveBeenCalledWith(10, 99));
    expect(await screen.findByText(/binding cleared/i)).toBeInTheDocument();
  });

  it('disables mutation controls for reviewers', async () => {
    vi.mocked(getComponentBindings).mockResolvedValue([existingBinding]);

    renderPage({ isReviewer: true });

    await screen.findByText(/reviewers can view bindings/i);
    expect(screen.getByRole('button', { name: /save binding/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /clear binding/i })).toBeDisabled();
  });

  it('shows API failure states', async () => {
    vi.mocked(getUIBuilderPages).mockRejectedValue(new Error('Nope'));

    renderPage();

    expect(await screen.findByText(/unable to load ui builder pages/i)).toBeInTheDocument();
  });
});
