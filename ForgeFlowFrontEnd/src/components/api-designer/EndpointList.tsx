import type { ApiEndpoint } from '../../api/apiDesignerApi';
import { EndpointEmptyState } from './EndpointEmptyState';
import { EndpointMethodBadge } from './EndpointMethodBadge';

type EndpointListProps = {
  endpoints: ApiEndpoint[];
  selectedEndpointId: number | string | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelect: (endpointId: number | string) => void;
};

const idMatches = (left: number | string | null, right: number | string) => String(left) === String(right);

export function EndpointList({
  endpoints,
  selectedEndpointId,
  isLoading,
  error,
  onRetry,
  onSelect,
}: EndpointListProps) {
  if (isLoading) {
    return (
      <aside className="ff-api-panel ff-api-list-panel" aria-label="API endpoints">
        <div className="ff-api-panel-header">
          <span>Loading endpoints</span>
          <strong>...</strong>
        </div>
        <div className="ff-api-loading-list" role="status">
          <span />
          <span />
          <span />
        </div>
      </aside>
    );
  }

  if (error) {
    return (
      <aside className="ff-api-panel ff-api-list-panel" aria-label="API endpoints">
        <div className="ff-state-banner error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="ff-api-panel ff-api-list-panel" aria-label="API endpoints">
      <div className="ff-api-panel-header">
        <span>Endpoints</span>
        <strong>{endpoints.length}</strong>
      </div>
      {endpoints.length === 0 ? (
        <EndpointEmptyState
          title="No endpoints found"
          description="Generate or create API routes for this project, then return here to inspect endpoint metadata."
        />
      ) : (
        <div className="ff-api-endpoint-list">
          {endpoints.map((endpoint) => {
            const isSelected = idMatches(selectedEndpointId, endpoint.id);

            return (
              <button
                className={`ff-api-endpoint-item method-${endpoint.method.toLowerCase()}${isSelected ? ' selected' : ''}`}
                key={endpoint.id}
                type="button"
                onClick={() => onSelect(endpoint.id)}
                aria-pressed={isSelected}
              >
                <EndpointMethodBadge method={endpoint.method} />
                <span>
                  <strong>{endpoint.path}</strong>
                  <small>{endpoint.name}</small>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
}
