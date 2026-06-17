import { useState, type FormEvent } from 'react';
import type { ModelDefinition, RelationshipDefinition } from '../../api/featurePagesApi';
import {
  RELATIONSHIP_TYPE_OPTIONS,
  type RelationshipPayload,
  type RelationshipType,
} from '../../api/relationshipsApi';

export type RelationshipFormErrors = Partial<Record<keyof RelationshipPayload | 'form', string>>;

type RelationshipFormProps = {
  relationship: RelationshipDefinition | null;
  relationships: RelationshipDefinition[];
  models: ModelDefinition[];
  isSaving: boolean;
  serverErrors: RelationshipFormErrors;
  onCancel: () => void;
  onSubmit: (payload: RelationshipPayload) => Promise<void>;
};

const getModelLabel = (model: ModelDefinition) => `${model.app_label}.${model.name}`;

const emptyPayload = (models: ModelDefinition[]): RelationshipPayload => ({
  from_model: models[0]?.id || 0,
  to_model: models[1]?.id || models[0]?.id || 0,
  relationship_type: 'fk',
  field_name: '',
  required: false,
  help_text: '',
});

const relationshipToPayload = (relationship: RelationshipDefinition): RelationshipPayload => ({
  from_model: relationship.from_model,
  to_model: relationship.to_model,
  relationship_type: relationship.relationship_type as RelationshipType,
  field_name: relationship.field_name || '',
  required: relationship.required,
  help_text: relationship.help_text || '',
});

export function RelationshipForm({
  relationship,
  relationships,
  models,
  isSaving,
  serverErrors,
  onCancel,
  onSubmit,
}: RelationshipFormProps) {
  const [values, setValues] = useState<RelationshipPayload>(
    relationship ? relationshipToPayload(relationship) : emptyPayload(models),
  );
  const [clientErrors, setClientErrors] = useState<RelationshipFormErrors>({});

  const validate = () => {
    const errors: RelationshipFormErrors = {};
    const modelIds = new Set(models.map((model) => model.id));
    const normalizedFieldName = values.field_name.trim();

    if (!values.from_model || !modelIds.has(values.from_model)) {
      errors.from_model = 'Choose a source model.';
    }

    if (!values.to_model || !modelIds.has(values.to_model)) {
      errors.to_model = 'Choose a target model.';
    }

    if (values.from_model && values.to_model && values.from_model === values.to_model) {
      errors.to_model = 'Choose a different target model.';
    }

    if (!RELATIONSHIP_TYPE_OPTIONS.includes(values.relationship_type)) {
      errors.relationship_type = 'Choose a relationship type.';
    }

    if (normalizedFieldName && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(normalizedFieldName)) {
      errors.field_name = 'Use letters, numbers, and underscores; start with a letter or underscore.';
    }

    if (relationships.some((item) => (
      item.id !== relationship?.id &&
      item.from_model === values.from_model &&
      item.to_model === values.to_model &&
      item.relationship_type === values.relationship_type
    ))) {
      errors.form = 'This relationship already exists.';
    }

    setClientErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validate()) return;

    await onSubmit({
      ...values,
      field_name: values.field_name.trim(),
      help_text: values.help_text.trim(),
    });
  };

  const errors = { ...serverErrors, ...clientErrors };
  const hasEnoughModels = models.length >= 2;

  return (
    <form className="ff-relationship-form" onSubmit={handleSubmit} noValidate>
      <div className="ff-section-header">
        <h3>{relationship ? 'Edit relationship' : 'Add relationship'}</h3>
        {relationship && <button className="ff-link-button" type="button" onClick={onCancel}>Cancel edit</button>}
      </div>

      {!hasEnoughModels && (
        <div className="ff-relationship-form-error" role="alert">
          Add at least two models before creating relationships.
        </div>
      )}
      {errors.form && <div className="ff-relationship-form-error" role="alert">{errors.form}</div>}

      <div className="ff-relationship-form-row">
        <label>
          <span>From</span>
          <select
            value={values.from_model}
            onChange={(event) => setValues((current) => ({ ...current, from_model: Number(event.target.value) }))}
            aria-invalid={Boolean(errors.from_model)}
            disabled={isSaving || !hasEnoughModels}
          >
            {models.map((model) => <option key={model.id} value={model.id}>{getModelLabel(model)}</option>)}
          </select>
          {errors.from_model && <small>{errors.from_model}</small>}
        </label>

        <label>
          <span>To</span>
          <select
            value={values.to_model}
            onChange={(event) => setValues((current) => ({ ...current, to_model: Number(event.target.value) }))}
            aria-invalid={Boolean(errors.to_model)}
            disabled={isSaving || !hasEnoughModels}
          >
            {models.map((model) => <option key={model.id} value={model.id}>{getModelLabel(model)}</option>)}
          </select>
          {errors.to_model && <small>{errors.to_model}</small>}
        </label>
      </div>

      <div className="ff-relationship-form-row">
        <label>
          <span>Type</span>
          <select
            value={values.relationship_type}
            onChange={(event) => setValues((current) => ({
              ...current,
              relationship_type: event.target.value as RelationshipType,
            }))}
            aria-invalid={Boolean(errors.relationship_type)}
            disabled={isSaving || !hasEnoughModels}
          >
            <option value="fk">ForeignKey</option>
            <option value="oto">OneToOne</option>
            <option value="mtm">ManyToMany</option>
          </select>
          {errors.relationship_type && <small>{errors.relationship_type}</small>}
        </label>

        <label>
          <span>Field name</span>
          <input
            value={values.field_name}
            onChange={(event) => setValues((current) => ({ ...current, field_name: event.target.value }))}
            aria-invalid={Boolean(errors.field_name)}
            disabled={isSaving || !hasEnoughModels}
            placeholder="customer"
          />
          {errors.field_name && <small>{errors.field_name}</small>}
        </label>
      </div>

      <label>
        <span>Help text</span>
        <textarea
          rows={3}
          value={values.help_text}
          onChange={(event) => setValues((current) => ({ ...current, help_text: event.target.value }))}
          disabled={isSaving || !hasEnoughModels}
        />
      </label>

      <div className="ff-relationship-form-options">
        <label>
          <input
            type="checkbox"
            checked={values.required}
            onChange={(event) => setValues((current) => ({ ...current, required: event.target.checked }))}
            disabled={isSaving || !hasEnoughModels}
          />
          <span>Required</span>
        </label>
      </div>

      <div className="ff-relationship-form-actions">
        <button className="ff-button ff-button-primary" type="submit" disabled={isSaving || !hasEnoughModels}>
          {isSaving ? 'Saving...' : relationship ? 'Save relationship' : 'Add relationship'}
        </button>
        <button className="ff-button" type="button" onClick={onCancel} disabled={isSaving}>
          Reset
        </button>
      </div>
    </form>
  );
}
