import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createApiSchema,
  generateApiEndpoints,
  getApiEndpointPreview,
  getApiEndpoints,
  getApiSchemas,
  updateApiEndpoint,
  type ApiEndpoint,
  type ApiEndpointPreview,
  type ApiSchema,
  type CreateApiSchemaPayload,
  type GenerateEndpointsResponse,
  type HttpMethod,
  type UpdateApiEndpointPayload,
} from '../api/apiDesignerApi';
import type { ProjectSummary } from '../api/dashboardApi';
import { EndpointDetailPanel } from '../components/api-designer/EndpointDetailPanel';
import { EndpointList } from '../components/api-designer/EndpointList';
import { EndpointPreviewPanel } from '../components/api-designer/EndpointPreviewPanel';
import { SchemaDialog } from '../components/api-designer/SchemaDialog';

type ApiDesignerPageProps = {
  project: ProjectSummary | null;
};

const sameId = (left: number | string | null, right: number | string) => String(left) === String(right);

export function ApiDesignerPage({ project }: ApiDesignerPageProps) {
  const projectId = project?.id;
  const [endpoints, setEndpoints] = useState<ApiEndpoint[]>([]);
  const [schemas, setSchemas] = useState<ApiSchema[]>([]);
  const [selectedEndpointId, setSelectedEndpointId] = useState<number | string | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(projectId));
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSavingSchema, setIsSavingSchema] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [schemaError, setSchemaError] = useState<string | null>(null);
  const [generateNotice, setGenerateNotice] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ApiEndpointPreview | null>(null);
  const [isSchemaDialogOpen, setIsSchemaDialogOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [methodFilter, setMethodFilter] = useState<HttpMethod | 'ALL'>('ALL');

  const loadWorkspace = useCallback(async () => {
    if (!projectId) return;

    setIsLoading(true);
    setLoadError(null);
    setSaveError(null);
    setSaveNotice(null);

    try {
      const [nextEndpoints, nextSchemas] = await Promise.all([
        getApiEndpoints(projectId),
        getApiSchemas(),
      ]);
      setEndpoints(nextEndpoints);
      setSchemas(nextSchemas);
      setSelectedEndpointId((currentId) => {
        const hasCurrent = currentId !== null && nextEndpoints.some((endpoint) => sameId(currentId, endpoint.id));
        return hasCurrent ? currentId : nextEndpoints[0]?.id ?? null;
      });
    } catch {
      setEndpoints([]);
      setSchemas([]);
      setSelectedEndpointId(null);
      setLoadError('Unable to load API endpoints from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setEndpoints([]);
      setSelectedEndpointId(null);
      setLoadError(null);
      setSaveError(null);
      setSaveNotice(null);
      setGenerateNotice(null);
      void loadWorkspace();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadWorkspace]);

  const selectedEndpoint = useMemo(() => (
    endpoints.find((endpoint) => selectedEndpointId !== null && sameId(selectedEndpointId, endpoint.id)) || null
  ), [endpoints, selectedEndpointId]);

  const filteredEndpoints = useMemo(() => {
    const query = searchValue.trim().toLowerCase();
    return endpoints.filter((endpoint) => {
      const matchesQuery = !query
        || endpoint.name.toLowerCase().includes(query)
        || endpoint.path.toLowerCase().includes(query);
      const matchesMethod = methodFilter === 'ALL' || endpoint.method === methodFilter;
      return matchesQuery && matchesMethod;
    });
  }, [endpoints, methodFilter, searchValue]);

  const loadPreview = useCallback(async () => {
    if (!selectedEndpoint) {
      setPreview(null);
      setPreviewError(null);
      return;
    }

    setIsPreviewLoading(true);
    setPreviewError(null);

    try {
      const nextPreview = await getApiEndpointPreview(selectedEndpoint.id);
      setPreview(nextPreview);
    } catch {
      setPreview(null);
      setPreviewError('Unable to load the generated API preview.');
    } finally {
      setIsPreviewLoading(false);
    }
  }, [selectedEndpoint]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadPreview();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadPreview]);

  const handleSelectEndpoint = (endpointId: number | string) => {
    setSelectedEndpointId(endpointId);
    setSaveError(null);
    setSaveNotice(null);
  };

  const formatGenerateNotice = (response: GenerateEndpointsResponse) => (
    `${response.message} Created ${response.summary.created}, updated ${response.summary.updated}, deleted ${response.summary.deleted}.`
  );

  const handleGenerateEndpoints = async () => {
    if (!projectId) return;

    setIsGenerating(true);
    setGenerateNotice(null);
    setLoadError(null);

    try {
      const response = await generateApiEndpoints(projectId);
      setGenerateNotice(formatGenerateNotice(response));
      await loadWorkspace();
    } catch {
      setLoadError('Generate from routes failed. Confirm this project has route definitions and write access.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCreateSchema = async (payload: CreateApiSchemaPayload) => {
    setIsSavingSchema(true);
    setSchemaError(null);

    try {
      const schema = await createApiSchema(payload);
      setSchemas((current) => [...current, schema].sort((left, right) => left.name.localeCompare(right.name)));
      setIsSchemaDialogOpen(false);
    } catch {
      setSchemaError('Unable to create schema. Check for duplicate names or backend validation errors.');
    } finally {
      setIsSavingSchema(false);
    }
  };

  const handleSaveEndpoint = async (payload: UpdateApiEndpointPayload) => {
    if (!selectedEndpoint) return;

    setIsSaving(true);
    setSaveError(null);
    setSaveNotice(null);

    try {
      const updatedEndpoint = await updateApiEndpoint(selectedEndpoint.id, payload);
      setEndpoints((current) => current.map((endpoint) => (
        sameId(endpoint.id, updatedEndpoint.id) ? updatedEndpoint : endpoint
      )));
      setSelectedEndpointId(updatedEndpoint.id);
      setSaveNotice('Endpoint saved successfully.');
      void loadPreview();
    } catch {
      setSaveError('Save failed. The backend may be unavailable or the endpoint data may be invalid.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!projectId) {
    return (
      <section className="ff-api-designer-page" aria-labelledby="api-designer-title">
        <div className="ff-state-banner error">Select a project before opening API Designer.</div>
      </section>
    );
  }

  return (
    <section className="ff-api-designer-page" aria-labelledby="api-designer-title">
      <div className="ff-architecture-header">
        <div>
          <span className="ff-feature-kicker">Endpoint workspace</span>
          <h1 id="api-designer-title">API Designer</h1>
          <p>Inspect and tune generated API endpoints for {project?.name || 'this project'}.</p>
        </div>
        <div className="ff-architecture-actions">
          <button className="ff-button" type="button" onClick={loadWorkspace} disabled={isLoading}>
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            className="ff-button ff-button-primary"
            type="button"
            onClick={handleGenerateEndpoints}
            disabled={isGenerating || isLoading}
          >
            {isGenerating ? 'Generating...' : 'Generate from Routes'}
          </button>
        </div>
      </div>

      {generateNotice ? (
        <div className="ff-state-banner" role="status">
          <span>{generateNotice}</span>
        </div>
      ) : null}

      <div className="ff-api-designer-summary" aria-label="API Designer summary">
        <div>
          <span>Endpoints</span>
          <strong>{endpoints.length}</strong>
        </div>
        <div>
          <span>Selected</span>
          <strong>{selectedEndpoint?.method || 'None'}</strong>
        </div>
        <div>
          <span>Schemas</span>
          <strong>{schemas.length}</strong>
        </div>
        <div>
          <span>Project</span>
          <strong>{project?.name || 'Current project'}</strong>
        </div>
      </div>

      <div className="ff-api-designer-layout">
        <EndpointList
          endpoints={filteredEndpoints}
          selectedEndpointId={selectedEndpointId}
          isLoading={isLoading}
          error={loadError}
          searchValue={searchValue}
          methodFilter={methodFilter}
          onRetry={loadWorkspace}
          onSelect={handleSelectEndpoint}
          onSearchChange={setSearchValue}
          onMethodFilterChange={setMethodFilter}
          onGenerate={handleGenerateEndpoints}
          isGenerating={isGenerating}
        />
        <EndpointDetailPanel
          endpoint={selectedEndpoint}
          isSaving={isSaving}
          saveError={saveError}
          saveNotice={saveNotice}
          schemas={schemas}
          onCreateSchema={() => {
            setSchemaError(null);
            setIsSchemaDialogOpen(true);
          }}
          onSave={handleSaveEndpoint}
        />
        <EndpointPreviewPanel
          endpoint={selectedEndpoint}
          schemas={schemas}
          preview={preview}
          isLoading={isPreviewLoading}
          error={previewError}
          onRetry={loadPreview}
        />
      </div>
      <SchemaDialog
        isOpen={isSchemaDialogOpen}
        isSaving={isSavingSchema}
        error={schemaError}
        onClose={() => setIsSchemaDialogOpen(false)}
        onCreate={handleCreateSchema}
      />
    </section>
  );
}

export default ApiDesignerPage;
