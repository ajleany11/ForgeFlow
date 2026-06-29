import React, { useMemo, useState } from 'react';
import type { CreateProjectPayload } from '../api/dashboardApi';

type CreateProjectModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreateProject: (payload: CreateProjectPayload) => Promise<void>;
};

const slugifyProjectName = (value: string) => value
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({ isOpen, onClose, onCreateProject }) => {
  const [projectName, setProjectName] = useState('');
  const [projectSlug, setProjectSlug] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [hasEditedSlug, setHasEditedSlug] = useState(false);
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [createProjectError, setCreateProjectError] = useState<string | null>(null);

  const trimmedProjectName = useMemo(() => projectName.trim(), [projectName]);
  const trimmedProjectSlug = useMemo(() => projectSlug.trim(), [projectSlug]);

  if (!isOpen) return null;

  const resetForm = () => {
    setProjectName('');
    setProjectSlug('');
    setProjectDescription('');
    setHasEditedSlug(false);
    setCreateProjectError(null);
  };

  const handleClose = () => {
    if (isCreatingProject) return;
    onClose();
    resetForm();
  };

  const handleProjectNameChange = (value: string) => {
    setProjectName(value);
    if (!hasEditedSlug) {
      setProjectSlug(slugifyProjectName(value));
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateProjectError(null);

    if (!trimmedProjectName || !trimmedProjectSlug) {
      setCreateProjectError('Project name and slug are required.');
      return;
    }

    setIsCreatingProject(true);

    try {
      await onCreateProject({
        name: trimmedProjectName,
        slug: trimmedProjectSlug,
        description: projectDescription.trim(),
        settings: {},
      });
      onClose();
      resetForm();
    } catch (createError) {
      console.error('Unable to create project:', createError);
      setCreateProjectError('Unable to create project. Check the name and slug, then try again.');
    } finally {
      setIsCreatingProject(false);
    }
  };

  return (
    <div className="ff-project-dialog-layer" role="presentation">
      <button
        aria-label="Close project creation dialog"
        className="ff-project-dialog-backdrop"
        disabled={isCreatingProject}
        type="button"
        onClick={handleClose}
      />
      <form className="ff-project-dialog" onSubmit={handleSubmit}>
        <div>
          <span className="ff-project-dialog-kicker">New project</span>
          <h2>Create project</h2>
          <p>Set up a project workspace for models, tasks, timelines, and generated output.</p>
        </div>
        <label>
          <span>Project name</span>
          <input
            aria-invalid={createProjectError && !trimmedProjectName ? 'true' : 'false'}
            autoFocus
            disabled={isCreatingProject}
            placeholder="Inventory Automation"
            required
            value={projectName}
            onChange={(event) => handleProjectNameChange(event.target.value)}
          />
        </label>
        <label>
          <span>Slug</span>
          <input
            aria-invalid={createProjectError && !trimmedProjectSlug ? 'true' : 'false'}
            disabled={isCreatingProject}
            placeholder="inventory-automation"
            required
            value={projectSlug}
            onChange={(event) => {
              setHasEditedSlug(true);
              setProjectSlug(slugifyProjectName(event.target.value));
            }}
          />
        </label>
        <label>
          <span>Description</span>
          <textarea
            disabled={isCreatingProject}
            placeholder="Describe the business goal or delivery scope."
            value={projectDescription}
            onChange={(event) => setProjectDescription(event.target.value)}
          />
        </label>
        {createProjectError && <div className="ff-project-form-error">{createProjectError}</div>}
        <div className="ff-project-dialog-actions">
          <button className="ff-button ff-button-secondary" disabled={isCreatingProject} type="button" onClick={handleClose}>Cancel</button>
          <button className="ff-button ff-button-primary" disabled={isCreatingProject} type="submit">
            {isCreatingProject ? 'Creating...' : 'Create project'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateProjectModal;
