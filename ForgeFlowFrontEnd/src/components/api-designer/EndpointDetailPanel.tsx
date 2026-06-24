import { useMemo, useState, type FormEvent } from 'react';
import {
  API_HTTP_METHOD_OPTIONS,
  API_PERMISSION_OPTIONS,
  type ApiEndpoint,
  type ApiPermission,
  type ApiSchema,
  type HttpMethod,
  type UpdateApiEndpointPayload,
} from '../../api/apiDesignerApi';
import { EndpointEmptyState } from './EndpointEmptyState';
import { EndpointMethodBadge } from './EndpointMethodBadge';

type EndpointDetailPanelProps = {
  endpoint: ApiEndpoint | null;
  isSaving: boolean;
  saveError: string | null;
  saveNotice: string | null;
  schemas: ApiSchema[];
  onCreateSchema: () => void;
  onSave: (payload: UpdateApiEndpointPayload) => Promise<void>;
};

type EndpointFormState = {
  name: string;
  method: HttpMethod;
  path: string;
  description: string;
  permission: ApiPermission;
  request_schema: string;
  response_schema: string;
  tags: string;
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
  schemas,
  onCreateSchema,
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
      schemas={schemas}
      onCreateSchema={onCreateSchema}
      onSave={onSave}
    />
  );
}

function EndpointDetailForm({
  endpoint,
  isSaving,
  saveError,
  saveNotice,
  schemas,
  onCreateSchema,
  onSave,
}: {
  endpoint: ApiEndpoint;
  isSaving: boolean;
  saveError: string | null;
  saveNotice: string | null;
  schemas: ApiSchema[];
  onCreateSchema: () => void;
  onSave: (payload: UpdateApiEndpointPayload) => Promise<void>;
}) {
  const [form, setForm] = useState<EndpointFormState>({
    name: endpoint.name || '',
    method: endpoint.method,
    path: endpoint.path || '',
    description: endpoint.description || '',
    permission: endpoint.permission || 'IsAuthenticated',
    request_schema: endpoint.request_schema ? String(endpoint.request_schema) : '',
    response_schema: endpoint.response_schema ? String(endpoint.response_schema) : '',
    tags: (endpoint.tags || []).join(', '),
  });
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
      permission: form.permission,
      request_schema: form.request_schema || null,
      response_schema: form.response_schema || null,
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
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

        <div className="ff-api-form-grid">
          <label>
            <span>Request Schema</span>
            <select
              aria-label="Request schema"
              value={form.request_schema}
              onChange={(event) => setForm((current) => ({ ...current, request_schema: event.target.value }))}
            >
              <option value="">None</option>
              {schemas.map((schema) => (
                <option key={schema.id} value={schema.id}>{schema.name}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Response Schema</span>
            <select
              aria-label="Response schema"
              value={form.response_schema}
              onChange={(event) => setForm((current) => ({ ...current, response_schema: event.target.value }))}
            >
              <option value="">None</option>
              {schemas.map((schema) => (
                <option key={schema.id} value={schema.id}>{schema.name}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="ff-api-form-grid">
          <label>
            <span>Permission</span>
            <select
              aria-label="Permission"
              value={form.permission}
              onChange={(event) => setForm((current) => ({
                ...current,
                permission: event.target.value as ApiPermission,
              }))}
            >
              {API_PERMISSION_OPTIONS.map((permission) => (
                <option key={permission} value={permission}>{permission}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Tags</span>
            <input
              aria-label="Tags"
              placeholder="customers, public, v1"
              value={form.tags}
              onChange={(event) => setForm((current) => ({ ...current, tags: event.target.value }))}
            />
          </label>
        </div>

        <div className="ff-api-schema-tools">
          <span>{schemas.length} reusable schemas available</span>
          <button className="ff-button" type="button" onClick={onCreateSchema}>
            Create schema
          </button>
        </div>

        <div className="ff-api-readonly-grid">
          <div>
            <span>Route</span>
            <strong>{endpoint.route_path || 'Unlinked'}</strong>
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
    </section>
  );
}
