// components/UIBuilder/PageListPanel.tsx
import type { UIPageSummary } from '../../api/uiBuilderApi';

type PageListPanelProps = {
  pages: UIPageSummary[];
  selectedPageId: number | null;
  isLoading: boolean;
  error: string | null;
  isReviewer: boolean;
  onSelect: (pageId: number) => void;
  onRetry: () => void;
  onCreatePage: () => void;
};

export function PageListPanel({
  pages,
  selectedPageId,
  isLoading,
  error,
  isReviewer,
  onSelect,
  onRetry,
  onCreatePage,
}: PageListPanelProps) {
  return (
    <aside className="ff-uibuilder-pages" aria-label="Pages">
      <div className="ff-uibuilder-panel-header">
        <h3>Pages</h3>
        <span className="ff-uibuilder-count">{pages.length}</span>
      </div>

      {!isReviewer && (
        <button className="ff-button ff-button-primary ff-uibuilder-new-page" type="button" onClick={onCreatePage}>
          + New Page
        </button>
      )}

      {isLoading && <div className="ff-uibuilder-state">Loading pages...</div>}
      {!isLoading && error && (
        <div className="ff-uibuilder-state error">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      )}

      {!isLoading && !error && (
        <div className="ff-uibuilder-page-list">
          {pages.length === 0 ? (
            <div className="ff-uibuilder-state">
              <strong>No pages yet</strong>
              {isReviewer
                ? <span>Pages will appear here once they are created.</span>
                : <span>Click "+ New Page" to start building your project's UI.</span>}
            </div>
          ) : (
            pages.map((page) => (
              <button
                key={page.id}
                type="button"
                className={`ff-uibuilder-page-item ${selectedPageId === page.id ? 'selected' : ''}`}
                onClick={() => onSelect(page.id)}
              >
                <strong>{page.name}</strong>
                <span className={`ff-uibuilder-page-status ${page.status}`}>{page.status_display}</span>
                <small>{page.component_count} components</small>
              </button>
            ))
          )}
        </div>
      )}
    </aside>
  );
}

export default PageListPanel;
