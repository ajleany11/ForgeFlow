import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CanvasState } from '../api/architectureApi';
import {
  createArchitectureCanvas,
  getArchitectureCanvas,
  getArchitectureCanvases,
  updateArchitectureCanvas,
} from '../api/architectureApi';
import { ArchitectureDesignerPage } from './ArchitectureDesignerPage';

const fitViewMock = vi.hoisted(() => vi.fn().mockResolvedValue(true));

vi.mock('../api/architectureApi', () => ({
  createArchitectureCanvas: vi.fn(),
  getArchitectureCanvas: vi.fn(),
  getArchitectureCanvases: vi.fn(),
  updateArchitectureCanvas: vi.fn(),
}));

vi.mock('@xyflow/react', () => ({
  applyNodeChanges: (changes: Array<{ id: string; type: string; position?: { x: number; y: number } }>, nodes: Array<{ id: string; position: { x: number; y: number } }>) => (
    nodes.map((node) => {
      const change = changes.find((item) => item.id === node.id && item.type === 'position');
      return change?.position ? { ...node, position: change.position } : node;
    })
  ),
  Background: () => <div data-testid="react-flow-background" />,
  BackgroundVariant: { Dots: 'dots' },
  ConnectionLineType: { SmoothStep: 'smoothstep' },
  Controls: () => <div data-testid="react-flow-controls" />,
  Handle: () => <span data-testid="react-flow-handle" />,
  MarkerType: { ArrowClosed: 'arrowclosed' },
  MiniMap: () => <div data-testid="react-flow-minimap" />,
  Position: { Left: 'left', Right: 'right' },
  ReactFlowProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useUpdateNodeInternals: () => vi.fn(),
  ReactFlow: ({
    children,
    edges,
    nodes,
    nodeTypes,
    onConnect,
    onInit,
    onMoveEnd,
    onNodeClick,
    onNodeDoubleClick,
    onNodeDragStop,
    onNodesChange,
  }: {
    children: React.ReactNode;
    edges: Array<{ id: string }>;
    nodes: Array<{ id: string; type: string; data: { title: string }; position: { x: number; y: number } }>;
    nodeTypes: Record<string, React.ComponentType<Record<string, unknown>>>;
    onConnect?: (connection: { source: string; target: string }) => void;
    onInit?: (instance: unknown) => void;
    onMoveEnd?: (event: null, viewport: { x: number; y: number; zoom: number }) => void;
    onNodeClick?: (event: React.MouseEvent, node: unknown) => void;
    onNodeDoubleClick?: (event: React.MouseEvent, node: unknown) => void;
    onNodeDragStop?: (event: React.MouseEvent, node: unknown) => void;
    onNodesChange?: (changes: unknown[]) => void;
  }) => {
    onInit?.({
      fitView: fitViewMock,
      getViewport: () => ({ x: 12, y: 18, zoom: 0.9 }),
      screenToFlowPosition: (position: unknown) => position,
    });
    return (
      <div data-testid="mock-react-flow" data-edge-count={edges.length}>
        {nodes.map((node) => {
          const NodeComponent = nodeTypes[node.type];
          return (
            <button
              aria-label={`Select ${node.data.title}`}
              data-position={`${node.position.x},${node.position.y}`}
              key={node.id}
              type="button"
              onClick={(event) => onNodeClick?.(event, node)}
              onDoubleClick={(event) => onNodeDoubleClick?.(event, node)}
            >
              <NodeComponent data={node.data} selected={false} isConnectable />
            </button>
          );
        })}
        <button type="button" onClick={() => onConnect?.({ source: nodes[0].id, target: nodes[1].id })}>Mock Connect</button>
        <button type="button" onClick={(event) => {
          const moved = { ...nodes[0], position: { x: 440, y: 220 } };
          onNodesChange?.([{ id: nodes[0].id, type: 'position', position: moved.position }]);
          onNodeDragStop?.(event, moved);
        }}>Mock Drag</button>
        <button type="button" onClick={(event) => {
          const moved = { ...nodes[0], position: { x: 620, y: 280 } };
          onNodesChange?.([{ id: nodes[0].id, type: 'position', position: moved.position }]);
          onNodeDragStop?.(event, moved);
        }}>Mock Drag Again</button>
        <button type="button" onClick={() => onMoveEnd?.(null, { x: 30, y: 40, zoom: 1.2 })}>Mock Move</button>
        {children}
      </div>
    );
  },
}));

const currentProject = { id: 7, name: 'Demo Project', slug: 'demo-project' };
const canvas: CanvasState = {
  id: 12,
  project: 7,
  project_name: 'Demo Project',
  project_slug: 'demo-project',
  name: 'Application Architecture',
  canvas_type: 'architecture',
  nodes: [
    { id: 'api', type: 'architectureNode', position: { x: 40, y: 50 }, data: { title: 'API Gateway', nodeType: 'api', description: 'Routes requests.' } },
    { id: 'service', type: 'architectureNode', position: { x: 320, y: 50 }, data: { title: 'Order Service', nodeType: 'service', description: 'Owns orders.' } },
  ],
  edges: [],
  viewport: { x: 4, y: 8, zoom: 1 },
  node_count: 2,
  edge_count: 0,
  created_at: '2026-07-01T00:00:00Z',
  updated_at: '2026-07-01T00:00:00Z',
};

describe('ArchitectureDesignerPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getArchitectureCanvases).mockResolvedValue([canvas]);
    vi.mocked(getArchitectureCanvas).mockResolvedValue(canvas);
    vi.mocked(createArchitectureCanvas).mockResolvedValue(canvas);
    vi.mocked(updateArchitectureCanvas).mockImplementation(async (_id, payload) => ({ ...canvas, ...payload }));
  });

  it('shows a project-required state without calling the canvas API', () => {
    render(<ArchitectureDesignerPage project={null} />);

    expect(screen.getByText('Select a project before opening the Architecture Designer.')).toBeInTheDocument();
    expect(getArchitectureCanvases).not.toHaveBeenCalled();
    expect(getArchitectureCanvas).not.toHaveBeenCalled();
    expect(createArchitectureCanvas).not.toHaveBeenCalled();
  });

  it('creates an empty architecture canvas when the project has no canvas yet', async () => {
    vi.mocked(getArchitectureCanvases).mockResolvedValue([]);
    vi.mocked(createArchitectureCanvas).mockResolvedValue({ ...canvas, nodes: [], edges: [], node_count: 0, edge_count: 0 });

    render(<ArchitectureDesignerPage project={currentProject} />);

    await waitFor(() => expect(createArchitectureCanvas).toHaveBeenCalledWith({
      project: 7,
      name: 'Application Architecture',
      canvas_type: 'architecture',
      nodes: [],
      edges: [],
      viewport: { x: 0, y: 0, zoom: 1 },
    }));
  });

  it('shows load errors and retries the canvas request', async () => {
    vi.mocked(getArchitectureCanvases)
      .mockRejectedValueOnce(new Error('Backend unavailable'))
      .mockResolvedValueOnce([canvas]);

    render(<ArchitectureDesignerPage project={currentProject} />);

    expect(await screen.findByText('Unable to load the architecture canvas from the backend.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(getArchitectureCanvases).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('API Gateway')).toBeInTheDocument();
  });

  it('loads architecture nodes into the shared React Flow canvas', async () => {
    render(<ArchitectureDesignerPage project={currentProject} />);
    expect(await screen.findByText('API Gateway')).toBeInTheDocument();
    expect(screen.getByText('Order Service')).toBeInTheDocument();
    expect(screen.getByTestId('react-flow-controls')).toBeInTheDocument();
    expect(getArchitectureCanvases).toHaveBeenCalledWith(7);
  });

  it('adds, edits, and deletes architecture nodes through the details panel', async () => {
    render(<ArchitectureDesignerPage project={currentProject} />);

    await screen.findByText('API Gateway');
    fireEvent.click(screen.getByRole('button', { name: /Add Node/ }));
    fireEvent.change(screen.getByPlaceholderText('Customer API'), { target: { value: 'Worker Queue' } });
    fireEvent.change(screen.getByPlaceholderText('What this component owns or depends on'), { target: { value: 'Processes jobs.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Node' }));

    await waitFor(() => expect(updateArchitectureCanvas).toHaveBeenCalledWith(12, expect.objectContaining({
      nodes: expect.arrayContaining([expect.objectContaining({
        data: expect.objectContaining({ title: 'Worker Queue', description: 'Processes jobs.' }),
      })]),
    })));

    fireEvent.click(screen.getByRole('button', { name: 'Select API Gateway' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByDisplayValue('API Gateway'), { target: { value: 'Edge API' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Node' }));

    await waitFor(() => expect(updateArchitectureCanvas).toHaveBeenCalledWith(12, expect.objectContaining({
      nodes: expect.arrayContaining([expect.objectContaining({
        id: 'api',
        data: expect.objectContaining({ title: 'Edge API' }),
      })]),
    })));

    fireEvent.click(screen.getByRole('button', { name: 'Select Edge API' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(updateArchitectureCanvas).toHaveBeenCalledWith(12, expect.objectContaining({
      nodes: expect.not.arrayContaining([expect.objectContaining({ id: 'api' })]),
    })));
  });

  it('persists handle connections with the existing payload shape', async () => {
    render(<ArchitectureDesignerPage project={currentProject} />);
    await screen.findByText('API Gateway');
    fireEvent.click(screen.getByRole('button', { name: 'Mock Connect' }));
    await waitFor(() => expect(updateArchitectureCanvas).toHaveBeenCalledWith(12, expect.objectContaining({
      edges: [expect.objectContaining({ source: 'api', target: 'service', type: 'architecture' })],
    })));
  });

  it('persists node drag and viewport changes', async () => {
    render(<ArchitectureDesignerPage project={currentProject} />);
    await screen.findByText('API Gateway');
    fireEvent.click(screen.getByRole('button', { name: 'Mock Drag' }));
    await waitFor(() => expect(updateArchitectureCanvas).toHaveBeenCalledWith(12, expect.objectContaining({
      nodes: expect.arrayContaining([expect.objectContaining({ id: 'api', position: { x: 440, y: 220 } })]),
    })));
    fireEvent.click(screen.getByRole('button', { name: 'Mock Move' }));
    await waitFor(() => expect(updateArchitectureCanvas).toHaveBeenCalledWith(12, expect.objectContaining({
      viewport: { x: 30, y: 40, zoom: 1.2 },
    })));
  });

  it('auto-arranges nodes and saves the fitted viewport', async () => {
    render(<ArchitectureDesignerPage project={currentProject} />);
    await screen.findByText('API Gateway');
    fireEvent.click(screen.getByRole('button', { name: /Auto Arrange/ }));
    await waitFor(() => expect(fitViewMock).toHaveBeenCalled());
    await waitFor(() => expect(updateArchitectureCanvas).toHaveBeenCalledWith(12, expect.objectContaining({
      viewport: { x: 12, y: 18, zoom: 0.9 },
    })));
  });

  it('does not snap a live drag backward when an older save resolves late', async () => {
    let resolveFirstSave: ((value: CanvasState) => void) | undefined;
    vi.mocked(updateArchitectureCanvas)
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirstSave = resolve; }))
      .mockResolvedValue(canvas);

    render(<ArchitectureDesignerPage project={currentProject} />);
    const apiNode = await screen.findByRole('button', { name: 'Select API Gateway' });
    fireEvent.click(screen.getByRole('button', { name: 'Mock Drag' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mock Drag Again' }));

    await waitFor(() => expect(apiNode).toHaveAttribute('data-position', '620,280'));
    resolveFirstSave?.(canvas);
    await waitFor(() => expect(apiNode).toHaveAttribute('data-position', '620,280'));
  });

  it('blocks graph mutations for reviewers', async () => {
    render(<ArchitectureDesignerPage project={currentProject} isReviewer />);
    await screen.findByText('API Gateway');
    expect(screen.queryByRole('button', { name: /Auto Arrange/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mock Connect' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mock Drag' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mock Move' }));
    expect(updateArchitectureCanvas).not.toHaveBeenCalled();
  });
});
