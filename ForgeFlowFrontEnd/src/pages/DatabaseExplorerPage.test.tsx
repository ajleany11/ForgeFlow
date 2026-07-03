import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDatabaseErd, type DatabaseErdData } from '../api/databaseErdApi';
import { DatabaseExplorerPage } from './DatabaseExplorerPage';

const updateNodeInternalsMock = vi.hoisted(() => vi.fn());

vi.mock('../api/databaseErdApi', () => ({
  getDatabaseErd: vi.fn(),
}));

vi.mock('@xyflow/react', () => ({
  Background: () => <div data-testid="react-flow-background" />,
  BackgroundVariant: { Dots: 'dots' },
  ConnectionLineType: { SmoothStep: 'smoothstep' },
  Controls: () => <div data-testid="react-flow-controls" />,
  Handle: ({ id, type }: { id?: string; type: string }) => <span data-handle-id={id} data-handle-type={type} />,
  MarkerType: { ArrowClosed: 'arrowclosed' },
  MiniMap: () => <div data-testid="react-flow-minimap" />,
  Position: { Left: 'left', Right: 'right' },
  ReactFlow: ({ children, edges, nodes, nodeTypes, onNodeClick }: {
    children: React.ReactNode;
    edges: Array<{ id: string; label?: string; animated?: boolean }>;
    nodes: Array<{ id: string; type?: string; data: unknown }>;
    nodeTypes: Record<string, React.ComponentType<{ data: unknown; selected?: boolean; isConnectable?: boolean }>>;
    onNodeClick?: (event: React.MouseEvent, node: { id: string; type?: string; data: unknown }) => void;
  }) => (
    <div data-testid="mock-react-flow">
      {nodes.map((node) => {
        const NodeComponent = nodeTypes[node.type || 'default'];
        return NodeComponent ? (
          <button
            aria-label={`Inspect ${(node.data as { name?: string }).name || node.id}`}
            key={node.id}
            type="button"
            onClick={(event) => onNodeClick?.(event, node)}
          >
            <NodeComponent data={node.data} selected={false} isConnectable={false} />
          </button>
        ) : null;
      })}
      {edges.map((edge) => <span data-animated={edge.animated ? 'true' : 'false'} key={edge.id}>{edge.label}</span>)}
      {children}
    </div>
  ),
  useReactFlow: () => ({
    fitView: vi.fn(),
    getNodes: () => [],
    getEdges: () => [],
    setNodes: vi.fn(),
    setEdges: vi.fn(),
    addNodes: vi.fn(),
    addEdges: vi.fn(),
    updateNode: vi.fn(),
    updateEdge: vi.fn(),
    deleteElements: vi.fn(),
  }),
  useNodesState: () => [[], vi.fn()],
  useEdgesState: () => [[], vi.fn()],
  useOnViewportChange: vi.fn(),
  ReactFlowProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useStore: vi.fn(),
  useUpdateNodeInternals: () => updateNodeInternalsMock,
}));

const currentProject = {
  id: 7,
  name: 'Demo Project',
  slug: 'demo-project',
};

const buildErdData = (overrides: Partial<DatabaseErdData> = {}): DatabaseErdData => ({
  project: { id: 7, name: 'Demo Project', slug: 'demo-project' },
  nodes: [
    {
      id: 'model-1',
      type: 'modelNode',
      position: { x: 0, y: 0 },
      data: {
        model_id: 1,
        name: 'Customer',
        app_label: 'crm',
        description: 'Customer records.',
        field_count: 2,
        fields: [
          {
            id: 1,
            name: 'id',
            field_type: 'int',
            field_type_display: 'IntegerField',
            required: true,
            unique: true,
            default: '',
            help_text: '',
            order: 0,
          },
          {
            id: 2,
            name: 'email',
            field_type: 'email',
            field_type_display: 'EmailField',
            required: true,
            unique: true,
            default: '',
            help_text: '',
            order: 1,
          },
        ],
      },
    },
    {
      id: 'model-2',
      type: 'modelNode',
      position: { x: 320, y: 0 },
      data: {
        model_id: 2,
        name: 'Order',
        app_label: 'commerce',
        description: '',
        field_count: 1,
        fields: [
          {
            id: 3,
            name: 'customer',
            field_type: 'int',
            field_type_display: 'IntegerField',
            required: true,
            unique: false,
            default: '',
            help_text: '',
            order: 0,
          },
        ],
      },
    },
  ],
  edges: [
    {
      id: 'rel-1',
      source: 'model-2',
      target: 'model-1',
      type: 'smoothstep',
      animated: false,
      label: 'ForeignKey',
      data: {
        relationship_id: 1,
        relationship_type: 'fk',
        relationship_type_display: 'ForeignKey',
        field_name: 'customer',
        required: true,
      },
    },
    {
      id: 'rel-2',
      source: 'model-2',
      target: 'model-1',
      type: 'smoothstep',
      animated: true,
      label: 'ManyToManyField',
      data: {
        relationship_id: 2,
        relationship_type: 'mtm',
        relationship_type_display: 'ManyToManyField',
        field_name: 'followers',
        required: false,
      },
    },
  ],
  metadata: {
    model_count: 2,
    relationship_count: 2,
    canvas_positions_applied: false,
  },
  ...overrides,
});

describe('DatabaseExplorerPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDatabaseErd).mockResolvedValue(buildErdData());
  });

  it('renders ERD model cards, fields, primary key indicator, and relationships', async () => {
    render(<DatabaseExplorerPage project={currentProject} />);

    expect(await screen.findByRole('heading', { name: 'Database Explorer' })).toBeInTheDocument();
    expect(await screen.findByText('Customer')).toBeInTheDocument();
    expect(screen.getByText('Order')).toBeInTheDocument();
    expect(screen.getByText('Customer records.')).toBeInTheDocument();
    expect(screen.getByText('EmailField')).toBeInTheDocument();
    expect(screen.getByText('ForeignKey')).toBeInTheDocument();
    expect(screen.getByText('ManyToManyField')).toBeInTheDocument();
    expect(screen.getByTestId('react-flow-background')).toBeInTheDocument();
    expect(screen.getByTestId('react-flow-controls')).toBeInTheDocument();
    expect(screen.getByTestId('react-flow-minimap')).toBeInTheDocument();
    expect(screen.getByText('Primary key')).toBeInTheDocument();
    expect(screen.getByText('Required')).toBeInTheDocument();
    expect(screen.getByText('Unique')).toBeInTheDocument();
    expect(document.querySelector('[data-handle-id="source:customer"]')).toBeInTheDocument();
    expect(document.querySelector('[data-handle-id="target:id"]')).toBeInTheDocument();

    const customerCard = screen.getByText('Customer').closest('article');
    expect(customerCard).not.toBeNull();
    expect(within(customerCard as HTMLElement).getByText('PK')).toBeInTheDocument();
    expect(within(customerCard as HTMLElement).getByText('id')).toBeInTheDocument();
  });

  it('opens the detail panel with the selected model details', async () => {
    render(<DatabaseExplorerPage project={currentProject} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Inspect Customer' }));

    const panel = screen.getByLabelText('Customer details');
    expect(within(panel).getByRole('heading', { name: 'Customer' })).toBeInTheDocument();
    expect(within(panel).getByText('Customer records.')).toBeInTheDocument();
    expect(within(panel).getByText('EmailField')).toBeInTheDocument();
    expect(within(panel).getByText('PK')).toBeInTheDocument();
    expect(within(panel).getAllByText('Unique')).toHaveLength(2);
    expect(within(panel).getByText('No outgoing relationships.')).toBeInTheDocument();
    expect(within(panel).getAllByText('commerce.Order')).toHaveLength(2);
    expect(within(panel).getAllByText('ForeignKey')[0]).toBeInTheDocument();
  });

  it('updates the detail panel when selecting a different model', async () => {
    render(<DatabaseExplorerPage project={currentProject} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Inspect Customer' }));
    expect(screen.getByLabelText('Customer details')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Inspect Order' }));

    const panel = screen.getByLabelText('Order details');
    expect(within(panel).getByRole('heading', { name: 'Order' })).toBeInTheDocument();
    expect(within(panel).getAllByText('crm.Customer')).toHaveLength(2);
    expect(within(panel).getByText('Field: customer')).toBeInTheDocument();
    expect(within(panel).getByText('Required relationship')).toBeInTheDocument();
  });

  it('closes the detail panel back to the empty state', async () => {
    render(<DatabaseExplorerPage project={currentProject} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Inspect Customer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close model details' }));

    expect(screen.queryByLabelText('Customer details')).not.toBeInTheDocument();
    expect(screen.getByText('Select a table')).toBeInTheDocument();
  });

  it('renders the no-selection detail state before a table is selected', async () => {
    render(<DatabaseExplorerPage project={currentProject} />);

    await screen.findByText('Customer');

    expect(screen.getByLabelText('Model details')).toBeInTheDocument();
    expect(screen.getByText('Select a table')).toBeInTheDocument();
  });

  it('shows an empty state when the ERD has no models', async () => {
    vi.mocked(getDatabaseErd).mockResolvedValueOnce(buildErdData({
      nodes: [],
      edges: [],
      metadata: {
        model_count: 0,
        relationship_count: 0,
        canvas_positions_applied: false,
      },
    }));

    render(<DatabaseExplorerPage project={currentProject} />);

    expect(await screen.findByText('No database models yet')).toBeInTheDocument();
    expect(screen.getByText(/Create models and relationships/)).toBeInTheDocument();
  });

  it('shows a project-required state without calling the API', () => {
    render(<DatabaseExplorerPage project={null} />);

    expect(screen.getByText('Select a project before opening the Database Explorer.')).toBeInTheDocument();
    expect(getDatabaseErd).not.toHaveBeenCalled();
  });

  it('refreshes the ERD endpoint from the toolbar', async () => {
    render(<DatabaseExplorerPage project={currentProject} />);

    await waitFor(() => expect(getDatabaseErd).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh ERD' }));

    await waitFor(() => expect(getDatabaseErd).toHaveBeenCalledTimes(2));
    expect(getDatabaseErd).toHaveBeenCalledWith(7);
  });

  it('clears selected model details after refresh', async () => {
    render(<DatabaseExplorerPage project={currentProject} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Inspect Customer' }));
    expect(screen.getByLabelText('Customer details')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh ERD' }));

    await waitFor(() => expect(getDatabaseErd).toHaveBeenCalledTimes(2));
    expect(screen.queryByLabelText('Customer details')).not.toBeInTheDocument();
    expect(screen.getByText('Select a table')).toBeInTheDocument();
  });

  it('remeasures dynamic field handles when ERD data refreshes', async () => {
    const refreshedData = buildErdData();
    refreshedData.nodes = refreshedData.nodes.map((node) => node.id === 'model-2' ? {
      ...node,
      data: {
        ...node.data,
        fields: [...node.data.fields, {
          id: 4,
          name: 'status',
          field_type: 'char',
          field_type_display: 'CharField',
          required: false,
          unique: false,
          default: '',
          help_text: '',
          order: 1,
        }],
        field_count: node.data.field_count + 1,
      },
    } : node);
    vi.mocked(getDatabaseErd)
      .mockResolvedValueOnce(buildErdData())
      .mockResolvedValueOnce(refreshedData);

    render(<DatabaseExplorerPage project={currentProject} />);
    await screen.findByText('Customer');
    const initialCalls = updateNodeInternalsMock.mock.calls.length;

    fireEvent.click(screen.getByRole('button', { name: 'Refresh ERD' }));

    await waitFor(() => expect(getDatabaseErd).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(updateNodeInternalsMock.mock.calls.length).toBeGreaterThan(initialCalls));
  });

  it('shows backend errors and retries loading', async () => {
    vi.mocked(getDatabaseErd)
      .mockRejectedValueOnce(new Error('Backend unavailable'))
      .mockResolvedValueOnce(buildErdData());

    render(<DatabaseExplorerPage project={currentProject} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load the database ERD from the backend.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(getDatabaseErd).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Customer')).toBeInTheDocument();
  });
});
