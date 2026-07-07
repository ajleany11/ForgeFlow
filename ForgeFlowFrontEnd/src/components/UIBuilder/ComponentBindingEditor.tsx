import { useEffect, useState } from 'react';
import { getApiEndpoints, type ApiEndpoint } from '../../api/apiDesignerApi';
import type { ModelDefinition } from '../../api/featurePagesApi';
import { getModelDefinitions } from '../../api/modelsApi';
import {
  createComponentBinding,
  deleteComponentBinding,
  getComponentBindings,
  updateComponentBinding,
  type ComponentBinding,
} from '../../api/uiBuilderApi';

type ComponentBindingEditorProps = {
  componentId: number;
  projectId: number;
  isReviewer: boolean;
};

export function ComponentBindingEditor({ componentId, projectId, isReviewer }: ComponentBindingEditorProps) {
  const [models, setModels] = useState<ModelDefinition[]>([]);
  const [endpoints, setEndpoints] = useState<ApiEndpoint[]>([]);
  const [binding, setBinding] = useState<ComponentBinding | null>(null);
  const [source, setSource] = useState('');
  const [status, setStatus] = useState('Loading data sources...');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getModelDefinitions(projectId),
      getApiEndpoints(projectId),
      getComponentBindings(componentId),
    ])
      .then(([nextModels, nextEndpoints, bindings]) => {
        if (cancelled) return;
        const primary = bindings.find((item) => item.binding_type === 'context' && item.property_name === 'data') || null;
        setModels(nextModels);
        setEndpoints(nextEndpoints);
        setBinding(primary);
        setSource(primary?.source || '');
        setStatus('');
      })
      .catch(() => {
        if (!cancelled) setStatus('Unable to load data sources.');
      });
    return () => {
      cancelled = true;
    };
  }, [componentId, projectId]);

  const handleSave = async () => {
    setIsSaving(true);
    setStatus('');
    try {
      if (!source && binding) {
        await deleteComponentBinding(componentId, binding.id);
        setBinding(null);
      } else if (source && binding) {
        const updated = await updateComponentBinding(componentId, binding.id, { source });
        setBinding(updated);
      } else if (source) {
        const created = await createComponentBinding(componentId, {
          binding_type: 'context',
          source,
          property_name: 'data',
          settings: {},
        });
        setBinding(created);
      }
      setStatus('Data binding saved.');
    } catch {
      setStatus('Unable to save this data binding.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="ff-uibuilder-binding-editor" aria-labelledby={`binding-title-${componentId}`}>
      <h4 id={`binding-title-${componentId}`}>Generated data source</h4>
      <p>Bind this component to a model or API endpoint used by generated React output.</p>
      <select disabled={isReviewer || isSaving} value={source} onChange={(event) => setSource(event.target.value)}>
        <option value="">No data source</option>
        <optgroup label="Models">
          {models.map((model) => <option key={`model:${model.id}`} value={`model:${model.id}`}>{model.app_label}.{model.name}</option>)}
        </optgroup>
        <optgroup label="API endpoints">
          {endpoints.map((endpoint) => <option key={`endpoint:${endpoint.id}`} value={`endpoint:${endpoint.id}`}>{endpoint.method} {endpoint.path}</option>)}
        </optgroup>
      </select>
      {!isReviewer ? <button className="ff-button ff-button-small" disabled={isSaving} type="button" onClick={handleSave}>{isSaving ? 'Saving...' : 'Save Binding'}</button> : null}
      {status ? <span role="status">{status}</span> : null}
    </section>
  );
}
