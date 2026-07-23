import api from './api';

export const API_HTTP_METHOD_OPTIONS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

export type HttpMethod = typeof API_HTTP_METHOD_OPTIONS[number];

export type ApiEndpoint = {
  id: number | string;
  name: string;
  path: string;
  method: HttpMethod;
  method_display?: string;
  description?: string;
  permission_requirement?: string;
  tags?: string[];
  request_schema?: number | string | null;
  request_schema_name?: string | null;
  response_schema?: number | string | null;
  response_schema_name?: string | null;
  route_definition?: number | string | null;
  route_path?: string | null;
  project?: number | string | null;
  project_name?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type ApiSchema = { id: number | string; name: string; description?: string; schema: Record<string, unknown>; version?: string };
export type ApiCodePreview = { serializer: string; viewset: string; router: string };
export type UpdateApiEndpointPayload = Partial<Pick<ApiEndpoint, 'name' | 'method' | 'path' | 'description' | 'permission_requirement' | 'tags' | 'request_schema' | 'response_schema'>>;

const endpointsPath = '/api-designer/endpoints/';
const endpointPath = (endpointId: number | string) => `${endpointsPath}${endpointId}/`;

export async function getApiEndpoints(projectId: number | string): Promise<ApiEndpoint[]> {
  const response = await api.get<ApiEndpoint[]>(endpointsPath, {
    params: {
      project: projectId,
    },
  });
  return response.data;
}

export async function getApiEndpoint(endpointId: number | string): Promise<ApiEndpoint> {
  const response = await api.get<ApiEndpoint>(endpointPath(endpointId));
  return response.data;
}

export async function updateApiEndpoint(
  endpointId: number | string,
  payload: UpdateApiEndpointPayload,
): Promise<ApiEndpoint> {
  const response = await api.patch<ApiEndpoint>(endpointPath(endpointId), payload);
  return response.data;
}

export async function getApiSchemas(): Promise<ApiSchema[]> {
  const response = await api.get<ApiSchema[]>('/api-designer/schemas/');
  return response.data;
}

export async function getApiCodePreview(endpointId: number | string): Promise<ApiCodePreview> {
  const response = await api.get<ApiCodePreview>(`${endpointPath(endpointId)}preview/`);
  return response.data;
}

export async function getApiMockResponse(endpointId: number | string): Promise<{ endpoint_id: number | string; sample: unknown }> {
  const response = await api.get<{ endpoint_id: number | string; sample: unknown }>(`${endpointPath(endpointId)}mock-response/`);
  return response.data;
}
