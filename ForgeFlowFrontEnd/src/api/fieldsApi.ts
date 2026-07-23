import api from './api';
import type { FieldDefinition } from './featurePagesApi';

export const FIELD_TYPE_OPTIONS = [
  'char',
  'text',
  'int',
  'float',
  'bool',
  'date',
  'datetime',
  'json',
  'email',
  'slug',
  'url',
] as const;

export type FieldType = typeof FIELD_TYPE_OPTIONS[number];

export type FieldPayload = {
  name: string;
  field_type: FieldType;
  required: boolean;
  unique: boolean;
  indexed?: boolean;
  default: string;
  help_text: string;
  order: number;
};

const fieldsPath = (modelId: number) => `/models-routing/models/${modelId}/fields/`;
const fieldPath = (modelId: number, fieldId: number) => `${fieldsPath(modelId)}${fieldId}/`;

export async function getModelFields(modelId: number) {
  const response = await api.get<FieldDefinition[]>(fieldsPath(modelId));
  return response.data;
}

export async function createModelField(modelId: number, payload: FieldPayload) {
  const response = await api.post<FieldDefinition>(fieldsPath(modelId), payload);
  return response.data;
}

export async function updateModelField(modelId: number, fieldId: number, payload: FieldPayload) {
  const response = await api.patch<FieldDefinition>(fieldPath(modelId, fieldId), payload);
  return response.data;
}

export async function deleteModelField(modelId: number, fieldId: number) {
  await api.delete(fieldPath(modelId, fieldId));
}
