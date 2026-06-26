// components/GitIntegration/RepositorySummary.tsx
import { PROVIDER_LABELS, type GitIntegration } from '../../api/gitIntegrationApi';

type RepositorySummaryProps = {
  integration: GitIntegration;
  isReviewer: boolean;
  isSyncing: boolean;
  isDisconnecting: boolean;
  onSync: () => void;
  onEdit: () => void;
  onDisconnect: () => void;
};

function formatDateTime(value: string | null): string {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Never';
  return date.toLocaleString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

export function RepositorySummary({
  integration,
  isReviewer,
  isSyncing,
  isDisconnecting,
  onSync,
  onEdit,
  onDisconnect,
}: RepositorySummaryProps) {
  const { sync_data: syncData } = integration;
  const lastCommit = syncData?.last_commit;

  return (
    <section className="ff-card ff-gitintegration-panel" aria-label="Connected repository">
      <div className="ff-section-header">
        <h2>Connected Repository</h2>
        <span className={`ff-gitintegration-provider-badge ${integration.provider}`}>
          {PROVIDER_LABELS[integration.provider]}
        </span>
      </div>

      <div className="ff-gitintegration-detail-grid">
        <div>
          <span>Repository</span>
          <strong>
            <a href={integration.repository_url} target="_blank" rel="noreferrer">
              {syncData?.full_name || integration.repository_url}
            </a>
          </strong>
        </div>
        <div>
          <span>Default Branch</span>
          <strong>{integration.default_branch}</strong>
        </div>
        <div>
          <span>Connected By</span>
          <strong>{integration.connected_by_username || 'Unknown'}</strong>
        </div>
        <div>
          <span>Access Token</span>
          <strong>{integration.has_access_token ? 'Configured' : 'Not set'}</strong>
        </div>
      </div>

      <div className="ff-gitintegration-actions">
        <button className="ff-button" type="button" onClick={onSync} disabled={isReviewer || isSyncing}>
          {isSyncing ? 'Syncing...' : 'Sync Now'}
        </button>
        {!isReviewer && (
          <>
            <button className="ff-button ff-button-secondary" type="button" onClick={onEdit}>
              Edit
            </button>
            <button
              className="ff-button ff-button-danger"
              type="button"
              onClick={onDisconnect}
              disabled={isDisconnecting}
            >
              {isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
            </button>
          </>
        )}
      </div>

      <div className="ff-section-header">
        <h2>Sync Status</h2>
        <span className={`ff-gitintegration-sync-badge ${integration.last_sync_status || 'none'}`}>
          {integration.last_sync_status === 'success' ? 'Synced'
            : integration.last_sync_status === 'error' ? 'Failed'
            : 'Not synced yet'}
        </span>
      </div>
      <div className="ff-gitintegration-detail-grid">
        <div>
          <span>Last Synced</span>
          <strong>{formatDateTime(integration.last_synced_at)}</strong>
        </div>
        {syncData?.stargazers_count !== undefined && (
          <div>
            <span>Stars</span>
            <strong>{syncData.stargazers_count}</strong>
          </div>
        )}
        {syncData?.open_issues_count !== undefined && (
          <div>
            <span>Open Issues</span>
            <strong>{syncData.open_issues_count}</strong>
          </div>
        )}
      </div>

      {integration.last_sync_status === 'error' && integration.last_sync_error && (
        <div className="ff-state-banner error">
          <span>{integration.last_sync_error}</span>
        </div>
      )}

      {lastCommit ? (
        <div className="ff-gitintegration-commit">
          <div className="ff-section-header">
            <h2>Latest Commit</h2>
          </div>
          <p className="ff-gitintegration-commit-message">{lastCommit.message}</p>
          <div className="ff-gitintegration-commit-meta">
            <span>{lastCommit.author || 'Unknown author'}</span>
            <span>{formatDateTime(lastCommit.date)}</span>
            <a href={lastCommit.url} target="_blank" rel="noreferrer">{lastCommit.sha.slice(0, 7)}</a>
          </div>
        </div>
      ) : integration.last_sync_status === 'success' ? (
        <div className="ff-empty-state">No commits found on {integration.default_branch}.</div>
      ) : null}
    </section>
  );
}

export default RepositorySummary;
