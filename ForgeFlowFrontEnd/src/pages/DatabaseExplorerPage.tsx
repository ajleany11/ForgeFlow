import { useCallback, useEffect, useMemo, useState } from 'react';
import { getDatabaseErd, type DatabaseErdData, type DatabaseErdEdge, type DatabaseErdNode } from '../api/databaseErdApi';
import type { ProjectSummary } from '../api/dashboardApi';

type DatabaseExplorerPageProps = {
  project: ProjectSummary | null;
};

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

const modelLabel = (node: DatabaseErdNode) => `${node.data.app_label}.${node.data.name}`;

const getRelationshipLabel = (edge: DatabaseErdEdge) => (
  edge.data.relationship_type_display || edge.label || edge.data.relationship_type || 'Relationship'
);

function layoutNodes(nodes: DatabaseErdNode[]): LayoutNode[] {
  const occupied = new Set<string>();

  return [...nodes]
    .sort((a, b) => (
      a.position.y - b.position.y
      || a.position.x - b.position.x
      || modelLabel(a).localeCompare(modelLabel(b))
    ))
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
}

export function DatabaseExplorerPage({ project }: DatabaseExplorerPageProps) {
  const projectId = project?.id;
  const [data, setData] = useState<DatabaseErdData | null>(null);
  const [viewport, setViewport] = useState<Viewport>(defaultViewport);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadErd = useCallback(async () => {
    if (!projectId) return;

    setIsLoading(true);
    setError(null);
    setData(null);
    setViewport(defaultViewport);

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
          <button className="ff-button" type="button" onClick={resetView}>Reset View</button>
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
          <strong>{data?.metadata.model_count ?? nodes.length}</strong>
        </div>
        <div>
          <span>Relationships</span>
          <strong>{data?.metadata.relationship_count ?? edges.length}</strong>
        </div>
        <div>
          <span>Project</span>
          <strong>{data?.project.name || project.name}</strong>
        </div>
      </div>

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
              <div className="ff-architecture-empty">
                <strong>No database models yet</strong>
                <p>Create models and relationships in Models & Routing, then refresh this ERD.</p>
              </div>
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
      </div>
    </section>
  );
}

export default DatabaseExplorerPage;
