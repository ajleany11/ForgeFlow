import api from './api';
import type { ModelDefinition } from './featurePagesApi';

export type CreateModelDefinitionPayload = {
  name: string;
  app_label: string;
  description?: string;
  project: number;
};

export async function createModelDefinition(payload: CreateModelDefinitionPayload) {
  const response = await api.post<ModelDefinition>('/models-routing/models/', payload);
  return response.data;
}
