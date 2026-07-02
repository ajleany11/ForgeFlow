// components/Workflow/WorkflowCanvasNode.tsx
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { NODE_TYPE_COLORS, NODE_TYPE_LABELS } from '../../api/workflowApi';
import { WORKFLOW_NODE_ICONS } from '../Graph/graphTheme';
import type { CanvasNode } from './workflowTypes';

export function WorkflowCanvasNode({ data, selected, isConnectable }: NodeProps<CanvasNode>) {
  const color = NODE_TYPE_COLORS[data.nodeType];
  const Icon = WORKFLOW_NODE_ICONS[data.nodeType];

  return (
    <div className={`ff-workflow-node ${data.nodeType} ${selected ? 'selected' : ''}`}>
      {data.nodeType !== 'start' && <Handle type="target" position={Position.Left} isConnectable={isConnectable} />}

      <span className="ff-workflow-node-icon" style={{ background: color }}>
        <Icon size={17} aria-hidden="true" />
      </span>
      <div className="ff-workflow-node-content">
        <strong>{data.title}</strong>
        <span>{NODE_TYPE_LABELS[data.nodeType]}</span>
      </div>

      {data.nodeType !== 'end' && <Handle type="source" position={Position.Right} isConnectable={isConnectable} />}
    </div>
  );
}

export default WorkflowCanvasNode;
