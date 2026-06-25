import { useMemo, useState, type FormEvent } from 'react';
import type { ModelDefinition, RouteDefinition } from '../../api/featurePagesApi';
import type { ComponentBinding, ComponentBindingPayload, PageComponent } from '../../api/uiBuilderApi';

type SourceKind = 'model' | 'route';

type DataBindingControlsProps = {
  component: PageComponent | null;
  binding: ComponentBinding | null;
  models: ModelDefinition[];
  routes: RouteDefinition[];
  isLoading: boolean;
  isSaving: boolean;
  isDeleting: boolean;
  error: string | null;
  notice: string | null;
  isReviewer: boolean;
  onSave: (payload: ComponentBindingPayload) => Promise<void>;
  onClear: () => Promise<void>;
};

type BindingFormState = {
  sourceKind: SourceKind;
  modelId: string;
  routeId: string;
  fields: string[];
};

const modelDisplayName = (model: ModelDefinition) => `${model.app_label}.${model.name}`;

const parseIdFromSource = (source: string, prefix: SourceKind) => {
  const expectedPrefix = `${prefix}:`;
  return source.startsWith(expectedPrefix) ? source.slice(expectedPrefix.length) : '';
};

const toStringValue = (value: unknown) => (
  typeof value === 'number' || typeof value === 'string' ? String(value) : ''
);

const initialFormState = (
  binding: ComponentBinding | null,
  models: ModelDefinition[],
  routes: RouteDefinition[],
): BindingFormState => {
  const settings = binding?.settings || {};
  const sourceKind = settings.sourceKind === 'route' || binding?.binding_type === 'route' ? 'route' : 'model';
  const modelId = toStringValue(settings.modelId) || (binding ? parseIdFromSource(binding.source, 'model') : '');
  const routeId = toStringValue(settings.routeId) || (binding ? parseIdFromSource(binding.source, 'route') : '');
  const fields = Array.isArray(settings.fields)
    ? settings.fields.filter((field): field is string => typeof field === 'string')
    : [];

  return {
    sourceKind: sourceKind === 'route' && routes.length > 0 ? 'route' : 'model',
    modelId: modelId || (models[0]?.id ? String(models[0].id) : ''),
    routeId: routeId || (routes[0]?.id ? String(routes[0].id) : ''),
    fields,
  };
};

const findPrimaryRouteModel = (route: RouteDefinition | undefined, models: ModelDefinition[]) => (
  route ? models.find((model) => model.id === route.model) : undefined
);

export function DataBindingControls({
  component,
  binding,
  models,
  routes,
  isLoading,
  isSaving,
  isDeleting,
  error,
  notice,
  isReviewer,
  onSave,
  onClear,
}: DataBindingControlsProps) {
  const [form, setForm] = useState<BindingFormState>(() => initialFormState(binding, models, routes));
  const [validationError, setValidationError] = useState<string | null>(null);

  const selectedModel = useMemo(() => (
    models.find((model) => String(model.id) === form.modelId)
  ), [form.modelId, models]);
  const selectedRoute = useMemo(() => (
    routes.find((route) => String(route.id) === form.routeId)
  ), [form.routeId, routes]);
  const routeModel = useMemo(() => findPrimaryRouteModel(selectedRoute, models), [models, selectedRoute]);
  const fieldSourceModel = form.sourceKind === 'route' ? routeModel : selectedModel;
  const fieldOptions = fieldSourceModel?.fields || [];
  const isBindableComponent = component?.component_type === 'table' || component?.component_type === 'form';
  const hasSubmitMethod = selectedRoute?.methods.some((method) => ['POST', 'PUT', 'PATCH'].includes(method.toUpperCase())) ?? false;
  const shouldWarnReadOnlyRoute = component?.component_type === 'form' && form.sourceKind === 'route' && selectedRoute && !hasSubmitMethod;

  if (!component) {
    return (
      <section className="ff-card ff-ui-builder-panel" aria-label="Data binding controls">
        <div className="ff-empty-state">Select a table or form component to configure data binding.</div>
      </section>
    );
  }

  if (!isBindableComponent) {
    return (
      <section className="ff-card ff-ui-builder-panel" aria-label="Data binding controls">
        <div className="ff-empty-state">Select a table or form component to configure data binding.</div>
      </section>
    );
  }

  const updateSourceKind = (sourceKind: SourceKind) => {
    setValidationError(null);
    setForm((current) => ({
      sourceKind,
      modelId: current.modelId || (models[0]?.id ? String(models[0].id) : ''),
      routeId: current.routeId || (routes[0]?.id ? String(routes[0].id) : ''),
      fields: [],
    }));
  };

  const toggleField = (fieldName: string) => {
    setValidationError(null);
    setForm((current) => ({
      ...current,
      fields: current.fields.includes(fieldName)
        ? current.fields.filter((name) => name !== fieldName)
        : [...current.fields, fieldName],
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    if (isReviewer) {
      setValidationError('Reviewers can view bindings but cannot edit them.');
      return;
    }

    if (form.sourceKind === 'model' && !selectedModel) {
      setValidationError('Select a model before saving this binding.');
      return;
    }
    if (form.sourceKind === 'route' && !selectedRoute) {
      setValidationError('Select a route before saving this binding.');
      return;
    }
    if (form.fields.length === 0) {
      setValidationError('Select at least one field for this binding.');
      return;
    }

    if (form.sourceKind === 'route' && selectedRoute) {
      await onSave({
        binding_type: 'route',
        source: `route:${selectedRoute.id}`,
        property_name: component.component_type === 'table' ? 'rows' : 'submitAction',
        settings: {
          sourceKind: 'route',
          routeId: selectedRoute.id,
          path: selectedRoute.url_pattern,
          methods: selectedRoute.methods,
          modelId: selectedRoute.model,
          modelName: selectedRoute.model_name,
          fields: form.fields,
          componentType: component.component_type,
        },
      });
      return;
    }

    if (selectedModel) {
      await onSave({
        binding_type: 'field',
        source: `model:${selectedModel.id}`,
        property_name: component.component_type === 'table' ? 'rows' : 'formFields',
        settings: {
          sourceKind: 'model',
          modelId: selectedModel.id,
          modelName: modelDisplayName(selectedModel),
          fields: form.fields,
          componentType: component.component_type,
        },
      });
    }
  };

  return (
    <section className="ff-card ff-ui-builder-panel" aria-label="Data binding controls">
      <div className="ff-section-header">
        <h2>Data Binding</h2>
        <span>{component.component_type}</span>
      </div>

      {isLoading ? <div className="ff-state-banner">Loading bindings...</div> : null}
      {isReviewer ? (
        <div className="ff-state-banner">Reviewers can view bindings but cannot edit them.</div>
      ) : null}
      {(error || validationError || notice) ? (
        <div className={`ff-state-banner ${error || validationError ? 'error' : ''}`} role={error || validationError ? 'alert' : 'status'}>
          <span>{validationError || error || notice}</span>
        </div>
      ) : null}
      {shouldWarnReadOnlyRoute ? (
        <div className="ff-ui-builder-warning" role="status">
          This route does not include POST, PUT, or PATCH, so the form submit action may be read-only.
        </div>
      ) : null}

      <form className="ff-ui-builder-binding-form" onSubmit={handleSubmit}>
        <div className="ff-ui-builder-segmented" role="group" aria-label="Data source type">
          <button
            className={form.sourceKind === 'model' ? 'active' : ''}
            type="button"
            onClick={() => updateSourceKind('model')}
          >
            Model
          </button>
          <button
            className={form.sourceKind === 'route' ? 'active' : ''}
            type="button"
            onClick={() => updateSourceKind('route')}
          >
            Route
          </button>
        </div>

        {form.sourceKind === 'model' ? (
          <label>
            <span>Model</span>
            <select
              aria-label="Binding model"
              value={form.modelId}
              onChange={(event) => setForm({ sourceKind: 'model', modelId: event.target.value, routeId: form.routeId, fields: [] })}
              disabled={models.length === 0}
            >
              {models.length === 0 ? <option value="">No models available</option> : null}
              {models.map((model) => (
                <option key={model.id} value={model.id}>{modelDisplayName(model)}</option>
              ))}
            </select>
          </label>
        ) : (
          <label>
            <span>Route</span>
            <select
              aria-label="Binding route"
              value={form.routeId}
              onChange={(event) => setForm({ sourceKind: 'route', modelId: form.modelId, routeId: event.target.value, fields: [] })}
              disabled={routes.length === 0}
            >
              {routes.length === 0 ? <option value="">No routes available</option> : null}
              {routes.map((route) => (
                <option key={route.id} value={route.id}>{route.url_pattern} ({route.methods.join(', ')})</option>
              ))}
            </select>
          </label>
        )}

        <div className="ff-ui-builder-field-list" aria-label="Binding fields">
          <span>Fields</span>
          {fieldOptions.length === 0 ? (
            <div className="ff-empty-state">No fields are available for this source.</div>
          ) : fieldOptions.map((field) => (
            <label key={field.id}>
              <input
                type="checkbox"
                checked={form.fields.includes(field.name)}
                onChange={() => toggleField(field.name)}
              />
              <span>{field.name}</span>
              <small>{field.field_type}{field.required ? ' required' : ''}</small>
            </label>
          ))}
        </div>

        <div className="ff-ui-builder-binding-actions">
          <button
            className="ff-button ff-button-primary"
            type="submit"
            disabled={isReviewer || isSaving || fieldOptions.length === 0}
          >
            {isSaving ? 'Saving...' : 'Save Binding'}
          </button>
          <button
            className="ff-button ff-button-secondary"
            type="button"
            onClick={() => void onClear()}
            disabled={isReviewer || isDeleting || !binding}
          >
            {isDeleting ? 'Clearing...' : 'Clear Binding'}
          </button>
        </div>
      </form>
    </section>
  );
}
