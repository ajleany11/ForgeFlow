import { useState, type FormEvent } from 'react';
import {
  FIELD_TYPE_OPTIONS,
  type FieldPayload,
  type FieldType,
} from '../../api/fieldsApi';
import type { FieldDefinition } from '../../api/featurePagesApi';

export type FieldFormErrors = Partial<Record<keyof FieldPayload | 'form', string>>;

type FieldFormProps = {
  field: FieldDefinition | null;
  existingFields: FieldDefinition[];
  isSaving: boolean;
  serverErrors: FieldFormErrors;
  onCancel: () => void;
  onSubmit: (payload: FieldPayload) => Promise<void>;
};

const emptyPayload: FieldPayload = {
  name: '',
  field_type: 'char',
  required: false,
  unique: false,
  indexed: false,
  default: '',
  help_text: '',
  order: 0,
};

const fieldToPayload = (field: FieldDefinition): FieldPayload => ({
  name: field.name,
  field_type: field.field_type as FieldType,
  required: field.required,
  unique: field.unique,
  indexed: field.indexed,
  default: field.default,
  help_text: field.help_text,
  order: field.order,
});

export function FieldForm({
  field,
  existingFields,
  isSaving,
  serverErrors,
  onCancel,
  onSubmit,
}: FieldFormProps) {
  const [values, setValues] = useState<FieldPayload>(field ? fieldToPayload(field) : {
    ...emptyPayload,
    order: existingFields.length,
  });
  const [clientErrors, setClientErrors] = useState<FieldFormErrors>({});

  const validate = () => {
    const errors: FieldFormErrors = {};
    const normalizedName = values.name.trim();

    if (!normalizedName) {
      errors.name = 'Field name is required.';
    } else if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(normalizedName)) {
      errors.name = 'Use letters, numbers, and underscores; start with a letter or underscore.';
    } else if (existingFields.some((item) => (
      item.id !== field?.id && item.name.toLowerCase() === normalizedName.toLowerCase()
    ))) {
      errors.name = 'A field with this name already exists.';
    }

    if (values.order < 0) {
      errors.order = 'Order must be zero or greater.';
    }

    setClientErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validate()) return;

    await onSubmit({
      ...values,
      name: values.name.trim(),
    });
  };

  const errors = { ...serverErrors, ...clientErrors };

  return (
    <form className="ff-field-form" onSubmit={handleSubmit} noValidate>
      <div className="ff-section-header">
        <h3>{field ? `Edit ${field.name}` : 'Add field'}</h3>
        {field && <button className="ff-link-button" type="button" onClick={onCancel}>Cancel edit</button>}
      </div>

      {errors.form && <div className="ff-field-form-error" role="alert">{errors.form}</div>}

      <label>
        <span>Name</span>
        <input
          value={values.name}
          onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'field-name-error' : undefined}
          disabled={isSaving}
        />
        {errors.name && <small id="field-name-error">{errors.name}</small>}
      </label>

      <div className="ff-field-form-row">
        <label>
          <span>Type</span>
          <select
            value={values.field_type}
            onChange={(event) => setValues((current) => ({
              ...current,
              field_type: event.target.value as FieldType,
            }))}
            aria-invalid={Boolean(errors.field_type)}
            disabled={isSaving}
          >
            {FIELD_TYPE_OPTIONS.map((fieldType) => (
              <option key={fieldType} value={fieldType}>{fieldType}</option>
            ))}
          </select>
          {errors.field_type && <small>{errors.field_type}</small>}
        </label>

        <label>
          <span>Order</span>
          <input
            type="number"
            min="0"
            value={values.order}
            onChange={(event) => setValues((current) => ({
              ...current,
              order: Number(event.target.value),
            }))}
            aria-invalid={Boolean(errors.order)}
            disabled={isSaving}
          />
          {errors.order && <small>{errors.order}</small>}
        </label>
      </div>

      <label>
        <span>Default</span>
        <input
          value={values.default}
          onChange={(event) => setValues((current) => ({ ...current, default: event.target.value }))}
          disabled={isSaving}
        />
      </label>

      <label>
        <span>Help text</span>
        <textarea
          rows={3}
          value={values.help_text}
          onChange={(event) => setValues((current) => ({ ...current, help_text: event.target.value }))}
          disabled={isSaving}
        />
      </label>

      <div className="ff-field-form-options">
        <label>
          <input
            type="checkbox"
            checked={values.required}
            onChange={(event) => setValues((current) => ({ ...current, required: event.target.checked }))}
            disabled={isSaving}
          />
          <span>Required</span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={values.unique}
            onChange={(event) => setValues((current) => ({ ...current, unique: event.target.checked }))}
            disabled={isSaving}
          />
          <span>Unique</span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={Boolean(values.indexed)}
            onChange={(event) => setValues((current) => ({ ...current, indexed: event.target.checked }))}
            disabled={isSaving || values.unique}
          />
          <span>Indexed</span>
        </label>
      </div>

      <div className="ff-field-form-actions">
        <button className="ff-button ff-button-primary" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : field ? 'Save changes' : 'Add field'}
        </button>
        <button className="ff-button" type="button" onClick={onCancel} disabled={isSaving}>
          Reset
        </button>
      </div>
    </form>
  );
}
