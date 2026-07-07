import { useCallback, useEffect, useRef } from 'react';
import type { DragEvent } from 'react';
import {
  ConnectionLineType,
  type EdgeMouseHandler,
  type NodeMouseHandler,
  type OnConnect,
  type OnEdgesChange,
  type OnNodeDrag,
  type OnNodesChange,
  type ReactFlowInstance,
} from '@xyflow/react';
import { NODE_TYPE_COLORS, type WorkflowNodeType } from '../../api/workflowApi';
import { ForgeFlowGraphCanvas } from '../Graph/ForgeFlowGraphCanvas';
import { WorkflowCanvasNode } from './WorkflowCanvasNode';
import type { CanvasNode, CanvasEdge } from './workflowTypes';

const nodeTypes = { workflowNode: WorkflowCanvasNode };

type WorkflowCanvasProps = {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  onNodesChange: OnNodesChange<CanvasNode>;
  onNodeDragStop?: OnNodeDrag<CanvasNode>;
  onEdgesChange: OnEdgesChange<CanvasEdge>;
  onConnect: OnConnect;
  onNodeClick?: NodeMouseHandler<CanvasNode>;
  onEdgeClick?: EdgeMouseHandler<CanvasEdge>;
  onPaneClick?: () => void;
  onDropNode: (nodeType: WorkflowNodeType, position: { x: number; y: number }) => void;
  editable?: boolean;
  children?: React.ReactNode;
};

export function WorkflowCanvas({
  nodes,
  edges,
  onNodesChange,
  onNodeDragStop,
  onEdgesChange,
  onConnect,
  onNodeClick,
  onEdgeClick,
  onPaneClick,
  onDropNode,
  editable = true,
  children,
}: WorkflowCanvasProps) {
  const flowRef = useRef<ReactFlowInstance<CanvasNode, CanvasEdge> | null>(null);
  const hadNodesRef = useRef(false);

  useEffect(() => {
    if (nodes.length > 0 && !hadNodesRef.current && flowRef.current) {
      hadNodesRef.current = true;
      window.requestAnimationFrame(() => void flowRef.current?.fitView({ padding: 0.2, duration: 220 }));
    }
    if (nodes.length === 0) hadNodesRef.current = false;
  }, [nodes.length]);

  const handleDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDrop = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!editable || !flowRef.current) return;
    try {
      const { nodeType } = JSON.parse(event.dataTransfer.getData('application/json'));
      const position = flowRef.current.screenToFlowPosition({ x: event.clientX, y: event.clientY });
      onDropNode(nodeType as WorkflowNodeType, position);
    } catch {
      // Invalid palette data is ignored.
    }
  }, [editable, onDropNode]);

  return (
    <ForgeFlowGraphCanvas<CanvasNode, CanvasEdge>
      containerClassName="ff-workflow-canvas"
      containerProps={{ onDragOver: handleDragOver, onDrop: handleDrop }}
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onNodeDragStop={onNodeDragStop}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      onNodeClick={onNodeClick}
      onEdgeClick={onEdgeClick}
      onPaneClick={onPaneClick}
      onInit={(instance) => { flowRef.current = instance; }}
      connectionLineType={ConnectionLineType.SmoothStep}
      nodesDraggable={editable}
      nodesConnectable={editable}
      readOnly={!editable}
      miniMapNodeColor={(node) => NODE_TYPE_COLORS[node.data.nodeType] || '#8a94aa'}
    >
      {children}
    </ForgeFlowGraphCanvas>
  );
}

export default WorkflowCanvas;
