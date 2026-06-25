import { API_HTTP_METHOD_OPTIONS, type ApiEndpoint, type HttpMethod } from '../../api/apiDesignerApi';
import { EndpointEmptyState } from './EndpointEmptyState';
import { EndpointMethodBadge } from './EndpointMethodBadge';

type EndpointListProps = {
  endpoints: ApiEndpoint[];
  selectedEndpointId: number | string | null;
  isLoading: boolean;
  error: string | null;
  searchValue: string;
  methodFilter: HttpMethod | 'ALL';
  onRetry: () => void;
  onSelect: (endpointId: number | string) => void;
  onSearchChange: (value: string) => void;
  onMethodFilterChange: (value: HttpMethod | 'ALL') => void;
  onGenerate?: () => void;
  isGenerating?: boolean;
};

const idMatches = (left: number | string | null, right: number | string) => String(left) === String(right);

export function EndpointList({
  endpoints,
  selectedEndpointId,
  isLoading,
  error,
  searchValue,
  methodFilter,
  onRetry,
  onSelect,
  onSearchChange,
  onMethodFilterChange,
  onGenerate,
  isGenerating = false,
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
      <div className="ff-api-list-filters">
        <label>
          <span className="sr-only">Search endpoints</span>
          <input
            aria-label="Search endpoints"
            placeholder="Search path or name..."
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </label>
        <label>
          <span className="sr-only">Filter by method</span>
          <select
            aria-label="Filter by method"
            value={methodFilter}
            onChange={(event) => onMethodFilterChange(event.target.value as HttpMethod | 'ALL')}
          >
            <option value="ALL">All methods</option>
            {API_HTTP_METHOD_OPTIONS.map((method) => (
              <option key={method} value={method}>{method}</option>
            ))}
          </select>
        </label>
      </div>
      {endpoints.length === 0 ? (
        <EndpointEmptyState
          title="No endpoints found"
          description="Generate API endpoints from project routes, then inspect metadata and previews here."
          action={onGenerate ? {
            label: isGenerating ? 'Generating...' : 'Generate endpoints from routes',
            onClick: onGenerate,
            disabled: isGenerating,
          } : undefined}
        />
      ) : (
        <div className="ff-api-endpoint-list">
          {endpoints.map((endpoint) => {
            const isSelected = idMatches(selectedEndpointId, endpoint.id);

            return (
              <button
                className={`ff-api-endpoint-item${isSelected ? ' selected' : ''}`}
                key={endpoint.id}
                type="button"
                onClick={() => onSelect(endpoint.id)}
                aria-pressed={isSelected}
              >
                <EndpointMethodBadge method={endpoint.method} />
                <span>
                  <strong>{endpoint.path}</strong>
                  <small>
                    {endpoint.name}
                    {endpoint.route_definition ? <em>Route-linked</em> : null}
                  </small>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
}
