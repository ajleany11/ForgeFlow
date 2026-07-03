import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { LayoutPanelTop, Plus, RefreshCw, X } from 'lucide-react';
import {
  applyNodeChanges,
  type Edge,
  type NodeMouseHandler,
  type OnConnect,
  type OnNodesChange,
  type ReactFlowInstance,
  type Viewport,
} from '@xyflow/react';
import {
  createArchitectureCanvas,
  getArchitectureCanvas,
  getArchitectureCanvases,
  updateArchitectureCanvas,
  type ArchitectureEdge,
  type ArchitectureNode as ArchitectureApiNode,
  type ArchitectureNodeData,
  type ArchitectureNodeType,
  type CanvasState,
  type CanvasViewport,
} from '../api/architectureApi';
import type { ProjectSummary } from '../api/dashboardApi';
import {
  ArchitectureNode,
  type ArchitectureFlowNode,
} from '../components/Graph/ArchitectureNode';
import { ForgeFlowGraphCanvas } from '../components/Graph/ForgeFlowGraphCanvas';
import { GraphEmptyState } from '../components/Graph/GraphEmptyState';
import { GraphLegend } from '../components/Graph/GraphLegend';
import { layoutLayeredGraph } from '../components/Graph/graphLayout';
import {
  ARCHITECTURE_NODE_META,
  GRAPH_EMPTY_ICONS,
} from '../components/Graph/graphTheme';

type ArchitectureDesignerPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
};

type NodeFormState = ArchitectureNodeData & { id?: string };
type ArchitectureFlowEdge = Edge<Record<string, unknown>>;

const architectureNodeTypes = { architectureNode: ArchitectureNode };
const defaultViewport: CanvasViewport = { x: 0, y: 0, zoom: 1 };
const emptyArchitectureNodes: ArchitectureApiNode[] = [];
const emptyArchitectureEdges: ArchitectureEdge[] = [];
const defaultForm: NodeFormState = { title: '', nodeType: 'service', description: '' };
const nodeTypeOptions = (Object.keys(ARCHITECTURE_NODE_META) as ArchitectureNodeType[]).map((value) => ({
  value,
  label: ARCHITECTURE_NODE_META[value].label,
}));
const architectureLegend = nodeTypeOptions.map(({ value, label }) => ({
  label,
  color: ARCHITECTURE_NODE_META[value].color,
}));

const makeNodeId = () => `arch-node-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const makeEdgeId = (source: string, target: string) => `edge-${source}-${target}-${Date.now()}`;
const defaultNodePosition = (count: number) => ({ x: 80 + (count % 4) * 250, y: 90 + Math.floor(count / 4) * 180 });

function normalizeCanvas(canvas: CanvasState): CanvasState {
  return {
    ...canvas,
    nodes: Array.isArray(canvas.nodes) ? canvas.nodes : [],
    edges: Array.isArray(canvas.edges) ? canvas.edges : [],
    viewport: canvas.viewport || defaultViewport,
  };
}

const toFlowNode = (node: ArchitectureApiNode): ArchitectureFlowNode => ({
  ...node,
  data: { ...node.data },
});

const fromFlowNode = (node: ArchitectureFlowNode): ArchitectureApiNode => ({
  id: node.id,
  type: 'architectureNode',
  position: { x: node.position.x, y: node.position.y },
  data: {
    title: node.data.title,
    nodeType: node.data.nodeType,
    description: node.data.description,
  },
});

const toFlowEdge = (edge: ArchitectureEdge): ArchitectureFlowEdge => ({
  ...edge,
  type: 'smoothstep',
});

export function ArchitectureDesignerPage({ project, isReviewer = false }: ArchitectureDesignerPageProps) {
  const projectId = project?.id;
  const [canvas, setCanvas] = useState<CanvasState | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<ArchitectureApiNode | null>(null);
  const [form, setForm] = useState<NodeFormState>(defaultForm);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const flowRef = useRef<ReactFlowInstance<ArchitectureFlowNode, ArchitectureFlowEdge> | null>(null);
  const suppressViewportSaveRef = useRef(false);

  const nodes = canvas?.nodes || emptyArchitectureNodes;
  const edges = canvas?.edges || emptyArchitectureEdges;
  const flowNodes = useMemo(() => nodes.map(toFlowNode), [nodes]);
  const flowEdges = useMemo(() => edges.map(toFlowEdge), [edges]);
  const selectedNode = nodes.find((node) => node.id === selectedNodeId) || null;
  const nodeMap = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);

  const saveCanvas = useCallback(async (nextCanvas: CanvasState, successMessage?: string) => {
    setCanvas(nextCanvas);
    setIsSaving(true);
    setError(null);
    try {
      const saved = await updateArchitectureCanvas(nextCanvas.id, {
        nodes: nextCanvas.nodes,
        edges: nextCanvas.edges,
        viewport: nextCanvas.viewport,
      });
      setCanvas(normalizeCanvas(saved));
      if (successMessage) setNotice(successMessage);
    } catch {
      setError('Unable to save the architecture canvas. Your latest local change was not persisted.');
    } finally {
      setIsSaving(false);
    }
  }, []);

  const loadCanvas = useCallback(async () => {
    if (!projectId) return;
    setIsLoading(true);
    setError(null);
    try {
      const summaries = await getArchitectureCanvases(projectId);
      const summary = summaries[0];
      const nextCanvas = summary
        ? await getArchitectureCanvas(summary.id)
        : await createArchitectureCanvas({
            project: projectId,
            name: 'Application Architecture',
            canvas_type: 'architecture',
            nodes: [],
            edges: [],
            viewport: defaultViewport,
          });
      setCanvas(normalizeCanvas(nextCanvas));
      setSelectedNodeId(null);
    } catch {
      setError('Unable to load the architecture canvas from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void loadCanvas(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadCanvas]);

  const openCreateDialog = () => {
    if (isReviewer) return;
    setEditingNode(null);
    setForm(defaultForm);
    setIsDialogOpen(true);
  };

  const openEditDialog = (node: ArchitectureApiNode) => {
    if (isReviewer) return;
    setEditingNode(node);
    setForm({
      id: node.id,
      title: node.data.title,
      nodeType: node.data.nodeType,
      description: node.data.description || '',
    });
    setIsDialogOpen(true);
  };

  const closeDialog = () => {
    setIsDialogOpen(false);
    setEditingNode(null);
    setForm(defaultForm);
  };

  const handleSubmitNode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canvas || !form.title.trim() || isReviewer) return;
    const nodeData: ArchitectureNodeData = {
      title: form.title.trim(),
      nodeType: form.nodeType,
      description: form.description?.trim() || '',
    };
    const nextNodes = editingNode
      ? canvas.nodes.map((node) => node.id === editingNode.id ? { ...node, data: nodeData } : node)
      : [...canvas.nodes, {
          id: makeNodeId(),
          type: 'architectureNode' as const,
          position: defaultNodePosition(canvas.nodes.length),
          data: nodeData,
        }];
    const nextCanvas = { ...canvas, nodes: nextNodes };
    closeDialog();
    await saveCanvas(nextCanvas, editingNode ? 'Node updated.' : 'Node added.');
  };

  const handleDeleteNode = async (nodeId: string) => {
    if (!canvas || isReviewer) return;
    setSelectedNodeId(null);
    await saveCanvas({
      ...canvas,
      nodes: canvas.nodes.filter((node) => node.id !== nodeId),
      edges: canvas.edges.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
    }, 'Node deleted.');
  };

  const handleNodesChange: OnNodesChange<ArchitectureFlowNode> = useCallback((changes) => {
    if (isReviewer) return;
    const positionChanges = changes.filter((change) => change.type === 'position');
    if (positionChanges.length === 0) return;
    setCanvas((current) => {
      if (!current) return current;
      const nextNodes = applyNodeChanges(positionChanges, current.nodes.map(toFlowNode)).map(fromFlowNode);
      return { ...current, nodes: nextNodes };
    });
  }, [isReviewer]);

  const handleNodeDragStop = useCallback((_event: MouseEvent | TouchEvent, node: ArchitectureFlowNode) => {
    if (!canvas || isReviewer) return;
    const nextCanvas = {
      ...canvas,
      nodes: canvas.nodes.map((item) => item.id === node.id ? {
        ...item,
        position: { x: node.position.x, y: node.position.y },
      } : item),
    };
    void saveCanvas(nextCanvas);
  }, [canvas, isReviewer, saveCanvas]);

  const handleConnect: OnConnect = useCallback((connection) => {
    if (!canvas || isReviewer || !connection.source || !connection.target) return;
    if (connection.source === connection.target) return;
    if (canvas.edges.some((edge) => edge.source === connection.source && edge.target === connection.target)) {
      setNotice('Those nodes are already connected.');
      return;
    }
    const source = nodeMap.get(connection.source);
    const target = nodeMap.get(connection.target);
    const nextEdge: ArchitectureEdge = {
      id: makeEdgeId(connection.source, connection.target),
      source: connection.source,
      target: connection.target,
      type: 'architecture',
      label: source && target ? `${source.data.title} -> ${target.data.title}` : 'Dependency',
    };
    void saveCanvas({ ...canvas, edges: [...canvas.edges, nextEdge] }, 'Connection saved.');
  }, [canvas, isReviewer, nodeMap, saveCanvas]);

  const handleDeleteEdge = async (edgeId: string) => {
    if (!canvas || isReviewer) return;
    await saveCanvas({ ...canvas, edges: canvas.edges.filter((edge) => edge.id !== edgeId) }, 'Connection deleted.');
  };

  const handleNodeClick: NodeMouseHandler<ArchitectureFlowNode> = useCallback((_event, node) => {
    setSelectedNodeId(node.id);
    setNotice(null);
  }, []);

  const handleMoveEnd = useCallback((_event: MouseEvent | TouchEvent | null, viewport: Viewport) => {
    if (!canvas || isReviewer) return;
    if (suppressViewportSaveRef.current) {
      suppressViewportSaveRef.current = false;
      return;
    }
    const current = canvas.viewport;
    if (current.x === viewport.x && current.y === viewport.y && current.zoom === viewport.zoom) return;
    void saveCanvas({ ...canvas, viewport });
  }, [canvas, isReviewer, saveCanvas]);

  const autoArrange = useCallback(() => {
    if (!canvas || isReviewer || canvas.nodes.length === 0) return;
    const arrangedNodes = layoutLayeredGraph(canvas.nodes, canvas.edges, {
      nodeWidth: 220,
      nodeHeight: 124,
      columnGap: 100,
      rowGap: 52,
    });
    const nextCanvas = { ...canvas, nodes: arrangedNodes };
    setCanvas(nextCanvas);
    suppressViewportSaveRef.current = true;
    window.requestAnimationFrame(() => {
      void (async () => {
        const instance = flowRef.current;
        if (!instance) {
          suppressViewportSaveRef.current = false;
          await saveCanvas(nextCanvas, 'Layout auto-arranged.');
          return;
        }
        await instance.fitView({ padding: 0.2, duration: 260 });
        await saveCanvas({ ...nextCanvas, viewport: instance.getViewport() }, 'Layout auto-arranged.');
      })();
    });
  }, [canvas, isReviewer, saveCanvas]);

  if (!projectId) {
    return <section className="ff-architecture-page"><div className="ff-state-banner error">Select a project before opening the Architecture Designer.</div></section>;
  }

  return (
    <section className="ff-architecture-page" aria-labelledby="architecture-title">
      <div className="ff-architecture-header">
        <div>
          <span className="ff-feature-kicker">System blueprint</span>
          <h1 id="architecture-title">Architecture Designer</h1>
          <p>Place application components, connect dependencies, and save the visual architecture for {project?.name || 'this project'}.</p>
        </div>
        <div className="ff-architecture-actions">
          {!isReviewer ? (
            <>
              <button className="ff-button ff-button-primary" type="button" onClick={openCreateDialog}><Plus size={15} /> Add Node</button>
              <button className="ff-button" type="button" onClick={autoArrange} disabled={nodes.length === 0}><LayoutPanelTop size={15} /> Auto Arrange</button>
            </>
          ) : null}
          <button className="ff-button" type="button" onClick={loadCanvas}><RefreshCw size={15} /> Refresh</button>
        </div>
      </div>

      {isReviewer ? <div className="ff-state-banner"><span>You have read-only access to this architecture diagram.</span></div> : null}
      {(isLoading || isSaving || error || notice) ? (
        <div className={`ff-state-banner ${error ? 'error' : ''}`}>
          <span>{error || notice || (isLoading ? 'Loading architecture canvas...' : 'Saving canvas...')}</span>
          {error ? <button type="button" onClick={loadCanvas}>Retry</button> : null}
        </div>
      ) : null}

      <div className="ff-architecture-workspace">
        <div className="ff-architecture-layout">
          <ForgeFlowGraphCanvas<ArchitectureFlowNode, ArchitectureFlowEdge>
            key={canvas?.id || projectId}
            containerClassName="ff-architecture-canvas"
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={architectureNodeTypes}
            defaultViewport={canvas?.viewport || defaultViewport}
            deleteKeyCode={null}
            onNodesChange={handleNodesChange}
            onNodeDragStop={handleNodeDragStop}
            onNodeClick={handleNodeClick}
            onNodeDoubleClick={(_event, node) => openEditDialog(fromFlowNode(node))}
            onPaneClick={() => setSelectedNodeId(null)}
            onConnect={handleConnect}
            onMoveEnd={handleMoveEnd}
            onInit={(instance) => { flowRef.current = instance; }}
            readOnly={isReviewer}
            miniMapNodeColor={(node) => ARCHITECTURE_NODE_META[node.data.nodeType].color}
          >
            {nodes.length === 0 && !isLoading ? (
              <GraphEmptyState
                icon={GRAPH_EMPTY_ICONS.architecture}
                title="No architecture nodes yet"
                description={isReviewer
                  ? "This project doesn't have an architecture diagram yet."
                  : 'Add a frontend, API, service, database, or external system node to start mapping the app.'}
              >
                {!isReviewer ? <button className="ff-button ff-button-primary" type="button" onClick={openCreateDialog}>Add Node</button> : null}
              </GraphEmptyState>
            ) : null}
            <GraphLegend label="Architecture node types" items={architectureLegend} />
          </ForgeFlowGraphCanvas>

          <aside className="ff-architecture-details">
            <div className="ff-section-header"><h2>Details</h2><span>{nodes.length} nodes</span></div>
            {selectedNode ? (
              <div className="ff-architecture-detail-card">
                <span className={`ff-architecture-type ${selectedNode.data.nodeType}`}>{ARCHITECTURE_NODE_META[selectedNode.data.nodeType].label}</span>
                <h3>{selectedNode.data.title}</h3>
                <p>{selectedNode.data.description || 'No description yet.'}</p>
                {!isReviewer ? (
                  <div className="ff-architecture-detail-actions">
                    <button type="button" onClick={() => openEditDialog(selectedNode)}>Edit</button>
                    <button type="button" onClick={() => void handleDeleteNode(selectedNode.id)}>Delete</button>
                  </div>
                ) : null}
              </div>
            ) : <div className="ff-empty-state">Select a node to inspect, edit, or delete it. Drag between node handles to connect dependencies.</div>}

            <div className="ff-architecture-edge-list">
              <div className="ff-section-header"><h2>Connections</h2><span>{edges.length}</span></div>
              {edges.length === 0 ? <div className="ff-empty-state">No connections yet.</div> : edges.map((edge) => (
                <article key={edge.id}>
                  <strong>{edge.label || 'Dependency'}</strong>
                  <p>{nodeMap.get(edge.source)?.data.title || edge.source} to {nodeMap.get(edge.target)?.data.title || edge.target}</p>
                  {!isReviewer ? <button type="button" onClick={() => void handleDeleteEdge(edge.id)}>Remove</button> : null}
                </article>
              ))}
            </div>
          </aside>
        </div>
      </div>

      {isDialogOpen ? (
        <div className="ff-architecture-dialog-layer" role="presentation">
          <button className="ff-architecture-dialog-backdrop" type="button" aria-label="Close dialog" onClick={closeDialog} />
          <form className="ff-architecture-dialog" onSubmit={handleSubmitNode}>
            <div className="ff-section-header">
              <h2>{editingNode ? 'Edit Node' : 'Add Node'}</h2>
              <button className="ff-icon-close" type="button" aria-label="Close dialog" onClick={closeDialog}><X size={16} /></button>
            </div>
            <label><span>Title</span><input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Customer API" required /></label>
            <label>
              <span>Type</span>
              <select value={form.nodeType} onChange={(event) => setForm({ ...form, nodeType: event.target.value as ArchitectureNodeType })}>
                {nodeTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <label><span>Description</span><textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="What this component owns or depends on" /></label>
            <div className="ff-architecture-dialog-actions">
              <button className="ff-button" type="button" onClick={closeDialog}>Cancel</button>
              <button className="ff-button ff-button-primary" type="submit">{editingNode ? 'Save Node' : 'Create Node'}</button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}

export default ArchitectureDesignerPage;
