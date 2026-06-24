import { useMemo, useState } from 'react';
import type { ApiEndpoint, ApiEndpointPreview, ApiSchema } from '../../api/apiDesignerApi';
import { EndpointEmptyState } from './EndpointEmptyState';

type PreviewTab = 'serializer' | 'viewset' | 'router' | 'schemas' | 'mock';

type EndpointPreviewPanelProps = {
  endpoint: ApiEndpoint | null;
  schemas: ApiSchema[];
  preview: ApiEndpointPreview | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
};

const tabs: Array<{ id: PreviewTab; label: string }> = [
  { id: 'serializer', label: 'Serializer' },
  { id: 'viewset', label: 'ViewSet' },
  { id: 'router', label: 'Router' },
  { id: 'schemas', label: 'Schemas' },
  { id: 'mock', label: 'Mock Response' },
];

const formatJson = (value: unknown) => JSON.stringify(value ?? {}, null, 2);
const idMatches = (left: number | string | null | undefined, right: number | string) => String(left) === String(right);

export function EndpointPreviewPanel({
  endpoint,
  schemas,
  preview,
  isLoading,
  error,
  onRetry,
}: EndpointPreviewPanelProps) {
  const [activeTab, setActiveTab] = useState<PreviewTab>('serializer');

  const requestSchema = useMemo(() => (
    endpoint?.request_schema ? schemas.find((schema) => idMatches(endpoint.request_schema, schema.id)) : null
  ), [endpoint?.request_schema, schemas]);
  const responseSchema = useMemo(() => (
    endpoint?.response_schema ? schemas.find((schema) => idMatches(endpoint.response_schema, schema.id)) : null
  ), [endpoint?.response_schema, schemas]);

  if (!endpoint) {
    return (
      <section className="ff-api-panel ff-api-preview-panel" aria-label="Endpoint preview">
        <EndpointEmptyState
          title="No preview available"
          description="Select an endpoint to preview generated DRF code and mock payloads."
        />
      </section>
    );
  }

  let content = '';
  if (preview) {
    if (activeTab === 'serializer') content = preview.serializer;
    if (activeTab === 'viewset') content = preview.viewset;
    if (activeTab === 'router') content = preview.router;
    if (activeTab === 'schemas') {
      content = formatJson({
        request_schema: requestSchema?.schema ?? null,
        response_schema: responseSchema?.schema ?? null,
      });
    }
    if (activeTab === 'mock') {
      content = formatJson({
        request_sample: preview.request_sample,
        response_sample: preview.response_sample,
      });
    }
  }

  const copyContent = () => {
    if (content && navigator.clipboard) {
      void navigator.clipboard.writeText(content);
    }
  };

  return (
    <section className="ff-api-panel ff-api-preview-panel" aria-label={`${endpoint.name} preview`}>
      <div className="ff-api-panel-header">
        <span>Preview</span>
        <strong>{isLoading ? 'Loading' : 'Ready'}</strong>
      </div>

      {preview?.warnings?.length ? (
        <div className="ff-api-warning-list" role="status">
          {preview.warnings.map((warning) => (
            <span key={warning}>{warning}</span>
          ))}
        </div>
      ) : null}

      <div className="ff-api-preview-tabs" role="tablist" aria-label="Preview tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={activeTab === tab.id ? 'active' : ''}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="ff-api-loading-list" role="status">
          <span />
          <span />
          <span />
        </div>
      ) : error ? (
        <div className="ff-state-banner error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      ) : (
        <div className="ff-api-code-wrap">
          <button className="ff-button" type="button" onClick={copyContent} disabled={!content}>
            Copy
          </button>
          <pre aria-label={`${activeTab} preview`}><code>{content || 'No preview content available.'}</code></pre>
        </div>
      )}
    </section>
  );
}
