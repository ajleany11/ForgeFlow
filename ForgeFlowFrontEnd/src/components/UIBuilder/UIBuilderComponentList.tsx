import type { PageComponent, UIBuilderPage } from '../../api/uiBuilderApi';

type UIBuilderComponentListProps = {
  pages: UIBuilderPage[];
  components: PageComponent[];
  selectedPageId: number | null;
  selectedComponentId: number | null;
  isLoadingPages: boolean;
  isLoadingComponents: boolean;
  onSelectPage: (pageId: number) => void;
  onSelectComponent: (componentId: number) => void;
};

const componentLabel = (component: PageComponent) => (
  component.label || component.component_id || `${component.component_type} component`
);

export function UIBuilderComponentList({
  pages,
  components,
  selectedPageId,
  selectedComponentId,
  isLoadingPages,
  isLoadingComponents,
  onSelectPage,
  onSelectComponent,
}: UIBuilderComponentListProps) {
  return (
    <aside className="ff-card ff-ui-builder-panel ff-ui-builder-list" aria-label="UI Builder pages and components">
      <div className="ff-section-header">
        <h2>Pages</h2>
        <span>{pages.length}</span>
      </div>

      {isLoadingPages ? (
        <div className="ff-state-banner">Loading pages...</div>
      ) : pages.length === 0 ? (
        <div className="ff-empty-state">No UI Builder pages have been created for this project yet.</div>
      ) : (
        <div className="ff-ui-builder-page-list">
          {pages.map((page) => (
            <button
              className={page.id === selectedPageId ? 'selected' : ''}
              type="button"
              key={page.id}
              onClick={() => onSelectPage(page.id)}
              aria-pressed={page.id === selectedPageId}
            >
              <strong>{page.name}</strong>
              <span>{page.component_count ?? 0} components</span>
            </button>
          ))}
        </div>
      )}

      <div className="ff-section-header">
        <h2>Components</h2>
        <span>{components.length}</span>
      </div>

      {isLoadingComponents ? (
        <div className="ff-state-banner">Loading components...</div>
      ) : selectedPageId === null ? (
        <div className="ff-empty-state">Select a page to view its components.</div>
      ) : components.length === 0 ? (
        <div className="ff-empty-state">This page does not have components yet.</div>
      ) : (
        <div className="ff-ui-builder-component-list">
          {components.map((component) => {
            const isBindable = component.component_type === 'table' || component.component_type === 'form';
            return (
              <button
                className={component.id === selectedComponentId ? 'selected' : ''}
                type="button"
                key={component.id}
                onClick={() => onSelectComponent(component.id)}
                aria-pressed={component.id === selectedComponentId}
              >
                <span className={`ff-ui-builder-component-type ${isBindable ? 'bindable' : ''}`}>
                  {component.component_type}
                </span>
                <strong>{componentLabel(component)}</strong>
                <small>{component.binding_count ?? component.bindings?.length ?? 0} bindings</small>
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
}
