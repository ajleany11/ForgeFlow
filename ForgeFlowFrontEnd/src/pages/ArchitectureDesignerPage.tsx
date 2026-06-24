import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, PointerEvent } from 'react';
import {
  createArchitectureCanvas,
  getArchitectureCanvas,
  getArchitectureCanvases,
  updateArchitectureCanvas,
  type ArchitectureEdge,
  type ArchitectureNode,
  type ArchitectureNodeData,
  type ArchitectureNodeType,
  type CanvasState,
  type CanvasViewport,
} from '../api/architectureApi';
import type { ProjectSummary } from '../api/dashboardApi';

type ArchitectureDesignerPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
};

type NodeFormState = ArchitectureNodeData & {
  id?: string;
};

const nodeTypeOptions: Array<{ value: ArchitectureNodeType; label: string; icon: string }> = [
  { value: 'frontend', label: 'Frontend', icon: 'UI' },
  { value: 'api', label: 'API', icon: 'API' },
  { value: 'service', label: 'Service', icon: 'SVC' },
  { value: 'database', label: 'Database', icon: 'DB' },
  { value: 'external', label: 'External', icon: 'EXT' },
  { value: 'worker', label: 'Worker', icon: 'JOB' },
];

const defaultViewport: CanvasViewport = { x: 0, y: 0, zoom: 1 };
const emptyArchitectureNodes: ArchitectureNode[] = [];
const emptyArchitectureEdges: ArchitectureEdge[] = [];
const defaultForm: NodeFormState = {
  title: '',
  nodeType: 'service',
  description: '',
};

const nodeTypeMeta = (type: ArchitectureNodeType) => (
  nodeTypeOptions.find((option) => option.value === type) || nodeTypeOptions[2]
);

const makeNodeId = () => `arch-node-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const makeEdgeId = (source: string, target: string) => `edge-${source}-${target}-${Date.now()}`;

const defaultNodePosition = (count: number) => ({
  x: 80 + (count % 4) * 230,
  y: 90 + Math.floor(count / 4) * 170,
});

function normalizeCanvas(canvas: CanvasState): CanvasState {
  return {
    ...canvas,
    nodes: Array.isArray(canvas.nodes) ? canvas.nodes : [],
    edges: Array.isArray(canvas.edges) ? canvas.edges : [],
    viewport: canvas.viewport || defaultViewport,
  };
}

export function ArchitectureDesignerPage({ project, isReviewer = false }: ArchitectureDesignerPageProps) {
  const projectId = project?.id;
  const [canvas, setCanvas] = useState<CanvasState | null>(null);
  const [viewport, setViewport] = useState<CanvasViewport>(defaultViewport);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<ArchitectureNode | null>(null);
  const [form, setForm] = useState<NodeFormState>(defaultForm);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const nodes = canvas?.nodes || emptyArchitectureNodes;
  const edges = canvas?.edges || emptyArchitectureEdges;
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
      const normalized = normalizeCanvas(saved);
      setCanvas(normalized);
      setViewport(normalized.viewport);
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
      const normalized = normalizeCanvas(nextCanvas);
      setCanvas(normalized);
      setViewport(normalized.viewport);
      setSelectedNodeId(null);
      setConnectSourceId(null);
    } catch {
      setError('Unable to load the architecture canvas from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadCanvas();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadCanvas]);

  const openCreateDialog = () => {
    if (isReviewer) return;
    setEditingNode(null);
    setForm(defaultForm);
    setIsDialogOpen(true);
  };

  const openEditDialog = (node: ArchitectureNode) => {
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
      : [
          ...canvas.nodes,
          {
            id: makeNodeId(),
            type: 'architectureNode' as const,
            position: defaultNodePosition(canvas.nodes.length),
            data: nodeData,
          },
        ];

    const nextCanvas = { ...canvas, nodes: nextNodes };
    closeDialog();
    await saveCanvas(nextCanvas, editingNode ? 'Node updated.' : 'Node added.');
  };

  const handleDeleteNode = async (nodeId: string) => {
    if (!canvas || isReviewer) return;
    const nextCanvas = {
      ...canvas,
      nodes: canvas.nodes.filter((node) => node.id !== nodeId),
      edges: canvas.edges.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
    };
    setSelectedNodeId(null);
    setConnectSourceId(null);
    await saveCanvas(nextCanvas, 'Node deleted.');
  };

  const handleNodePointerDown = (event: PointerEvent<HTMLButtonElement>, node: ArchitectureNode) => {
    if (isReviewer) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    dragOffsetRef.current = {
      x: (event.clientX - rect.left - viewport.x) / viewport.zoom - node.position.x,
      y: (event.clientY - rect.top - viewport.y) / viewport.zoom - node.position.y,
    };
    setDraggingNodeId(node.id);
  };

  const handleNodePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!canvas || !draggingNodeId) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const nextPosition = {
      x: (event.clientX - rect.left - viewport.x) / viewport.zoom - dragOffsetRef.current.x,
      y: (event.clientY - rect.top - viewport.y) / viewport.zoom - dragOffsetRef.current.y,
    };

    setCanvas({
      ...canvas,
      nodes: canvas.nodes.map((node) => (
        node.id === draggingNodeId ? { ...node, position: nextPosition } : node
      )),
    });
  };

  const persistDrag = async () => {
    if (!canvas || !draggingNodeId) return;
    setDraggingNodeId(null);
    await saveCanvas(canvas);
  };

  const handleNodeClick = async (node: ArchitectureNode) => {
    setSelectedNodeId(node.id);
    setNotice(null);

    if (!canvas || !connectSourceId || isReviewer) return;
    if (connectSourceId === node.id) {
      setConnectSourceId(null);
      return;
    }

    const edgeExists = canvas.edges.some((edge) => edge.source === connectSourceId && edge.target === node.id);
    if (edgeExists) {
      setNotice('Those nodes are already connected.');
      setConnectSourceId(null);
      return;
    }

    const source = nodeMap.get(connectSourceId);
    const label = source ? `${source.data.title} -> ${node.data.title}` : 'Dependency';
    const nextEdge: ArchitectureEdge = {
      id: makeEdgeId(connectSourceId, node.id),
      source: connectSourceId,
      target: node.id,
      type: 'architecture',
      label,
    };
    setConnectSourceId(null);
    await saveCanvas({ ...canvas, edges: [...canvas.edges, nextEdge] }, 'Connection saved.');
  };

  const handleDeleteEdge = async (edgeId: string) => {
    if (!canvas || isReviewer) return;
    await saveCanvas({
      ...canvas,
      edges: canvas.edges.filter((edge) => edge.id !== edgeId),
    }, 'Connection deleted.');
  };

  const zoom = (delta: number) => {
    if (!canvas) return;
    const nextViewport = {
      ...viewport,
      zoom: Math.min(1.7, Math.max(0.55, Number((viewport.zoom + delta).toFixed(2)))),
    };
    setViewport(nextViewport);
    // Reviewers can still pan/zoom to browse — just don't try to persist it (would 403).
    if (isReviewer) return;
    void saveCanvas({ ...canvas, viewport: nextViewport });
  };

  const resetViewport = () => {
    if (!canvas) return;
    setViewport(defaultViewport);
    if (isReviewer) return;
    void saveCanvas({ ...canvas, viewport: defaultViewport });
  };

  const pan = (deltaX: number, deltaY: number) => {
    if (!canvas) return;
    const nextViewport = {
      ...viewport,
      x: viewport.x + deltaX,
      y: viewport.y + deltaY,
    };
    setViewport(nextViewport);
    if (isReviewer) return;
    void saveCanvas({ ...canvas, viewport: nextViewport });
  };

  if (!projectId) {
    return (
      <section className="ff-architecture-page">
        <div className="ff-state-banner error">Select a project before opening the Architecture Designer.</div>
      </section>
    );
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
          {!isReviewer && (
            <>
              <button className="ff-button ff-button-primary" type="button" onClick={openCreateDialog}>Add Node</button>
              <button
                className={connectSourceId ? 'ff-button ff-button-primary' : 'ff-button'}
                type="button"
                disabled={!selectedNode}
                onClick={() => setConnectSourceId(selectedNode?.id || null)}
              >
                Connect
              </button>
            </>
          )}
          <button className="ff-button" type="button" onClick={loadCanvas}>Refresh</button>
        </div>
      </div>

      {isReviewer && (
        <div className="ff-state-banner">
          <span>You have read-only access to this architecture diagram.</span>
        </div>
      )}

      {(isLoading || isSaving || error || notice) && (
        <div className={`ff-state-banner ${error ? 'error' : ''}`}>
          <span>{error || notice || (isLoading ? 'Loading architecture canvas...' : 'Saving canvas...')}</span>
          {error && <button type="button" onClick={loadCanvas}>Retry</button>}
        </div>
      )}

      <div className="ff-architecture-workspace">
        <div className="ff-architecture-toolbar" aria-label="Canvas toolbar">
          <button type="button" onClick={() => zoom(0.1)}>Zoom in</button>
          <button type="button" onClick={() => zoom(-0.1)}>Zoom out</button>
          <button type="button" onClick={() => pan(80, 0)}>Pan left</button>
          <button type="button" onClick={() => pan(-80, 0)}>Pan right</button>
          <button type="button" onClick={() => pan(0, 80)}>Pan up</button>
          <button type="button" onClick={() => pan(0, -80)}>Pan down</button>
          <button type="button" onClick={resetViewport}>Reset view</button>
          <span>{Math.round(viewport.zoom * 100)}%</span>
        </div>

        <div className="ff-architecture-layout">
          <div className="ff-architecture-canvas" ref={canvasRef}>
            <div
              className="ff-architecture-stage"
              style={{
                transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
              }}
            >
              <svg className="ff-architecture-edges" aria-hidden="true">
                {edges.map((edge) => {
                  const source = nodeMap.get(edge.source);
                  const target = nodeMap.get(edge.target);
                  if (!source || !target) return null;
                  const sourceX = source.position.x + 190;
                  const sourceY = source.position.y + 54;
                  const targetX = target.position.x;
                  const targetY = target.position.y + 54;
                  const midX = sourceX + (targetX - sourceX) / 2;

                  return (
                    <g key={edge.id}>
                      <path
                        d={`M ${sourceX} ${sourceY} C ${midX} ${sourceY}, ${midX} ${targetY}, ${targetX} ${targetY}`}
                        markerEnd="url(#architecture-arrow)"
                      />
                    </g>
                  );
                })}
                <defs>
                  <marker id="architecture-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                    <path d="M 0 0 L 8 4 L 0 8 z" />
                  </marker>
                </defs>
              </svg>

              {nodes.length === 0 && !isLoading && (
                <div className="ff-architecture-empty">
                  <strong>No architecture nodes yet</strong>
                  {isReviewer ? (
                    <p>This project doesn't have an architecture diagram yet.</p>
                  ) : (
                    <>
                      <p>Add a frontend, API, service, database, or external system node to start mapping the app.</p>
                      <button className="ff-button ff-button-primary" type="button" onClick={openCreateDialog}>Add Node</button>
                    </>
                  )}
                </div>
              )}

              {nodes.map((node) => {
                const meta = nodeTypeMeta(node.data.nodeType);
                const isSelected = selectedNodeId === node.id;
                const isConnectSource = connectSourceId === node.id;

                return (
                  <button
                    className={`ff-architecture-node ${node.data.nodeType} ${isSelected ? 'selected' : ''} ${isConnectSource ? 'connect-source' : ''} ${isReviewer ? 'read-only' : ''}`}
                    key={node.id}
                    type="button"
                    style={{ left: node.position.x, top: node.position.y }}
                    onClick={() => void handleNodeClick(node)}
                    onDoubleClick={() => openEditDialog(node)}
                    onPointerDown={(event) => handleNodePointerDown(event, node)}
                    onPointerMove={handleNodePointerMove}
                    onPointerUp={() => void persistDrag()}
                  >
                    <span className="ff-architecture-node-icon">{meta.icon}</span>
                    <span className="ff-architecture-node-copy">
                      <strong>{node.data.title}</strong>
                      <small>{meta.label}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <aside className="ff-architecture-details">
            <div className="ff-section-header">
              <h2>Details</h2>
              <span>{nodes.length} nodes</span>
            </div>

            {connectSourceId && (
              <div className="ff-architecture-connect-state">
                Select a target node to create a dependency from {nodeMap.get(connectSourceId)?.data.title}.
              </div>
            )}

            {selectedNode ? (
              <div className="ff-architecture-detail-card">
                <span className={`ff-architecture-type ${selectedNode.data.nodeType}`}>
                  {nodeTypeMeta(selectedNode.data.nodeType).label}
                </span>
                <h3>{selectedNode.data.title}</h3>
                <p>{selectedNode.data.description || 'No description yet.'}</p>
                {!isReviewer && (
                  <div className="ff-architecture-detail-actions">
                    <button type="button" onClick={() => openEditDialog(selectedNode)}>Edit</button>
                    <button type="button" onClick={() => void handleDeleteNode(selectedNode.id)}>Delete</button>
                  </div>
                )}
              </div>
            ) : (
              <div className="ff-empty-state">Select a node to inspect, edit, delete, or connect it.</div>
            )}

            <div className="ff-architecture-edge-list">
              <div className="ff-section-header">
                <h2>Connections</h2>
                <span>{edges.length}</span>
              </div>
              {edges.length === 0 ? (
                <div className="ff-empty-state">No connections yet.</div>
              ) : edges.map((edge) => (
                <article key={edge.id}>
                  <strong>{edge.label || 'Dependency'}</strong>
                  <p>{nodeMap.get(edge.source)?.data.title || edge.source} to {nodeMap.get(edge.target)?.data.title || edge.target}</p>
                  {!isReviewer && (
                    <button type="button" onClick={() => void handleDeleteEdge(edge.id)}>Remove</button>
                  )}
                </article>
              ))}
            </div>
          </aside>
        </div>
      </div>

      {isDialogOpen && (
        <div className="ff-architecture-dialog-layer" role="presentation">
          <button className="ff-architecture-dialog-backdrop" type="button" aria-label="Close dialog" onClick={closeDialog} />
          <form className="ff-architecture-dialog" onSubmit={handleSubmitNode}>
            <div className="ff-section-header">
              <h2>{editingNode ? 'Edit Node' : 'Add Node'}</h2>
              <button className="ff-icon-close" type="button" onClick={closeDialog}>x</button>
            </div>
            <label>
              <span>Title</span>
              <input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="Customer API"
                required
              />
            </label>
            <label>
              <span>Type</span>
              <select
                value={form.nodeType}
                onChange={(event) => setForm({ ...form, nodeType: event.target.value as ArchitectureNodeType })}
              >
                {nodeTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Description</span>
              <textarea
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="What this component owns or depends on"
              />
            </label>
            <div className="ff-architecture-dialog-actions">
              <button className="ff-button" type="button" onClick={closeDialog}>Cancel</button>
              <button className="ff-button ff-button-primary" type="submit">{editingNode ? 'Save Node' : 'Create Node'}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

export default ArchitectureDesignerPage;
