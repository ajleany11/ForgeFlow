import axios from 'axios';
import { useMemo, useState } from 'react';
import type { ModelDefinition, RelationshipDefinition } from '../../api/featurePagesApi';
import {
  createRelationship,
  deleteRelationship,
  updateRelationship,
  type RelationshipPayload,
} from '../../api/relationshipsApi';
import { RelationshipForm, type RelationshipFormErrors } from './RelationshipForm';
import { RelationshipGraph } from './RelationshipGraph';
import { RelationshipRow } from './RelationshipRow';

type RelationshipPanelProps = {
  models: ModelDefinition[];
  relationships: RelationshipDefinition[];
  isLoading: boolean;
  error: string | null;
  onRelationshipsChanged: () => void | Promise<void>;
  isReviewer?: boolean;
};

const getServerErrors = (error: unknown): RelationshipFormErrors => {
  if (!axios.isAxiosError(error) || !error.response?.data || typeof error.response.data !== 'object') {
    return { form: 'Unable to save the relationship. Please try again.' };
  }

  const errors: RelationshipFormErrors = {};
  Object.entries(error.response.data as Record<string, unknown>).forEach(([key, value]) => {
    const message = Array.isArray(value) ? String(value[0]) : String(value);
    if (key in {
      from_model: true,
      to_model: true,
      relationship_type: true,
      field_name: true,
      required: true,
      help_text: true,
    }) {
      errors[key as keyof RelationshipPayload] = message;
    } else {
      errors.form = message;
    }
  });

  return Object.keys(errors).length > 0 ? errors : { form: 'Unable to save the relationship. Please try again.' };
};

const sortRelationships = (relationships: RelationshipDefinition[]) => [...relationships].sort((left, right) => (
  left.from_model_name.localeCompare(right.from_model_name) ||
  left.to_model_name.localeCompare(right.to_model_name) ||
  left.relationship_type.localeCompare(right.relationship_type)
));

export function RelationshipPanel({
  models,
  relationships,
  isLoading,
  error,
  onRelationshipsChanged,
  isReviewer = false,
}: RelationshipPanelProps) {
  const sortedRelationships = useMemo(() => sortRelationships(relationships), [relationships]);
  const [editingRelationship, setEditingRelationship] = useState<RelationshipDefinition | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<number | null>(null);
  const [deletingRelationshipId, setDeletingRelationshipId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<RelationshipFormErrors>({});
  const [formVersion, setFormVersion] = useState(0);

  const resetForm = () => {
    setEditingRelationship(null);
    setFormErrors({});
    setFormVersion((current) => current + 1);
  };

  const handleSubmit = async (payload: RelationshipPayload) => {
    setIsSaving(true);
    setFormErrors({});

    try {
      if (editingRelationship) {
        await updateRelationship(editingRelationship.id, payload);
      } else {
        await createRelationship(payload);
      }
      await onRelationshipsChanged();
      resetForm();
    } catch (submitError) {
      setFormErrors(getServerErrors(submitError));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (relationship: RelationshipDefinition) => {
    setDeletingRelationshipId(relationship.id);
    setDeleteError(null);

    try {
      await deleteRelationship(relationship.id);
      await onRelationshipsChanged();
      if (editingRelationship?.id === relationship.id) resetForm();
      setConfirmingDeleteId(null);
    } catch {
      setDeleteError(`Unable to delete the ${relationship.from_model_name} relationship.`);
    } finally {
      setDeletingRelationshipId(null);
    }
  };

  return (
    <section className="ff-relationship-panel" aria-labelledby="relationship-panel-title">
      <div className="ff-section-header">
        <div>
          <h2 id="relationship-panel-title">Relationships</h2>
          <p>Map how models connect and manage relationship fields in one place.</p>
        </div>
        <span>{relationships.length}</span>
      </div>

      {isLoading && <div className="ff-relationship-state">Loading relationships...</div>}
      {!isLoading && error && (
        <div className="ff-relationship-state error" role="alert">
          Relationship data could not be loaded: {error}
        </div>
      )}

      {!isLoading && !error && (
        <div className={`ff-relationship-layout ${isReviewer ? 'no-form' : ''}`}>
          <div className="ff-relationship-workbench">
            <RelationshipGraph models={models} relationships={sortedRelationships} />

            <div className="ff-relationship-list" aria-label="Model relationships">
              {sortedRelationships.length > 0 ? sortedRelationships.map((relationship) => (
                <RelationshipRow
                  key={relationship.id}
                  relationship={relationship}
                  isDeleting={deletingRelationshipId === relationship.id}
                  isConfirmingDelete={confirmingDeleteId === relationship.id}
                  onEdit={(nextRelationship) => {
                    setEditingRelationship(nextRelationship);
                    setFormErrors({});
                    setFormVersion((current) => current + 1);
                  }}
                  onRequestDelete={setConfirmingDeleteId}
                  onCancelDelete={() => setConfirmingDeleteId(null)}
                  onConfirmDelete={(nextRelationship) => void handleDelete(nextRelationship)}
                  isReviewer={isReviewer}
                />
              )) : (
                <div className="ff-relationship-state">No relationships have been added yet.</div>
              )}
              {deleteError && <div className="ff-relationship-form-error" role="alert">{deleteError}</div>}
            </div>
          </div>

          {!isReviewer && (
            <RelationshipForm
              key={`${editingRelationship?.id || 'new'}-${formVersion}`}
              relationship={editingRelationship}
              relationships={sortedRelationships}
              models={models}
              isSaving={isSaving}
              serverErrors={formErrors}
              onCancel={resetForm}
              onSubmit={handleSubmit}
            />
          )}
        </div>
      )}
    </section>
  );
}
