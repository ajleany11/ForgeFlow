import type { ModelDefinition } from '../../api/featurePagesApi';

type ModelCardProps = {
  model: ModelDefinition;
  isSelected: boolean;
  onManageFields: (model: ModelDefinition, trigger: HTMLButtonElement) => void;
  onEditModel: (model: ModelDefinition) => void;
  onDeleteModel: (model: ModelDefinition) => void;
  isReviewer?: boolean;
};

const formatUpdatedAt = (value?: string) => {
  if (!value) return 'Update date unavailable';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Update date unavailable';

  return `Updated ${date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
};

const getFieldTypeSummary = (model: ModelDefinition) => {
  const counts = model.fields.reduce<Record<string, number>>((summary, field) => {
    summary[field.field_type] = (summary[field.field_type] || 0) + 1;
    return summary;
  }, {});

  return Object.entries(counts)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([fieldType, count]) => `${fieldType} ${count}`);
};

export function ModelCard({ model, isSelected, onManageFields, onEditModel, onDeleteModel, isReviewer = false }: ModelCardProps) {
  const requiredCount = model.fields.filter((field) => field.required).length;
  const uniqueCount = model.fields.filter((field) => field.unique).length;
  const fieldTypeSummary = getFieldTypeSummary(model);

  return (
    <article
      className={`ff-model-card${isSelected ? ' selected' : ''}`}
      data-testid={`model-card-${model.id}`}
    >
      <header className="ff-model-card-header">
        <div>
          <span className="ff-model-app-label">{model.app_label}</span>
          <h2>{model.name}</h2>
        </div>
        <span className="ff-model-field-count">{model.fields.length} fields</span>
      </header>

      <p className="ff-model-description">
        {model.description || 'No model description has been added yet.'}
      </p>

      <dl className="ff-model-metadata">
        <div>
          <dt>Required</dt>
          <dd>{requiredCount}</dd>
        </div>
        <div>
          <dt>Unique</dt>
          <dd>{uniqueCount}</dd>
        </div>
        <div>
          <dt>Project ID</dt>
          <dd>{model.project}</dd>
        </div>
      </dl>

      <div className="ff-model-field-types" aria-label={`${model.name} field types`}>
        {fieldTypeSummary.length > 0 ? fieldTypeSummary.map((summary) => (
          <span key={summary}>{summary}</span>
        )) : <span>No fields defined</span>}
      </div>

      <footer className="ff-model-card-footer">
        <span>{formatUpdatedAt(model.updated_at)}</span>
        <div className="ff-model-card-actions">
          <button
            className="ff-button ff-model-manage-button"
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isSelected}
            disabled={isReviewer}
            onClick={(event) => onManageFields(model, event.currentTarget)}
          >
            {isReviewer ? 'Fields locked' : 'Manage fields'}
          </button>
          {!isReviewer && (
            <>
              <button className="ff-button ff-model-manage-button" type="button" onClick={() => onEditModel(model)}>
                Edit
              </button>
              <button className="ff-button ff-model-manage-button ff-model-delete-button" type="button" onClick={() => onDeleteModel(model)}>
                Delete
              </button>
            </>
          )}
        </div>
      </footer>
    </article>
  );
}
