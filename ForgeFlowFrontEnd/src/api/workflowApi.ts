// api/workflowApi.ts
import api from './api';

// ============================================
// TYPES - Matches Django serializers
// ============================================

export type WorkflowNodeType = 
  | 'start'
  | 'task'
  | 'approval'
  | 'condition'
  | 'notification'
  | 'end';

export type WorkflowStatus = 'draft' | 'active' | 'archived';

export type CanvasPosition = {
  x: number;
  y: number;
};

export type CanvasViewport = {
  x: number;
  y: number;
  zoom: number;
};

export type WorkflowNodeData = {
  node_id: string;
  node_type: WorkflowNodeType;
  node_type_display?: string;
  label: string;
  description: string;
  x: number;
  y: number;
  config: Record<string, unknown>;
};

export type WorkflowNode = {
  id: number;
  workflow: number;
  workflow_name?: string;
  node_id: string;
  node_type: WorkflowNodeType;
  node_type_display: string;
  label: string;
  description: string;
  x: number;
  y: number;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type WorkflowEdgeData = {
  source_node_id: string;
  target_node_id: string;
  label: string;
  config: Record<string, unknown>;
};

export type WorkflowEdge = {
  id: number;
  workflow: number;
  source_node: number;
  source_node_id: string;
  target_node: number;
  target_node_id: string;
  label: string;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type Workflow = {
  id: number;
  project: number | null;
  project_name: string | null;
  name: string;
  description: string;
  status: WorkflowStatus;
  status_display: string;
  node_count: number;
  edge_count: number;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  created_at: string;
  updated_at: string;
};

export type WorkflowSummary = Omit<Workflow, 'nodes' | 'edges'>;

export type WorkflowListResponse = {
  page: string;
  status: string;
  description: string;
  count: number;
  results: WorkflowSummary[];
};

export type CreateWorkflowPayload = {
  project?: number | null;
  name: string;
  description?: string;
  status?: WorkflowStatus;
  nodes?: BulkNodePayload[];
  edges?: BulkEdgePayload[];
};

export type BulkNodePayload = {
  node_id: string;
  node_type: WorkflowNodeType;
  label: string;
  description?: string;
  x?: number;
  y?: number;
  config?: Record<string, unknown>;
};

export type BulkEdgePayload = {
  source_node_id: string;
  target_node_id: string;
  label?: string;
  config?: Record<string, unknown>;
};

export type WorkflowValidationIssue = {
  code: string;
  message: string;
  node_id: string | null;
};

export type WorkflowValidationResult = {
  valid: boolean;
  workflow_id?: number;
  workflow_name?: string;
  status?: string;
  node_count?: number;
  edge_count?: number;
  errors: WorkflowValidationIssue[];
  warnings: WorkflowValidationIssue[];
};

export type WorkflowSimulationStep = {
  step: number;
  node_id: string;
  node_type: WorkflowNodeType;
  node_type_display: string;
  label: string;
  description: string;
  came_from?: string;
  via_edge?: string;
};

export type WorkflowSimulationResult = {
  workflow_id: number;
  workflow_name: string;
  start_node_id: string;
  simulation_path: WorkflowSimulationStep[];
  steps_executed: number;
  end_nodes_reached: WorkflowSimulationStep[];
  completed: boolean;
  unvisited_nodes: Array<{
    node_id: string;
    node_type: WorkflowNodeType;
    label: string;
  }>;
};

// ============================================
// API FUNCTIONS
// ============================================

const workflowsPath = '/workflows/';
const workflowPath = (workflowId: number) => `${workflowsPath}${workflowId}/`;

// --- Workflow CRUD ---

export async function getWorkflows(params?: {
  project?: number;
  status?: WorkflowStatus;
}): Promise<WorkflowListResponse> {
  const response = await api.get<WorkflowListResponse>(workflowsPath, { params });
  return response.data;
}

export async function getWorkflow(workflowId: number): Promise<Workflow> {
  const response = await api.get<Workflow>(workflowPath(workflowId));
  return response.data;
}

export async function createWorkflow(payload: CreateWorkflowPayload): Promise<Workflow> {
  const response = await api.post<Workflow>(workflowsPath, payload);
  return response.data;
}

export async function updateWorkflow(workflowId: number, payload: Partial<CreateWorkflowPayload>): Promise<Workflow> {
  const response = await api.patch<Workflow>(workflowPath(workflowId), payload);
  return response.data;
}

export async function deleteWorkflow(workflowId: number): Promise<void> {
  await api.delete(workflowPath(workflowId));
}

// --- Bulk Graph Replace ---

export async function bulkUpdateWorkflow(
  workflowId: number,
  payload: {
    name?: string;
    description?: string;
    status?: WorkflowStatus;
    nodes: BulkNodePayload[];
    edges: BulkEdgePayload[];
  }
): Promise<Workflow> {
  const response = await api.post<Workflow>(
    `${workflowPath(workflowId)}bulk-update/`,
    payload
  );
  return response.data;
}

// --- Nested Nodes ---

export async function getWorkflowNodes(
  workflowId: number,
  params?: { node_type?: WorkflowNodeType }
): Promise<WorkflowNode[]> {
  const response = await api.get<WorkflowNode[]>(
    `${workflowPath(workflowId)}nodes/`,
    { params }
  );
  return response.data;
}

export async function createWorkflowNode(
  workflowId: number,
  payload: Omit<WorkflowNode, 'id' | 'workflow' | 'workflow_name' | 'node_type_display' | 'created_at' | 'updated_at'>
): Promise<WorkflowNode> {
  const response = await api.post<WorkflowNode>(
    `${workflowPath(workflowId)}nodes/`,
    payload
  );
  return response.data;
}

export async function getWorkflowNode(
  workflowId: number,
  nodeId: string
): Promise<WorkflowNode> {
  const response = await api.get<WorkflowNode>(
    `${workflowPath(workflowId)}nodes/${nodeId}/`
  );
  return response.data;
}

export async function updateWorkflowNode(
  workflowId: number,
  nodeId: string,
  payload: Partial<Omit<WorkflowNode, 'id' | 'workflow' | 'workflow_name' | 'node_type_display' | 'created_at' | 'updated_at'>>
): Promise<WorkflowNode> {
  const response = await api.patch<WorkflowNode>(
    `${workflowPath(workflowId)}nodes/${nodeId}/`,
    payload
  );
  return response.data;
}

export async function deleteWorkflowNode(
  workflowId: number,
  nodeId: string
): Promise<void> {
  await api.delete(`${workflowPath(workflowId)}nodes/${nodeId}/`);
}

// --- Nested Edges ---

export async function getWorkflowEdges(workflowId: number): Promise<WorkflowEdge[]> {
  const response = await api.get<WorkflowEdge[]>(
    `${workflowPath(workflowId)}edges/`
  );
  return response.data;
}

export async function createWorkflowEdge(
  workflowId: number,
  payload: {
    source_node: number;
    target_node: number;
    label?: string;
    config?: Record<string, unknown>;
  }
): Promise<WorkflowEdge> {
  const response = await api.post<WorkflowEdge>(
    `${workflowPath(workflowId)}edges/`,
    payload
  );
  return response.data;
}

export async function deleteWorkflowEdge(
  workflowId: number,
  edgeId: number
): Promise<void> {
  await api.delete(`${workflowPath(workflowId)}edges/${edgeId}/`);
}

// --- Validation ---

export async function validateWorkflowGraph(
  payload: {
    nodes?: BulkNodePayload[];
    edges?: BulkEdgePayload[];
    status?: WorkflowStatus;
  }
): Promise<WorkflowValidationResult> {
  const response = await api.post<WorkflowValidationResult>(
    `${workflowsPath}validate/`,
    payload
  );
  return response.data;
}

export async function validateWorkflow(workflowId: number): Promise<WorkflowValidationResult> {
  const response = await api.post<WorkflowValidationResult>(
    `${workflowPath(workflowId)}validate/`
  );
  return response.data;
}

// --- Simulation ---

export async function simulateWorkflow(
  workflowId: number,
  payload?: { start_node_id?: string }
): Promise<WorkflowSimulationResult> {
  const response = await api.post<WorkflowSimulationResult>(
    `${workflowPath(workflowId)}simulate/`,
    payload || {}
  );
  return response.data;
}

// --- Overview ---

export async function getWorkflowsOverview(): Promise<{
  page: string;
  status: string;
  description: string;
}> {
  const response = await api.get(`${workflowsPath}overview/`);
  return response.data;
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

export const NODE_TYPE_LABELS: Record<WorkflowNodeType, string> = {
  start: 'Start',
  task: 'Task',
  approval: 'Approval',
  condition: 'Condition',
  notification: 'Notification',
  end: 'End',
};

export const NODE_TYPE_COLORS: Record<WorkflowNodeType, string> = {
  start: '#45b965',
  task: '#6546d8',
  approval: '#3678dc',
  condition: '#f7b538',
  notification: '#d48a1f',
  end: '#ef476f',
};

export const NODE_TYPE_ICONS: Record<WorkflowNodeType, string> = {
  start: '▶',
  task: '⚡',
  approval: '✓',
  condition: '◇',
  notification: '🔔',
  end: '■',
};

export function generateNodeId(): string {
  return `node-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function generateEdgeId(): string {
  return `edge-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function nodeToBulkPayload(node: WorkflowNode): BulkNodePayload {
  return {
    node_id: node.node_id,
    node_type: node.node_type,
    label: node.label,
    description: node.description || '',
    x: node.x || 0,
    y: node.y || 0,
    config: node.config || {},
  };
}

export function edgeToBulkPayload(edge: WorkflowEdge): BulkEdgePayload {
  return {
    source_node_id: edge.source_node_id,
    target_node_id: edge.target_node_id,
    label: edge.label || '',
    config: edge.config || {},
  };
}