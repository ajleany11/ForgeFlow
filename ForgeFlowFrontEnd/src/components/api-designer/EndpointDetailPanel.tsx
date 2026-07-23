import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  API_HTTP_METHOD_OPTIONS,
  type ApiEndpoint,
  type HttpMethod,
  type UpdateApiEndpointPayload,
  getApiCodePreview,
  getApiMockResponse,
  getApiSchemas,
  type ApiCodePreview,
  type ApiSchema,
} from '../../api/apiDesignerApi';
import { EndpointEmptyState } from './EndpointEmptyState';
import { EndpointMethodBadge } from './EndpointMethodBadge';

type EndpointDetailPanelProps = {
  endpoint: ApiEndpoint | null;
  isSaving: boolean;
  saveError: string | null;
  saveNotice: string | null;
  onSave: (payload: UpdateApiEndpointPayload) => Promise<void>;
};

type EndpointFormState = {
  name: string;
  method: HttpMethod;
  path: string;
  description: string;
  permission_requirement: string;
  tags: string;
  request_schema: string;
  response_schema: string;
};

const formatDate = (value?: string) => {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
};

export function EndpointDetailPanel({
  endpoint,
  isSaving,
  saveError,
  saveNotice,
  onSave,
}: EndpointDetailPanelProps) {
  if (!endpoint) {
    return (
      <section className="ff-api-panel ff-api-detail-panel" aria-label="Endpoint details">
        <EndpointEmptyState
          title="No endpoint selected"
          description="Select an endpoint from the list to inspect and edit its metadata."
        />
      </section>
    );
  }

  return (
    <EndpointDetailForm
      key={endpoint.id}
      endpoint={endpoint}
      isSaving={isSaving}
      saveError={saveError}
      saveNotice={saveNotice}
      onSave={onSave}
    />
  );
}

function EndpointDetailForm({
  endpoint,
  isSaving,
  saveError,
  saveNotice,
  onSave,
}: {
  endpoint: ApiEndpoint;
  isSaving: boolean;
  saveError: string | null;
  saveNotice: string | null;
  onSave: (payload: UpdateApiEndpointPayload) => Promise<void>;
}) {
  const [form, setForm] = useState<EndpointFormState>({
    name: endpoint.name || '',
    method: endpoint.method,
    path: endpoint.path || '',
    description: endpoint.description || '',
    permission_requirement: endpoint.permission_requirement || 'IsAuthenticated',
    tags: (endpoint.tags || []).join(', '),
    request_schema: endpoint.request_schema == null ? '' : String(endpoint.request_schema),
    response_schema: endpoint.response_schema == null ? '' : String(endpoint.response_schema),
  });
  const [schemas, setSchemas] = useState<ApiSchema[]>([]);
  const [preview, setPreview] = useState<ApiCodePreview | null>(null);
  const [mockResponse, setMockResponse] = useState<unknown>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => { void getApiSchemas().then(setSchemas).catch(() => setSchemas([])); }, []);
  const [validationError, setValidationError] = useState<string | null>(null);
  const isValid = useMemo(() => form.name.trim().length > 0 && form.path.trim().length > 0, [form.name, form.path]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    if (!isValid) {
      setValidationError('Endpoint name and path are required.');
      return;
    }

    await onSave({
      name: form.name.trim(),
      method: form.method,
      path: form.path.trim(),
      description: form.description.trim(),
      permission_requirement: form.permission_requirement.trim() || 'IsAuthenticated',
      tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      request_schema: form.request_schema ? Number(form.request_schema) : null,
      response_schema: form.response_schema ? Number(form.response_schema) : null,
    });
  };

  return (
    <section className="ff-api-panel ff-api-detail-panel" aria-label={`${endpoint.name} endpoint details`}>
      <div className="ff-api-detail-heading">
        <div>
          <span>Endpoint detail</span>
          <h2>{endpoint.name}</h2>
          <p>{endpoint.path}</p>
        </div>
        <EndpointMethodBadge method={endpoint.method} />
      </div>

      {(saveError || saveNotice || validationError) && (
        <div
          className={`ff-state-banner ${saveError || validationError ? 'error' : ''}`}
          role={saveError || validationError ? 'alert' : 'status'}
        >
          <span>{validationError || saveError || saveNotice}</span>
        </div>
      )}

      <form className="ff-api-detail-form" onSubmit={handleSubmit}>
        <label>
          <span>Name</span>
          <input
            aria-label="Endpoint name"
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            aria-invalid={!form.name.trim()}
          />
        </label>

        <div className="ff-api-form-grid">
          <label><span>Permission class</span><input value={form.permission_requirement} onChange={(event) => setForm((current) => ({ ...current, permission_requirement: event.target.value }))} /></label>
          <label><span>Tags</span><input value={form.tags} placeholder="customers, admin" onChange={(event) => setForm((current) => ({ ...current, tags: event.target.value }))} /></label>
        </div>

        <div className="ff-api-form-grid">
          <label><span>Request schema</span><select value={form.request_schema} onChange={(event) => setForm((current) => ({ ...current, request_schema: event.target.value }))}><option value="">None</option>{schemas.map((schema) => <option key={schema.id} value={schema.id}>{schema.name}</option>)}</select></label>
          <label><span>Response schema</span><select value={form.response_schema} onChange={(event) => setForm((current) => ({ ...current, response_schema: event.target.value }))}><option value="">None</option>{schemas.map((schema) => <option key={schema.id} value={schema.id}>{schema.name}</option>)}</select></label>
        </div>

        <div className="ff-api-form-grid">
          <label>
            <span>Method</span>
            <select
              aria-label="HTTP method"
              value={form.method}
              onChange={(event) => setForm((current) => ({ ...current, method: event.target.value as HttpMethod }))}
            >
              {API_HTTP_METHOD_OPTIONS.map((method) => (
                <option key={method} value={method}>{method}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Path</span>
            <input
              aria-label="Endpoint path"
              value={form.path}
              onChange={(event) => setForm((current) => ({ ...current, path: event.target.value }))}
              aria-invalid={!form.path.trim()}
            />
          </label>
        </div>

        <label>
          <span>Description</span>
          <textarea
            aria-label="Endpoint description"
            value={form.description}
            onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
          />
        </label>

        <div className="ff-api-readonly-grid">
          <div>
            <span>Route</span>
            <strong>{endpoint.route_path || 'Unlinked'}</strong>
          </div>
          <div>
            <span>Request Schema</span>
            <strong>{endpoint.request_schema_name || 'None'}</strong>
          </div>
          <div>
            <span>Response Schema</span>
            <strong>{endpoint.response_schema_name || 'None'}</strong>
          </div>
          <div>
            <span>Project</span>
            <strong>{endpoint.project_name || endpoint.project || 'Current project'}</strong>
          </div>
          <div>
            <span>Created</span>
            <strong>{formatDate(endpoint.created_at)}</strong>
          </div>
          <div>
            <span>Updated</span>
            <strong>{formatDate(endpoint.updated_at)}</strong>
          </div>
        </div>

        <div className="ff-api-detail-actions">
          <button className="ff-button ff-button-primary" type="submit" disabled={!isValid || isSaving}>
            {isSaving ? 'Saving...' : 'Save Endpoint'}
          </button>
        </div>
      </form>

      <section className="ff-api-preview-panel" aria-label="Generated API preview">
        <div className="ff-api-detail-actions">
          <button className="ff-button" type="button" onClick={() => void getApiCodePreview(endpoint.id).then(setPreview).catch(() => setPreviewError('Link this endpoint to a model route before previewing code.'))}>Preview DRF Code</button>
          <button className="ff-button" type="button" onClick={() => void getApiMockResponse(endpoint.id).then((result) => setMockResponse(result.sample)).catch(() => setPreviewError('Unable to generate a mock response.'))}>Mock Response</button>
        </div>
        {previewError ? <div className="ff-model-form-error" role="alert">{previewError}</div> : null}
        {preview ? <pre><code>{`${preview.serializer}\n\n${preview.viewset}\n\n${preview.router}`}</code></pre> : null}
        {mockResponse !== null ? <pre><code>{JSON.stringify(mockResponse, null, 2)}</code></pre> : null}
      </section>
    </section>
  );
}
