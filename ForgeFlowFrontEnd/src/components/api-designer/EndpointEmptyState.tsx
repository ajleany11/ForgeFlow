type EndpointEmptyStateProps = {
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
};

export function EndpointEmptyState({ title, description, action }: EndpointEmptyStateProps) {
  return (
    <div className="ff-api-empty-state">
      <strong>{title}</strong>
      <p>{description}</p>
      {action ? (
        <button className="ff-button ff-button-primary" type="button" onClick={action.onClick} disabled={action.disabled}>
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
