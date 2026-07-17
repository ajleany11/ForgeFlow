import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bulkUpdateWorkflow,
  createWorkflow,
  getWorkflow,
  getWorkflows,
  simulateWorkflow,
  updateWorkflow,
  validateWorkflow,
  type Workflow,
} from '../api/workflowApi';
import { WorkflowDesignerPage } from './WorkflowDesignerPage';

vi.mock('../api/workflowApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/workflowApi')>()),
  bulkUpdateWorkflow: vi.fn(),
  createWorkflow: vi.fn(),
  getWorkflow: vi.fn(),
  getWorkflows: vi.fn(),
  simulateWorkflow: vi.fn(),
  updateWorkflow: vi.fn(),
  validateWorkflow: vi.fn(),
}));

vi.mock('../components/Workflow/WorkflowNodePalette', () => ({
  WorkflowNodePalette: ({ onAddNode, disabled }: {
    onAddNode: (nodeType: 'start' | 'task') => void;
    disabled?: boolean;
  }) => (
    <aside>
      <span>Node palette</span>
      <button type="button" disabled={disabled} onClick={() => onAddNode('task')}>Add Task Node</button>
    </aside>
  ),
}));
vi.mock('../components/Workflow/WorkflowPropertiesPanel', () => ({
  WorkflowPropertiesPanel: ({ onUpdateWorkflow, readOnly }: {
    onUpdateWorkflow: (data: { name: string; description: string; status: 'active' }) => void;
    readOnly: boolean;
  }) => (
    <aside>
      <span>Workflow properties</span>
      {!readOnly && (
        <button type="button" onClick={() => onUpdateWorkflow({ name: 'Updated Workflow', description: 'Updated process', status: 'active' })}>
          Mock Save Settings
        </button>
      )}
    </aside>
  ),
}));
vi.mock('../components/Workflow/WorkflowValidationPanel', () => ({
  WorkflowValidationPanel: ({ isLoading, validationResult, simulationResult }: {
    isLoading: boolean;
    validationResult: { valid: boolean } | null;
    simulationResult: { steps_executed: number } | null;
  }) => (
    <section>
      <span>Workflow validation</span>
      {isLoading && <span>Validation loading</span>}
      {validationResult && <span>Validation valid: {String(validationResult.valid)}</span>}
      {simulationResult && <span>Simulation steps: {simulationResult.steps_executed}</span>}
    </section>
  ),
}));
vi.mock('../components/Workflow/WorkflowCanvas', () => ({
  WorkflowCanvas: ({ children, nodes, onNodeDragStop, onNodesChange }: {
    children: React.ReactNode;
    nodes: Array<{ id: string; position: { x: number; y: number }; data: unknown }>;
    onNodeDragStop?: (event: React.MouseEvent, node: unknown) => void;
    onNodesChange: (changes: unknown[]) => void;
  }) => (
    <div data-testid="workflow-canvas" data-position={`${nodes[0]?.position.x},${nodes[0]?.position.y}`}>
      <button type="button" onClick={(event) => {
        const moved = { ...nodes[0], position: { x: 300, y: 160 } };
        onNodesChange([{ id: moved.id, type: 'position', position: moved.position, dragging: true }]);
        onNodeDragStop?.(event, moved);
      }}>Mock Workflow Drag</button>
      <button type="button" onClick={(event) => {
        const moved = { ...nodes[0], position: { x: 520, y: 240 } };
        onNodesChange([{ id: moved.id, type: 'position', position: moved.position, dragging: true }]);
        onNodeDragStop?.(event, moved);
      }}>Mock Workflow Drag Again</button>
      {children}
    </div>
  ),
}));

const currentProject = { id: 7, name: 'Demo Project', slug: 'demo-project' };
const workflow: Workflow = {
  id: 4,
  project: 7,
  project_name: 'Demo Project',
  name: 'Main Workflow',
  description: 'Automation process flow',
  status: 'draft',
  status_display: 'Draft',
  node_count: 1,
  edge_count: 0,
  nodes: [{
    id: 10,
    workflow: 4,
    node_id: 'start-1',
    node_type: 'start',
    node_type_display: 'Start',
    label: 'Start',
    description: '',
    x: 80,
    y: 80,
    config: {},
    created_at: '2026-07-01T00:00:00Z',
    updated_at: '2026-07-01T00:00:00Z',
  }],
  edges: [],
  created_at: '2026-07-01T00:00:00Z',
  updated_at: '2026-07-01T00:00:00Z',
};

describe('WorkflowDesignerPage graph persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:workflow'),
      revokeObjectURL: vi.fn(),
    });
    vi.mocked(getWorkflows).mockResolvedValue({
      page: '1',
      status: 'ok',
      description: '',
      count: 1,
      results: [workflow],
    });
    vi.mocked(getWorkflow).mockResolvedValue(workflow);
    vi.mocked(createWorkflow).mockResolvedValue({ ...workflow, nodes: [], edges: [], node_count: 0, edge_count: 0 });
    vi.mocked(bulkUpdateWorkflow).mockResolvedValue(workflow);
    vi.mocked(updateWorkflow).mockResolvedValue({ ...workflow, name: 'Updated Workflow', status: 'active', status_display: 'Active' });
    vi.mocked(validateWorkflow).mockResolvedValue({
      valid: true,
      workflow_id: 4,
      workflow_name: 'Main Workflow',
      errors: [],
      warnings: [],
    });
    vi.mocked(simulateWorkflow).mockResolvedValue({
      workflow_id: 4,
      workflow_name: 'Main Workflow',
      start_node_id: 'start-1',
      simulation_path: [],
      steps_executed: 3,
      end_nodes_reached: [],
      completed: true,
      unvisited_nodes: [],
    });
  });

  it('shows a project-required state without calling workflow APIs', () => {
    render(<WorkflowDesignerPage project={null} />);

    expect(screen.getByText('Select a project before opening the Workflow Designer.')).toBeInTheDocument();
    expect(getWorkflows).not.toHaveBeenCalled();
    expect(getWorkflow).not.toHaveBeenCalled();
  });

  it('loads the first workflow and renders the designer panels', async () => {
    render(<WorkflowDesignerPage project={currentProject} />);

    expect(await screen.findByRole('heading', { name: 'Workflow Designer' })).toBeInTheDocument();
    expect(screen.getByText('Node palette')).toBeInTheDocument();
    expect(screen.getByText('Workflow validation')).toBeInTheDocument();
    expect(screen.getByText('Workflow properties')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('workflow-canvas')).toHaveAttribute('data-position', '80,80'));
    expect(getWorkflows).toHaveBeenCalledWith({ project: 7 });
    expect(getWorkflow).toHaveBeenCalledWith(4);
  });

  it('creates a default workflow when none exist', async () => {
    vi.mocked(getWorkflows).mockResolvedValue({ page: '1', status: 'ok', description: '', count: 0, results: [] });

    render(<WorkflowDesignerPage project={currentProject} />);

    expect(await screen.findByText('No workflow nodes yet')).toBeInTheDocument();
    expect(createWorkflow).toHaveBeenCalledWith({
      project: 7,
      name: 'Main Workflow',
      description: 'Automation process flow',
      status: 'draft',
      nodes: [],
      edges: [],
    });
  });

  it('shows load errors and retries workflow loading', async () => {
    vi.mocked(getWorkflows)
      .mockRejectedValueOnce(new Error('Backend unavailable'))
      .mockResolvedValueOnce({ page: '1', status: 'ok', description: '', count: 1, results: [workflow] });

    render(<WorkflowDesignerPage project={currentProject} />);

    expect(await screen.findByText('Unable to load the workflow from the backend.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(getWorkflows).toHaveBeenCalledTimes(2));
    expect(await screen.findByTestId('workflow-canvas')).toHaveAttribute('data-position', '80,80');
  });

  it('adds nodes, saves workflow settings, validates, simulates, and exports', async () => {
    const clickMock = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    render(<WorkflowDesignerPage project={currentProject} />);

    await waitFor(() => expect(screen.getByTestId('workflow-canvas')).toHaveAttribute('data-position', '80,80'));
    fireEvent.click(screen.getByRole('button', { name: 'Add Task Node' }));

    await waitFor(() => expect(bulkUpdateWorkflow).toHaveBeenCalledWith(4, expect.objectContaining({
      nodes: expect.arrayContaining([expect.objectContaining({ node_type: 'task', label: 'Task 2' })]),
    })));

    fireEvent.click(screen.getByRole('button', { name: 'Mock Save Settings' }));
    await waitFor(() => expect(updateWorkflow).toHaveBeenCalledWith(4, {
      name: 'Updated Workflow',
      description: 'Updated process',
      status: 'active',
    }));

    fireEvent.click(screen.getByRole('button', { name: 'Validate' }));
    await waitFor(() => expect(validateWorkflow).toHaveBeenCalledWith(4));
    expect(await screen.findByText('Workflow is valid!')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Simulate' }));
    await waitFor(() => expect(simulateWorkflow).toHaveBeenCalledWith(4));
    expect(await screen.findByText('Simulation completed: 3 steps.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(clickMock).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:workflow');

    clickMock.mockRestore();
  });

  it('blocks graph mutations until the workflow has loaded', async () => {
    let resolveWorkflows: (() => void) | undefined;
    vi.mocked(getWorkflows).mockImplementationOnce(() => new Promise((resolve) => {
      resolveWorkflows = () => resolve({
        page: '1',
        status: 'ok',
        description: '',
        count: 1,
        results: [workflow],
      });
    }));

    render(<WorkflowDesignerPage project={currentProject} />);

    const addNodeButton = screen.getByRole('button', { name: 'Add Task Node' });
    expect(addNodeButton).toBeDisabled();
    fireEvent.click(addNodeButton);
    expect(bulkUpdateWorkflow).not.toHaveBeenCalled();

    await waitFor(() => expect(getWorkflows).toHaveBeenCalledTimes(1));
    resolveWorkflows?.();
    await waitFor(() => expect(screen.getByTestId('workflow-canvas')).toHaveAttribute('data-position', '80,80'));
    expect(addNodeButton).toBeEnabled();

    fireEvent.click(addNodeButton);
    await waitFor(() => expect(bulkUpdateWorkflow).toHaveBeenCalledWith(4, expect.objectContaining({
      nodes: expect.arrayContaining([expect.objectContaining({ node_type: 'task', label: 'Task 2' })]),
    })));
  });

  it('blocks mutation controls for reviewers', async () => {
    render(<WorkflowDesignerPage project={currentProject} isReviewer />);

    await screen.findByTestId('workflow-canvas');
    expect(screen.getByText('You have read-only access to this workflow. Switch to an owner or developer to make changes.')).toBeInTheDocument();
    expect(screen.queryByText('Node palette')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save Workflow' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Auto Arrange' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mock Save Settings' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mock Workflow Drag' }));
    expect(bulkUpdateWorkflow).not.toHaveBeenCalled();
  });

  it('persists once from drag stop instead of saving inside node change state updates', async () => {
    render(<WorkflowDesignerPage project={currentProject} />);
    await waitFor(() => expect(screen.getByTestId('workflow-canvas')).toHaveAttribute('data-position', '80,80'));
    fireEvent.click(screen.getByRole('button', { name: 'Mock Workflow Drag' }));

    await waitFor(() => expect(bulkUpdateWorkflow).toHaveBeenCalledTimes(1));
    expect(bulkUpdateWorkflow).toHaveBeenCalledWith(4, expect.objectContaining({
      nodes: [expect.objectContaining({ node_id: 'start-1', x: 300, y: 160 })],
    }));
  });

  it('does not replace a newer position when an older save resolves late', async () => {
    let resolveFirstSave: ((value: Workflow) => void) | undefined;
    vi.mocked(bulkUpdateWorkflow)
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirstSave = resolve; }))
      .mockResolvedValue(workflow);

    render(<WorkflowDesignerPage project={currentProject} />);
    await waitFor(() => expect(screen.getByTestId('workflow-canvas')).toHaveAttribute('data-position', '80,80'));
    fireEvent.click(screen.getByRole('button', { name: 'Mock Workflow Drag' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mock Workflow Drag Again' }));

    await waitFor(() => expect(screen.getByTestId('workflow-canvas')).toHaveAttribute('data-position', '520,240'));
    resolveFirstSave?.(workflow);
    await waitFor(() => expect(screen.getByTestId('workflow-canvas')).toHaveAttribute('data-position', '520,240'));
  });
});
