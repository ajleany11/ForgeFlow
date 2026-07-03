import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import type { ArchitectureNodeData } from '../../api/architectureApi';
import { ARCHITECTURE_NODE_META } from './graphTheme';

export type ArchitectureFlowNode = Node<
  ArchitectureNodeData & Record<string, unknown>,
  'architectureNode'
>;

export const ArchitectureNode = memo(function ArchitectureNode({
  data,
  selected,
  isConnectable,
}: NodeProps<ArchitectureFlowNode>) {
  const meta = ARCHITECTURE_NODE_META[data.nodeType];
  const Icon = meta.icon;

  return (
    <article
      className={`ff-architecture-node ${data.nodeType} ${selected ? 'selected' : ''}`}
      style={{ '--ff-node-accent': meta.color, '--ff-node-tint': meta.tint } as React.CSSProperties}
      aria-label={`${data.title}, ${meta.label}`}
    >
      <Handle type="target" position={Position.Left} isConnectable={isConnectable} />
      <span className="ff-architecture-node-icon" aria-hidden="true"><Icon size={20} /></span>
      <span className="ff-architecture-node-copy">
        <small>{meta.label}</small>
        <strong>{data.title}</strong>
        {data.description ? <p>{data.description}</p> : null}
      </span>
      <Handle type="source" position={Position.Right} isConnectable={isConnectable} />
    </article>
  );
});

export default ArchitectureNode;
