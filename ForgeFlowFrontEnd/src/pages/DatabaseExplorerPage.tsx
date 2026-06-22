import { useCallback, useEffect, useMemo, useState } from 'react';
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
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { getDatabaseErd, type DatabaseErdData, type DatabaseErdEdge, type DatabaseErdNode, type DatabaseErdNodeData } from '../api/databaseErdApi';
import type { ProjectSummary } from '../api/dashboardApi';

type DatabaseExplorerPageProps = {
  project: ProjectSummary | null;
};

type DatabaseFlowNode = Node<DatabaseErdNodeData, 'modelNode'>;

const columnWidth = 360;
const rowHeight = 300;

const sortedFields = (data: DatabaseErdNodeData) => [...data.fields]
  .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

const modelLabel = (node: DatabaseErdNode) => `${node.data.app_label}.${node.data.name}`;

const getRelationshipLabel = (edge: DatabaseErdEdge) => (
  edge.data.relationship_type_display || edge.label || edge.data.relationship_type || 'Relationship'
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
  const occupied = new Set<string>();

  return [...nodes]
    .sort((a, b) => (
      a.position.y - b.position.y
      || a.position.x - b.position.x
      || modelLabel(a).localeCompare(modelLabel(b))
    ))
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

export function DatabaseExplorerPage({ project }: DatabaseExplorerPageProps) {
  const projectId = project?.id;
  const [data, setData] = useState<DatabaseErdData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadErd = useCallback(async () => {
    if (!projectId) return;

    setIsLoading(true);
    setError(null);
    setData(null);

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

  const flowNodes = useMemo(() => toReactFlowNodes(data?.nodes || []), [data?.nodes]);
  const flowEdges = useMemo(() => toReactFlowEdges(data?.edges || []), [data?.edges]);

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
          <strong>{data?.metadata.model_count ?? flowNodes.length}</strong>
        </div>
        <div>
          <span>Relationships</span>
          <strong>{data?.metadata.relationship_count ?? flowEdges.length}</strong>
        </div>
        <div>
          <span>Project</span>
          <strong>{data?.project.name || project.name}</strong>
        </div>
      </div>

      <div className="ff-architecture-workspace">
        <div className="ff-database-canvas" data-testid="database-react-flow-canvas">
          {flowNodes.length === 0 && !isLoading ? (
            <div className="ff-architecture-empty">
              <strong>No database models yet</strong>
              <p>Create models and relationships in Models & Routing, then refresh this ERD.</p>
            </div>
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
    </section>
  );
}

export default DatabaseExplorerPage;
