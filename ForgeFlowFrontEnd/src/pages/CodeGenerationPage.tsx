// pages/CodeGenerationPage.tsx
import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import type { ProjectSummary } from '../api/dashboardApi';
import {
  exportGeneratedCode,
  generateCode,
  getGeneratedFile,
  getGeneratedFileSummaries,
  getProjectIR,
  triggerBlobDownload,
  validateProjectIR,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  type GeneratedFile,
  type GeneratedFileSummary,
  type ProjectIR,
  type ValidationResult,
} from '../api/generatorApi';
import { GeneratedFileTree } from '../components/CodeGeneration/GeneratedFileTree';
import { GeneratedFileViewer } from '../components/CodeGeneration/GeneratedFileViewer';

type CodeGenerationPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
};

type StepStatus = 'pending' | 'active' | 'done' | 'error';

function extractErrorDetail(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as Record<string, unknown> | undefined;
    if (data?.detail && typeof data.detail === 'string') return data.detail;
    if (data?.errors) return Array.isArray(data.errors) ? data.errors.map((e) => (e as { message?: string }).message).join(' ') : fallback;
  }
  return fallback;
}

export function CodeGenerationPage({ project, isReviewer = false }: CodeGenerationPageProps) {
  const projectId = project?.id;

  const [ir, setIr] = useState<ProjectIR | null>(null);
  const [isLoadingIr, setIsLoadingIr] = useState(false);
  const [irError, setIrError] = useState<string | null>(null);

  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [generatedFiles, setGeneratedFiles] = useState<GeneratedFileSummary[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generateNotice, setGenerateNotice] = useState<string | null>(null);

  const [selectedFileId, setSelectedFileId] = useState<number | null>(null);
  const [selectedFile, setSelectedFile] = useState<GeneratedFile | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);

  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const loadIr = useCallback(async () => {
    if (!projectId) {
      setIr(null);
      return;
    }
    setIsLoadingIr(true);
    setIrError(null);
    try {
      const nextIr = await getProjectIR(projectId);
      setIr(nextIr);
    } catch {
      setIr(null);
      setIrError('Unable to load the project design graph from the backend.');
    } finally {
      setIsLoadingIr(false);
    }
  }, [projectId]);

  const loadGeneratedFiles = useCallback(async () => {
    if (!projectId) {
      setGeneratedFiles([]);
      return;
    }
    setIsLoadingFiles(true);
    try {
      const files = await getGeneratedFileSummaries(projectId);
      setGeneratedFiles(files);
    } catch {
      setGeneratedFiles([]);
    } finally {
      setIsLoadingFiles(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadIr();
      void loadGeneratedFiles();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadIr, loadGeneratedFiles]);

  const handleValidate = async () => {
    if (!ir) return;
    setIsValidating(true);
    setValidationError(null);
    try {
      const result = await validateProjectIR(ir);
      setValidation(result);
    } catch {
      setValidationError('Unable to validate the project design graph.');
    } finally {
      setIsValidating(false);
    }
  };

  const handleGenerate = async () => {
    if (!projectId) return;
    setIsGenerating(true);
    setGenerateError(null);
    setGenerateNotice(null);
    try {
      const files = await generateCode(projectId);
      setGeneratedFiles(files);
      setSelectedFileId(null);
      setSelectedFile(null);
      setGenerateNotice(`Generated ${files.length} file${files.length === 1 ? '' : 's'}.`);
      setTimeout(() => setGenerateNotice(null), 4000);
    } catch (error) {
      setGenerateError(extractErrorDetail(error, 'Unable to generate code for this project.'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectFile = async (fileId: number) => {
    setSelectedFileId(fileId);
    setIsLoadingFile(true);
    try {
      const file = await getGeneratedFile(fileId);
      setSelectedFile(file);
    } catch {
      setSelectedFile(null);
    } finally {
      setIsLoadingFile(false);
    }
  };

  const handleExport = async () => {
    if (!projectId || !project) return;
    setIsExporting(true);
    setExportError(null);
    try {
      const blob = await exportGeneratedCode(projectId);
      triggerBlobDownload(blob, `${project.slug}-generated.zip`);
    } catch {
      setExportError('Unable to export the generated code. Run "Generate Code" first if you haven\'t yet.');
    } finally {
      setIsExporting(false);
    }
  };

  if (!project) {
    return (
      <section className="ff-codegen-page" aria-labelledby="codegen-title">
        <div className="ff-state-banner error">Select a project before opening Code Generation.</div>
      </section>
    );
  }

  const modelCount = ir?.models.length ?? 0;
  const relationshipCount = ir?.models.reduce((sum, model) => sum + model.relationships.length, 0) ?? 0;
  const endpointCount = ir?.endpoints.length ?? 0;
  const pageCount = ir?.pages.length ?? 0;
  const workflowCount = ir?.workflows.length ?? 0;

  const designStatus: StepStatus = isLoadingIr ? 'active' : ir ? 'done' : irError ? 'error' : 'pending';
  const validateStatus: StepStatus = isValidating
    ? 'active'
    : validation
      ? (validation.valid ? 'done' : 'error')
      : 'pending';
  const generateStatus: StepStatus = isGenerating ? 'active' : generatedFiles.length > 0 ? 'done' : 'pending';
  const exportStatus: StepStatus = isExporting ? 'active' : generatedFiles.length > 0 ? 'done' : 'pending';

  const filesByCategory = CATEGORY_ORDER
    .map((category) => ({ category, count: generatedFiles.filter((f) => f.category === category).length }))
    .filter((entry) => entry.count > 0);

  return (
    <section className="ff-codegen-page" aria-labelledby="codegen-title">
      <div className="ff-architecture-header">
        <div>
          <span className="ff-feature-kicker">Code generation</span>
          <h1 id="codegen-title">Code Generation Center</h1>
          <p>Validate {project.name || 'this project'}'s design and generate a production-ready Django backend and React frontend from it.</p>
        </div>
        <div className="ff-architecture-actions">
          <button className="ff-button" type="button" onClick={handleValidate} disabled={!ir || isValidating}>
            {isValidating ? 'Validating...' : 'Validate'}
          </button>
          {!isReviewer && (
            <button
              className="ff-button ff-button-primary"
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating || !ir || modelCount === 0}
            >
              {isGenerating ? 'Generating...' : 'Generate Code'}
            </button>
          )}
          <button
            className="ff-button"
            type="button"
            onClick={handleExport}
            disabled={isExporting || generatedFiles.length === 0}
          >
            {isExporting ? 'Exporting...' : 'Export ZIP'}
          </button>
        </div>
      </div>

      {irError && (
        <div className="ff-state-banner error">
          <span>{irError}</span>
          <button type="button" onClick={loadIr}>Retry</button>
        </div>
      )}
      {validationError && <div className="ff-state-banner error"><span>{validationError}</span></div>}
      {generateError && <div className="ff-state-banner error"><span>{generateError}</span></div>}
      {generateNotice && <div className="ff-state-banner"><span>{generateNotice}</span></div>}
      {exportError && <div className="ff-state-banner error"><span>{exportError}</span></div>}

      <div className="ff-codegen-steps">
        <div className={`ff-codegen-step ${designStatus}`}>
          <span>1. Design Graph</span>
          <strong>{isLoadingIr ? 'Loading...' : `${modelCount} models`}</strong>
        </div>
        <div className={`ff-codegen-step ${validateStatus}`}>
          <span>2. Validate</span>
          <strong>
            {validation ? (validation.valid ? 'No errors' : `${validation.errors.length} issue(s)`) : 'Not run yet'}
          </strong>
        </div>
        <div className={`ff-codegen-step ${generateStatus}`}>
          <span>3. Generate</span>
          <strong>{generatedFiles.length > 0 ? `${generatedFiles.length} files` : 'Not generated'}</strong>
        </div>
        <div className={`ff-codegen-step ${exportStatus}`}>
          <span>4. Export</span>
          <strong>{generatedFiles.length > 0 ? 'Ready' : 'Generate first'}</strong>
        </div>
      </div>

      <div className="ff-codegen-workbench">
        <section className="ff-card ff-codegen-panel" aria-label="Design summary">
          <div className="ff-section-header">
            <h2>Design Summary</h2>
          </div>
          <div className="ff-codegen-summary-list">
            <div className="ff-codegen-summary-row">
              <span>Models</span>
              <strong>{modelCount}</strong>
            </div>
            <div className="ff-codegen-summary-row">
              <span>Relationships</span>
              <strong>{relationshipCount}</strong>
            </div>
            <div className="ff-codegen-summary-row">
              <span>APIs</span>
              <strong>{endpointCount}</strong>
            </div>
            <div className="ff-codegen-summary-row">
              <span>Pages</span>
              <strong>{pageCount}</strong>
            </div>
            <div className="ff-codegen-summary-row">
              <span>Workflows</span>
              <strong>{workflowCount}</strong>
            </div>
          </div>

          {validation && !validation.valid && (
            <>
              <div className="ff-section-header">
                <h2>Validation Issues</h2>
                <span>{validation.errors.length}</span>
              </div>
              <ul className="ff-codegen-issue-list">
                {validation.errors.map((issue, index) => (
                  <li key={index}>{issue.message}</li>
                ))}
              </ul>
            </>
          )}

          <div className="ff-section-header">
            <h2>What Gets Generated</h2>
          </div>
          <ul className="ff-codegen-output-list">
            <li>Backend: Django models, one file per app</li>
            <li>Backend: DRF serializers, viewsets, and URL routers</li>
            <li>Backend: admin registration and basic tests per model</li>
            <li>Frontend: an axios API client per model</li>
            <li>Frontend: a basic React table component per model</li>
          </ul>
        </section>

        <section className="ff-card ff-codegen-panel" aria-label="Generation status">
          <div className="ff-section-header">
            <h2>Generation</h2>
          </div>
          {isGenerating ? (
            <div className="ff-state-banner">Generating backend files...</div>
          ) : generatedFiles.length > 0 ? (
            <div className="ff-codegen-summary-list">
              {filesByCategory.map(({ category, count }) => (
                <div className="ff-codegen-summary-row" key={category}>
                  <span>{CATEGORY_LABELS[category]}</span>
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="ff-empty-state">
              {modelCount === 0
                ? 'Add at least one model in Models & Routing before generating code.'
                : 'Click "Generate Code" to build the backend and frontend for this project.'}
            </div>
          )}
        </section>

        <section className="ff-card ff-codegen-panel ff-codegen-files-panel" aria-label="Generated files">
          <div className="ff-section-header">
            <h2>Generated Files</h2>
            <span>{generatedFiles.length}</span>
          </div>
          <div className="ff-codegen-files-layout">
            <GeneratedFileTree
              files={generatedFiles}
              selectedFileId={selectedFileId}
              isLoading={isLoadingFiles}
              onSelectFile={(fileId) => void handleSelectFile(fileId)}
            />
            <GeneratedFileViewer file={selectedFile} isLoading={isLoadingFile} />
          </div>
        </section>
      </div>
    </section>
  );
}

export default CodeGenerationPage;
