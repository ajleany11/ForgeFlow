import type { RelationshipDefinition } from '../../api/featurePagesApi';

type RelationshipRowProps = {
  relationship: RelationshipDefinition;
  isDeleting: boolean;
  isConfirmingDelete: boolean;
  onEdit: (relationship: RelationshipDefinition) => void;
  onRequestDelete: (relationshipId: number) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (relationship: RelationshipDefinition) => void;
  isReviewer?: boolean;
};

const typeLabel: Record<string, string> = {
  fk: 'ForeignKey',
  oto: 'OneToOne',
  mtm: 'ManyToMany',
};

export function RelationshipRow({
  relationship,
  isDeleting,
  isConfirmingDelete,
  onEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  isReviewer = false,
}: RelationshipRowProps) {
  return (
    <article className="ff-relationship-row">
      <div className="ff-relationship-row-main">
        <div>
          <strong>{relationship.from_model_name} {'->'} {relationship.to_model_name}</strong>
          <span>{relationship.from_model_app_label} to {relationship.to_model_app_label}</span>
        </div>
        <span className={`ff-relationship-type ${relationship.relationship_type}`}>
          {relationship.relationship_type_display || typeLabel[relationship.relationship_type] || relationship.relationship_type}
        </span>
      </div>

      <p>{relationship.help_text || 'No relationship notes provided.'}</p>

      <div className="ff-relationship-row-meta">
        {relationship.field_name && <span>Field: {relationship.field_name}</span>}
        {relationship.required && <span>Required</span>}
      </div>

      {!isReviewer && (
        isConfirmingDelete ? (
          <div className="ff-relationship-delete-confirm" role="alert">
            <span>Delete this relationship?</span>
            <button type="button" onClick={onCancelDelete} disabled={isDeleting}>Cancel</button>
            <button type="button" onClick={() => onConfirmDelete(relationship)} disabled={isDeleting}>
              {isDeleting ? 'Deleting...' : 'Confirm'}
            </button>
          </div>
        ) : (
          <div className="ff-relationship-row-actions">
            <button type="button" onClick={() => onEdit(relationship)}>Edit</button>
            <button type="button" onClick={() => onRequestDelete(relationship.id)}>Delete</button>
          </div>
        )
      )}
    </article>
  );
}
