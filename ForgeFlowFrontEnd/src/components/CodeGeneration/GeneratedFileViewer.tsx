// components/CodeGeneration/GeneratedFileViewer.tsx
import { CATEGORY_FILENAMES, type GeneratedFile } from '../../api/generatorApi';

type GeneratedFileViewerProps = {
  file: GeneratedFile | null;
  isLoading: boolean;
};

export function GeneratedFileViewer({ file, isLoading }: GeneratedFileViewerProps) {
  if (isLoading) {
    return <div className="ff-state-banner">Loading file...</div>;
  }

  if (!file) {
    return (
      <div className="ff-empty-state">Select a generated file from the tree to view its source.</div>
    );
  }

  return (
    <div className="ff-codegen-viewer" aria-label="Generated file content">
      <div className="ff-codegen-viewer-header">
        <span>backend/{file.path}</span>
        <strong>{CATEGORY_FILENAMES[file.category]}</strong>
      </div>
      <pre className="ff-codegen-viewer-code">
        <code>{file.content}</code>
      </pre>
    </div>
  );
}

export default GeneratedFileViewer;
