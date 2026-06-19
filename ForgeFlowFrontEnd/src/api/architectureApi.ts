import api from './api';

export type ArchitectureNodeType =
  | 'frontend'
  | 'api'
  | 'service'
  | 'database'
  | 'external'
  | 'worker';

export type CanvasPosition = {
  x: number;
  y: number;
};

export type CanvasViewport = {
  x: number;
  y: number;
  zoom: number;
};

export type ArchitectureNodeData = {
  title: string;
  nodeType: ArchitectureNodeType;
  description?: string;
};

export type ArchitectureNode = {
  id: string;
  type: 'architectureNode';
  position: CanvasPosition;
  data: ArchitectureNodeData;
};

export type ArchitectureEdge = {
  id: string;
  source: string;
  target: string;
  type?: string;
  label?: string;
  data?: Record<string, unknown>;
};

export type CanvasState = {
  id: number;
  project: number;
  project_name: string;
  project_slug: string;
  name: string;
  canvas_type: 'architecture' | 'erd';
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  viewport: CanvasViewport;
  node_count: number;
  edge_count: number;
  created_at: string;
  updated_at: string;
};

export type CanvasSummary = Omit<CanvasState, 'nodes' | 'edges' | 'viewport'>;

export type CreateCanvasPayload = {
  project: number;
  name: string;
  canvas_type: 'architecture';
  nodes?: ArchitectureNode[];
  edges?: ArchitectureEdge[];
  viewport?: CanvasViewport;
};

const canvasesPath = '/architecture/canvases/';
const canvasPath = (canvasId: number) => `${canvasesPath}${canvasId}/`;

export async function getArchitectureCanvases(projectId: number) {
  const response = await api.get<CanvasSummary[]>(canvasesPath, {
    params: {
      project: projectId,
      canvas_type: 'architecture',
    },
  });
  return response.data;
}

export async function createArchitectureCanvas(payload: CreateCanvasPayload) {
  const response = await api.post<CanvasState>(canvasesPath, payload);
  return response.data;
}

export async function getArchitectureCanvas(canvasId: number) {
  const response = await api.get<CanvasState>(canvasPath(canvasId));
  return response.data;
}

export async function updateArchitectureCanvas(canvasId: number, payload: Partial<CanvasState>) {
  const response = await api.patch<CanvasState>(canvasPath(canvasId), payload);
  return response.data;
}
