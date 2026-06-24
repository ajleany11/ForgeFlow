import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DashboardData, ProjectSummary } from '../api/dashboardApi';
import type { FeaturePageData } from '../api/featurePagesApi';
import {
  createComponentBinding,
  deleteComponentBinding,
  getComponentBindings,
  getPageComponents,
  getUIBuilderPages,
  updateComponentBinding,
  type ComponentBinding,
  type ComponentBindingPayload,
  type PageComponent,
  type UIBuilderPage as UIBuilderPageSummary,
} from '../api/uiBuilderApi';
import { BindingSummary } from '../components/UIBuilder/BindingSummary';
import { DataBindingControls } from '../components/UIBuilder/DataBindingControls';
import { UIBuilderComponentList } from '../components/UIBuilder/UIBuilderComponentList';

type UIBuilderPageProps = {
  project: ProjectSummary | null;
  data: FeaturePageData | null;
  dashboardData: DashboardData;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  isReviewer: boolean;
};

const idMatches = (left: number | string | null | undefined, right: number | string) => String(left) === String(right);

const isPrimaryBinding = (binding: ComponentBinding) => (
  (binding.binding_type === 'field' || binding.binding_type === 'route')
  && ['rows', 'formFields', 'submitAction'].includes(binding.property_name)
);

export function UIBuilderPage({
  project,
  data,
  dashboardData,
  isLoading,
  error,
  onRetry,
  isReviewer,
}: UIBuilderPageProps) {
  const projectId = project?.id;
  const [pages, setPages] = useState<UIBuilderPageSummary[]>([]);
  const [components, setComponents] = useState<PageComponent[]>([]);
  const [bindings, setBindings] = useState<ComponentBinding[]>([]);
  const [selectedPageId, setSelectedPageId] = useState<number | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<number | null>(null);
  const [isLoadingPages, setIsLoadingPages] = useState(Boolean(projectId));
  const [isLoadingComponents, setIsLoadingComponents] = useState(false);
  const [isLoadingBindings, setIsLoadingBindings] = useState(false);
  const [isSavingBinding, setIsSavingBinding] = useState(false);
  const [isDeletingBinding, setIsDeletingBinding] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [bindingError, setBindingError] = useState<string | null>(null);
  const [bindingNotice, setBindingNotice] = useState<string | null>(null);

  const models = data?.models || [];
  const routes = data?.routes || [];

  const loadPages = useCallback(async () => {
    if (!projectId) return;
    setIsLoadingPages(true);
    setPageError(null);
    setBindingError(null);
    setBindingNotice(null);
    try {
      const nextPages = await getUIBuilderPages(projectId);
      setPages(nextPages);
      setSelectedPageId((currentId) => {
        const hasCurrent = currentId !== null && nextPages.some((page) => idMatches(currentId, page.id));
        return hasCurrent ? currentId : nextPages[0]?.id ?? null;
      });
    } catch {
      setPages([]);
      setSelectedPageId(null);
      setPageError('Unable to load UI Builder pages.');
    } finally {
      setIsLoadingPages(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setPages([]);
      setComponents([]);
      setBindings([]);
      setSelectedPageId(null);
      setSelectedComponentId(null);
      void loadPages();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadPages]);

  const loadComponents = useCallback(async () => {
    if (!selectedPageId) {
      setComponents([]);
      setSelectedComponentId(null);
      return;
    }
    setIsLoadingComponents(true);
    setPageError(null);
    try {
      const nextComponents = await getPageComponents(selectedPageId);
      setComponents(nextComponents);
      setSelectedComponentId((currentId) => {
        const hasCurrent = currentId !== null && nextComponents.some((component) => idMatches(currentId, component.id));
        const firstBindable = nextComponents.find((component) => component.component_type === 'table' || component.component_type === 'form');
        return hasCurrent ? currentId : (firstBindable || nextComponents[0])?.id ?? null;
      });
    } catch {
      setComponents([]);
      setSelectedComponentId(null);
      setPageError('Unable to load components for the selected page.');
    } finally {
      setIsLoadingComponents(false);
    }
  }, [selectedPageId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setComponents([]);
      setBindings([]);
      setSelectedComponentId(null);
      void loadComponents();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadComponents]);

  const selectedComponent = useMemo(() => (
    components.find((component) => selectedComponentId !== null && idMatches(selectedComponentId, component.id)) || null
  ), [components, selectedComponentId]);

  const loadBindings = useCallback(async () => {
    if (!selectedComponent) {
      setBindings([]);
      return;
    }
    setIsLoadingBindings(true);
    setBindingError(null);
    setBindingNotice(null);
    try {
      const nextBindings = await getComponentBindings(selectedComponent.id);
      setBindings(nextBindings);
    } catch {
      setBindings([]);
      setBindingError('Unable to load bindings for the selected component.');
    } finally {
      setIsLoadingBindings(false);
    }
  }, [selectedComponent]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setBindings([]);
      void loadBindings();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadBindings]);

  const primaryBinding = useMemo(() => (
    bindings.find(isPrimaryBinding) || null
  ), [bindings]);

  const handleSaveBinding = async (payload: ComponentBindingPayload) => {
    if (!selectedComponent) return;
    setIsSavingBinding(true);
    setBindingError(null);
    setBindingNotice(null);
    try {
      const savedBinding = primaryBinding
        ? await updateComponentBinding(selectedComponent.id, primaryBinding.id, payload)
        : await createComponentBinding(selectedComponent.id, payload);
      setBindings((current) => {
        const hasExisting = current.some((binding) => binding.id === savedBinding.id);
        return hasExisting
          ? current.map((binding) => (binding.id === savedBinding.id ? savedBinding : binding))
          : [savedBinding, ...current];
      });
      setBindingNotice('Binding saved successfully.');
    } catch {
      setBindingError('Unable to save binding. Check the selected source and try again.');
    } finally {
      setIsSavingBinding(false);
    }
  };

  const handleClearBinding = async () => {
    if (!selectedComponent || !primaryBinding) return;
    setIsDeletingBinding(true);
    setBindingError(null);
    setBindingNotice(null);
    try {
      await deleteComponentBinding(selectedComponent.id, primaryBinding.id);
      setBindings((current) => current.filter((binding) => binding.id !== primaryBinding.id));
      setBindingNotice('Binding cleared.');
    } catch {
      setBindingError('Unable to clear binding.');
    } finally {
      setIsDeletingBinding(false);
    }
  };

  if (!projectId) {
    return (
      <section className="ff-ui-builder-page" aria-labelledby="ui-builder-title">
        <div className="ff-state-banner error">Select a project before opening UI Builder.</div>
      </section>
    );
  }

  return (
    <section className="ff-ui-builder-page" aria-labelledby="ui-builder-title">
      <div className="ff-architecture-header">
        <div>
          <span className="ff-feature-kicker">Interface studio</span>
          <h1 id="ui-builder-title">UI Builder</h1>
          <p>Bind table and form components to live models or route sources for {dashboardData.project.name || project.name}.</p>
        </div>
        <div className="ff-architecture-actions">
          <button className="ff-button" type="button" onClick={() => {
            onRetry();
            void loadPages();
          }}>
            Refresh
          </button>
        </div>
      </div>

      {isLoading ? <div className="ff-state-banner">Loading UI Builder data...</div> : null}
      {error ? (
        <div className="ff-state-banner error">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      ) : null}
      {pageError ? (
        <div className="ff-state-banner error">
          <span>{pageError}</span>
          <button type="button" onClick={() => void loadPages()}>Retry</button>
        </div>
      ) : null}

      <div className="ff-ui-builder-strip">
        <div>
          <span>Pages</span>
          <strong>{pages.length}</strong>
        </div>
        <div>
          <span>Components</span>
          <strong>{components.length}</strong>
        </div>
        <div>
          <span>Bindable Models</span>
          <strong>{models.length}</strong>
        </div>
        <div>
          <span>Route Sources</span>
          <strong>{routes.length}</strong>
        </div>
      </div>

      <div className="ff-ui-builder-workbench">
        <UIBuilderComponentList
          pages={pages}
          components={components}
          selectedPageId={selectedPageId}
          selectedComponentId={selectedComponentId}
          isLoadingPages={isLoadingPages}
          isLoadingComponents={isLoadingComponents}
          onSelectPage={setSelectedPageId}
          onSelectComponent={setSelectedComponentId}
        />
        <BindingSummary component={selectedComponent} binding={primaryBinding} />
        <DataBindingControls
          key={`${selectedComponent?.id || 'none'}-${primaryBinding?.id || 'new'}-${primaryBinding?.updated_at || ''}`}
          component={selectedComponent}
          binding={primaryBinding}
          models={models}
          routes={routes}
          isLoading={isLoadingBindings}
          isSaving={isSavingBinding}
          isDeleting={isDeletingBinding}
          error={bindingError}
          notice={bindingNotice}
          isReviewer={isReviewer}
          onSave={handleSaveBinding}
          onClear={handleClearBinding}
        />
      </div>
    </section>
  );
}

export default UIBuilderPage;
