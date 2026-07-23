import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Scan, X } from 'lucide-react';
import {
  MarkerType,
  type Edge,
  type NodeMouseHandler,
  type ReactFlowInstance,
} from '@xyflow/react';
import {
  getDatabaseErd,
  type DatabaseErdData,
  type DatabaseErdEdge,
  type DatabaseErdEdgeData,
  type DatabaseErdNode,
} from '../api/databaseErdApi';
import type { ProjectSummary } from '../api/dashboardApi';
import {
  DatabaseTableNode,
  type DatabaseTableFlowNode,
} from '../components/Graph/DatabaseTableNode';
import { ForgeFlowGraphCanvas } from '../components/Graph/ForgeFlowGraphCanvas';
import { GraphEmptyState } from '../components/Graph/GraphEmptyState';
import { GraphLegend } from '../components/Graph/GraphLegend';
import { layoutGridGraph } from '../components/Graph/graphLayout';
import { GRAPH_EMPTY_ICONS } from '../components/Graph/graphTheme';

type DatabaseExplorerPageProps = { project: ProjectSummary | null };
type DatabaseFlowEdge = Edge<DatabaseErdEdgeData & Record<string, unknown>>;

const databaseNodeTypes = { databaseTable: DatabaseTableNode };
const databaseLegend = [
  { label: 'Primary key', abbreviation: 'PK' },
  { label: 'Required', abbreviation: 'REQ' },
  { label: 'Unique', abbreviation: 'UNIQUE' },
  { label: 'Indexed', abbreviation: 'IDX' },
];

const sortedFields = (node: DatabaseErdNode) => [...node.data.fields]
  .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
const modelLabel = (node: DatabaseErdNode) => `${node.data.app_label}.${node.data.name}`;
const getRelationshipLabel = (edge: DatabaseErdEdge) => (
  edge.data.relationship_type_display || edge.label || edge.data.relationship_type || 'Relationship'
);
const relationModelLabel = (node?: DatabaseErdNode) => node ? modelLabel(node) : 'Unknown model';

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
  if (edges.length === 0) return <div className="ff-database-detail-empty">{emptyLabel}</div>;
  return (
    <div className="ff-database-detail-relationships">
      {edges.map((edge) => {
        const relatedNode = getRelatedNode(edge);
        return (
          <article key={edge.id}>
            <div><strong>{relationModelLabel(relatedNode)}</strong><span>{getRelationshipLabel(edge)}</span></div>
            {edge.data.field_name ? <p>Field: {edge.data.field_name}</p> : null}
            <p>{edge.data.required ? 'Required relationship' : 'Optional relationship'}</p>
            {edge.data.help_text ? <p>{edge.data.help_text}</p> : null}
          </article>
        );
      })}
    </div>
  );
}

function DatabaseModelDetailPanel({ selectedNode, nodes, edges, onClose }: DatabaseModelDetailPanelProps) {
  const nodeById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const incomingEdges = useMemo(() => selectedNode ? edges.filter((edge) => edge.target === selectedNode.id) : [], [edges, selectedNode]);
  const outgoingEdges = useMemo(() => selectedNode ? edges.filter((edge) => edge.source === selectedNode.id) : [], [edges, selectedNode]);
  const relationshipFields = useMemo(() => {
    const fieldLabels = new Map<string, string>();
    outgoingEdges.forEach((edge) => {
      if (edge.data.field_name) fieldLabels.set(edge.data.field_name, getRelationshipLabel(edge));
    });
    return fieldLabels;
  }, [outgoingEdges]);

  if (!selectedNode) {
    return (
      <aside className="ff-database-detail-panel collapsed" aria-label="Model details">
        <div className="ff-database-detail-empty"><strong>Select a table</strong><p>Click a table in the ERD to inspect fields, keys, and relationships.</p></div>
      </aside>
    );
  }

  const fields = sortedFields(selectedNode);
  return (
    <aside className="ff-database-detail-panel" aria-label={`${selectedNode.data.name} details`}>
      <div className="ff-database-detail-header">
        <div><span>{selectedNode.data.app_label}</span><h2>{selectedNode.data.name}</h2><p>{selectedNode.data.description || 'No description yet.'}</p></div>
        <button type="button" aria-label="Close model details" onClick={onClose}><X size={15} /></button>
      </div>
      <div className="ff-database-detail-metrics">
        <div><span>Fields</span><strong>{fields.length}</strong></div>
        <div><span>Incoming</span><strong>{incomingEdges.length}</strong></div>
        <div><span>Outgoing</span><strong>{outgoingEdges.length}</strong></div>
      </div>
      <section className="ff-database-detail-section">
        <div className="ff-section-header"><h3>Fields</h3><span>{fields.length}</span></div>
        {fields.length === 0 ? <div className="ff-database-detail-empty">No fields defined for this model.</div> : (
          <div className="ff-database-detail-fields">
            {fields.map((field) => {
              const isPrimaryKey = field.name === 'id';
              const relationshipLabel = relationshipFields.get(field.name);
              return (
                <article key={field.id}>
                  <div><strong>{field.name}</strong><span>{field.field_type_display || field.field_type}</span></div>
                  <div className="ff-database-field-flags">
                    {isPrimaryKey ? <span>PK</span> : null}
                    {relationshipLabel ? <span>{relationshipLabel}</span> : null}
                    {field.required ? <span>Required</span> : null}
                    {field.unique ? <span>Unique</span> : null}
                    {field.indexed ? <span>Indexed</span> : null}
                  </div>
                  {field.help_text ? <p>{field.help_text}</p> : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
      <section className="ff-database-detail-section">
        <div className="ff-section-header"><h3>Outgoing relationships</h3><span>{outgoingEdges.length}</span></div>
        <RelationshipList emptyLabel="No outgoing relationships." edges={outgoingEdges} getRelatedNode={(edge) => nodeById.get(edge.target)} />
      </section>
      <section className="ff-database-detail-section">
        <div className="ff-section-header"><h3>Incoming relationships</h3><span>{incomingEdges.length}</span></div>
        <RelationshipList emptyLabel="No incoming relationships." edges={incomingEdges} getRelatedNode={(edge) => nodeById.get(edge.source)} />
      </section>
    </aside>
  );
}

const mapNodes = (data: DatabaseErdData): DatabaseTableFlowNode[] => {
  const sorted = [...data.nodes].sort((a, b) => (
    a.position.y - b.position.y || a.position.x - b.position.x || modelLabel(a).localeCompare(modelLabel(b))
  ));
  const nodes = sorted.map((node) => ({
    id: node.id,
    type: 'databaseTable' as const,
    position: { ...node.position },
    data: { ...node.data },
  }));
  return data.metadata.canvas_positions_applied ? nodes : layoutGridGraph(nodes);
};

const mapEdges = (data: DatabaseErdData): DatabaseFlowEdge[] => {
  const nodes = new Map(data.nodes.map((node) => [node.id, node]));
  return data.edges.map((edge) => {
    const sourceFields = nodes.get(edge.source)?.data.fields || [];
    const targetFields = nodes.get(edge.target)?.data.fields || [];
    const sourceHandle = edge.data.field_name && sourceFields.some((field) => field.name === edge.data.field_name)
      ? `source:${edge.data.field_name}`
      : 'source';
    const targetHandle = targetFields.some((field) => field.name === 'id') ? 'target:id' : 'target';
    return {
      ...edge,
      type: 'smoothstep',
      label: getRelationshipLabel(edge),
      sourceHandle,
      targetHandle,
      markerEnd: { type: MarkerType.ArrowClosed, color: '#647395', width: 17, height: 17 },
      style: { stroke: '#647395', strokeWidth: 2 },
      labelStyle: { fill: '#39435c', fontSize: 11, fontWeight: 800 },
      labelBgStyle: { fill: '#f8faff', fillOpacity: 0.94 },
      labelBgPadding: [6, 4] as [number, number],
      data: { ...edge.data },
    };
  });
};

export function DatabaseExplorerPage({ project }: DatabaseExplorerPageProps) {
  const projectId = project?.id;
  const [data, setData] = useState<DatabaseErdData | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flowRef = useRef<ReactFlowInstance<DatabaseTableFlowNode, DatabaseFlowEdge> | null>(null);

  const loadErd = useCallback(async () => {
    if (!projectId) return;
    setIsLoading(true);
    setError(null);
    try {
      setData(await getDatabaseErd(projectId));
      setSelectedNodeId(null);
    } catch {
      setError('Unable to load the database ERD from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void loadErd(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadErd]);

  const rawNodes = data?.nodes || [];
  const rawEdges = data?.edges || [];
  const flowNodes = useMemo(() => data ? mapNodes(data) : [], [data]);
  const flowEdges = useMemo(() => data ? mapEdges(data) : [], [data]);
  const selectedNode = rawNodes.find((node) => node.id === selectedNodeId) || null;
  const handleNodeClick: NodeMouseHandler<DatabaseTableFlowNode> = useCallback((_event, node) => {
    setSelectedNodeId((current) => current === node.id ? null : node.id);
  }, []);

  if (!projectId) {
    return <section className="ff-database-page"><div className="ff-state-banner error">Select a project before opening the Database Explorer.</div></section>;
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
          <button className="ff-button ff-button-primary" type="button" onClick={loadErd}><RefreshCw size={15} /> Refresh ERD</button>
          <button className="ff-button" type="button" onClick={() => void flowRef.current?.fitView({ padding: 0.18, duration: 260 })}><Scan size={15} /> Reset View</button>
        </div>
      </div>
      {(isLoading || error) ? (
        <div className={`ff-state-banner ${error ? 'error' : ''}`} role={error ? 'alert' : 'status'}>
          <span>{error || 'Loading database ERD...'}</span>
          {error ? <button type="button" onClick={loadErd}>Retry</button> : null}
        </div>
      ) : null}
      <div className="ff-database-summary" aria-label="ERD summary">
        <div><span>Models</span><strong>{data?.metadata.model_count ?? rawNodes.length}</strong></div>
        <div><span>Relationships</span><strong>{data?.metadata.relationship_count ?? rawEdges.length}</strong></div>
        <div><span>Project</span><strong>{data?.project.name || project.name}</strong></div>
      </div>
      <div className="ff-database-explorer-layout">
        <div className="ff-architecture-workspace">
          <ForgeFlowGraphCanvas<DatabaseTableFlowNode, DatabaseFlowEdge>
            key={`${projectId}-${data?.metadata.model_count || 0}`}
            containerClassName="ff-database-canvas"
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={databaseNodeTypes}
            onNodeClick={handleNodeClick}
            onInit={(instance) => { flowRef.current = instance; }}
            fitView
            readOnly
            miniMapNodeColor="#1d5f8f"
          >
            {rawNodes.length === 0 && !isLoading ? (
              <GraphEmptyState icon={GRAPH_EMPTY_ICONS.database} title="No database models yet" description="Create models and relationships in Models & Routing, then refresh this ERD." />
            ) : null}
            <GraphLegend label="Database field badges" items={databaseLegend} />
          </ForgeFlowGraphCanvas>
        </div>
        <DatabaseModelDetailPanel selectedNode={selectedNode} nodes={rawNodes} edges={rawEdges} onClose={() => setSelectedNodeId(null)} />
      </div>
    </section>
  );
}

export default DatabaseExplorerPage;
