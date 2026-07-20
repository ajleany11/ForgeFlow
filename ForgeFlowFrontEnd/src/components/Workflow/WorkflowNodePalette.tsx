// components/Workflow/WorkflowNodePalette.tsx
import { useMemo, useState } from 'react';
import {
  NODE_TYPE_LABELS,
  NODE_TYPE_COLORS,
  type WorkflowNodeType,
} from '../../api/workflowApi';
import { WORKFLOW_NODE_ICONS } from '../Graph/graphTheme';

type WorkflowNodePaletteProps = {
  onDragStart: (nodeType: WorkflowNodeType, event: React.DragEvent) => void;
  onAddNode: (nodeType: WorkflowNodeType) => void;
  disabled?: boolean;
};

const NODE_TYPE_DESCRIPTIONS: Record<WorkflowNodeType, string> = {
  start: 'Entry point of the workflow',
  task: 'A generic action or step',
  approval: 'Requires sign-off to proceed',
  condition: 'Branches based on a rule',
  notification: 'Sends an alert or message',
  end: 'Terminates the workflow',
};

const PALETTE_ORDER: WorkflowNodeType[] = [
  'start',
  'task',
  'approval',
  'condition',
  'notification',
  'end',
];

export function WorkflowNodePalette({ onDragStart, onAddNode, disabled = false }: WorkflowNodePaletteProps) {
  const [search, setSearch] = useState('');

  const visibleTypes = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return PALETTE_ORDER;
    return PALETTE_ORDER.filter((nodeType) =>
      NODE_TYPE_LABELS[nodeType].toLowerCase().includes(query) ||
      NODE_TYPE_DESCRIPTIONS[nodeType].toLowerCase().includes(query)
    );
  }, [search]);

  return (
    <aside className="ff-workflow-palette" aria-label="Node palette">
      <div className="ff-workflow-palette-header">
        <h3>Nodes</h3>
        <span className="ff-palette-count">{visibleTypes.length}</span>
      </div>

      <input
        className="ff-palette-search"
        type="search"
        placeholder="Search nodes..."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        aria-label="Search nodes"
      />

      <div className="ff-workflow-palette-list">
        {visibleTypes.map((nodeType) => {
          const Icon = WORKFLOW_NODE_ICONS[nodeType];
          return (
          <button
            key={nodeType}
            type="button"
            className="ff-palette-item"
            disabled={disabled}
            draggable={!disabled}
            onDragStart={(event) => {
              if (!disabled) onDragStart(nodeType, event);
            }}
            onClick={() => onAddNode(nodeType)}
            title={`Add ${NODE_TYPE_LABELS[nodeType]} node`}
          >
            <span className="ff-palette-icon" style={{ background: NODE_TYPE_COLORS[nodeType] }}>
              <Icon size={16} aria-hidden="true" />
            </span>
            <span className="ff-palette-info">
              <strong>{NODE_TYPE_LABELS[nodeType]}</strong>
              <span>{NODE_TYPE_DESCRIPTIONS[nodeType]}</span>
            </span>
          </button>
          );
        })}

        {visibleTypes.length === 0 && (
          <div className="ff-palette-empty">No nodes match "{search}"</div>
        )}
      </div>

      <div className="ff-palette-hint">
        Drag a node onto the canvas, or click to add it.
      </div>
    </aside>
  );
}

export default WorkflowNodePalette;
