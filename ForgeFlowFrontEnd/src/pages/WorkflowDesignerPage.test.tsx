import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bulkUpdateWorkflow,
  getWorkflow,
  getWorkflows,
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
  WorkflowNodePalette: () => <aside>Node palette</aside>,
}));
vi.mock('../components/Workflow/WorkflowPropertiesPanel', () => ({
  WorkflowPropertiesPanel: () => <aside>Workflow properties</aside>,
}));
vi.mock('../components/Workflow/WorkflowValidationPanel', () => ({
  WorkflowValidationPanel: () => <section>Workflow validation</section>,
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
    vi.mocked(getWorkflows).mockResolvedValue({
      page: '1',
      status: 'ok',
      description: '',
      count: 1,
      results: [workflow],
    });
    vi.mocked(getWorkflow).mockResolvedValue(workflow);
    vi.mocked(bulkUpdateWorkflow).mockResolvedValue(workflow);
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
