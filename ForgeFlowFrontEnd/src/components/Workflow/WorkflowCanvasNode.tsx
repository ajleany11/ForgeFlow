// components/Workflow/WorkflowCanvasNode.tsx
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { NODE_TYPE_COLORS, NODE_TYPE_ICONS, NODE_TYPE_LABELS } from '../../api/workflowApi';
import type { CanvasNode } from './workflowTypes';

export function WorkflowCanvasNode({ data, selected }: NodeProps<CanvasNode>) {
  const color = NODE_TYPE_COLORS[data.nodeType];
  const icon = NODE_TYPE_ICONS[data.nodeType];

  return (
    <div className={`ff-workflow-node ${data.nodeType} ${selected ? 'selected' : ''}`}>
      {data.nodeType !== 'start' && <Handle type="target" position={Position.Left} />}

      <span className="ff-workflow-node-icon" style={{ background: color }}>
        {icon}
      </span>
      <div className="ff-workflow-node-content">
        <strong>{data.title}</strong>
        <span>{NODE_TYPE_LABELS[data.nodeType]}</span>
      </div>

      {data.nodeType !== 'end' && <Handle type="source" position={Position.Right} />}
    </div>
  );
}

export default WorkflowCanvasNode;
