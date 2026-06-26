// pages/GitIntegrationPage.tsx
import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import type { ProjectSummary } from '../api/dashboardApi';
import {
  connectRepository,
  disconnectRepository,
  getGitIntegration,
  syncRepository,
  updateRepository,
  type ConnectRepositoryPayload,
  type GitIntegration,
  type UpdateRepositoryPayload,
} from '../api/gitIntegrationApi';
import { ConnectRepositoryModal } from '../components/GitIntegration/ConnectRepositoryModal';
import { RepositorySummary } from '../components/GitIntegration/RepositorySummary';

type GitIntegrationPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
};

export function GitIntegrationPage({ project, isReviewer = false }: GitIntegrationPageProps) {
  const projectId = project?.id;

  const [integration, setIntegration] = useState<GitIntegration | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const loadIntegration = useCallback(async () => {
    if (!projectId) {
      setIntegration(null);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const result = await getGitIntegration(projectId);
      setIntegration(result);
    } catch {
      setError('Unable to load this project\'s Git connection from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadIntegration();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadIntegration]);

  const handleConnectOrUpdate = async (payload: ConnectRepositoryPayload | UpdateRepositoryPayload) => {
    setIsSubmitting(true);
    try {
      const updated = isEditing && integration
        ? await updateRepository(integration.id, payload as UpdateRepositoryPayload)
        : await connectRepository(payload as ConnectRepositoryPayload);
      setIntegration(updated);
      setIsFormOpen(false);
      setNotice(isEditing ? 'Connection updated.' : 'Repository connected.');
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSync = async () => {
    if (!integration) return;
    setIsSyncing(true);
    try {
      const updated = await syncRepository(integration.id);
      setIntegration(updated);
    } catch (syncError) {
      if (axios.isAxiosError(syncError) && syncError.response?.data) {
        setIntegration(syncError.response.data as GitIntegration);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    if (!integration) return;
    setIsDisconnecting(true);
    try {
      await disconnectRepository(integration.id);
      setIntegration(null);
      setNotice('Repository disconnected.');
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setIsDisconnecting(false);
    }
  };

  if (!project) {
    return (
      <section className="ff-gitintegration-page" aria-labelledby="gitintegration-title">
        <div className="ff-state-banner error">Select a project before opening Git Integration.</div>
      </section>
    );
  }

  return (
    <section className="ff-gitintegration-page" aria-labelledby="gitintegration-title">
      <div className="ff-architecture-header">
        <div>
          <span className="ff-feature-kicker">Source control</span>
          <h1 id="gitintegration-title">Git Integration</h1>
          <p>Connect {project.name || 'this project'} to a Git repository to track its commits and activity.</p>
        </div>
        <div className="ff-architecture-actions">
          <button className="ff-button" type="button" onClick={loadIntegration} disabled={isLoading}>
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
          {!isReviewer && !integration && (
            <button
              className="ff-button ff-button-primary"
              type="button"
              onClick={() => { setIsEditing(false); setIsFormOpen(true); }}
            >
              Connect Repository
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="ff-state-banner error">
          <span>{error}</span>
          <button type="button" onClick={loadIntegration}>Retry</button>
        </div>
      )}
      {notice && <div className="ff-state-banner"><span>{notice}</span></div>}

      {isLoading && !integration ? (
        <div className="ff-state-banner">Loading Git connection...</div>
      ) : integration ? (
        <RepositorySummary
          integration={integration}
          isReviewer={isReviewer}
          isSyncing={isSyncing}
          isDisconnecting={isDisconnecting}
          onSync={() => void handleSync()}
          onEdit={() => { setIsEditing(true); setIsFormOpen(true); }}
          onDisconnect={() => void handleDisconnect()}
        />
      ) : (
        <div className="ff-card ff-gitintegration-panel">
          <div className="ff-empty-state">
            {isReviewer
              ? 'This project is not connected to a Git repository yet.'
              : 'This project is not connected to a Git repository yet. Click "Connect Repository" to get started.'}
          </div>
        </div>
      )}

      {isFormOpen && (
        <ConnectRepositoryModal
          integration={isEditing ? integration : null}
          isSubmitting={isSubmitting}
          onClose={() => setIsFormOpen(false)}
          onSubmit={(payload) => handleConnectOrUpdate(
            isEditing ? payload : { ...payload, project: projectId } as ConnectRepositoryPayload
          )}
        />
      )}
    </section>
  );
}

export default GitIntegrationPage;
