import type { RouteDefinition } from '../../api/featurePagesApi';

type RouteRowProps = {
  route: RouteDefinition;
  isDeleting: boolean;
  isConfirmingDelete: boolean;
  onEdit: (route: RouteDefinition) => void;
  onRequestDelete: (routeId: number) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (route: RouteDefinition) => void;
  isReviewer?: boolean;
};

export function RouteRow({
  route,
  isDeleting,
  isConfirmingDelete,
  onEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  isReviewer = false,
}: RouteRowProps) {
  return (
    <article className="ff-route-row">
      <div className="ff-route-row-main">
        <div>
          <strong>{route.url_pattern}</strong>
          <span>{route.model_app_label}.{route.model_name}</span>
        </div>
        <span className="ff-route-method-count">{route.methods.length} methods</span>
      </div>

      <p>{route.description || 'No route description provided.'}</p>

      <div className="ff-route-method-list" aria-label={`${route.url_pattern} methods`}>
        {route.methods.map((method) => <span key={method}>{method}</span>)}
      </div>

      {!isReviewer && (
        isConfirmingDelete ? (
          <div className="ff-route-delete-confirm" role="alert">
            <span>Delete this route?</span>
            <button type="button" onClick={onCancelDelete} disabled={isDeleting}>Cancel</button>
            <button type="button" onClick={() => onConfirmDelete(route)} disabled={isDeleting}>
              {isDeleting ? 'Deleting...' : 'Confirm'}
            </button>
          </div>
        ) : (
          <div className="ff-route-row-actions">
            <button type="button" onClick={() => onEdit(route)}>Edit</button>
            <button type="button" onClick={() => onRequestDelete(route.id)}>Delete</button>
          </div>
        )
      )}
    </article>
  );
}
