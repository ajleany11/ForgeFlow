// components/Workflow/workflowTypes.ts
// Canvas-side representations of a workflow node/edge, built on React Flow's
// Node/Edge generics. These mirror the backend shapes (WorkflowNode/WorkflowEdge
// in api/workflowApi.ts) but use React Flow's { id, position, data } convention.
import type { Node, Edge } from '@xyflow/react';
import type { WorkflowNodeType } from '../../api/workflowApi';

export type CanvasNodeData = {
  title: string;
  nodeType: WorkflowNodeType;
  description: string;
  config: Record<string, unknown>;
  backendId?: number;
} & Record<string, unknown>;

export type CanvasEdgeData = Record<string, unknown>;

export type CanvasNode = Node<CanvasNodeData, 'workflowNode'>;
export type CanvasEdge = Edge<CanvasEdgeData>;
