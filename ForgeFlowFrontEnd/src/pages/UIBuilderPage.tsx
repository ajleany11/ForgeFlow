// pages/UIBuilderPage.tsx
import { useCallback, useEffect, useState } from 'react';
import {
  createPage,
  createPageComponent,
  deletePage,
  deletePageComponent,
  getPage,
  getPages,
  updatePage,
  updatePageComponent,
  getUIPagePreview,
  type ComponentType,
  type CreatePagePayload,
  type UIPage,
  type UIPageSummary,
  type UpdateComponentPayload,
  type UpdatePagePayload,
} from '../api/uiBuilderApi';
import type { ProjectSummary } from '../api/dashboardApi';
import { PageListPanel } from '../components/UIBuilder/PageListPanel';
import { PageFormModal } from '../components/UIBuilder/PageFormModal';
import { ComponentTreePanel } from '../components/UIBuilder/ComponentTreePanel';
import { ComponentSettingsPanel } from '../components/UIBuilder/ComponentSettingsPanel';

type UIBuilderPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
};

export function UIBuilderPage({ project, isReviewer = false }: UIBuilderPageProps) {
  const projectId = project?.id;
  const [pages, setPages] = useState<UIPageSummary[]>([]);
  const [selectedPageId, setSelectedPageId] = useState<number | null>(null);
  const [page, setPage] = useState<UIPage | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<number | null>(null);
  const [isLoadingPages, setIsLoadingPages] = useState(false);
  const [pagesError, setPagesError] = useState<string | null>(null);
  const [isLoadingPage, setIsLoadingPage] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isCreatePageOpen, setIsCreatePageOpen] = useState(false);
  const [isCreatingPage, setIsCreatingPage] = useState(false);
  const [deletingPageId, setDeletingPageId] = useState<number | null>(null);
  const [deletingComponentId, setDeletingComponentId] = useState<number | null>(null);
  const [tsxPreview, setTsxPreview] = useState<string | null>(null);

  const loadPage = useCallback(async (pageId: number) => {
    setIsLoadingPage(true);
    try {
      const nextPage = await getPage(pageId);
      setPage(nextPage);
    } catch {
      setNotice('Unable to load this page.');
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setIsLoadingPage(false);
    }
  }, []);

  const loadPages = useCallback(async (preferredPageId?: number) => {
    if (!projectId) {
      setPages([]);
      setSelectedPageId(null);
      setSelectedComponentId(null);
      setPage(null);
      return;
    }

    setIsLoadingPages(true);
    setPagesError(null);

    try {
      const nextPages = await getPages({ project: projectId });
      setPages(nextPages);

      const targetId = preferredPageId ?? selectedPageId ?? nextPages[0]?.id ?? null;
      if (targetId && nextPages.some((item) => item.id === targetId)) {
        if (targetId !== selectedPageId) {
          setSelectedPageId(targetId);
          setSelectedComponentId(null);
        }
        await loadPage(targetId);
      } else if (nextPages.length > 0) {
        const fallbackPageId = nextPages[0].id;
        setSelectedPageId(fallbackPageId);
        setSelectedComponentId(null);
        await loadPage(fallbackPageId);
      } else if (nextPages.length === 0) {
        setSelectedPageId(null);
        setSelectedComponentId(null);
        setPage(null);
      }
    } catch {
      setPagesError('Unable to load pages from the backend.');
    } finally {
      setIsLoadingPages(false);
    }
  }, [projectId, selectedPageId, loadPage]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadPages();
    }, 0);
    return () => window.clearTimeout(timeoutId);
    // Only re-run when the project changes — loadPages itself already
    // tracks selectedPageId internally as a fallback default.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const handleSelectPage = (pageId: number) => {
    if (pageId === selectedPageId) return;
    setSelectedPageId(pageId);
    setSelectedComponentId(null);
    void loadPage(pageId);
  };

  const handleCreatePage = async (payload: CreatePagePayload) => {
    if (!projectId) return;
    setIsCreatingPage(true);
    try {
      const created = await createPage({ ...payload, project: projectId });
      setIsCreatePageOpen(false);
      await loadPages(created.id);
    } finally {
      setIsCreatingPage(false);
    }
  };

  const handleAddComponent = async (componentType: ComponentType, parentId: number | null) => {
    if (!page) return;
    try {
      await createPageComponent(page.id, {
        component_id: `${componentType}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        component_type: componentType,
        label: '',
        parent: parentId,
      });
      await loadPage(page.id);
      await loadPages();
    } catch {
      setNotice('Unable to add this component.');
      setTimeout(() => setNotice(null), 3000);
    }
  };

  const handleUpdateComponent = async (componentId: number, payload: UpdateComponentPayload) => {
    if (!page) return;
    await updatePageComponent(page.id, componentId, payload);
    await loadPage(page.id);
  };

  const handleUpdatePage = async (payload: UpdatePagePayload) => {
    if (!page) return;
    await updatePage(page.id, payload);
    await loadPage(page.id);
    await loadPages();
  };

  const handleDeletePage = async (pageId: number) => {
    setDeletingPageId(pageId);
    setNotice(null);
    try {
      await deletePage(pageId);
      setSelectedPageId(null);
      setSelectedComponentId(null);
      setPage(null);
      await loadPages();
      setNotice('Page deleted.');
      setTimeout(() => setNotice(null), 3000);
    } catch {
      setNotice('Unable to delete this page.');
      setTimeout(() => setNotice(null), 3000);
      throw new Error('Unable to delete this page.');
    } finally {
      setDeletingPageId(null);
    }
  };

  const handleDeleteComponent = async (componentId: number) => {
    if (!page) return;
    setDeletingComponentId(componentId);
    setNotice(null);
    try {
      await deletePageComponent(page.id, componentId);
      setSelectedComponentId(null);
      await loadPages(page.id);
      setNotice('Component deleted.');
      setTimeout(() => setNotice(null), 3000);
    } catch {
      setNotice('Unable to delete this component.');
      setTimeout(() => setNotice(null), 3000);
      throw new Error('Unable to delete this component.');
    } finally {
      setDeletingComponentId(null);
    }
  };

  if (!projectId) {
    return (
      <section className="ff-uibuilder-page">
        <div className="ff-state-banner error">Select a project before opening the UI Builder.</div>
      </section>
    );
  }

  const selectedComponent = page?.components.find((component) => component.id === selectedComponentId) || null;

  return (
    <section className="ff-uibuilder-page" aria-labelledby="uibuilder-title">
      <div className="ff-uibuilder-header">
        <div>
          <span className="ff-feature-kicker">Interface studio</span>
          <h1 id="uibuilder-title">UI Builder</h1>
          <p>Create pages, build their component tree, and configure each component for {project?.name || 'this project'}.</p>
        </div>
        {page ? <button className="ff-button" type="button" onClick={() => void getUIPagePreview(projectId, page.id).then(setTsxPreview).catch(() => setNotice('Unable to generate a TSX preview for this page.'))}>Preview TSX</button> : null}
      </div>

      {notice && (
        <div className="ff-state-banner">
          <span>{notice}</span>
        </div>
      )}

      <div className="ff-uibuilder-layout">
        <PageListPanel
          pages={pages}
          selectedPageId={selectedPageId}
          isLoading={isLoadingPages}
          error={pagesError}
          isReviewer={isReviewer}
          onSelect={handleSelectPage}
          onRetry={() => void loadPages()}
          onCreatePage={() => setIsCreatePageOpen(true)}
        />

        {isLoadingPage && !page ? (
          <div className="ff-uibuilder-tree-panel ff-uibuilder-state">Loading page...</div>
        ) : page ? (
          <ComponentTreePanel
            pageName={page.name}
            components={page.components}
            selectedComponentId={selectedComponentId}
            isReviewer={isReviewer}
            onSelect={setSelectedComponentId}
            onAddComponent={(componentType, parentId) => void handleAddComponent(componentType, parentId)}
          />
        ) : (
          <div className="ff-uibuilder-tree-panel">
            <div className="ff-uibuilder-state">Select or create a page to see its component tree.</div>
          </div>
        )}

        <ComponentSettingsPanel
          key={selectedComponent?.id || page?.id || 'none'}
          page={page}
          selectedComponent={selectedComponent}
          allComponents={page?.components || []}
          isReviewer={isReviewer}
          onUpdateComponent={handleUpdateComponent}
          onUpdatePage={handleUpdatePage}
          onDeletePage={handleDeletePage}
          isDeletingPage={deletingPageId === page?.id}
          onDeleteComponent={handleDeleteComponent}
          isDeletingComponent={deletingComponentId === selectedComponent?.id}
        />
      </div>

      {tsxPreview ? <section className="ff-api-panel ff-generated-preview-panel" aria-label="Generated TSX preview"><div className="ff-api-panel-header"><span>Generated TSX</span><button type="button" onClick={() => setTsxPreview(null)}>Close</button></div><pre><code>{tsxPreview}</code></pre></section> : null}

      {isCreatePageOpen && (
        <PageFormModal
          isSubmitting={isCreatingPage}
          onClose={() => setIsCreatePageOpen(false)}
          onSubmit={handleCreatePage}
        />
      )}
    </section>
  );
}

export default UIBuilderPage;
