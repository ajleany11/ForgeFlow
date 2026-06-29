import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  downloadExportPackage,
  formatGeneratorApiError,
  getDeploymentReadiness,
  type DeploymentCheckStatus,
  type DeploymentReadiness,
  type DeploymentReadinessStatus,
} from '../api/generatorApi';
import type { ProjectSummary } from '../api/dashboardApi';

type DeploymentPageProps = {
  project: ProjectSummary | null;
  onNavigate: (page: string) => void;
};

const statusLabels: Record<DeploymentReadinessStatus, string> = {
  ready: 'Ready',
  needs_attention: 'Needs Attention',
  blocked: 'Blocked',
};

const checkLabels: Record<DeploymentCheckStatus, string> = {
  passed: 'Passed',
  warning: 'Warning',
  failed: 'Failed',
};

function statusDescription(status: DeploymentReadinessStatus) {
  if (status === 'ready') {
    return 'Generated files are ready to export for manual deployment.';
  }
  if (status === 'blocked') {
    return 'Blocking validation issues must be fixed before generation and export are deployment-ready.';
  }
  return 'Some generation or setup work still needs attention before manual deployment.';
}

export function DeploymentPage({ project, onNavigate }: DeploymentPageProps) {
  const projectId = project?.id;
  const [readiness, setReadiness] = useState<DeploymentReadiness | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hasExport = useMemo(() => (
    readiness?.deploymentFiles.some((file) => file.included) || false
  ), [readiness]);

  const loadReadiness = useCallback(async () => {
    if (!projectId) return;

    setIsLoading(true);
    setError(null);
    setNotice(null);

    try {
      const nextReadiness = await getDeploymentReadiness(projectId);
      setReadiness(nextReadiness);
    } catch (error) {
      setReadiness(null);
      setError(formatGeneratorApiError(error, 'Unable to load deployment readiness from project generation data.'));
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setReadiness(null);
      setError(null);
      setNotice(null);
      void loadReadiness();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadReadiness]);

  const handleDownload = async () => {
    if (!projectId || !project) return;

    setIsDownloading(true);
    setError(null);
    setNotice(null);

    try {
      await downloadExportPackage(projectId, project.slug);
      setNotice('ZIP export started.');
    } catch (error) {
      setError(formatGeneratorApiError(error, 'Unable to download the generated ZIP export.'));
    } finally {
      setIsDownloading(false);
    }
  };

  if (!projectId) {
    return (
      <section className="ff-deployment-page" aria-labelledby="deployment-title">
        <div className="ff-state-banner error">Select a project before opening Deployment Readiness.</div>
      </section>
    );
  }

  return (
    <section className="ff-deployment-page" aria-labelledby="deployment-title">
      <div className="ff-architecture-header">
        <div>
          <span className="ff-feature-kicker">Deployment preparation</span>
          <h1 id="deployment-title">Deployment Readiness</h1>
          <p>Review setup commands, environment variables, generated files, and export readiness for {project?.name || 'this project'}.</p>
        </div>
        <div className="ff-architecture-actions">
          <button className="ff-button" type="button" onClick={loadReadiness} disabled={isLoading}>
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button className="ff-button" type="button" onClick={() => onNavigate('Code Generation')}>
            Open Code Generation
          </button>
          <button className="ff-button ff-button-primary" type="button" onClick={handleDownload} disabled={!hasExport || isDownloading}>
            {isDownloading ? 'Downloading...' : 'Download ZIP'}
          </button>
        </div>
      </div>

      {error || notice ? (
        <div className={`ff-state-banner ${error ? 'error' : ''}`} role={error ? 'alert' : 'status'}>
          <span>{error || notice}</span>
          {error ? <button type="button" onClick={loadReadiness}>Retry</button> : null}
        </div>
      ) : null}

      {isLoading ? (
        <div className="ff-api-loading-list ff-deployment-loading" role="status">
          <span />
          <span />
          <span />
        </div>
      ) : !readiness ? (
        <div className="ff-api-panel">
          <div className="ff-api-empty-state">
            <strong>Deployment readiness is unavailable</strong>
            <p>Refresh this page after project generation data is available.</p>
          </div>
        </div>
      ) : (
        <>
          <div className={`ff-deployment-status-card status-${readiness.status}`}>
            <div>
              <span>Readiness Status</span>
              <strong>{statusLabels[readiness.status]}</strong>
              <p>{statusDescription(readiness.status)}</p>
            </div>
            <p>
              ForgeFlow prepares generated files, configuration notes, and setup guidance for manual deployment.
              One-click cloud deployment automation is not part of the MVP.
            </p>
          </div>

          {!hasExport ? (
            <div className="ff-state-banner" role="status">
              <span>No generated export is available yet. Open Code Generation and run generation first.</span>
              <button type="button" onClick={() => onNavigate('Code Generation')}>Go to Code Generation</button>
            </div>
          ) : null}

          <div className="ff-deployment-grid">
            <section className="ff-api-panel ff-deployment-checklist" aria-labelledby="deployment-checklist-title">
              <div className="ff-api-panel-header">
                <span id="deployment-checklist-title">Deployment Checklist</span>
                <strong>{readiness.checks.length}</strong>
              </div>
              <div className="ff-deployment-check-list">
                {readiness.checks.map((check) => (
                  <article className={`status-${check.status}`} key={check.id}>
                    <span>{checkLabels[check.status]}</span>
                    <div>
                      <strong>{check.label}</strong>
                      <p>{check.detail}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="ff-api-panel ff-deployment-env" aria-labelledby="deployment-env-title">
              <div className="ff-api-panel-header">
                <span id="deployment-env-title">Environment Variables</span>
                <strong>{readiness.environmentVariables.length}</strong>
              </div>
              <div className="ff-deployment-env-list">
                {readiness.environmentVariables.map((envVar) => (
                  <article key={envVar.key}>
                    <div>
                      <strong>{envVar.key}</strong>
                      <span>{envVar.required ? 'Required' : 'Optional'}</span>
                    </div>
                    <code>{envVar.example || 'set-value'}</code>
                    <p>{envVar.description}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>

          <div className="ff-deployment-grid two-column">
            <section className="ff-api-panel" aria-labelledby="deployment-commands-title">
              <div className="ff-api-panel-header">
                <span id="deployment-commands-title">Setup Commands</span>
                <strong>{readiness.setupCommands.length}</strong>
              </div>
              <div className="ff-deployment-command-list">
                {readiness.setupCommands.map((command) => (
                  <code key={command}>{command}</code>
                ))}
              </div>
            </section>

            <section className="ff-api-panel" aria-labelledby="deployment-files-title">
              <div className="ff-api-panel-header">
                <span id="deployment-files-title">Deployment Files</span>
                <strong>{readiness.deploymentFiles.filter((file) => file.included).length} included</strong>
              </div>
              <div className="ff-deployment-file-list">
                {readiness.deploymentFiles.map((file) => (
                  <article className={file.included ? 'included' : 'missing'} key={file.path}>
                    <span>{file.included ? 'Included' : 'Expected later'}</span>
                    <div>
                      <strong>{file.name}</strong>
                      <code>{file.path}</code>
                      <p>{file.purpose}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>

          <div className="ff-api-panel ff-deployment-cta">
            <div>
              <span className="ff-feature-kicker">Final Export</span>
              <h2>Export, then deploy manually</h2>
              <p>Download the generated package, then deploy manually using the generated README instructions and environment checklist.</p>
            </div>
            <div className="ff-architecture-actions">
              <button className="ff-button" type="button" onClick={() => onNavigate('Code Generation')}>Open Code Generation</button>
              <button className="ff-button ff-button-primary" type="button" onClick={handleDownload} disabled={!hasExport || isDownloading}>
                {isDownloading ? 'Downloading...' : 'Download ZIP'}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export default DeploymentPage;
