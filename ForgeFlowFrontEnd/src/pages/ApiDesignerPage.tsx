import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getApiEndpoints,
  updateApiEndpoint,
  type ApiEndpoint,
  type UpdateApiEndpointPayload,
} from '../api/apiDesignerApi';
import type { ProjectSummary } from '../api/dashboardApi';
import { EndpointDetailPanel } from '../components/api-designer/EndpointDetailPanel';
import { EndpointList } from '../components/api-designer/EndpointList';

type ApiDesignerPageProps = {
  project: ProjectSummary | null;
};

const sameId = (left: number | string | null, right: number | string) => String(left) === String(right);

export function ApiDesignerPage({ project }: ApiDesignerPageProps) {
  const projectId = project?.id;
  const [endpoints, setEndpoints] = useState<ApiEndpoint[]>([]);
  const [selectedEndpointId, setSelectedEndpointId] = useState<number | string | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(projectId));
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const loadEndpoints = useCallback(async () => {
    if (!projectId) return;

    setIsLoading(true);
    setLoadError(null);
    setSaveError(null);
    setSaveNotice(null);

    try {
      const nextEndpoints = await getApiEndpoints(projectId);
      setEndpoints(nextEndpoints);
      setSelectedEndpointId((currentId) => {
        const hasCurrent = currentId !== null && nextEndpoints.some((endpoint) => sameId(currentId, endpoint.id));
        return hasCurrent ? currentId : nextEndpoints[0]?.id ?? null;
      });
    } catch {
      setEndpoints([]);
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
      void loadEndpoints();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadEndpoints]);

  const selectedEndpoint = useMemo(() => (
    endpoints.find((endpoint) => selectedEndpointId !== null && sameId(selectedEndpointId, endpoint.id)) || null
  ), [endpoints, selectedEndpointId]);

  const handleSelectEndpoint = (endpointId: number | string) => {
    setSelectedEndpointId(endpointId);
    setSaveError(null);
    setSaveNotice(null);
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
          <button className="ff-button" type="button" onClick={loadEndpoints} disabled={isLoading}>
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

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
          <span>Project</span>
          <strong>{project?.name || 'Current project'}</strong>
        </div>
      </div>

      <div className="ff-api-designer-layout">
        <EndpointList
          endpoints={endpoints}
          selectedEndpointId={selectedEndpointId}
          isLoading={isLoading}
          error={loadError}
          onRetry={loadEndpoints}
          onSelect={handleSelectEndpoint}
        />
        <EndpointDetailPanel
          endpoint={selectedEndpoint}
          isSaving={isSaving}
          saveError={saveError}
          saveNotice={saveNotice}
          onSave={handleSaveEndpoint}
        />
      </div>
    </section>
  );
}

export default ApiDesignerPage;
