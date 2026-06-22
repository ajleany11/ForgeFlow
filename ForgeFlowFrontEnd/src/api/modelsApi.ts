import api from './api';
import type { ModelDefinition } from './featurePagesApi';

export type CreateModelDefinitionPayload = {
  name: string;
  app_label: string;
  description?: string;
  project: number;
};

export type UpdateModelDefinitionPayload = Partial<CreateModelDefinitionPayload>;

export async function createModelDefinition(payload: CreateModelDefinitionPayload) {
  const response = await api.post<ModelDefinition>('/models-routing/models/', payload);
  return response.data;
}

export async function updateModelDefinition(modelId: number, payload: UpdateModelDefinitionPayload) {
  const response = await api.patch<ModelDefinition>(`/models-routing/models/${modelId}/`, payload);
  return response.data;
}

export async function deleteModelDefinition(modelId: number) {
  await api.delete(`/models-routing/models/${modelId}/`);
}
