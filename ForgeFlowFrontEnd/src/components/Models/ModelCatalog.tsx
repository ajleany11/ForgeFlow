import type { ModelDefinition } from '../../api/featurePagesApi';
import { ModelCard } from './ModelCard';

type ModelCatalogProps = {
  models: ModelDefinition[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
};

const sortModels = (models: ModelDefinition[]) => [...models].sort((left, right) => {
  const updatedComparison = (right.updated_at || '').localeCompare(left.updated_at || '');
  if (updatedComparison !== 0) return updatedComparison;

  return `${left.app_label}.${left.name}`.localeCompare(`${right.app_label}.${right.name}`);
});

export function ModelCatalog({ models, isLoading, error, onRetry }: ModelCatalogProps) {
  const sortedModels = sortModels(models);

  return (
    <section className="ff-model-catalog" aria-labelledby="model-catalog-title">
      <div className="ff-model-catalog-header">
        <div>
          <span className="ff-feature-kicker">Live schema inventory</span>
          <h1 id="model-catalog-title">Models & Routing</h1>
          <p>Review every model available to this project, including field requirements and schema composition.</p>
        </div>
        <span className="ff-model-total">{models.length} models</span>
      </div>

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
          <strong>No models yet</strong>
          <p>Create a model definition to start building the project schema.</p>
        </div>
      )}

      {!isLoading && !error && sortedModels.length > 0 && (
        <div className="ff-model-grid">
          {sortedModels.map((model) => <ModelCard key={model.id} model={model} />)}
        </div>
      )}
    </section>
  );
}
