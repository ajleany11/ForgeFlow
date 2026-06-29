// pages/CodeGenerationPage.tsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ProjectSummary } from '../api/dashboardApi';
import {
  adaptGeneratedFileTree,
  exportGeneratedCode,
  flattenGeneratedFiles,
  formatGeneratorApiError,
  generateCode,
  getGeneratedFile,
  getGeneratedFileSummaries,
  getProjectIR,
  inferGeneratedFileLanguage,
  triggerBlobDownload,
  validateProjectIR,
  FRONTEND_CATEGORIES,
  type GeneratedFile,
  type GeneratedFileNode,
  type GeneratedFileSummary,
  type ProjectIR,
  type ValidationResult,
} from '../api/generatorApi';

type CodeGenerationPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
};

type GeneratedFileTreeProps = {
  nodes: GeneratedFileNode[];
  selectedFileId: number | null;
  expandedFolders: Set<string>;
  onToggleFolder: (path: string) => void;
  onSelectFile: (file: GeneratedFileNode) => void;
};

type GeneratedFileTreeNodeProps = Omit<GeneratedFileTreeProps, 'nodes'> & {
  node: GeneratedFileNode;
  depth: number;
};

function countValidationIssues(validation: ValidationResult | null) {
  const issues = validation?.issues || [];
  return {
    errors: issues.filter((issue) => issue.severity === 'error').length,
    warnings: issues.filter((issue) => issue.severity === 'warning').length,
    info: issues.filter((issue) => issue.severity === 'info').length,
    blocking: issues.some((issue) => issue.blocking),
  };
}

function GeneratedFileTreeNode({
  node,
  depth,
  selectedFileId,
  expandedFolders,
  onToggleFolder,
  onSelectFile,
}: GeneratedFileTreeNodeProps) {
  if (node.type === 'folder') {
    const isExpanded = expandedFolders.has(node.path);

    return (
      <li>
        <button
          className="ff-generated-tree-row folder"
          style={{ paddingLeft: 12 + depth * 16 }}
          type="button"
          onClick={() => onToggleFolder(node.path)}
          aria-expanded={isExpanded}
        >
          <span>{isExpanded ? 'v' : '>'}</span>
          <strong>{node.name}</strong>
        </button>
        {isExpanded ? (
          <ul>
            {(node.children || []).map((child) => (
              <GeneratedFileTreeNode
                key={child.path}
                node={child}
                depth={depth + 1}
                selectedFileId={selectedFileId}
                expandedFolders={expandedFolders}
                onToggleFolder={onToggleFolder}
                onSelectFile={onSelectFile}
              />
            ))}
          </ul>
        ) : null}
      </li>
    );
  }

  const isSelected = node.fileId === selectedFileId;

  return (
    <li>
      <button
        className={`ff-generated-tree-row file${isSelected ? ' selected' : ''}`}
        style={{ paddingLeft: 12 + depth * 16 }}
        type="button"
        onClick={() => onSelectFile(node)}
        aria-pressed={isSelected}
      >
        <span>{node.language || 'text'}</span>
        <strong>{node.name}</strong>
      </button>
    </li>
  );
}

function GeneratedFileTree(props: GeneratedFileTreeProps) {
  if (props.nodes.length === 0) {
    return (
      <div className="ff-api-empty-state">
        <strong>No generated files yet</strong>
        <p>Click "Generate Code" to build a previewable backend and frontend file tree for this project.</p>
      </div>
    );
  }

  return (
    <ul className="ff-generated-tree" aria-label="Generated file tree">
      {props.nodes.map((node) => (
        <GeneratedFileTreeNode key={node.path} {...props} node={node} depth={0} />
      ))}
    </ul>
  );
}

export function CodeGenerationPage({ project, isReviewer = false }: CodeGenerationPageProps) {
  const projectId = project?.id;

  const [ir, setIr] = useState<ProjectIR | null>(null);
  const [isLoadingIr, setIsLoadingIr] = useState(false);

  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [isValidating, setIsValidating] = useState(false);

  const [files, setFiles] = useState<GeneratedFileSummary[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set(['backend', 'frontend']));

  const [isGenerating, setIsGenerating] = useState(false);

  const [selectedFileId, setSelectedFileId] = useState<number | null>(null);
  const [selectedFile, setSelectedFile] = useState<GeneratedFile | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);

  const [isExporting, setIsExporting] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const fileTree = useMemo(() => adaptGeneratedFileTree(files), [files]);
  const issueCounts = useMemo(() => countValidationIssues(validation), [validation]);

  const modelCount = ir?.models.length ?? 0;
  const relationshipCount = ir?.models.reduce((sum, model) => sum + model.relationships.length, 0) ?? 0;
  const endpointCount = ir?.endpoints.length ?? 0;
  const pageCount = ir?.pages.length ?? 0;
  const workflowCount = ir?.workflows.length ?? 0;

  const canGenerate = Boolean(projectId) && !isReviewer && !isGenerating && modelCount > 0 && !issueCounts.blocking;
  const canDownload = Boolean(projectId) && files.length > 0 && !isExporting;

  const loadAll = useCallback(async () => {
    if (!projectId) return;

    setIsLoadingIr(true);
    setIsLoadingFiles(true);
    setLoadError(null);

    try {
      const [nextIr, nextFiles] = await Promise.all([
        getProjectIR(projectId),
        getGeneratedFileSummaries(projectId),
      ]);
      const flatNodes = flattenGeneratedFiles(adaptGeneratedFileTree(nextFiles));

      setIr(nextIr);
      setFiles(nextFiles);
      setSelectedFileId((currentId) => {
        const hasCurrent = currentId !== null && flatNodes.some((node) => node.fileId === currentId);
        return hasCurrent ? currentId : flatNodes[0]?.fileId ?? null;
      });
      setExpandedFolders(new Set([
        'backend', 'frontend',
        ...flatNodes.map((node) => node.path.split('/').slice(0, -1).join('/')),
      ]));
    } catch (error) {
      setIr(null);
      setFiles([]);
      setSelectedFileId(null);
      setLoadError(formatGeneratorApiError(error, 'Unable to load the project design graph and generated files from the backend.'));
    } finally {
      setIsLoadingIr(false);
      setIsLoadingFiles(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setIr(null);
      setValidation(null);
      setFiles([]);
      setSelectedFileId(null);
      setSelectedFile(null);
      setLoadError(null);
      setActionNotice(null);
      void loadAll();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadAll]);

  useEffect(() => {
    const timeoutId = window.setTimeout(async () => {
      if (selectedFileId === null) {
        setSelectedFile(null);
        return;
      }

      setIsLoadingFile(true);

      try {
        const file = await getGeneratedFile(selectedFileId);
        setSelectedFile(file);
      } catch (error) {
        setSelectedFile(null);
        setLoadError(formatGeneratorApiError(error, 'Unable to load the selected generated file.'));
      } finally {
        setIsLoadingFile(false);
      }
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [selectedFileId]);

  const handleValidate = async () => {
    if (!ir) return;

    setIsValidating(true);
    setLoadError(null);
    setActionNotice(null);

    try {
      const result = await validateProjectIR(ir);
      setValidation(result);
      setActionNotice(result.valid ? 'Validation passed. Files can be generated.' : 'Validation found issues to review.');
    } catch (error) {
      setValidation(null);
      setLoadError(formatGeneratorApiError(error, 'Unable to validate the project design graph.'));
    } finally {
      setIsValidating(false);
    }
  };

  const handleGenerate = async () => {
    if (!projectId || !canGenerate) return;

    setIsGenerating(true);
    setLoadError(null);
    setActionNotice(null);

    try {
      const nextFiles = await generateCode(projectId);
      const flatNodes = flattenGeneratedFiles(adaptGeneratedFileTree(nextFiles));

      setFiles(nextFiles);
      setSelectedFileId(flatNodes[0]?.fileId ?? null);
      setExpandedFolders(new Set([
        'backend', 'frontend',
        ...flatNodes.map((node) => node.path.split('/').slice(0, -1).join('/')),
      ]));
      setActionNotice(`Generated ${nextFiles.length} file${nextFiles.length === 1 ? '' : 's'}.`);
    } catch (error) {
      setLoadError(formatGeneratorApiError(error, 'Generate code failed.'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExport = async () => {
    if (!projectId || !project) return;

    setIsExporting(true);
    setLoadError(null);
    setActionNotice(null);

    try {
      const blob = await exportGeneratedCode(projectId);
      triggerBlobDownload(blob, `${project.slug}-generated.zip`);
      setActionNotice('ZIP export started.');
    } catch (error) {
      setLoadError(formatGeneratorApiError(error, 'Unable to export the generated code. Run "Generate Code" first if you haven\'t yet.'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopy = () => {
    if (selectedFile?.content && navigator.clipboard) {
      void navigator.clipboard.writeText(selectedFile.content);
      setActionNotice('Selected file copied to clipboard.');
    }
  };

  const handleToggleFolder = (path: string) => {
    setExpandedFolders((current) => {
      const next = new Set(current);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  const handleSelectFile = (file: GeneratedFileNode) => {
    setSelectedFileId(file.fileId ?? null);
  };

  if (!projectId) {
    return (
      <section className="ff-generated-page" aria-labelledby="codegen-title">
        <div className="ff-state-banner error">Select a project before opening Code Generation.</div>
      </section>
    );
  }

  const selectedTopFolder = selectedFile && FRONTEND_CATEGORIES.includes(selectedFile.category) ? 'frontend' : 'backend';

  return (
    <section className="ff-generated-page" aria-labelledby="codegen-title">
      <div className="ff-architecture-header">
        <div>
          <span className="ff-feature-kicker">Code Generation Center</span>
          <h1 id="codegen-title">Code Generation</h1>
          <p>Validate {project.name || 'this project'}'s design and generate a production-ready Django backend and React frontend from it.</p>
        </div>
        <div className="ff-architecture-actions">
          <button className="ff-button" type="button" onClick={loadAll} disabled={isLoadingFiles || isLoadingIr}>
            {isLoadingFiles || isLoadingIr ? 'Refreshing...' : 'Refresh'}
          </button>
          <button className="ff-button" type="button" onClick={handleValidate} disabled={!ir || isValidating}>
            {isValidating ? 'Validating...' : 'Run Validation'}
          </button>
          {!isReviewer && (
            <button className="ff-button ff-button-primary" type="button" onClick={handleGenerate} disabled={!canGenerate}>
              {isGenerating ? 'Generating...' : 'Generate Code'}
            </button>
          )}
        </div>
      </div>

      {loadError || actionNotice ? (
        <div className={`ff-state-banner ${loadError ? 'error' : ''}`} role={loadError ? 'alert' : 'status'}>
          <span>{loadError || actionNotice}</span>
          {loadError ? <button type="button" onClick={loadAll}>Retry</button> : null}
        </div>
      ) : null}

      {isReviewer ? (
        <div className="ff-state-banner" role="status">
          <span>Reviewers can inspect generated files, but cannot run generation.</span>
        </div>
      ) : null}

      <div className="ff-generated-summary" aria-label="Generation summary">
        <div>
          <span>Validation Errors</span>
          <strong>{issueCounts.errors}</strong>
        </div>
        <div>
          <span>Warnings</span>
          <strong>{issueCounts.warnings}</strong>
        </div>
        <div>
          <span>Info</span>
          <strong>{issueCounts.info}</strong>
        </div>
        <div>
          <span>Files</span>
          <strong>{files.length}</strong>
        </div>
      </div>

      <div className="ff-generated-validation ff-api-panel">
        <div className="ff-api-panel-header">
          <span>Validation Summary</span>
          <strong>{validation ? (issueCounts.blocking ? 'Blocked' : 'Ready') : 'Not run'}</strong>
        </div>
        {!validation ? (
          <div className="ff-api-empty-state">
            <strong>Validation has not been run</strong>
            <p>Run validation to check models, API routes, UI pages, and workflows before generation.</p>
          </div>
        ) : validation.issues.length === 0 ? (
          <div className="ff-generated-success">No validation issues found.</div>
        ) : (
          <div className="ff-generated-issue-list">
            {validation.issues.map((issue) => (
              <article className={`severity-${issue.severity}`} key={issue.id}>
                <span>{issue.severity}</span>
                <strong>{issue.area}</strong>
                <p>{issue.message}</p>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="ff-generated-layout">
        <aside className="ff-api-panel ff-generated-left-panel">
          <div className="ff-api-panel-header">
            <span>Design Summary</span>
            <strong>{isLoadingIr ? 'Loading' : `${modelCount} models`}</strong>
          </div>
          <div className="ff-generated-design-list">
            <div className="ff-generated-design-row">
              <span>Models</span>
              <strong>{modelCount}</strong>
            </div>
            <div className="ff-generated-design-row">
              <span>Relationships</span>
              <strong>{relationshipCount}</strong>
            </div>
            <div className="ff-generated-design-row">
              <span>APIs</span>
              <strong>{endpointCount}</strong>
            </div>
            <div className="ff-generated-design-row">
              <span>Pages</span>
              <strong>{pageCount}</strong>
            </div>
            <div className="ff-generated-design-row">
              <span>Workflows</span>
              <strong>{workflowCount}</strong>
            </div>
          </div>
          <div className="ff-generated-note">
            Generates Django models, serializers, viewsets, and URL routers per app, plus an axios API client and React table component per model.
          </div>

          <div className="ff-api-panel-header">
            <span>Generated File Tree</span>
            <strong>{isLoadingFiles ? 'Loading' : `${files.length}`}</strong>
          </div>
          {isLoadingFiles ? (
            <div className="ff-api-loading-list" role="status">
              <span />
              <span />
              <span />
            </div>
          ) : (
            <GeneratedFileTree
              nodes={fileTree}
              selectedFileId={selectedFileId}
              expandedFolders={expandedFolders}
              onToggleFolder={handleToggleFolder}
              onSelectFile={handleSelectFile}
            />
          )}
        </aside>

        <section className="ff-api-panel ff-generated-preview-panel" aria-label="Generated file preview">
          <div className="ff-api-panel-header">
            <span>{selectedFile ? `${selectedTopFolder}/${selectedFile.path}` : 'Code Preview'}</span>
            <strong>{isLoadingFile ? 'Loading' : selectedFile ? inferGeneratedFileLanguage(selectedFile.path) : 'None'}</strong>
          </div>
          {selectedFileId === null ? (
            <div className="ff-api-empty-state">
              <strong>No file selected</strong>
              <p>Select a generated file to preview source content before export.</p>
            </div>
          ) : isLoadingFile ? (
            <div className="ff-api-loading-list" role="status">
              <span />
              <span />
              <span />
            </div>
          ) : (
            <div className="ff-generated-code-wrap">
              <button className="ff-button" type="button" onClick={handleCopy} disabled={!selectedFile?.content}>
                Copy
              </button>
              <pre aria-label="Selected generated file content"><code>{selectedFile?.content || 'No preview content available.'}</code></pre>
            </div>
          )}
        </section>
      </div>

      <div className="ff-api-panel ff-generated-export">
        <div>
          <span className="ff-feature-kicker">Export Package</span>
          <h2>Download ZIP</h2>
          <p>Download the generated Django backend and React frontend package and follow the README setup instructions.</p>
        </div>
        <button className="ff-button ff-button-primary" type="button" onClick={handleExport} disabled={!canDownload}>
          {isExporting ? 'Downloading...' : 'Download ZIP'}
        </button>
      </div>
    </section>
  );
}

export default CodeGenerationPage;
