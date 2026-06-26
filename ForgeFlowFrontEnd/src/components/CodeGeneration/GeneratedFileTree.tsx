// components/CodeGeneration/GeneratedFileTree.tsx
import {
  CATEGORY_FILENAMES,
  groupFilesByApp,
  type GeneratedFileSummary,
} from '../../api/generatorApi';

type GeneratedFileTreeProps = {
  files: GeneratedFileSummary[];
  selectedFileId: number | null;
  isLoading: boolean;
  onSelectFile: (fileId: number) => void;
};

export function GeneratedFileTree({ files, selectedFileId, isLoading, onSelectFile }: GeneratedFileTreeProps) {
  if (isLoading && files.length === 0) {
    return <div className="ff-state-banner">Loading generated files...</div>;
  }

  if (files.length === 0) {
    return (
      <div className="ff-empty-state">
        No files have been generated yet. Click "Generate Code" to build the backend for this project's models.
      </div>
    );
  }

  const groups = groupFilesByApp(files);

  return (
    <div className="ff-codegen-file-tree" aria-label="Generated files">
      <div className="ff-codegen-tree-root">backend/</div>
      {groups.map((group) => (
        <div className="ff-codegen-tree-app" key={group.appLabel}>
          <div className="ff-codegen-tree-app-label">{group.appLabel}/</div>
          {group.files.map((file) => (
            <button
              key={file.id}
              type="button"
              className={`ff-codegen-tree-file ${file.id === selectedFileId ? 'selected' : ''}`}
              onClick={() => onSelectFile(file.id)}
            >
              <span>{CATEGORY_FILENAMES[file.category]}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export default GeneratedFileTree;
