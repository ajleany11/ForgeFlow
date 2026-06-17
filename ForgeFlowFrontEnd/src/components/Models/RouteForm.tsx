import { useState, type FormEvent } from 'react';
import type { ModelDefinition, RouteDefinition } from '../../api/featurePagesApi';
import {
  HTTP_METHOD_OPTIONS,
  type HttpMethod,
  type RoutePayload,
} from '../../api/routesApi';

export type RouteFormErrors = Partial<Record<keyof RoutePayload | 'form', string>>;

type RouteFormProps = {
  route: RouteDefinition | null;
  routes: RouteDefinition[];
  models: ModelDefinition[];
  isSaving: boolean;
  serverErrors: RouteFormErrors;
  onCancel: () => void;
  onSubmit: (payload: RoutePayload) => Promise<void>;
};

const getModelLabel = (model: ModelDefinition) => `${model.app_label}.${model.name}`;

const emptyPayload = (models: ModelDefinition[]): RoutePayload => ({
  model: models[0]?.id || 0,
  url_pattern: '',
  methods: ['GET'],
  description: '',
});

const routeToPayload = (route: RouteDefinition): RoutePayload => ({
  model: route.model,
  url_pattern: route.url_pattern,
  methods: route.methods as HttpMethod[],
  description: route.description || '',
});

export function RouteForm({
  route,
  routes,
  models,
  isSaving,
  serverErrors,
  onCancel,
  onSubmit,
}: RouteFormProps) {
  const [values, setValues] = useState<RoutePayload>(route ? routeToPayload(route) : emptyPayload(models));
  const [clientErrors, setClientErrors] = useState<RouteFormErrors>({});

  const toggleMethod = (method: HttpMethod) => {
    setValues((current) => {
      const methods = current.methods.includes(method)
        ? current.methods.filter((item) => item !== method)
        : [...current.methods, method];
      return { ...current, methods };
    });
  };

  const validate = () => {
    const errors: RouteFormErrors = {};
    const modelIds = new Set(models.map((model) => model.id));
    const normalizedPattern = values.url_pattern.trim();

    if (!values.model || !modelIds.has(values.model)) {
      errors.model = 'Choose a model for this route.';
    }

    if (!normalizedPattern) {
      errors.url_pattern = 'Route pattern is required.';
    } else if (!normalizedPattern.startsWith('/')) {
      errors.url_pattern = "Route pattern must start with '/'.";
    } else if (/\s/.test(normalizedPattern)) {
      errors.url_pattern = 'Route pattern cannot contain spaces.';
    }

    if (values.methods.length === 0) {
      errors.methods = 'Select at least one HTTP method.';
    }

    if (routes.some((item) => (
      item.id !== route?.id &&
      item.model === values.model &&
      item.url_pattern.toLowerCase() === normalizedPattern.toLowerCase()
    ))) {
      errors.form = 'This model already has a route with that pattern.';
    }

    setClientErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validate()) return;

    await onSubmit({
      ...values,
      url_pattern: values.url_pattern.trim(),
      methods: HTTP_METHOD_OPTIONS.filter((method) => values.methods.includes(method)),
      description: values.description.trim(),
    });
  };

  const errors = { ...serverErrors, ...clientErrors };
  const hasModels = models.length > 0;

  return (
    <form className="ff-route-form" onSubmit={handleSubmit} noValidate>
      <div className="ff-section-header">
        <h3>{route ? 'Edit route' : 'Add route'}</h3>
        {route && <button className="ff-link-button" type="button" onClick={onCancel}>Cancel edit</button>}
      </div>

      {!hasModels && (
        <div className="ff-route-form-error" role="alert">
          Add a model before creating routes.
        </div>
      )}
      {errors.form && <div className="ff-route-form-error" role="alert">{errors.form}</div>}

      <label>
        <span>Model</span>
        <select
          value={values.model}
          onChange={(event) => setValues((current) => ({ ...current, model: Number(event.target.value) }))}
          aria-invalid={Boolean(errors.model)}
          disabled={isSaving || !hasModels}
        >
          {models.map((model) => <option key={model.id} value={model.id}>{getModelLabel(model)}</option>)}
        </select>
        {errors.model && <small>{errors.model}</small>}
      </label>

      <label>
        <span>Route pattern</span>
        <input
          value={values.url_pattern}
          onChange={(event) => setValues((current) => ({ ...current, url_pattern: event.target.value }))}
          aria-invalid={Boolean(errors.url_pattern)}
          disabled={isSaving || !hasModels}
          placeholder="/orders/"
        />
        {errors.url_pattern && <small>{errors.url_pattern}</small>}
      </label>

      <fieldset className="ff-route-methods" aria-invalid={Boolean(errors.methods)}>
        <legend>Methods</legend>
        {HTTP_METHOD_OPTIONS.map((method) => (
          <label key={method}>
            <input
              type="checkbox"
              checked={values.methods.includes(method)}
              onChange={() => toggleMethod(method)}
              disabled={isSaving || !hasModels}
            />
            <span>{method}</span>
          </label>
        ))}
      </fieldset>
      {errors.methods && <small className="ff-route-inline-error">{errors.methods}</small>}

      <label>
        <span>Description</span>
        <textarea
          rows={3}
          value={values.description}
          onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))}
          disabled={isSaving || !hasModels}
        />
      </label>

      <div className="ff-route-form-actions">
        <button className="ff-button ff-button-primary" type="submit" disabled={isSaving || !hasModels}>
          {isSaving ? 'Saving...' : route ? 'Save route' : 'Add route'}
        </button>
        <button className="ff-button" type="button" onClick={onCancel} disabled={isSaving}>
          Reset
        </button>
      </div>
    </form>
  );
}
