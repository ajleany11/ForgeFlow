import api from './api';

export type DatabaseErdProject = {
  id: number;
  name: string;
  slug: string;
};

export type DatabaseErdField = {
  id: number;
  name: string;
  field_type: string;
  field_type_display: string;
  required: boolean;
  unique: boolean;
  indexed?: boolean;
  default: string;
  help_text: string;
  order: number;
};

export type DatabaseErdNodeData = {
  model_id: number;
  name: string;
  app_label: string;
  description: string;
  fields: DatabaseErdField[];
  field_count: number;
};

export type DatabaseErdPosition = {
  x: number;
  y: number;
};

export type DatabaseErdNode = {
  id: string;
  type: 'modelNode';
  position: DatabaseErdPosition;
  data: DatabaseErdNodeData;
};

export type DatabaseErdEdgeData = {
  relationship_id: number;
  relationship_type: string;
  relationship_type_display: string;
  field_name?: string;
  required: boolean;
  help_text?: string;
};

export type DatabaseErdEdge = {
  id: string;
  source: string;
  target: string;
  type?: string;
  animated?: boolean;
  label?: string;
  data: DatabaseErdEdgeData;
};

export type DatabaseErdMetadata = {
  model_count: number;
  relationship_count: number;
  canvas_positions_applied: boolean;
};

export type DatabaseErdData = {
  project: DatabaseErdProject;
  nodes: DatabaseErdNode[];
  edges: DatabaseErdEdge[];
  metadata: DatabaseErdMetadata;
};

export async function getDatabaseErd(projectId: number): Promise<DatabaseErdData> {
  const response = await api.get<DatabaseErdData>('/architecture/erd/', {
    params: {
      project: projectId,
    },
  });
  return response.data;
}
