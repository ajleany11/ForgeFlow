import api from './api';
import type { RelationshipDefinition } from './featurePagesApi';

export const RELATIONSHIP_TYPE_OPTIONS = ['fk', 'oto', 'mtm'] as const;

export type RelationshipType = typeof RELATIONSHIP_TYPE_OPTIONS[number];

export type RelationshipPayload = {
  from_model: number;
  to_model: number;
  relationship_type: RelationshipType;
  field_name: string;
  required: boolean;
  help_text: string;
};

const relationshipsPath = '/models-routing/relationships/';
const relationshipPath = (relationshipId: number) => `${relationshipsPath}${relationshipId}/`;

export async function getRelationships() {
  const response = await api.get<RelationshipDefinition[]>(relationshipsPath);
  return response.data;
}

export async function createRelationship(payload: RelationshipPayload) {
  const response = await api.post<RelationshipDefinition>(relationshipsPath, payload);
  return response.data;
}

export async function updateRelationship(relationshipId: number, payload: RelationshipPayload) {
  const response = await api.patch<RelationshipDefinition>(relationshipPath(relationshipId), payload);
  return response.data;
}

export async function deleteRelationship(relationshipId: number) {
  await api.delete(relationshipPath(relationshipId));
}
