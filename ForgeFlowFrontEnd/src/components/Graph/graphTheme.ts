import {
  Bell,
  Blocks,
  Bot,
  CheckCircle2,
  CircleStop,
  Cloud,
  Code2,
  Database,
  Diamond,
  Globe2,
  Play,
  ServerCog,
  Workflow,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { MarkerType, type Edge } from '@xyflow/react';
import type { ArchitectureNodeType } from '../../api/architectureApi';
import type { WorkflowNodeType } from '../../api/workflowApi';

export const GRAPH_MIN_ZOOM = 0.35;
export const GRAPH_MAX_ZOOM = 1.85;

export const GRAPH_DEFAULT_EDGE_OPTIONS: Partial<Edge> = {
  type: 'smoothstep',
  style: { stroke: '#71809f', strokeWidth: 2 },
  markerEnd: {
    type: MarkerType.ArrowClosed,
    color: '#71809f',
    width: 18,
    height: 18,
  },
};

export type ArchitectureNodeMeta = {
  label: string;
  color: string;
  tint: string;
  icon: LucideIcon;
};

export const ARCHITECTURE_NODE_META: Record<ArchitectureNodeType, ArchitectureNodeMeta> = {
  frontend: { label: 'Frontend', color: '#3678dc', tint: '#edf5ff', icon: Code2 },
  api: { label: 'API', color: '#6546d8', tint: '#f2efff', icon: Globe2 },
  service: { label: 'Service', color: '#2cad5f', tint: '#edf9f2', icon: ServerCog },
  database: { label: 'Database', color: '#1d5f8f', tint: '#edf7fb', icon: Database },
  external: { label: 'External', color: '#d48a1f', tint: '#fff7e8', icon: Cloud },
  worker: { label: 'Worker', color: '#8f53b5', tint: '#f8effc', icon: Bot },
};

export const WORKFLOW_NODE_ICONS: Record<WorkflowNodeType, LucideIcon> = {
  start: Play,
  task: Zap,
  approval: CheckCircle2,
  condition: Diamond,
  notification: Bell,
  end: CircleStop,
};

export const GRAPH_EMPTY_ICONS = {
  architecture: Blocks,
  database: Database,
  workflow: Workflow,
};
