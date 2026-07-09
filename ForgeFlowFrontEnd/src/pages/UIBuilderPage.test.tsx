import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createPage,
  createPageComponent,
  deletePage,
  deletePageComponent,
  getPage,
  getPages,
  updatePage,
  updatePageComponent,
  type UIPage,
  type UIPageSummary,
} from '../api/uiBuilderApi';
import { UIBuilderPage } from './UIBuilderPage';

vi.mock('../api/uiBuilderApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/uiBuilderApi')>()),
  createPage: vi.fn(),
  createPageComponent: vi.fn(),
  deletePage: vi.fn(),
  deletePageComponent: vi.fn(),
  getPage: vi.fn(),
  getPages: vi.fn(),
  updatePage: vi.fn(),
  updatePageComponent: vi.fn(),
}));

vi.mock('../components/UIBuilder/ComponentBindingEditor', () => ({
  ComponentBindingEditor: ({ componentId }: { componentId: number }) => (
    <section>Bindings for component {componentId}</section>
  ),
}));

const currentProject = { id: 7, name: 'Demo Project', slug: 'demo-project' };

const pageSummaries: UIPageSummary[] = [
  {
    id: 11,
    project: 7,
    name: 'Dashboard',
    slug: 'dashboard',
    description: 'Project dashboard.',
    status: 'draft',
    status_display: 'Draft',
    component_count: 2,
    created_at: '2026-07-01T00:00:00Z',
    updated_at: '2026-07-01T00:00:00Z',
  },
  {
    id: 12,
    project: 7,
    name: 'Settings',
    slug: 'settings',
    description: 'Settings page.',
    status: 'published',
    status_display: 'Published',
    component_count: 0,
    created_at: '2026-07-01T00:00:00Z',
    updated_at: '2026-07-01T00:00:00Z',
  },
];

const dashboardPage: UIPage = {
  ...pageSummaries[0],
  metadata: {},
  components: [
    {
      id: 21,
      page: 11,
      component_id: 'container-root',
      component_type: 'container',
      label: 'Root Layout',
      config: { columns: 2 },
      order: 0,
      parent: null,
      children_count: 1,
      binding_count: 0,
      created_at: '2026-07-01T00:00:00Z',
      updated_at: '2026-07-01T00:00:00Z',
    },
    {
      id: 22,
      page: 11,
      component_id: 'table-orders',
      component_type: 'table',
      label: 'Orders Table',
      config: { density: 'compact' },
      order: 1,
      parent: 21,
      children_count: 0,
      binding_count: 1,
      created_at: '2026-07-01T00:00:00Z',
      updated_at: '2026-07-01T00:00:00Z',
    },
  ],
};

const settingsPage: UIPage = {
  ...pageSummaries[1],
  metadata: {},
  components: [],
};

describe('UIBuilderPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getPages).mockResolvedValue(pageSummaries);
    vi.mocked(getPage).mockImplementation(async (pageId) => (pageId === 12 ? settingsPage : dashboardPage));
    vi.mocked(createPage).mockResolvedValue({ ...settingsPage, id: 13, name: 'Reports', slug: 'reports' });
    vi.mocked(createPageComponent).mockResolvedValue({ ...dashboardPage.components[0], id: 23, component_type: 'card' });
    vi.mocked(deletePage).mockResolvedValue();
    vi.mocked(deletePageComponent).mockResolvedValue();
    vi.mocked(updatePage).mockResolvedValue({ ...dashboardPage, name: 'Executive Dashboard' });
    vi.mocked(updatePageComponent).mockResolvedValue({ ...dashboardPage.components[0], label: 'Hero Layout' });
  });

  it('shows a project-required state without calling the page API', () => {
    render(<UIBuilderPage project={null} />);

    expect(screen.getByText('Select a project before opening the UI Builder.')).toBeInTheDocument();
    expect(getPages).not.toHaveBeenCalled();
  });

  it('loads pages, selects the first page, and renders the component tree and page settings', async () => {
    render(<UIBuilderPage project={currentProject} />);

    expect(await screen.findByRole('heading', { name: 'UI Builder' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Settings/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Dashboard component tree')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Root Layout/i })).toBeInTheDocument();
    expect(screen.getByText('Page Settings')).toBeInTheDocument();
    expect(getPages).toHaveBeenCalledWith({ project: 7 });
    expect(getPage).toHaveBeenCalledWith(11);
  });

  it('shows an empty page list state when the project has no UI pages', async () => {
    vi.mocked(getPages).mockResolvedValue([]);

    render(<UIBuilderPage project={currentProject} />);

    expect(await screen.findByText('No pages yet')).toBeInTheDocument();
    expect(screen.getByText('Click "+ New Page" to start building your project\'s UI.')).toBeInTheDocument();
    expect(screen.getByText('Select or create a page to see its component tree.')).toBeInTheDocument();
    expect(screen.getByText('Select a page to see its settings.')).toBeInTheDocument();
  });

  it('shows page loading errors and retries the page list request', async () => {
    vi.mocked(getPages).mockRejectedValueOnce(new Error('Backend unavailable'));

    render(<UIBuilderPage project={currentProject} />);

    expect(await screen.findByText('Unable to load pages from the backend.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(getPages).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('button', { name: /Dashboard/i })).toBeInTheDocument();
  });

  it('keeps the shell usable when selected page detail fails to load', async () => {
    vi.mocked(getPage).mockRejectedValueOnce(new Error('Page unavailable'));

    render(<UIBuilderPage project={currentProject} />);

    expect(await screen.findByText('Unable to load this page.')).toBeInTheDocument();
    expect(screen.getByText('Select or create a page to see its component tree.')).toBeInTheDocument();
  });

  it('selects another page and clears component details', async () => {
    render(<UIBuilderPage project={currentProject} />);

    await screen.findByRole('button', { name: /Dashboard/i });
    fireEvent.click(screen.getByRole('button', { name: /Root Layout/i }));
    expect(screen.getByText('Component Settings')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Settings/i }));

    await waitFor(() => expect(getPage).toHaveBeenCalledWith(12));
    expect(await screen.findByLabelText('Settings component tree')).toBeInTheDocument();
    expect(screen.getByText('No components on this page yet.')).toBeInTheDocument();
    expect(screen.getByText('Page Settings')).toBeInTheDocument();
  });

  it('shows the generated data source editor only for table and form components', async () => {
    render(<UIBuilderPage project={currentProject} />);

    await screen.findByRole('button', { name: /Root Layout/i });
    fireEvent.click(screen.getByRole('button', { name: /Root Layout/i }));
    expect(screen.getByText('Component Settings')).toBeInTheDocument();
    expect(screen.queryByText('Bindings for component 21')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Orders Table/i }));

    expect(await screen.findByText('Bindings for component 22')).toBeInTheDocument();
  });

  it('creates a page and reloads the preferred created page', async () => {
    render(<UIBuilderPage project={currentProject} />);

    await screen.findByRole('button', { name: /Dashboard/i });
    fireEvent.click(screen.getByRole('button', { name: '+ New Page' }));
    const dialog = screen.getByRole('dialog', { name: 'New Page' });
    fireEvent.change(within(dialog).getByPlaceholderText('Customer Dashboard'), { target: { value: 'Reports' } });
    fireEvent.change(within(dialog).getByPlaceholderText('Optional description'), { target: { value: 'Executive reporting.' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create Page' }));

    await waitFor(() => expect(createPage).toHaveBeenCalledWith({
      project: 7,
      name: 'Reports',
      slug: 'reports',
      description: 'Executive reporting.',
      status: 'draft',
    }));
    await waitFor(() => expect(getPages).toHaveBeenCalledTimes(2));
  });

  it('adds root and child components with the selected type', async () => {
    render(<UIBuilderPage project={currentProject} />);

    await screen.findByRole('button', { name: /Root Layout/i });
    fireEvent.change(screen.getByDisplayValue('Container'), { target: { value: 'card' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add Component' }));

    await waitFor(() => expect(createPageComponent).toHaveBeenCalledWith(11, expect.objectContaining({
      component_type: 'card',
      label: '',
      parent: null,
    })));

    fireEvent.click(screen.getByRole('button', { name: /Root Layout/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Add as Child' }));

    await waitFor(() => expect(createPageComponent).toHaveBeenCalledWith(11, expect.objectContaining({
      component_type: 'card',
      parent: 21,
    })));
  });

  it('saves component settings and validates config JSON', async () => {
    render(<UIBuilderPage project={currentProject} />);

    await screen.findByRole('button', { name: /Root Layout/i });
    fireEvent.click(screen.getByRole('button', { name: /Root Layout/i }));
    fireEvent.change(screen.getByLabelText('Config (JSON)'), { target: { value: '{invalid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Component' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Config must be valid JSON.');

    fireEvent.change(screen.getByPlaceholderText('Display label'), { target: { value: 'Hero Layout' } });
    fireEvent.change(screen.getByLabelText('Config (JSON)'), { target: { value: '{"columns":3}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Component' }));

    await waitFor(() => expect(updatePageComponent).toHaveBeenCalledWith(11, 21, {
      label: 'Hero Layout',
      order: 0,
      parent: null,
      config: { columns: 3 },
    }));
  });

  it('cancels component deletion from the confirmation dialog', async () => {
    render(<UIBuilderPage project={currentProject} />);

    await screen.findByRole('button', { name: /Root Layout/i });
    fireEvent.click(screen.getByRole('button', { name: /Root Layout/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Component' }));

    const dialog = screen.getByRole('dialog', { name: 'Delete Root Layout?' });
    expect(dialog).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog', { name: 'Delete Root Layout?' })).not.toBeInTheDocument();
    expect(deletePageComponent).not.toHaveBeenCalled();
  });

  it('deletes the selected component and reloads the current page tree', async () => {
    vi.mocked(getPage)
      .mockResolvedValueOnce(dashboardPage)
      .mockResolvedValueOnce({ ...dashboardPage, component_count: 0, components: [] });

    render(<UIBuilderPage project={currentProject} />);

    await screen.findByRole('button', { name: /Root Layout/i });
    fireEvent.click(screen.getByRole('button', { name: /Root Layout/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Component' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Root Layout?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete Component' }));

    await waitFor(() => expect(deletePageComponent).toHaveBeenCalledWith(11, 21));
    await waitFor(() => expect(getPages).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('No components on this page yet.')).toBeInTheDocument();
    expect(screen.getByText('Page Settings')).toBeInTheDocument();
    expect(screen.getByText('Component deleted.')).toBeInTheDocument();
  });

  it('keeps the current component visible when component deletion fails', async () => {
    vi.mocked(deletePageComponent).mockRejectedValueOnce(new Error('Delete failed'));

    render(<UIBuilderPage project={currentProject} />);

    await screen.findByRole('button', { name: /Root Layout/i });
    fireEvent.click(screen.getByRole('button', { name: /Root Layout/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Component' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Root Layout?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete Component' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Unable to delete this component. Please try again.');
    expect(screen.getByText('Component Settings')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Delete Root Layout?' })).toBeInTheDocument();
  });

  it('saves page settings and validates required page names', async () => {
    render(<UIBuilderPage project={currentProject} />);

    await screen.findByText('Page Settings');
    fireEvent.change(screen.getByDisplayValue('Dashboard'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Page' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a page name.');

    fireEvent.change(screen.getByDisplayValue(''), { target: { value: 'Executive Dashboard' } });
    fireEvent.change(screen.getByDisplayValue('Project dashboard.'), { target: { value: 'Updated summary.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Page' }));

    await waitFor(() => expect(updatePage).toHaveBeenCalledWith(11, {
      name: 'Executive Dashboard',
      description: 'Updated summary.',
      status: 'draft',
    }));
  });

  it('cancels page deletion from the confirmation dialog', async () => {
    render(<UIBuilderPage project={currentProject} />);

    await screen.findByText('Page Settings');
    fireEvent.click(screen.getByRole('button', { name: 'Delete Page' }));

    const dialog = screen.getByRole('dialog', { name: 'Delete Dashboard?' });
    expect(dialog).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog', { name: 'Delete Dashboard?' })).not.toBeInTheDocument();
    expect(deletePage).not.toHaveBeenCalled();
  });

  it('deletes the selected page and selects the next remaining page', async () => {
    vi.mocked(getPages)
      .mockResolvedValueOnce(pageSummaries)
      .mockResolvedValueOnce([pageSummaries[1]]);

    render(<UIBuilderPage project={currentProject} />);

    await screen.findByText('Page Settings');
    fireEvent.click(screen.getByRole('button', { name: 'Delete Page' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Dashboard?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete Page' }));

    await waitFor(() => expect(deletePage).toHaveBeenCalledWith(11));
    await waitFor(() => expect(getPages).toHaveBeenCalledTimes(2));
    expect(await screen.findByLabelText('Settings component tree')).toBeInTheDocument();
    expect(screen.getByText('Page deleted.')).toBeInTheDocument();
    expect(getPage).toHaveBeenCalledWith(12);
  });

  it('keeps the current page visible when page deletion fails', async () => {
    vi.mocked(deletePage).mockRejectedValueOnce(new Error('Delete failed'));

    render(<UIBuilderPage project={currentProject} />);

    await screen.findByText('Page Settings');
    fireEvent.click(screen.getByRole('button', { name: 'Delete Page' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Dashboard?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete Page' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Unable to delete this page. Please try again.');
    expect(screen.getByLabelText('Dashboard component tree')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Delete Dashboard?' })).toBeInTheDocument();
  });

  it('renders reviewer mode without mutation controls', async () => {
    render(<UIBuilderPage project={currentProject} isReviewer />);

    await screen.findByRole('button', { name: /Dashboard/i });
    expect(screen.queryByRole('button', { name: '+ New Page' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Component' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save Page' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Page' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Root Layout/i }));
    expect(screen.queryByRole('button', { name: 'Save Component' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Component' })).not.toBeInTheDocument();
    expect(createPage).not.toHaveBeenCalled();
    expect(createPageComponent).not.toHaveBeenCalled();
    expect(deletePage).not.toHaveBeenCalled();
    expect(deletePageComponent).not.toHaveBeenCalled();
    expect(updatePage).not.toHaveBeenCalled();
    expect(updatePageComponent).not.toHaveBeenCalled();
  });
});
