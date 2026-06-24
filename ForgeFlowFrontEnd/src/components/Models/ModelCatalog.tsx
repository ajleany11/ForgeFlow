import { useCallback, useRef, useState } from 'react';
import type { ProjectSummary } from '../../api/dashboardApi';
import type { ModelDefinition, RelationshipDefinition, RouteDefinition } from '../../api/featurePagesApi';
import { createModelDefinition, deleteModelDefinition, updateModelDefinition } from '../../api/modelsApi';
import { FieldEditorDrawer } from './FieldEditorDrawer';
import { ModelCard } from './ModelCard';
import { RelationshipPanel } from './RelationshipPanel';
import { RoutePanel } from './RoutePanel';

type ModelCatalogProps = {
  models: ModelDefinition[];
  relationships: RelationshipDefinition[];
  routes: RouteDefinition[];
  currentProject?: ProjectSummary | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void | Promise<void>;
  isReviewer?: boolean;
};

const sortModels = (models: ModelDefinition[]) => [...models].sort((left, right) => {
  const updatedComparison = (right.updated_at || '').localeCompare(left.updated_at || '');
  if (updatedComparison !== 0) return updatedComparison;

  return `${left.app_label}.${left.name}`.localeCompare(`${right.app_label}.${right.name}`);
});

const identifierPattern = /^[A-Za-z_][A-Za-z0-9_]*$/;

const slugToIdentifier = (value?: string) => {
  const normalized = (value || '')
    .trim()
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/^([0-9])/, '_$1')
    .replace(/^_+|_+$/g, '');

  return normalized || 'app';
};

type ModelFormErrors = {
  name?: string;
  app_label?: string;
};

type ModelDialogMode = 'create' | 'edit';

export function ModelCatalog({
  models,
  relationships,
  routes,
  currentProject = null,
  isLoading,
  error,
  onRetry,
  isReviewer = false,
}: ModelCatalogProps) {
  const sortedModels = sortModels(models);
  const [selectedModel, setSelectedModel] = useState<ModelDefinition | null>(null);
  const [isCreateModelOpen, setIsCreateModelOpen] = useState(false);
  const [modelDialogMode, setModelDialogMode] = useState<ModelDialogMode>('create');
  const [editingModel, setEditingModel] = useState<ModelDefinition | null>(null);
  const [deletingModel, setDeletingModel] = useState<ModelDefinition | null>(null);
  const [modelName, setModelName] = useState('');
  const [appLabel, setAppLabel] = useState(slugToIdentifier(currentProject?.slug));
  const [modelDescription, setModelDescription] = useState('');
  const [formErrors, setFormErrors] = useState<ModelFormErrors>({});
  const [createModelError, setCreateModelError] = useState<string | null>(null);
  const [isCreatingModel, setIsCreatingModel] = useState(false);
  const [deleteModelError, setDeleteModelError] = useState<string | null>(null);
  const [isDeletingModel, setIsDeletingModel] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const hasProjectId = typeof currentProject?.id === 'number';

  const closeEditor = useCallback(() => {
    setSelectedModel(null);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  const resetCreateModelForm = () => {
    setModelName('');
    setAppLabel(slugToIdentifier(currentProject?.slug));
    setModelDescription('');
    setFormErrors({});
    setCreateModelError(null);
    setEditingModel(null);
    setModelDialogMode('create');
  };

  const openCreateModelDialog = () => {
    if (isReviewer) return;
    resetCreateModelForm();
    setModelDialogMode('create');
    setIsCreateModelOpen(true);
  };

  const openEditModelDialog = (model: ModelDefinition) => {
    if (isReviewer) return;
    setModelDialogMode('edit');
    setEditingModel(model);
    setModelName(model.name);
    setAppLabel(model.app_label);
    setModelDescription(model.description || '');
    setFormErrors({});
    setCreateModelError(null);
    setIsCreateModelOpen(true);
  };

  const closeCreateModelDialog = () => {
    if (isCreatingModel) return;
    setIsCreateModelOpen(false);
    resetCreateModelForm();
  };

  const openDeleteModelDialog = (model: ModelDefinition) => {
    if (isReviewer) return;
    setDeletingModel(model);
    setDeleteModelError(null);
  };

  const closeDeleteModelDialog = () => {
    if (isDeletingModel) return;
    setDeletingModel(null);
    setDeleteModelError(null);
  };

  const validateModelForm = () => {
    const nextErrors: ModelFormErrors = {};
    const trimmedName = modelName.trim();
    const trimmedAppLabel = appLabel.trim();

    if (!trimmedName) {
      nextErrors.name = 'Model name is required.';
    } else if (!identifierPattern.test(trimmedName)) {
      nextErrors.name = 'Use letters, numbers, and underscores. The first character cannot be a number.';
    }

    if (!trimmedAppLabel) {
      nextErrors.app_label = 'App label is required.';
    } else if (!identifierPattern.test(trimmedAppLabel)) {
      nextErrors.app_label = 'Use letters, numbers, and underscores. The first character cannot be a number.';
    }

    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleCreateModelSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isReviewer) return;
    setCreateModelError(null);

    if (!hasProjectId) {
      setCreateModelError('Choose a project before adding a model.');
      return;
    }

    if (!validateModelForm()) return;

    setIsCreatingModel(true);

    try {
      const payload = {
        name: modelName.trim(),
        app_label: appLabel.trim(),
        description: modelDescription.trim(),
        project: currentProject.id as number,
      };

      if (modelDialogMode === 'edit' && editingModel) {
        await updateModelDefinition(editingModel.id, payload);
      } else {
        await createModelDefinition(payload);
      }

      await onRetry();
      setIsCreateModelOpen(false);
      resetCreateModelForm();
    } catch (createError) {
      console.error('Unable to create model:', createError);
      setCreateModelError(
        modelDialogMode === 'edit'
          ? 'Unable to update model. Check for duplicate names or project access, then try again.'
          : 'Unable to create model. Check for duplicate names or project access, then try again.',
      );
    } finally {
      setIsCreatingModel(false);
    }
  };

  const handleConfirmDeleteModel = async () => {
    if (!deletingModel || isReviewer) return;

    setIsDeletingModel(true);
    setDeleteModelError(null);

    try {
      await deleteModelDefinition(deletingModel.id);
      if (selectedModel?.id === deletingModel.id) {
        setSelectedModel(null);
      }
      await onRetry();
      setDeletingModel(null);
    } catch (deleteError) {
      console.error('Unable to delete model:', deleteError);
      setDeleteModelError('Unable to delete model. Check project access, then try again.');
    } finally {
      setIsDeletingModel(false);
    }
  };

  const modelDialogTitle = modelDialogMode === 'edit' ? 'Edit model' : 'Add model';
  const modelDialogCopy = modelDialogMode === 'edit'
    ? 'Update the model shell. Field edits stay in the field drawer.'
    : 'Create the model shell now, then add fields from the model card.';

  return (
    <section className="ff-model-catalog" aria-labelledby="model-catalog-title">
      <div className="ff-model-catalog-header">
        <div>
          <span className="ff-feature-kicker">Live schema inventory</span>
          <h1 id="model-catalog-title">Models & Routing</h1>
          <p>Review every model available to this project, including field requirements and schema composition.</p>
        </div>
        <div className="ff-model-catalog-actions">
          <span className="ff-model-total">{models.length} models</span>
          {!isReviewer && (
            <button
              className="ff-button ff-button-primary"
              disabled={!hasProjectId || isLoading}
              type="button"
              onClick={openCreateModelDialog}
            >
              Add Model
            </button>
          )}
        </div>
      </div>

      {!hasProjectId && !isLoading && (
        <div className="ff-state-banner error">
          <span>Select a project before adding model definitions.</span>
        </div>
      )}

      {isLoading && (
        <div className="ff-model-grid" aria-label="Loading models">
          {Array.from({ length: 4 }, (_, index) => (
            <div className="ff-model-card ff-model-card-skeleton" key={index} aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
          ))}
        </div>
      )}

      {!isLoading && error && (
        <div className="ff-model-catalog-state error" role="alert">
          <div>
            <strong>Models could not be loaded</strong>
            <p>{error}</p>
          </div>
          <button className="ff-button" type="button" onClick={onRetry}>Retry</button>
        </div>
      )}

      {!isLoading && !error && sortedModels.length === 0 && (
        <div className="ff-model-catalog-state">
          <div>
            <strong>No models yet</strong>
            <p>{isReviewer ? 'No model definitions have been added to this project.' : 'Create a model definition to start building the project schema.'}</p>
          </div>
          {!isReviewer && (
            <button
              className="ff-button ff-button-primary"
              disabled={!hasProjectId}
              type="button"
              onClick={openCreateModelDialog}
            >
              Add Model
            </button>
          )}
        </div>
      )}

      {!isLoading && !error && sortedModels.length > 0 && (
        <div className="ff-model-grid">
          {sortedModels.map((model) => (
            <ModelCard
              key={model.id}
              model={model}
              isSelected={selectedModel?.id === model.id}
              onManageFields={(nextModel, trigger) => {
                triggerRef.current = trigger;
                setSelectedModel(nextModel);
              }}
              onEditModel={openEditModelDialog}
              onDeleteModel={openDeleteModelDialog}
              isReviewer={isReviewer}
            />
          ))}
        </div>
      )}

      {selectedModel && (
        <FieldEditorDrawer
          model={selectedModel}
          onClose={closeEditor}
          onModelsChanged={onRetry}
          isReviewer={isReviewer}
        />
      )}

      {isCreateModelOpen && (
        <div className="ff-model-dialog-layer" role="presentation">
          <button
            aria-label="Close add model dialog"
            className="ff-model-dialog-backdrop"
            disabled={isCreatingModel}
            type="button"
            onClick={closeCreateModelDialog}
          />
          <form
            aria-labelledby="add-model-title"
            className="ff-model-dialog"
            role="dialog"
            onSubmit={handleCreateModelSubmit}
          >
            <div>
              <span className="ff-model-dialog-kicker">Schema model</span>
              <h2 id="add-model-title">{modelDialogTitle}</h2>
              <p>{modelDialogCopy}</p>
            </div>
            <label>
              <span>Model name</span>
              <input
                aria-invalid={Boolean(formErrors.name)}
                autoFocus
                disabled={isCreatingModel}
                placeholder="CustomerOrder"
                value={modelName}
                onChange={(event) => setModelName(event.target.value)}
              />
              {formErrors.name && <small>{formErrors.name}</small>}
            </label>
            <label>
              <span>App label</span>
              <input
                aria-invalid={Boolean(formErrors.app_label)}
                disabled={isCreatingModel}
                placeholder="commerce"
                value={appLabel}
                onChange={(event) => setAppLabel(event.target.value)}
              />
              {formErrors.app_label && <small>{formErrors.app_label}</small>}
            </label>
            <label>
              <span>Description</span>
              <textarea
                disabled={isCreatingModel}
                placeholder="Describe what this model represents."
                value={modelDescription}
                onChange={(event) => setModelDescription(event.target.value)}
              />
            </label>
            {createModelError && <div className="ff-model-form-error" role="alert">{createModelError}</div>}
            <div className="ff-model-dialog-actions">
              <button className="ff-button ff-button-secondary" disabled={isCreatingModel} type="button" onClick={closeCreateModelDialog}>Cancel</button>
              <button className="ff-button ff-button-primary" disabled={isCreatingModel || !hasProjectId} type="submit">
                {isCreatingModel ? (modelDialogMode === 'edit' ? 'Saving...' : 'Creating...') : (modelDialogMode === 'edit' ? 'Save model' : 'Create model')}
              </button>
            </div>
          </form>
        </div>
      )}

      {deletingModel && (
        <div className="ff-model-dialog-layer" role="presentation">
          <button
            aria-label="Close delete model dialog"
            className="ff-model-dialog-backdrop"
            disabled={isDeletingModel}
            type="button"
            onClick={closeDeleteModelDialog}
          />
          <section className="ff-model-dialog" role="dialog" aria-labelledby="delete-model-title">
            <div>
              <span className="ff-model-dialog-kicker">Delete model</span>
              <h2 id="delete-model-title">Delete {deletingModel.name}?</h2>
              <p>
                This will permanently remove {deletingModel.app_label}.{deletingModel.name}.
                Related fields, routes, and relationships may also be removed by the backend.
              </p>
            </div>
            {deleteModelError && <div className="ff-model-form-error" role="alert">{deleteModelError}</div>}
            <div className="ff-model-dialog-actions">
              <button className="ff-button ff-button-secondary" disabled={isDeletingModel} type="button" onClick={closeDeleteModelDialog}>Cancel</button>
              <button className="ff-button ff-button-danger" disabled={isDeletingModel} type="button" onClick={() => void handleConfirmDeleteModel()}>
                {isDeletingModel ? 'Deleting...' : 'Delete model'}
              </button>
            </div>
          </section>
        </div>
      )}

      <RelationshipPanel
        models={models}
        relationships={relationships}
        isLoading={isLoading}
        error={error}
        onRelationshipsChanged={onRetry}
        isReviewer={isReviewer}
      />

      <RoutePanel
        models={models}
        routes={routes}
        isLoading={isLoading}
        error={error}
        onRoutesChanged={onRetry}
        isReviewer={isReviewer}
      />
    </section>
  );
}
