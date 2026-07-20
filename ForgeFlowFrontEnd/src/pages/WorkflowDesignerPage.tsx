// pages/WorkflowDesignerPage.tsx
import { useCallback, useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';
import {
  applyNodeChanges,
  applyEdgeChanges,
  type OnNodesChange,
  type OnEdgesChange,
  type OnConnect,
  type NodeMouseHandler,
  type EdgeMouseHandler,
  type OnNodeDrag,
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
import { layoutLayeredGraph } from '../components/Graph/graphLayout';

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
  const nodesRef = useRef<CanvasNode[]>([]);
  const edgesRef = useRef<CanvasEdge[]>([]);
  const saveVersionRef = useRef(0);

  useEffect(() => { nodesRef.current = nodes; }, [nodes]);
  useEffect(() => { edgesRef.current = edges; }, [edges]);

  const selectedNode = nodes.find((n) => n.selected) || null;
  const selectedEdge = edges.find((e) => e.selected) || null;
  const canEdit = Boolean(workflow) && !isLoading && !isReviewer;

  // Load workflow
  const loadWorkflow = useCallback(async () => {
    saveVersionRef.current += 1;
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
        nodesRef.current = [];
        edgesRef.current = [];
        setNodes([]);
        setEdges([]);
      } else {
        // Load the first workflow
        const fullWorkflow = await getWorkflow(workflows[0].id);
        const nextNodes = fullWorkflow.nodes.map(toCanvasNode);
        const nextEdges = fullWorkflow.edges.map((edge) => ({
          id: `edge-${edge.id}`,
          source: edge.source_node_id,
          target: edge.target_node_id,
          label: edge.label || undefined,
          data: edge.config || {},
        }));
        setWorkflow(fullWorkflow);
        nodesRef.current = nextNodes;
        edgesRef.current = nextEdges;
        setNodes(nextNodes);
        setEdges(nextEdges);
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
    const currentWorkflow = workflow;
    if (!canEdit || !currentWorkflow || !projectId) return;

    const requestVersion = ++saveVersionRef.current;
    setIsSaving(true);
    setError(null);

    try {
      const bulkPayload = {
        name: currentWorkflow.name,
        description: currentWorkflow.description,
        status: currentWorkflow.status as WorkflowStatus,
        nodes: nextNodes.map(toBulkNode),
        edges: nextEdges.map(toBulkEdge),
      };

      const updated = await bulkUpdateWorkflow(currentWorkflow.id, bulkPayload);
      if (requestVersion !== saveVersionRef.current) return;
      setWorkflow(updated);
      if (successMessage) {
        setNotice(successMessage);
        setTimeout(() => setNotice(null), 3000);
      }
    } catch {
      if (requestVersion === saveVersionRef.current) {
        setError('Unable to save the workflow. Your latest changes were not persisted.');
      }
    } finally {
      if (requestVersion === saveVersionRef.current) setIsSaving(false);
    }
  }, [canEdit, workflow, projectId]);

  // Update workflow metadata (name/description/status)
  const updateWorkflowMeta = useCallback(async (data: { name?: string; description?: string; status?: WorkflowStatus }) => {
    if (!canEdit || !workflow) return;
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
  }, [canEdit, workflow]);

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
    if (!canEdit) return;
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
  }, [canEdit, nodes, edges, saveWorkflow]);

  // Add node (palette drag-and-drop onto the canvas)
  const handlePaletteDrop = useCallback((nodeType: WorkflowNodeType, position: { x: number; y: number }) => {
    if (!canEdit) return;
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
  }, [canEdit, nodes, edges, saveWorkflow]);

  const handleDragStart = (nodeType: WorkflowNodeType, event: React.DragEvent) => {
    if (!canEdit) return;
    event.dataTransfer.setData('application/json', JSON.stringify({ nodeType }));
    event.dataTransfer.effectAllowed = 'copy';
  };

  // Update node
  const updateNode = useCallback((nodeId: string, data: Partial<CanvasNode['data']>) => {
    if (!canEdit) return;
    const nextNodes = nodes.map((node) =>
      node.id === nodeId ? { ...node, data: { ...node.data, ...data } } : node
    );
    setNodes(nextNodes);
    void saveWorkflow(nextNodes, edges, 'Node updated.');
  }, [canEdit, nodes, edges, saveWorkflow]);

  // Delete node
  const deleteNode = useCallback((nodeId: string) => {
    if (!canEdit) return;
    const nextNodes = nodes.filter((n) => n.id !== nodeId);
    const nextEdges = edges.filter((e) => e.source !== nodeId && e.target !== nodeId);
    setNodes(nextNodes);
    setEdges(nextEdges);
    void saveWorkflow(nextNodes, nextEdges, 'Node deleted.');
  }, [canEdit, nodes, edges, saveWorkflow]);

  // Update edge
  const updateEdge = useCallback((edgeId: string, data: Partial<CanvasEdge>) => {
    if (!canEdit) return;
    const nextEdges = edges.map((edge) =>
      edge.id === edgeId ? { ...edge, ...data } : edge
    );
    setEdges(nextEdges);
    void saveWorkflow(nodes, nextEdges, 'Connection updated.');
  }, [canEdit, nodes, edges, saveWorkflow]);

  // Delete edge
  const deleteEdge = useCallback((edgeId: string) => {
    if (!canEdit) return;
    const nextEdges = edges.filter((e) => e.id !== edgeId);
    setEdges(nextEdges);
    void saveWorkflow(nodes, nextEdges, 'Connection deleted.');
  }, [canEdit, nodes, edges, saveWorkflow]);

  // React Flow change handlers
  const onNodesChange: OnNodesChange<CanvasNode> = useCallback((changes) => {
    // Reviewers can still select nodes to view their properties — just not move/remove them.
    const allowedChanges = canEdit ? changes : changes.filter((c) => c.type === 'select');
    if (allowedChanges.length === 0) return;

    const next = applyNodeChanges(allowedChanges, nodesRef.current);
    nodesRef.current = next;
    setNodes(next);
    const removedIds = allowedChanges.filter((change) => change.type === 'remove').map((change) => change.id);
    if (removedIds.length > 0) {
      const removedSet = new Set(removedIds);
      const nextEdges = edgesRef.current.filter((edge) => !removedSet.has(edge.source) && !removedSet.has(edge.target));
      edgesRef.current = nextEdges;
      setEdges(nextEdges);
      void saveWorkflow(next, nextEdges, 'Node deleted.');
    }
  }, [canEdit, saveWorkflow]);

  const onNodeDragStop: OnNodeDrag<CanvasNode> = useCallback((_event, node) => {
    if (!canEdit) return;
    const nextNodes = nodesRef.current.map((item) => item.id === node.id ? { ...item, position: { ...node.position } } : item);
    nodesRef.current = nextNodes;
    setNodes(nextNodes);
    void saveWorkflow(nextNodes, edgesRef.current);
  }, [canEdit, saveWorkflow]);

  const onEdgesChange: OnEdgesChange<CanvasEdge> = useCallback((changes) => {
    const allowedChanges = canEdit ? changes : changes.filter((c) => c.type === 'select');
    if (allowedChanges.length === 0) return;

    const next = applyEdgeChanges(allowedChanges, edgesRef.current);
    edgesRef.current = next;
    setEdges(next);
    if (allowedChanges.some((change) => change.type === 'remove')) {
      void saveWorkflow(nodesRef.current, next, 'Connection deleted.');
    }
  }, [canEdit, saveWorkflow]);

  const onConnect: OnConnect = useCallback((connection) => {
    if (!canEdit) return;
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
  }, [canEdit, nodes, edges, saveWorkflow]);

  const onNodeClick: NodeMouseHandler<CanvasNode> = useCallback((_event, node) => {
    selectNode(node.id);
  }, [selectNode]);

  const onEdgeClick: EdgeMouseHandler<CanvasEdge> = useCallback((_event, edge) => {
    selectEdge(edge.id);
  }, [selectEdge]);

  // Validation
  const handleValidate = useCallback(async () => {
    if (!canEdit || !workflow) return;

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
  }, [canEdit, workflow]);

  // Simulation
  const handleSimulate = useCallback(async () => {
    if (!canEdit || !workflow) return;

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
  }, [canEdit, workflow]);

  // Use the shared deterministic layered layout used by ForgeFlow graph editors.
  const autoArrange = useCallback(() => {
    if (!canEdit || nodes.length === 0) return;
    const nextNodes = layoutLayeredGraph(nodes, edges, {
      nodeWidth: 184,
      nodeHeight: 76,
      columnGap: 74,
      rowGap: 54,
      origin: { x: 80, y: 80 },
    });

    setNodes(nextNodes);
    void saveWorkflow(nextNodes, edges, 'Layout auto-arranged.');
  }, [canEdit, nodes, edges, saveWorkflow]);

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
          <button className="ff-button ff-button-primary" type="button" onClick={handleValidate} disabled={!canEdit}>
            Validate
          </button>
          <button className="ff-button" type="button" onClick={handleSimulate} disabled={!canEdit}>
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
            disabled={!canEdit}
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
                  disabled={!canEdit || nodes.length === 0}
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
            onNodeDragStop={onNodeDragStop}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onEdgeClick={onEdgeClick}
            onPaneClick={clearSelection}
            onDropNode={handlePaletteDrop}
            editable={canEdit}
          >
            {workflow && nodes.length === 0 && !isLoading && (
              <div className="ff-workflow-empty-state">
                <div className="ff-empty-icon"><Zap size={22} aria-hidden="true" /></div>
                <strong>No workflow nodes yet</strong>
                {isReviewer ? (
                  <p>This workflow doesn't have any nodes yet.</p>
                ) : (
                  <>
                    <p>Drag nodes from the palette or click "Add Node" to start building your workflow.</p>
                    <div className="ff-empty-actions">
                      <button className="ff-button ff-button-primary" type="button" onClick={() => addNode('start')} disabled={!canEdit}>
                        Add Start Node
                      </button>
                      <button className="ff-button" type="button" onClick={() => addNode('task')} disabled={!canEdit}>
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
          readOnly={!canEdit}
        />
      </div>
    </section>
  );
}

export default WorkflowDesignerPage;
