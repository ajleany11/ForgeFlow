import type { ModelDefinition, RelationshipDefinition } from '../../api/featurePagesApi';

type RelationshipGraphProps = {
  models: ModelDefinition[];
  relationships: RelationshipDefinition[];
};

const modelLabel = (model: ModelDefinition) => `${model.app_label}.${model.name}`;

export function RelationshipGraph({ models, relationships }: RelationshipGraphProps) {
  const visibleModels = models.slice(0, 8);
  const visibleModelIds = new Set(visibleModels.map((model) => model.id));
  const visibleRelationships = relationships.filter((relationship) => (
    visibleModelIds.has(relationship.from_model) && visibleModelIds.has(relationship.to_model)
  ));

  if (models.length === 0) {
    return <div className="ff-relationship-graph-empty">No models available.</div>;
  }

  return (
    <div className="ff-relationship-graph" aria-label="Relationship map">
      <div className="ff-relationship-node-grid">
        {visibleModels.map((model) => (
          <div className="ff-relationship-node" key={model.id}>
            <strong>{model.name}</strong>
            <span>{model.app_label}</span>
          </div>
        ))}
      </div>

      <div className="ff-relationship-edge-list">
        {visibleRelationships.length > 0 ? visibleRelationships.map((relationship) => (
          <div className={`ff-relationship-edge ${relationship.relationship_type}`} key={relationship.id}>
            <span>{relationship.from_model_name}</span>
            <strong>{relationship.relationship_type.toUpperCase()}</strong>
            <span>{relationship.to_model_name}</span>
          </div>
        )) : (
          <div className="ff-relationship-graph-empty">No relationships connect the visible models.</div>
        )}
      </div>

      {models.length > visibleModels.length && (
        <div className="ff-relationship-graph-note">
          Showing {visibleModels.length} of {models.length} models.
        </div>
      )}
      <span className="sr-only">
        {visibleRelationships.map((relationship) => (
          `${modelLabel(models.find((model) => model.id === relationship.from_model) || visibleModels[0])} connects to ${relationship.to_model_name}`
        )).join('. ')}
      </span>
    </div>
  );
}
