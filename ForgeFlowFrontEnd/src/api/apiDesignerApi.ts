import api from './api';

export const API_HTTP_METHOD_OPTIONS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export const API_PERMISSION_OPTIONS = [
  'AllowAny',
  'IsAuthenticated',
  'IsAdminUser',
  'IsAuthenticatedOrReadOnly',
] as const;

export type HttpMethod = typeof API_HTTP_METHOD_OPTIONS[number];
export type ApiPermission = typeof API_PERMISSION_OPTIONS[number];

export type ApiSchema = {
  id: number | string;
  name: string;
  description?: string;
  schema: Record<string, unknown>;
  version?: string;
  endpoint_count?: number;
  created_at?: string;
  updated_at?: string;
};

export type ApiEndpoint = {
  id: number | string;
  name: string;
  path: string;
  method: HttpMethod;
  method_display?: string;
  description?: string;
  permission?: ApiPermission;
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

export type UpdateApiEndpointPayload = Partial<Pick<
  ApiEndpoint,
  'name' | 'method' | 'path' | 'description' | 'permission' | 'tags' | 'request_schema' | 'response_schema'
>>;

export type CreateApiSchemaPayload = {
  name: string;
  version?: string;
  description?: string;
  schema: Record<string, unknown>;
};

export type UpdateApiSchemaPayload = Partial<CreateApiSchemaPayload>;

export type GenerateEndpointsResponse = {
  message: string;
  routes_processed: number;
  summary: {
    created: number;
    updated: number;
    deleted: number;
  };
  errors: Array<{
    route_id?: number | string;
    url_pattern?: string;
    error: string;
  }>;
};

export type ApiEndpointPreview = {
  serializer: string;
  viewset: string;
  router: string;
  request_sample: unknown;
  response_sample: unknown;
  warnings: string[];
};

const endpointsPath = '/api-designer/endpoints/';
const endpointPath = (endpointId: number | string) => `${endpointsPath}${endpointId}/`;
const endpointPreviewPath = (endpointId: number | string) => `${endpointPath(endpointId)}preview/`;
const schemasPath = '/api-designer/schemas/';
const schemaPath = (schemaId: number | string) => `${schemasPath}${schemaId}/`;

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

export async function getApiEndpointPreview(endpointId: number | string): Promise<ApiEndpointPreview> {
  const response = await api.get<ApiEndpointPreview>(endpointPreviewPath(endpointId));
  return response.data;
}

export async function generateApiEndpoints(projectId: number | string): Promise<GenerateEndpointsResponse> {
  const response = await api.post<GenerateEndpointsResponse>(`${endpointsPath}generate/`, {
    project: projectId,
  });
  return response.data;
}

export async function getApiSchemas(): Promise<ApiSchema[]> {
  const response = await api.get<ApiSchema[]>(schemasPath);
  return response.data;
}

export async function createApiSchema(payload: CreateApiSchemaPayload): Promise<ApiSchema> {
  const response = await api.post<ApiSchema>(schemasPath, payload);
  return response.data;
}

export async function updateApiSchema(
  schemaId: number | string,
  payload: UpdateApiSchemaPayload,
): Promise<ApiSchema> {
  const response = await api.patch<ApiSchema>(schemaPath(schemaId), payload);
  return response.data;
}
