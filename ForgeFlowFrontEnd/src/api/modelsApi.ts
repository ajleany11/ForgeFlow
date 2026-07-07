import api from './api';
import type { ModelDefinition } from './featurePagesApi';

export type ModelDefinitionPayload = {
  name: string;
  app_label: string;
  description: string;
  project: number;
};

const modelsPath = '/models-routing/models/';
const modelPath = (modelId: number) => `${modelsPath}${modelId}/`;

export async function getModelDefinitions(projectId: number): Promise<ModelDefinition[]> {
  const response = await api.get<ModelDefinition[]>(modelsPath, { params: { project: projectId } });
  return response.data;
}

export async function createModelDefinition(payload: ModelDefinitionPayload): Promise<ModelDefinition> {
  const response = await api.post<ModelDefinition>(modelsPath, payload);
  return response.data;
}

export async function updateModelDefinition(
  modelId: number,
  payload: ModelDefinitionPayload,
): Promise<ModelDefinition> {
  const response = await api.patch<ModelDefinition>(modelPath(modelId), payload);
  return response.data;
}

export async function deleteModelDefinition(modelId: number): Promise<void> {
  await api.delete(modelPath(modelId));
}
