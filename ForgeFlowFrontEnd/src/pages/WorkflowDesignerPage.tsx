// pages/WorkflowDesignerPage.tsx
import { useCallback, useEffect, useState } from 'react';
import {
  applyNodeChanges,
  applyEdgeChanges,
  type OnNodesChange,
  type OnEdgesChange,
  type OnConnect,
  type NodeMouseHandler,
  type EdgeMouseHandler,
} from '@xyflow/react';
import {
  bulkUpdateWorkflow,
  createWorkflow,
  getWorkflow,
  getWorkflows,
  updateWorkflow,
  generateNodeId,
  generateEdgeId,
  NODE_TYPE_LABELS,
  validateWorkflow,
  simulateWorkflow,
  type Workflow,
  type WorkflowNode,
  type WorkflowNodeType,
  type WorkflowStatus,
  type WorkflowValidationResult,
  type WorkflowSimulationResult,
  type BulkNodePayload,
  type BulkEdgePayload,
} from '../api/workflowApi';
import type { ProjectSummary } from '../api/dashboardApi';
import { WorkflowNodePalette } from '../components/Workflow/WorkflowNodePalette';
import { WorkflowPropertiesPanel } from '../components/Workflow/WorkflowPropertiesPanel';
import { WorkflowValidationPanel } from '../components/Workflow/WorkflowValidationPanel';
import { WorkflowCanvas } from '../components/Workflow/WorkflowCanvas';
import type { CanvasNode, CanvasEdge } from '../components/Workflow/workflowTypes';

type WorkflowDesignerPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
};

// Convert backend node to canvas node format
function toCanvasNode(node: WorkflowNode): CanvasNode {
  return {
    id: node.node_id,
    type: 'workflowNode',
    position: { x: node.x || 0, y: node.y || 0 },
    data: {
      title: node.label,
      nodeType: node.node_type,
      description: node.description || '',
      config: node.config || {},
      backendId: node.id,
    },
  };
}

// Convert canvas node to backend bulk format
function toBulkNode(node: CanvasNode): BulkNodePayload {
  return {
    node_id: node.id,
    node_type: node.data.nodeType,
    label: node.data.title,
    description: node.data.description || '',
    x: node.position.x,
    y: node.position.y,
    config: node.data.config || {},
  };
}

// Convert canvas edge to backend bulk format
function toBulkEdge(edge: CanvasEdge): BulkEdgePayload {
  return {
    source_node_id: edge.source,
    target_node_id: edge.target,
    label: typeof edge.label === 'string' ? edge.label : '',
    config: edge.data || {},
  };
}

const defaultNodePosition = (count: number) => ({
  x: 120 + (count % 4) * 220,
  y: 100 + Math.floor(count / 4) * 160,
});

export function WorkflowDesignerPage({ project, isReviewer = false }: WorkflowDesignerPageProps) {
  const projectId = project?.id;
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [edges, setEdges] = useState<CanvasEdge[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [validationResult, setValidationResult] = useState<WorkflowValidationResult | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [simulationResult, setSimulationResult] = useState<WorkflowSimulationResult | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  const selectedNode = nodes.find((n) => n.selected) || null;
  const selectedEdge = edges.find((e) => e.selected) || null;

  // Load workflow
  const loadWorkflow = useCallback(async () => {
    if (!projectId) {
      setNodes([]);
      setEdges([]);
      setWorkflow(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await getWorkflows({ project: projectId });
      const workflows = response.results || [];

      if (workflows.length === 0) {
        // Create a default workflow
        const newWorkflow = await createWorkflow({
          project: projectId,
          name: 'Main Workflow',
          description: 'Automation process flow',
          status: 'draft',
          nodes: [],
          edges: [],
        });
        setWorkflow(newWorkflow);
        setNodes([]);
        setEdges([]);
      } else {
        // Load the first workflow
        const fullWorkflow = await getWorkflow(workflows[0].id);
        setWorkflow(fullWorkflow);
        setNodes(fullWorkflow.nodes.map(toCanvasNode));
        setEdges(
          fullWorkflow.edges.map((edge) => ({
            id: `edge-${edge.id}`,
            source: edge.source_node_id,
            target: edge.target_node_id,
            label: edge.label || undefined,
            data: edge.config || {},
          }))
        );
      }
      setValidationResult(null);
      setSimulationResult(null);
    } catch {
      setError('Unable to load the workflow from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadWorkflow();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadWorkflow]);

  // Save workflow
  const saveWorkflow = useCallback(async (
    nextNodes: CanvasNode[],
    nextEdges: CanvasEdge[],
    successMessage?: string
  ) => {
    if (!workflow || !projectId) return;

    setIsSaving(true);
    setError(null);

    try {
      const bulkPayload = {
        name: workflow.name,
        description: workflow.description,
        status: workflow.status as WorkflowStatus,
        nodes: nextNodes.map(toBulkNode),
        edges: nextEdges.map(toBulkEdge),
      };

      const updated = await bulkUpdateWorkflow(workflow.id, bulkPayload);
      setWorkflow(updated);
      setNodes(updated.nodes.map(toCanvasNode));
      setEdges(
        updated.edges.map((edge) => ({
          id: `edge-${edge.id}`,
          source: edge.source_node_id,
          target: edge.target_node_id,
          label: edge.label || undefined,
          data: edge.config || {},
        }))
      );
      if (successMessage) {
        setNotice(successMessage);
        setTimeout(() => setNotice(null), 3000);
      }
    } catch {
      setError('Unable to save the workflow. Your latest changes were not persisted.');
    } finally {
      setIsSaving(false);
    }
  }, [workflow, projectId]);

  // Update workflow metadata (name/description/status)
  const updateWorkflowMeta = useCallback(async (data: { name?: string; description?: string; status?: WorkflowStatus }) => {
    if (!workflow) return;
    setIsSaving(true);
    setError(null);
    try {
      const updated = await updateWorkflow(workflow.id, data);
      setWorkflow(updated);
      setNotice('Workflow settings saved.');
      setTimeout(() => setNotice(null), 3000);
    } catch {
      setError('Unable to save workflow settings.');
    } finally {
      setIsSaving(false);
    }
  }, [workflow]);

  // Select / deselect helpers (selection lives on the node/edge `selected` flag)
  const selectNode = useCallback((nodeId: string) => {
    setNodes((nds) => nds.map((n) => ({ ...n, selected: n.id === nodeId })));
    setEdges((eds) => eds.map((e) => ({ ...e, selected: false })));
  }, []);

  const selectEdge = useCallback((edgeId: string) => {
    setEdges((eds) => eds.map((e) => ({ ...e, selected: e.id === edgeId })));
    setNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
  }, []);

  const clearSelection = useCallback(() => {
    setNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
    setEdges((eds) => eds.map((e) => ({ ...e, selected: false })));
  }, []);

  const handlePropertiesSelect = useCallback((nodeId: string | null, edgeId: string | null) => {
    if (nodeId) selectNode(nodeId);
    else if (edgeId) selectEdge(edgeId);
    else clearSelection();
  }, [selectNode, selectEdge, clearSelection]);

  // Add node (palette click-to-add)
  const addNode = useCallback((nodeType: WorkflowNodeType) => {
    if (isReviewer) return;
    const id = generateNodeId();
    const newNode: CanvasNode = {
      id,
      type: 'workflowNode',
      position: defaultNodePosition(nodes.length),
      data: {
        title: `${NODE_TYPE_LABELS[nodeType]} ${nodes.length + 1}`,
        nodeType,
        description: '',
        config: {},
      },
    };
    const nextNodes = [...nodes, newNode];
    setNodes(nextNodes);
    void saveWorkflow(nextNodes, edges, `Added ${NODE_TYPE_LABELS[nodeType]} node.`);
  }, [nodes, edges, saveWorkflow, isReviewer]);

  // Add node (palette drag-and-drop onto the canvas)
  const handlePaletteDrop = useCallback((nodeType: WorkflowNodeType, position: { x: number; y: number }) => {
    if (isReviewer) return;
    const id = generateNodeId();
    const newNode: CanvasNode = {
      id,
      type: 'workflowNode',
      position,
      data: {
        title: `${NODE_TYPE_LABELS[nodeType]} ${nodes.length + 1}`,
        nodeType,
        description: '',
        config: {},
      },
    };
    const nextNodes = [...nodes, newNode];
    setNodes(nextNodes);
    void saveWorkflow(nextNodes, edges, `Added ${NODE_TYPE_LABELS[nodeType]} node.`);
  }, [nodes, edges, saveWorkflow, isReviewer]);

  const handleDragStart = (nodeType: WorkflowNodeType, event: React.DragEvent) => {
    if (isReviewer) return;
    event.dataTransfer.setData('application/json', JSON.stringify({ nodeType }));
    event.dataTransfer.effectAllowed = 'copy';
  };

  // Update node
  const updateNode = useCallback((nodeId: string, data: Partial<CanvasNode['data']>) => {
    if (isReviewer) return;
    const nextNodes = nodes.map((node) =>
      node.id === nodeId ? { ...node, data: { ...node.data, ...data } } : node
    );
    setNodes(nextNodes);
    void saveWorkflow(nextNodes, edges, 'Node updated.');
  }, [nodes, edges, saveWorkflow, isReviewer]);

  // Delete node
  const deleteNode = useCallback((nodeId: string) => {
    if (isReviewer) return;
    const nextNodes = nodes.filter((n) => n.id !== nodeId);
    const nextEdges = edges.filter((e) => e.source !== nodeId && e.target !== nodeId);
    setNodes(nextNodes);
    setEdges(nextEdges);
    void saveWorkflow(nextNodes, nextEdges, 'Node deleted.');
  }, [nodes, edges, saveWorkflow, isReviewer]);

  // Update edge
  const updateEdge = useCallback((edgeId: string, data: Partial<CanvasEdge>) => {
    if (isReviewer) return;
    const nextEdges = edges.map((edge) =>
      edge.id === edgeId ? { ...edge, ...data } : edge
    );
    setEdges(nextEdges);
    void saveWorkflow(nodes, nextEdges, 'Connection updated.');
  }, [nodes, edges, saveWorkflow, isReviewer]);

  // Delete edge
  const deleteEdge = useCallback((edgeId: string) => {
    if (isReviewer) return;
    const nextEdges = edges.filter((e) => e.id !== edgeId);
    setEdges(nextEdges);
    void saveWorkflow(nodes, nextEdges, 'Connection deleted.');
  }, [nodes, edges, saveWorkflow, isReviewer]);

  // React Flow change handlers
  const onNodesChange: OnNodesChange<CanvasNode> = useCallback((changes) => {
    // Reviewers can still select nodes to view their properties — just not move/remove them.
    const allowedChanges = isReviewer ? changes.filter((c) => c.type === 'select') : changes;
    if (allowedChanges.length === 0) return;

    setNodes((current) => {
      const next = applyNodeChanges(allowedChanges, current);
      const dragEnded = allowedChanges.some((c) => c.type === 'position' && c.dragging === false);
      const removedIds = allowedChanges.filter((c) => c.type === 'remove').map((c) => c.id);

      if (removedIds.length > 0) {
        const removedSet = new Set(removedIds);
        const nextEdges = edges.filter((e) => !removedSet.has(e.source) && !removedSet.has(e.target));
        setEdges(nextEdges);
        void saveWorkflow(next, nextEdges, 'Node deleted.');
      } else if (dragEnded) {
        void saveWorkflow(next, edges);
      }

      return next;
    });
  }, [edges, saveWorkflow, isReviewer]);

  const onEdgesChange: OnEdgesChange<CanvasEdge> = useCallback((changes) => {
    const allowedChanges = isReviewer ? changes.filter((c) => c.type === 'select') : changes;
    if (allowedChanges.length === 0) return;

    setEdges((current) => {
      const next = applyEdgeChanges(allowedChanges, current);
      const removed = allowedChanges.some((c) => c.type === 'remove');
      if (removed) {
        void saveWorkflow(nodes, next, 'Connection deleted.');
      }
      return next;
    });
  }, [nodes, saveWorkflow, isReviewer]);

  const onConnect: OnConnect = useCallback((connection) => {
    if (isReviewer) return;
    if (!connection.source || !connection.target) return;

    const edgeExists = edges.some((e) => e.source === connection.source && e.target === connection.target);
    if (edgeExists) {
      setNotice('These nodes are already connected.');
      setTimeout(() => setNotice(null), 3000);
      return;
    }

    const sourceNode = nodes.find((n) => n.id === connection.source);
    const targetNode = nodes.find((n) => n.id === connection.target);
    const newEdge: CanvasEdge = {
      id: generateEdgeId(),
      source: connection.source,
      target: connection.target,
      label: `${sourceNode?.data.title || ''} → ${targetNode?.data.title || ''}`,
    };
    const nextEdges = [...edges, newEdge];
    setEdges(nextEdges);
    void saveWorkflow(nodes, nextEdges, 'Connection created.');
  }, [nodes, edges, saveWorkflow, isReviewer]);

  const onNodeClick: NodeMouseHandler<CanvasNode> = useCallback((_event, node) => {
    selectNode(node.id);
  }, [selectNode]);

  const onEdgeClick: EdgeMouseHandler<CanvasEdge> = useCallback((_event, edge) => {
    selectEdge(edge.id);
  }, [selectEdge]);

  // Validation
  const handleValidate = useCallback(async () => {
    if (!workflow) return;

    setIsValidating(true);
    setValidationError(null);
    setSimulationResult(null);

    try {
      const result = await validateWorkflow(workflow.id);
      setValidationResult(result);
      if (!result.valid) {
        setNotice(`Validation found ${result.errors.length} errors.`);
      } else {
        setNotice('Workflow is valid!');
      }
      setTimeout(() => setNotice(null), 4000);
    } catch {
      setValidationError('Unable to validate workflow.');
    } finally {
      setIsValidating(false);
    }
  }, [workflow]);

  // Simulation
  const handleSimulate = useCallback(async () => {
    if (!workflow) return;

    setIsSimulating(true);
    setSimulationResult(null);

    try {
      const result = await simulateWorkflow(workflow.id);
      setSimulationResult(result);
      setNotice(`Simulation completed: ${result.steps_executed} steps.`);
      setTimeout(() => setNotice(null), 4000);
    } catch {
      setNotice('Unable to simulate workflow.');
      setTimeout(() => setNotice(null), 4000);
    } finally {
      setIsSimulating(false);
    }
  }, [workflow]);

  // Auto-arrange nodes into columns by BFS distance from the start node(s)
  const autoArrange = useCallback(() => {
    if (isReviewer || nodes.length === 0) return;

    const outgoing = new Map<string, string[]>();
    nodes.forEach((node) => outgoing.set(node.id, []));
    edges.forEach((edge) => {
      if (outgoing.has(edge.source)) outgoing.get(edge.source)!.push(edge.target);
    });

    const startIds = nodes.filter((n) => n.data.nodeType === 'start').map((n) => n.id);
    const roots = startIds.length > 0 ? startIds : [nodes[0].id];
    const depth = new Map<string, number>();
    const queue: string[] = [...roots];
    roots.forEach((id) => depth.set(id, 0));

    while (queue.length > 0) {
      const current = queue.shift()!;
      const currentDepth = depth.get(current) || 0;
      for (const next of outgoing.get(current) || []) {
        if (!depth.has(next)) {
          depth.set(next, currentDepth + 1);
          queue.push(next);
        }
      }
    }

    let maxDepth = 0;
    depth.forEach((value) => { if (value > maxDepth) maxDepth = value; });
    nodes.forEach((node) => {
      if (!depth.has(node.id)) {
        maxDepth += 1;
        depth.set(node.id, maxDepth);
      }
    });

    const columnCounts = new Map<number, number>();
    const nextNodes = nodes.map((node) => {
      const column = depth.get(node.id) || 0;
      const row = columnCounts.get(column) || 0;
      columnCounts.set(column, row + 1);
      return {
        ...node,
        position: { x: 80 + column * 220, y: 80 + row * 140 },
      };
    });

    setNodes(nextNodes);
    void saveWorkflow(nextNodes, edges, 'Layout auto-arranged.');
  }, [nodes, edges, saveWorkflow, isReviewer]);

  // Export the current graph as a downloadable JSON file
  const exportWorkflow = useCallback(() => {
    if (!workflow) return;
    const payload = {
      name: workflow.name,
      description: workflow.description,
      status: workflow.status,
      nodes: nodes.map(toBulkNode),
      edges: edges.map(toBulkEdge),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${workflow.name.trim().replace(/\s+/g, '-').toLowerCase() || 'workflow'}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }, [workflow, nodes, edges]);

  if (!projectId) {
    return (
      <section className="ff-workflow-page">
        <div className="ff-state-banner error">Select a project before opening the Workflow Designer.</div>
      </section>
    );
  }

  return (
    <section className="ff-workflow-page" aria-labelledby="workflow-title">
      <div className="ff-workflow-header">
        <div>
          <span className="ff-feature-kicker">Process automation</span>
          <h1 id="workflow-title">Workflow Designer</h1>
          <p>
            Design automation flows by connecting nodes that represent actions,
            conditions, and triggers for {project?.name || 'this project'}.
          </p>
        </div>
        <div className="ff-workflow-header-actions">
          <button className="ff-button ff-button-primary" type="button" onClick={handleValidate}>
            Validate
          </button>
          <button className="ff-button" type="button" onClick={handleSimulate}>
            Simulate
          </button>
          <button className="ff-button" type="button" onClick={exportWorkflow} disabled={!workflow}>
            Export
          </button>
          <button className="ff-button" type="button" onClick={loadWorkflow}>Refresh</button>
          {!isReviewer && (
            <button
              className="ff-button ff-button-primary"
              type="button"
              onClick={() => void saveWorkflow(nodes, edges, 'Workflow saved.')}
              disabled={isSaving || !workflow}
            >
              Save Workflow
            </button>
          )}
        </div>
      </div>

      {(isLoading || isSaving || error || notice) && (
        <div className={`ff-state-banner ${error ? 'error' : ''}`}>
          <span>{error || notice || (isLoading ? 'Loading workflow...' : 'Saving workflow...')}</span>
          {error && <button type="button" onClick={loadWorkflow}>Retry</button>}
        </div>
      )}

      {validationError && (
        <div className="ff-state-banner error">
          <span>{validationError}</span>
          <button type="button" onClick={handleValidate}>Retry</button>
        </div>
      )}

      {isReviewer && (
        <div className="ff-state-banner">
          <span>You have read-only access to this workflow. Switch to an owner or developer to make changes.</span>
        </div>
      )}

      <div className={`ff-workflow-layout ${isReviewer ? 'no-palette' : ''}`}>
        {!isReviewer && (
          <WorkflowNodePalette
            onDragStart={handleDragStart}
            onAddNode={addNode}
          />
        )}

        <div className="ff-workflow-canvas-wrapper">
          <div className="ff-workflow-toolbar" aria-label="Workflow toolbar">
            <div className="ff-toolbar-actions">
              {!isReviewer && (
                <button
                  className="ff-button ff-button-small"
                  type="button"
                  onClick={autoArrange}
                  disabled={nodes.length === 0}
                  title="Auto-arrange nodes into columns"
                >
                  Auto Arrange
                </button>
              )}
            </div>
            <div className="ff-toolbar-group">
              <span className="ff-workflow-status">
                Status: <strong>{workflow?.status_display || 'Draft'}</strong>
              </span>
            </div>
          </div>

          <WorkflowCanvas
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onEdgeClick={onEdgeClick}
            onPaneClick={clearSelection}
            onDropNode={handlePaletteDrop}
            editable={!isReviewer}
          >
            {nodes.length === 0 && !isLoading && (
              <div className="ff-workflow-empty-state">
                <div className="ff-empty-icon">⚡</div>
                <strong>No workflow nodes yet</strong>
                {isReviewer ? (
                  <p>This workflow doesn't have any nodes yet.</p>
                ) : (
                  <>
                    <p>Drag nodes from the palette or click "Add Node" to start building your workflow.</p>
                    <div className="ff-empty-actions">
                      <button className="ff-button ff-button-primary" type="button" onClick={() => addNode('start')}>
                        Add Start Node
                      </button>
                      <button className="ff-button" type="button" onClick={() => addNode('task')}>
                        Add Task
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </WorkflowCanvas>

          <WorkflowValidationPanel
            validationResult={validationResult}
            simulationResult={simulationResult}
            isLoading={isValidating || isSimulating}
            error={validationError}
            onValidate={handleValidate}
            onSimulate={handleSimulate}
            onSelectNode={selectNode}
          />
        </div>

        <WorkflowPropertiesPanel
          key={selectedNode?.id || selectedEdge?.id || 'workflow-settings'}
          selectedNode={selectedNode}
          selectedEdge={selectedEdge}
          workflow={workflow}
          nodes={nodes}
          edges={edges}
          onUpdateNode={updateNode}
          onUpdateEdge={updateEdge}
          onDeleteNode={deleteNode}
          onDeleteEdge={deleteEdge}
          onUpdateWorkflow={updateWorkflowMeta}
          onSelect={handlePropertiesSelect}
          readOnly={isReviewer}
        />
      </div>
    </section>
  );
}

export default WorkflowDesignerPage;
