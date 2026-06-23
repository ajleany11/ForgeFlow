import { useCallback, useEffect, useMemo, useState } from 'react';
<<<<<<< HEAD
import { getDatabaseErd, type DatabaseErdData, type DatabaseErdEdge, type DatabaseErdNode } from '../api/databaseErdApi';
=======
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeMouseHandler,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { getDatabaseErd, type DatabaseErdData, type DatabaseErdEdge, type DatabaseErdNode, type DatabaseErdNodeData } from '../api/databaseErdApi';
>>>>>>> origin/T-032DatabaseExplorerERDUI
import type { ProjectSummary } from '../api/dashboardApi';

type DatabaseExplorerPageProps = {
  project: ProjectSummary | null;
};

<<<<<<< HEAD
type Viewport = {
  x: number;
  y: number;
  zoom: number;
};

type LayoutNode = DatabaseErdNode & {
  layoutPosition: {
    x: number;
    y: number;
  };
};

const defaultViewport: Viewport = { x: 24, y: 24, zoom: 1 };
const tableWidth = 280;
const tableHeaderHeight = 84;
const fieldRowHeight = 32;
const tableMinHeight = 188;
const columnWidth = 360;
const rowHeight = 300;

const clampZoom = (zoom: number) => Math.min(1.8, Math.max(0.45, Number(zoom.toFixed(2))));

const sortedFields = (node: DatabaseErdNode) => [...node.data.fields]
  .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

const getTableHeight = (node: DatabaseErdNode) => (
  Math.max(tableMinHeight, tableHeaderHeight + sortedFields(node).length * fieldRowHeight + 20)
);

=======
type DatabaseFlowNode = Node<DatabaseErdNodeData, 'modelNode'>;

const columnWidth = 360;
const rowHeight = 300;
const emptyErdNodes: DatabaseErdNode[] = [];
const emptyErdEdges: DatabaseErdEdge[] = [];

const sortedFields = (data: DatabaseErdNodeData) => [...data.fields]
  .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

>>>>>>> origin/T-032DatabaseExplorerERDUI
const modelLabel = (node: DatabaseErdNode) => `${node.data.app_label}.${node.data.name}`;

const getRelationshipLabel = (edge: DatabaseErdEdge) => (
  edge.data.relationship_type_display || edge.label || edge.data.relationship_type || 'Relationship'
);

<<<<<<< HEAD
function layoutNodes(nodes: DatabaseErdNode[]): LayoutNode[] {
=======
const relationModelLabel = (node?: DatabaseErdNode) => (
  node ? `${node.data.app_label}.${node.data.name}` : 'Unknown model'
);

function layoutPosition(node: DatabaseErdNode, index: number, occupied: Set<string>) {
  let col = Number.isFinite(node.position.x) && node.position.x > 0
    ? Math.round(node.position.x / columnWidth)
    : index % 3;
  let row = Number.isFinite(node.position.y) && node.position.y > 0
    ? Math.round(node.position.y / rowHeight)
    : Math.floor(index / 3);

  while (occupied.has(`${col}:${row}`)) {
    col += 1;
    if (col > 2) {
      col = 0;
      row += 1;
    }
  }
  occupied.add(`${col}:${row}`);

  return {
    x: 60 + col * columnWidth,
    y: 70 + row * rowHeight,
  };
}

function toReactFlowNodes(nodes: DatabaseErdNode[]): DatabaseFlowNode[] {
>>>>>>> origin/T-032DatabaseExplorerERDUI
  const occupied = new Set<string>();

  return [...nodes]
    .sort((a, b) => (
      a.position.y - b.position.y
      || a.position.x - b.position.x
      || modelLabel(a).localeCompare(modelLabel(b))
    ))
<<<<<<< HEAD
    .map((node, index) => {
      let col = Number.isFinite(node.position.x) && node.position.x > 0
        ? Math.round(node.position.x / columnWidth)
        : index % 3;
      let row = Number.isFinite(node.position.y) && node.position.y > 0
        ? Math.round(node.position.y / rowHeight)
        : Math.floor(index / 3);

      while (occupied.has(`${col}:${row}`)) {
        col += 1;
        if (col > 2) {
          col = 0;
          row += 1;
        }
      }
      occupied.add(`${col}:${row}`);

      return {
        ...node,
        layoutPosition: {
          x: 60 + col * columnWidth,
          y: 70 + row * rowHeight,
        },
      };
    });
}

function getPairOffset(edge: DatabaseErdEdge, edges: DatabaseErdEdge[]) {
  const pairEdges = edges.filter((item) => item.source === edge.source && item.target === edge.target);
  const index = pairEdges.findIndex((item) => item.id === edge.id);
  const center = (pairEdges.length - 1) / 2;
  return (index - center) * 28;
=======
    .map((node, index) => ({
      id: node.id,
      type: 'modelNode',
      position: layoutPosition(node, index, occupied),
      data: node.data,
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
    }));
}

function toReactFlowEdges(edges: DatabaseErdEdge[]): Edge[] {
  const pairCounts = new Map<string, number>();

  return edges.map((edge) => {
    const pairKey = `${edge.source}:${edge.target}`;
    const pairIndex = pairCounts.get(pairKey) || 0;
    pairCounts.set(pairKey, pairIndex + 1);
    const isManyToMany = edge.data.relationship_type === 'mtm' || edge.animated;

    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: 'smoothstep',
      label: getRelationshipLabel(edge),
      animated: isManyToMany,
      data: edge.data,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 18,
        height: 18,
        color: '#647395',
      },
      style: {
        stroke: isManyToMany ? '#8f53b5' : '#647395',
        strokeDasharray: isManyToMany ? '8 7' : undefined,
        strokeWidth: 2,
      },
      labelStyle: {
        fill: '#39435c',
        fontSize: 12,
        fontWeight: 900,
      },
      labelBgStyle: {
        fill: '#f8faff',
        fillOpacity: 0.92,
      },
      pathOptions: {
        offset: pairIndex * 24,
      },
    };
  });
}

function DatabaseTableNode({ data }: NodeProps<DatabaseFlowNode>) {
  const fields = sortedFields(data);

  return (
    <article className="ff-database-table">
      <Handle className="ff-database-handle" type="target" position={Position.Left} />
      <header>
        <span>{data.app_label}</span>
        <strong>{data.name}</strong>
        {data.description && <p>{data.description}</p>}
      </header>
      <div className="ff-database-fields">
        {fields.length > 0 ? fields.map((field) => {
          const isPrimaryKey = field.name === 'id';

          return (
            <div className={isPrimaryKey ? 'primary-key' : ''} key={field.id}>
              <span>{isPrimaryKey ? 'PK' : field.required ? 'REQ' : ''}</span>
              <strong>{field.name}</strong>
              <em>{field.field_type_display || field.field_type}</em>
            </div>
          );
        }) : (
          <div className="ff-database-no-fields">No fields defined</div>
        )}
      </div>
      <Handle className="ff-database-handle" type="source" position={Position.Right} />
    </article>
  );
}

const nodeTypes = {
  modelNode: DatabaseTableNode,
};

type DatabaseModelDetailPanelProps = {
  selectedNode: DatabaseErdNode | null;
  nodes: DatabaseErdNode[];
  edges: DatabaseErdEdge[];
  onClose: () => void;
};

function RelationshipList({
  emptyLabel,
  edges,
  getRelatedNode,
}: {
  emptyLabel: string;
  edges: DatabaseErdEdge[];
  getRelatedNode: (edge: DatabaseErdEdge) => DatabaseErdNode | undefined;
}) {
  if (edges.length === 0) {
    return <div className="ff-database-detail-empty">{emptyLabel}</div>;
  }

  return (
    <div className="ff-database-detail-relationships">
      {edges.map((edge) => {
        const relatedNode = getRelatedNode(edge);

        return (
          <article key={edge.id}>
            <div>
              <strong>{relationModelLabel(relatedNode)}</strong>
              <span>{getRelationshipLabel(edge)}</span>
            </div>
            {edge.data.field_name && <p>Field: {edge.data.field_name}</p>}
            <p>{edge.data.required ? 'Required relationship' : 'Optional relationship'}</p>
            {edge.data.help_text && <p>{edge.data.help_text}</p>}
          </article>
        );
      })}
    </div>
  );
}

function DatabaseModelDetailPanel({ selectedNode, nodes, edges, onClose }: DatabaseModelDetailPanelProps) {
  const nodeById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const incomingEdges = useMemo(() => (
    selectedNode ? edges.filter((edge) => edge.target === selectedNode.id) : emptyErdEdges
  ), [edges, selectedNode]);
  const outgoingEdges = useMemo(() => (
    selectedNode ? edges.filter((edge) => edge.source === selectedNode.id) : emptyErdEdges
  ), [edges, selectedNode]);
  const relationshipFields = useMemo(() => {
    const fieldLabels = new Map<string, string>();
    outgoingEdges.forEach((edge) => {
      if (edge.data.field_name) {
        fieldLabels.set(edge.data.field_name, getRelationshipLabel(edge));
      }
    });
    return fieldLabels;
  }, [outgoingEdges]);

  if (!selectedNode) {
    return (
      <aside className="ff-database-detail-panel collapsed" aria-label="Model details">
        <div className="ff-database-detail-empty">
          <strong>Select a table</strong>
          <p>Click a table in the ERD to inspect fields, keys, and relationships.</p>
        </div>
      </aside>
    );
  }

  const fields = sortedFields(selectedNode.data);

  return (
    <aside className="ff-database-detail-panel" aria-label={`${selectedNode.data.name} details`}>
      <div className="ff-database-detail-header">
        <div>
          <span>{selectedNode.data.app_label}</span>
          <h2>{selectedNode.data.name}</h2>
          <p>{selectedNode.data.description || 'No description yet.'}</p>
        </div>
        <button type="button" aria-label="Close model details" onClick={onClose}>x</button>
      </div>

      <div className="ff-database-detail-metrics">
        <div>
          <span>Fields</span>
          <strong>{fields.length}</strong>
        </div>
        <div>
          <span>Incoming</span>
          <strong>{incomingEdges.length}</strong>
        </div>
        <div>
          <span>Outgoing</span>
          <strong>{outgoingEdges.length}</strong>
        </div>
      </div>

      <section className="ff-database-detail-section">
        <div className="ff-section-header">
          <h3>Fields</h3>
          <span>{fields.length}</span>
        </div>
        {fields.length === 0 ? (
          <div className="ff-database-detail-empty">No fields defined for this model.</div>
        ) : (
          <div className="ff-database-detail-fields">
            {fields.map((field) => {
              const isPrimaryKey = field.name === 'id';
              const relationshipLabel = relationshipFields.get(field.name);

              return (
                <article key={field.id}>
                  <div>
                    <strong>{field.name}</strong>
                    <span>{field.field_type_display || field.field_type}</span>
                  </div>
                  <div className="ff-database-detail-badges">
                    {isPrimaryKey && <span>PK</span>}
                    {relationshipLabel && <span>{relationshipLabel}</span>}
                    {field.required && <span>Required</span>}
                    {field.unique && <span>Unique</span>}
                  </div>
                  {field.default && <p>Default: {field.default}</p>}
                  {field.help_text && <p>{field.help_text}</p>}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="ff-database-detail-section">
        <div className="ff-section-header">
          <h3>Outgoing Relationships</h3>
          <span>{outgoingEdges.length}</span>
        </div>
        <RelationshipList
          emptyLabel="No outgoing relationships."
          edges={outgoingEdges}
          getRelatedNode={(edge) => nodeById.get(edge.target)}
        />
      </section>

      <section className="ff-database-detail-section">
        <div className="ff-section-header">
          <h3>Incoming Relationships</h3>
          <span>{incomingEdges.length}</span>
        </div>
        <RelationshipList
          emptyLabel="No incoming relationships."
          edges={incomingEdges}
          getRelatedNode={(edge) => nodeById.get(edge.source)}
        />
      </section>
    </aside>
  );
>>>>>>> origin/T-032DatabaseExplorerERDUI
}

export function DatabaseExplorerPage({ project }: DatabaseExplorerPageProps) {
  const projectId = project?.id;
  const [data, setData] = useState<DatabaseErdData | null>(null);
<<<<<<< HEAD
  const [viewport, setViewport] = useState<Viewport>(defaultViewport);
=======
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
>>>>>>> origin/T-032DatabaseExplorerERDUI
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadErd = useCallback(async () => {
    if (!projectId) return;

    setIsLoading(true);
    setError(null);
    setData(null);
<<<<<<< HEAD
    setViewport(defaultViewport);
=======
    setSelectedNodeId(null);
>>>>>>> origin/T-032DatabaseExplorerERDUI

    try {
      const nextData = await getDatabaseErd(projectId);
      setData(nextData);
    } catch {
      setData(null);
      setError('Unable to load the database ERD from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadErd();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadErd]);

<<<<<<< HEAD
  const nodes = useMemo(() => layoutNodes(data?.nodes || []), [data?.nodes]);
  const nodeMap = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const edges = data?.edges || [];
  const stageWidth = Math.max(1100, ...nodes.map((node) => node.layoutPosition.x + tableWidth + 160));
  const stageHeight = Math.max(720, ...nodes.map((node) => node.layoutPosition.y + getTableHeight(node) + 160));

  const zoom = (delta: number) => {
    setViewport((current) => ({ ...current, zoom: clampZoom(current.zoom + delta) }));
  };

  const pan = (deltaX: number, deltaY: number) => {
    setViewport((current) => ({ ...current, x: current.x + deltaX, y: current.y + deltaY }));
  };

  const resetView = () => {
    setViewport(defaultViewport);
  };
=======
  const erdNodes = data?.nodes || emptyErdNodes;
  const erdEdges = data?.edges || emptyErdEdges;
  const selectedNode = erdNodes.find((node) => node.id === selectedNodeId) || null;
  const flowNodes = useMemo(() => (
    toReactFlowNodes(erdNodes).map((node) => ({
      ...node,
      selected: node.id === selectedNodeId,
    }))
  ), [erdNodes, selectedNodeId]);
  const flowEdges = useMemo(() => toReactFlowEdges(erdEdges), [erdEdges]);
  const handleNodeClick: NodeMouseHandler<DatabaseFlowNode> = useCallback((_, node) => {
    setSelectedNodeId(node.id);
  }, []);
>>>>>>> origin/T-032DatabaseExplorerERDUI

  if (!projectId) {
    return (
      <section className="ff-database-page" aria-labelledby="database-explorer-title">
        <div className="ff-state-banner error">Select a project before opening the Database Explorer.</div>
      </section>
    );
  }

  return (
    <section className="ff-database-page" aria-labelledby="database-explorer-title">
      <div className="ff-architecture-header">
        <div>
          <span className="ff-feature-kicker">Database map</span>
          <h1 id="database-explorer-title">Database Explorer</h1>
          <p>Review the live entity relationship diagram generated from models and relationships in {project?.name || 'this project'}.</p>
        </div>
        <div className="ff-architecture-actions">
          <button className="ff-button ff-button-primary" type="button" onClick={loadErd}>Refresh ERD</button>
<<<<<<< HEAD
          <button className="ff-button" type="button" onClick={resetView}>Reset View</button>
=======
>>>>>>> origin/T-032DatabaseExplorerERDUI
        </div>
      </div>

      {(isLoading || error) && (
        <div className={`ff-state-banner ${error ? 'error' : ''}`} role={error ? 'alert' : 'status'}>
          <span>{error || 'Loading database ERD...'}</span>
          {error && <button type="button" onClick={loadErd}>Retry</button>}
        </div>
      )}

      <div className="ff-database-summary" aria-label="ERD summary">
        <div>
          <span>Models</span>
<<<<<<< HEAD
          <strong>{data?.metadata.model_count ?? nodes.length}</strong>
        </div>
        <div>
          <span>Relationships</span>
          <strong>{data?.metadata.relationship_count ?? edges.length}</strong>
=======
          <strong>{data?.metadata.model_count ?? flowNodes.length}</strong>
        </div>
        <div>
          <span>Relationships</span>
          <strong>{data?.metadata.relationship_count ?? erdEdges.length}</strong>
>>>>>>> origin/T-032DatabaseExplorerERDUI
        </div>
        <div>
          <span>Project</span>
          <strong>{data?.project.name || project.name}</strong>
        </div>
      </div>

<<<<<<< HEAD
      <div className="ff-architecture-workspace">
        <div className="ff-architecture-toolbar" aria-label="ERD controls">
          <button type="button" onClick={() => zoom(0.1)}>Zoom in</button>
          <button type="button" onClick={() => zoom(-0.1)}>Zoom out</button>
          <button type="button" onClick={() => pan(80, 0)}>Pan right</button>
          <button type="button" onClick={() => pan(-80, 0)}>Pan left</button>
          <button type="button" onClick={() => pan(0, 80)}>Pan down</button>
          <button type="button" onClick={() => pan(0, -80)}>Pan up</button>
          <span>{Math.round(viewport.zoom * 100)}%</span>
        </div>

        <div className="ff-database-canvas">
          <div
            className="ff-database-stage"
            style={{
              width: stageWidth,
              height: stageHeight,
              transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
            }}
          >
            <svg className="ff-database-edges" width={stageWidth} height={stageHeight} aria-label="ERD relationships">
              {edges.map((edge) => {
                const source = nodeMap.get(edge.source);
                const target = nodeMap.get(edge.target);
                if (!source || !target) return null;

                const sourceHeight = getTableHeight(source);
                const targetHeight = getTableHeight(target);
                const sourceX = source.layoutPosition.x + tableWidth;
                const sourceY = source.layoutPosition.y + sourceHeight / 2;
                const targetX = target.layoutPosition.x;
                const targetY = target.layoutPosition.y + targetHeight / 2;
                const midX = sourceX + (targetX - sourceX) / 2;
                const offset = getPairOffset(edge, edges);
                const labelX = midX + offset;
                const labelY = sourceY + (targetY - sourceY) / 2 - 8;

                return (
                  <g className={edge.animated ? 'animated' : ''} key={edge.id}>
                    <path
                      d={`M ${sourceX} ${sourceY} C ${midX + offset} ${sourceY}, ${midX + offset} ${targetY}, ${targetX} ${targetY}`}
                      markerEnd="url(#database-arrow)"
                    />
                    <text x={labelX} y={labelY}>{getRelationshipLabel(edge)}</text>
                  </g>
                );
              })}
              <defs>
                <marker id="database-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M 0 0 L 8 4 L 0 8 z" />
                </marker>
              </defs>
            </svg>

            {nodes.length === 0 && !isLoading ? (
=======
      <div className="ff-database-explorer-layout">
        <div className="ff-architecture-workspace">
          <div className="ff-database-canvas" data-testid="database-react-flow-canvas">
            {flowNodes.length === 0 && !isLoading ? (
>>>>>>> origin/T-032DatabaseExplorerERDUI
              <div className="ff-architecture-empty">
                <strong>No database models yet</strong>
                <p>Create models and relationships in Models & Routing, then refresh this ERD.</p>
              </div>
<<<<<<< HEAD
            ) : nodes.map((node) => {
              const fields = sortedFields(node);

              return (
                <article
                  className="ff-database-table"
                  key={node.id}
                  style={{
                    left: node.layoutPosition.x,
                    top: node.layoutPosition.y,
                    minHeight: getTableHeight(node),
                  }}
                >
                  <header>
                    <span>{node.data.app_label}</span>
                    <strong>{node.data.name}</strong>
                    {node.data.description && <p>{node.data.description}</p>}
                  </header>
                  <div className="ff-database-fields">
                    {fields.length > 0 ? fields.map((field) => {
                      const isPrimaryKey = field.name === 'id';

                      return (
                        <div className={isPrimaryKey ? 'primary-key' : ''} key={field.id}>
                          <span>{isPrimaryKey ? 'PK' : field.required ? 'REQ' : ''}</span>
                          <strong>{field.name}</strong>
                          <em>{field.field_type_display || field.field_type}</em>
                        </div>
                      );
                    }) : (
                      <div className="ff-database-no-fields">No fields defined</div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
=======
            ) : (
              <ReactFlow
                nodes={flowNodes}
                edges={flowEdges}
                nodeTypes={nodeTypes}
                fitView
                fitViewOptions={{ padding: 0.22 }}
                minZoom={0.35}
                maxZoom={1.8}
                nodesDraggable={false}
                nodesConnectable={false}
                elementsSelectable
                onNodeClick={handleNodeClick}
              >
                <Background color="#dce5f3" gap={28} />
                <MiniMap
                  pannable
                  zoomable
                  nodeColor="#6546d8"
                  maskColor="rgba(248, 250, 255, 0.72)"
                />
                <Controls showInteractive={false} />
              </ReactFlow>
            )}
          </div>
        </div>
        <DatabaseModelDetailPanel
          selectedNode={selectedNode}
          nodes={erdNodes}
          edges={erdEdges}
          onClose={() => setSelectedNodeId(null)}
        />
>>>>>>> origin/T-032DatabaseExplorerERDUI
      </div>
    </section>
  );
}

export default DatabaseExplorerPage;
