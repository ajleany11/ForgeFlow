type EndpointEmptyStateProps = {
  title: string;
  description: string;
};

export function EndpointEmptyState({ title, description }: EndpointEmptyStateProps) {
  return (
    <div className="ff-api-empty-state">
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}
