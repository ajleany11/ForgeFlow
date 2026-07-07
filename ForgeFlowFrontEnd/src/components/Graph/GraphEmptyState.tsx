import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

type GraphEmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
};

export function GraphEmptyState({ icon: Icon, title, description, children }: GraphEmptyStateProps) {
  return (
    <div className="ff-graph-empty-state">
      <span className="ff-graph-empty-icon" aria-hidden="true"><Icon size={22} /></span>
      <strong>{title}</strong>
      <p>{description}</p>
      {children ? <div className="ff-graph-empty-actions">{children}</div> : null}
    </div>
  );
}

export default GraphEmptyState;
