// components/UIBuilder/ComponentSettingsPanel.tsx
import { useState, type FormEvent } from 'react';
import {
  COMPONENT_TYPE_LABELS,
  type PageComponent,
  type PageStatus,
  type UIPage,
  type UpdateComponentPayload,
  type UpdatePagePayload,
} from '../../api/uiBuilderApi';
import { ComponentBindingEditor } from './ComponentBindingEditor';

type ComponentSettingsPanelProps = {
  page: UIPage | null;
  selectedComponent: PageComponent | null;
  allComponents: PageComponent[];
  isReviewer: boolean;
  onUpdateComponent: (componentId: number, payload: UpdateComponentPayload) => Promise<void>;
  onUpdatePage: (payload: UpdatePagePayload) => Promise<void>;
  onDeletePage: (pageId: number) => Promise<void>;
  isDeletingPage: boolean;
  onDeleteComponent: (componentId: number) => Promise<void>;
  isDeletingComponent: boolean;
};

const pageStatusOptions: { value: PageStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];

export function ComponentSettingsPanel({
  page,
  selectedComponent,
  allComponents,
  isReviewer,
  onUpdateComponent,
  onUpdatePage,
  onDeletePage,
  isDeletingPage,
  onDeleteComponent,
  isDeletingComponent,
}: ComponentSettingsPanelProps) {
  const [label, setLabel] = useState(selectedComponent?.label || '');
  const [order, setOrder] = useState(selectedComponent?.order ?? 0);
  const [parentId, setParentId] = useState(selectedComponent?.parent != null ? String(selectedComponent.parent) : '');
  const [configText, setConfigText] = useState(
    selectedComponent ? JSON.stringify(selectedComponent.config, null, 2) : '{}'
  );
  const [componentError, setComponentError] = useState<string | null>(null);
  const [isSavingComponent, setIsSavingComponent] = useState(false);
  const [isComponentDeleteConfirmOpen, setIsComponentDeleteConfirmOpen] = useState(false);

  const [pageName, setPageName] = useState(page?.name || '');
  const [pageDescription, setPageDescription] = useState(page?.description || '');
  const [pageStatus, setPageStatus] = useState<PageStatus>(page?.status || 'draft');
  const [pageError, setPageError] = useState<string | null>(null);
  const [isSavingPage, setIsSavingPage] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  const handleComponentSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedComponent) return;

    let config: Record<string, unknown>;
    try {
      config = configText.trim() ? JSON.parse(configText) : {};
    } catch {
      setComponentError('Config must be valid JSON.');
      return;
    }

    setComponentError(null);
    setIsSavingComponent(true);
    try {
      await onUpdateComponent(selectedComponent.id, {
        label: label.trim(),
        order: Number(order) || 0,
        parent: parentId ? Number(parentId) : null,
        config,
      });
    } catch {
      setComponentError('Unable to save this component. Please try again.');
    } finally {
      setIsSavingComponent(false);
    }
  };

  const handlePageSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!page) return;
    const trimmedName = pageName.trim();
    if (!trimmedName) {
      setPageError('Enter a page name.');
      return;
    }

    setPageError(null);
    setIsSavingPage(true);
    try {
      await onUpdatePage({
        name: trimmedName,
        description: pageDescription.trim(),
        status: pageStatus,
      });
    } catch {
      setPageError('Unable to save page settings. Please try again.');
    } finally {
      setIsSavingPage(false);
    }
  };

  const handleDeleteComponent = async () => {
    if (!selectedComponent) return;
    setComponentError(null);
    try {
      await onDeleteComponent(selectedComponent.id);
      setIsComponentDeleteConfirmOpen(false);
    } catch {
      setComponentError('Unable to delete this component. Please try again.');
    }
  };

  const handleDeletePage = async () => {
    if (!page) return;
    setPageError(null);
    try {
      await onDeletePage(page.id);
      setIsDeleteConfirmOpen(false);
    } catch {
      setPageError('Unable to delete this page. Please try again.');
    }
  };

  if (!page) {
    return (
      <aside className="ff-uibuilder-settings">
        <div className="ff-uibuilder-state">Select a page to see its settings.</div>
      </aside>
    );
  }

  if (selectedComponent) {
    const parentOptions = allComponents.filter((component) => component.id !== selectedComponent.id);
    const componentName = selectedComponent.label || selectedComponent.component_id;

    return (
      <aside className="ff-uibuilder-settings">
        <div className="ff-uibuilder-panel-header">
          <h3>Component Settings</h3>
          <span className="ff-uibuilder-component-type">{COMPONENT_TYPE_LABELS[selectedComponent.component_type]}</span>
        </div>

        <form className="ff-uibuilder-settings-form" onSubmit={handleComponentSubmit}>
          <label>
            <span>Component ID</span>
            <input value={selectedComponent.component_id} disabled readOnly />
          </label>

          <label>
            <span>Type</span>
            <input value={COMPONENT_TYPE_LABELS[selectedComponent.component_type]} disabled readOnly />
          </label>

          <label>
            <span>Label</span>
            <input
              disabled={isReviewer || isSavingComponent || isDeletingComponent}
              placeholder="Display label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>

          <label>
            <span>Parent</span>
            <select
              disabled={isReviewer || isSavingComponent || isDeletingComponent}
              value={parentId}
              onChange={(event) => setParentId(event.target.value)}
            >
              <option value="">No parent (root)</option>
              {parentOptions.map((component) => (
                <option key={component.id} value={component.id}>
                  {component.label || component.component_id}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Order</span>
            <input
              type="number"
              disabled={isReviewer || isSavingComponent || isDeletingComponent}
              value={order}
              onChange={(event) => setOrder(Number(event.target.value))}
            />
          </label>

          <label>
            <span>Config (JSON)</span>
            <textarea
              rows={8}
              disabled={isReviewer || isSavingComponent || isDeletingComponent}
              value={configText}
              onChange={(event) => setConfigText(event.target.value)}
            />
          </label>

          {componentError && <div className="ff-model-form-error" role="alert">{componentError}</div>}

          {!isReviewer && (
            <div className="ff-uibuilder-settings-actions">
              <button
                className="ff-button ff-button-danger"
                type="button"
                disabled={isSavingComponent || isDeletingComponent}
                onClick={() => setIsComponentDeleteConfirmOpen(true)}
              >
                Delete Component
              </button>
              <button className="ff-button ff-button-primary" type="submit" disabled={isSavingComponent || isDeletingComponent}>
                {isSavingComponent ? 'Saving...' : 'Save Component'}
              </button>
            </div>
          )}
        </form>
        {isComponentDeleteConfirmOpen && (
          <div className="ff-model-dialog-layer" role="presentation">
            <button
              aria-label="Close delete component dialog"
              className="ff-model-dialog-backdrop"
              disabled={isDeletingComponent}
              type="button"
              onClick={() => setIsComponentDeleteConfirmOpen(false)}
            />
            <section className="ff-model-dialog" role="dialog" aria-labelledby="delete-component-title">
              <div>
                <span className="ff-model-dialog-kicker">Delete component</span>
                <h2 id="delete-component-title">Delete {componentName}?</h2>
                <p>
                  This will permanently remove this UI component. Child components and bindings may also be removed by the backend.
                </p>
              </div>
              {componentError && <div className="ff-model-form-error" role="alert">{componentError}</div>}
              <div className="ff-model-dialog-actions">
                <button
                  className="ff-button ff-button-secondary"
                  disabled={isDeletingComponent}
                  type="button"
                  onClick={() => setIsComponentDeleteConfirmOpen(false)}
                >
                  Cancel
                </button>
                <button
                  className="ff-button ff-button-danger"
                  disabled={isDeletingComponent}
                  type="button"
                  onClick={() => void handleDeleteComponent()}
                >
                  {isDeletingComponent ? 'Deleting...' : 'Delete Component'}
                </button>
              </div>
            </section>
          </div>
        )}
        {page.project && (selectedComponent.component_type === 'table' || selectedComponent.component_type === 'form') ? (
          <ComponentBindingEditor componentId={selectedComponent.id} projectId={page.project} isReviewer={isReviewer} />
        ) : null}
      </aside>
    );
  }

  return (
    <aside className="ff-uibuilder-settings">
      <div className="ff-uibuilder-panel-header">
        <h3>Page Settings</h3>
        <span className={`ff-uibuilder-page-status ${page.status}`}>{page.status_display}</span>
      </div>

      <form className="ff-uibuilder-settings-form" onSubmit={handlePageSubmit}>
        <label>
          <span>Name</span>
          <input
            disabled={isReviewer || isSavingPage || isDeletingPage}
            value={pageName}
            onChange={(event) => setPageName(event.target.value)}
          />
        </label>

        <label>
          <span>Description</span>
          <textarea
            rows={3}
            disabled={isReviewer || isSavingPage || isDeletingPage}
            value={pageDescription}
            onChange={(event) => setPageDescription(event.target.value)}
          />
        </label>

        <label>
          <span>Status</span>
          <select
            disabled={isReviewer || isSavingPage || isDeletingPage}
            value={pageStatus}
            onChange={(event) => setPageStatus(event.target.value as PageStatus)}
          >
            {pageStatusOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>

        {pageError && <div className="ff-model-form-error" role="alert">{pageError}</div>}

        {!isReviewer && (
          <div className="ff-uibuilder-settings-actions">
            <button
              className="ff-button ff-button-danger"
              type="button"
              disabled={isSavingPage || isDeletingPage}
              onClick={() => setIsDeleteConfirmOpen(true)}
            >
              Delete Page
            </button>
            <button className="ff-button ff-button-primary" type="submit" disabled={isSavingPage || isDeletingPage}>
              {isSavingPage ? 'Saving...' : 'Save Page'}
            </button>
          </div>
        )}
      </form>

      {isDeleteConfirmOpen && (
        <div className="ff-model-dialog-layer" role="presentation">
          <button
            aria-label="Close delete page dialog"
            className="ff-model-dialog-backdrop"
            disabled={isDeletingPage}
            type="button"
            onClick={() => setIsDeleteConfirmOpen(false)}
          />
          <section className="ff-model-dialog" role="dialog" aria-labelledby="delete-page-title">
            <div>
              <span className="ff-model-dialog-kicker">Delete page</span>
              <h2 id="delete-page-title">Delete {page.name}?</h2>
              <p>
                This will permanently remove this UI page. Components and bindings on the page may also be removed by the backend.
              </p>
            </div>
            {pageError && <div className="ff-model-form-error" role="alert">{pageError}</div>}
            <div className="ff-model-dialog-actions">
              <button
                className="ff-button ff-button-secondary"
                disabled={isDeletingPage}
                type="button"
                onClick={() => setIsDeleteConfirmOpen(false)}
              >
                Cancel
              </button>
              <button
                className="ff-button ff-button-danger"
                disabled={isDeletingPage}
                type="button"
                onClick={() => void handleDeletePage()}
              >
                {isDeletingPage ? 'Deleting...' : 'Delete Page'}
              </button>
            </div>
          </section>
        </div>
      )}

      <div className="ff-uibuilder-page-meta">
        <dl>
          <dt>Slug</dt>
          <dd>{page.slug}</dd>
          <dt>Components</dt>
          <dd>{page.component_count}</dd>
        </dl>
      </div>
    </aside>
  );
}

export default ComponentSettingsPanel;
