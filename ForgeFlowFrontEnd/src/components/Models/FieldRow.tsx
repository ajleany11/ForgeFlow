import type { FieldDefinition } from '../../api/featurePagesApi';

type FieldRowProps = {
  field: FieldDefinition;
  isDeleting: boolean;
  isConfirmingDelete: boolean;
  onEdit: (field: FieldDefinition) => void;
  onRequestDelete: (fieldId: number) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (field: FieldDefinition) => void;
  isReviewer?: boolean;
};

export function FieldRow({
  field,
  isDeleting,
  isConfirmingDelete,
  onEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  isReviewer = false,
}: FieldRowProps) {
  return (
    <article className="ff-field-row">
      <div className="ff-field-row-main">
        <div>
          <strong>{field.name}</strong>
          <span>{field.field_type}</span>
        </div>
        <span className="ff-field-order">#{field.order}</span>
      </div>

      <p>{field.help_text || 'No help text provided.'}</p>

      <div className="ff-field-row-meta">
        {field.required && <span>Required</span>}
        {field.unique && <span>Unique</span>}
        {field.default && <span>Default: {field.default}</span>}
      </div>

      {!isReviewer && (
        isConfirmingDelete ? (
          <div className="ff-field-delete-confirm" role="alert">
            <span>Delete this field?</span>
            <button type="button" onClick={onCancelDelete} disabled={isDeleting}>Cancel</button>
            <button type="button" onClick={() => onConfirmDelete(field)} disabled={isDeleting}>
              {isDeleting ? 'Deleting...' : 'Confirm'}
            </button>
          </div>
        ) : (
          <div className="ff-field-row-actions">
            <button type="button" onClick={() => onEdit(field)}>Edit</button>
            <button type="button" onClick={() => onRequestDelete(field.id)}>Delete</button>
          </div>
        )
      )}
    </article>
  );
}
