import type { ComponentBinding, PageComponent } from '../../api/uiBuilderApi';

type BindingSummaryProps = {
  component: PageComponent | null;
  binding: ComponentBinding | null;
};

const componentLabel = (component: PageComponent) => (
  component.label || component.component_id || `${component.component_type} component`
);

const formatFields = (settings: Record<string, unknown>) => {
  const fields = settings.fields;
  return Array.isArray(fields) && fields.length > 0 ? fields.join(', ') : 'No fields selected';
};

export function BindingSummary({ component, binding }: BindingSummaryProps) {
  if (!component) {
    return (
      <section className="ff-card ff-ui-builder-panel" aria-label="Selected component">
        <div className="ff-empty-state">Select a component to inspect its binding status.</div>
      </section>
    );
  }

  return (
    <section className="ff-card ff-ui-builder-panel" aria-label="Selected component">
      <div className="ff-section-header">
        <h2>Selected Component</h2>
        <span>{component.component_type}</span>
      </div>

      <div className="ff-ui-builder-component-summary">
        <div>
          <span>Label</span>
          <strong>{componentLabel(component)}</strong>
        </div>
        <div>
          <span>Component ID</span>
          <strong>{component.component_id}</strong>
        </div>
        <div>
          <span>Order</span>
          <strong>{component.order ?? 0}</strong>
        </div>
        <div>
          <span>Children</span>
          <strong>{component.children_count ?? 0}</strong>
        </div>
      </div>

      <div className="ff-section-header">
        <h2>Current Binding</h2>
        <span>{binding ? binding.binding_type : 'None'}</span>
      </div>

      {binding ? (
        <div className="ff-ui-builder-binding-summary">
          <article>
            <span>Source</span>
            <strong>{binding.source}</strong>
          </article>
          <article>
            <span>Property</span>
            <strong>{binding.property_name}</strong>
          </article>
          <article>
            <span>Fields</span>
            <strong>{formatFields(binding.settings || {})}</strong>
          </article>
        </div>
      ) : (
        <div className="ff-empty-state">No primary data binding is saved for this component yet.</div>
      )}
    </section>
  );
}
