// components/CodeGeneration/GeneratedFileTree.tsx
import {
  fileBaseName,
  groupFilesBySection,
  type AppFileGroup,
  type GeneratedFileSummary,
} from '../../api/generatorApi';

type GeneratedFileTreeProps = {
  files: GeneratedFileSummary[];
  selectedFileId: number | null;
  isLoading: boolean;
  onSelectFile: (fileId: number) => void;
};

function TreeSection({
  label,
  groups,
  selectedFileId,
  onSelectFile,
}: {
  label: string;
  groups: AppFileGroup[];
  selectedFileId: number | null;
  onSelectFile: (fileId: number) => void;
}) {
  if (groups.length === 0) return null;

  return (
    <div className="ff-codegen-tree-section">
      <div className="ff-codegen-tree-root">{label}</div>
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
              <span>{fileBaseName(file.path)}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export function GeneratedFileTree({ files, selectedFileId, isLoading, onSelectFile }: GeneratedFileTreeProps) {
  if (isLoading && files.length === 0) {
    return <div className="ff-state-banner">Loading generated files...</div>;
  }

  if (files.length === 0) {
    return (
      <div className="ff-empty-state">
        No files have been generated yet. Click "Generate Code" to build the backend and frontend for this project's models.
      </div>
    );
  }

  const { backend, frontend } = groupFilesBySection(files);

  return (
    <div className="ff-codegen-file-tree" aria-label="Generated files">
      <TreeSection label="backend/" groups={backend} selectedFileId={selectedFileId} onSelectFile={onSelectFile} />
      <TreeSection label="frontend/" groups={frontend} selectedFileId={selectedFileId} onSelectFile={onSelectFile} />
    </div>
  );
}

export default GeneratedFileTree;
