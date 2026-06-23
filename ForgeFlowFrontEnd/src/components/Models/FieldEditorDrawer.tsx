import axios from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createModelField,
  deleteModelField,
  getModelFields,
  updateModelField,
  type FieldPayload,
} from '../../api/fieldsApi';
import type { FieldDefinition, ModelDefinition } from '../../api/featurePagesApi';
import { FieldForm, type FieldFormErrors } from './FieldForm';
import { FieldRow } from './FieldRow';

type FieldEditorDrawerProps = {
  model: ModelDefinition;
  onClose: () => void;
  onModelsChanged: () => void | Promise<void>;
  isReviewer?: boolean;
};

const getServerErrors = (error: unknown): FieldFormErrors => {
  if (!axios.isAxiosError(error) || !error.response?.data || typeof error.response.data !== 'object') {
    return { form: 'Unable to save the field. Please try again.' };
  }

  const entries = Object.entries(error.response.data as Record<string, unknown>);
  const errors: FieldFormErrors = {};

  entries.forEach(([key, value]) => {
    const message = Array.isArray(value) ? String(value[0]) : String(value);
    if (key in {
      name: true,
      field_type: true,
      required: true,
      unique: true,
      default: true,
      help_text: true,
      order: true,
    }) {
      errors[key as keyof FieldPayload] = message;
    } else {
      errors.form = message;
    }
  });

  return Object.keys(errors).length > 0 ? errors : { form: 'Unable to save the field. Please try again.' };
};

export function FieldEditorDrawer({ model, onClose, onModelsChanged, isReviewer = false }: FieldEditorDrawerProps) {
  const [fields, setFields] = useState<FieldDefinition[]>([]);
  const [editingField, setEditingField] = useState<FieldDefinition | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingFieldId, setDeletingFieldId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<FieldFormErrors>({});
  const [formVersion, setFormVersion] = useState(0);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  const loadFields = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    try {
      const nextFields = await getModelFields(model.id);
      setFields([...nextFields].sort((left, right) => (
        left.order - right.order || left.name.localeCompare(right.name)
      )));
    } catch {
      setLoadError('Unable to load fields for this model.');
    } finally {
      setIsLoading(false);
    }
  }, [model.id]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadFields();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadFields]);

  useEffect(() => {
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !drawerRef.current) return;

      const focusableElements = Array.from(drawerRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ));
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement?.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const resetForm = () => {
    setEditingField(null);
    setFormErrors({});
    setFormVersion((current) => current + 1);
  };

  const handleSubmit = async (payload: FieldPayload) => {
    setIsSaving(true);
    setFormErrors({});

    try {
      if (editingField) {
        await updateModelField(model.id, editingField.id, payload);
      } else {
        await createModelField(model.id, payload);
      }

      await loadFields();
      await onModelsChanged();
      resetForm();
    } catch (error) {
      setFormErrors(getServerErrors(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (field: FieldDefinition) => {
    setDeletingFieldId(field.id);
    setDeleteError(null);

    try {
      await deleteModelField(model.id, field.id);
      await loadFields();
      await onModelsChanged();
      if (editingField?.id === field.id) resetForm();
      setConfirmingDeleteId(null);
    } catch {
      setDeleteError(`Unable to delete ${field.name}.`);
    } finally {
      setDeletingFieldId(null);
    }
  };

  return (
    <div className="ff-field-drawer-layer">
      <button className="ff-field-drawer-backdrop" type="button" aria-label="Dismiss field editor" onClick={onClose} />
      <aside
        ref={drawerRef}
        className="ff-field-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="field-editor-title"
      >
        <header className="ff-field-drawer-header">
          <div>
            <span>{model.app_label}</span>
            <h2 id="field-editor-title">{model.name} fields</h2>
          </div>
          <button ref={closeButtonRef} className="ff-icon-close" type="button" onClick={onClose} aria-label="Close field editor">
            X
          </button>
        </header>

        <div className="ff-field-drawer-body">
          <section className="ff-field-list-section" aria-labelledby="field-list-title">
            <div className="ff-section-header">
              <h3 id="field-list-title">Fields</h3>
              <span>{fields.length}</span>
            </div>

            {isLoading && <div className="ff-field-state">Loading fields...</div>}
            {!isLoading && loadError && (
              <div className="ff-field-state error" role="alert">
                <span>{loadError}</span>
                <button type="button" onClick={() => void loadFields()}>Retry</button>
              </div>
            )}
            {!isLoading && !loadError && fields.length === 0 && (
              <div className="ff-field-state">No fields have been added to this model.</div>
            )}
            {deleteError && <div className="ff-field-form-error" role="alert">{deleteError}</div>}

            {!isLoading && !loadError && fields.length > 0 && (
              <div className="ff-field-list">
                {fields.map((field) => (
                  <FieldRow
                    key={field.id}
                    field={field}
                    isDeleting={deletingFieldId === field.id}
                    isConfirmingDelete={confirmingDeleteId === field.id}
                    onEdit={(nextField) => {
                      setEditingField(nextField);
                      setFormErrors({});
                      setFormVersion((current) => current + 1);
                    }}
                    onRequestDelete={setConfirmingDeleteId}
                    onCancelDelete={() => setConfirmingDeleteId(null)}
                    onConfirmDelete={(nextField) => void handleDelete(nextField)}
                    isReviewer={isReviewer}
                  />
                ))}
              </div>
            )}
          </section>

          {!isLoading && !loadError && !isReviewer && (
            <FieldForm
              key={`${editingField?.id || 'new'}-${formVersion}`}
              field={editingField}
              existingFields={fields}
              isSaving={isSaving}
              serverErrors={formErrors}
              onCancel={resetForm}
              onSubmit={handleSubmit}
            />
          )}
        </div>
      </aside>
    </div>
  );
}
