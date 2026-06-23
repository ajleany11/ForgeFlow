// components/Workflow/WorkflowCanvas.tsx
import { useCallback, useEffect, useRef } from 'react';
import type { DragEvent } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  MarkerType,
  useReactFlow,
  type OnNodesChange,
  type OnEdgesChange,
  type OnConnect,
  type NodeMouseHandler,
  type EdgeMouseHandler,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { NODE_TYPE_COLORS, type WorkflowNodeType } from '../../api/workflowApi';
import { WorkflowCanvasNode } from './WorkflowCanvasNode';
import type { CanvasNode, CanvasEdge } from './workflowTypes';

const nodeTypes = { workflowNode: WorkflowCanvasNode };

const defaultEdgeOptions = {
  style: { stroke: '#8a94aa', strokeWidth: 2 },
  markerEnd: { type: MarkerType.ArrowClosed, color: '#8a94aa', width: 16, height: 16 },
};

type WorkflowCanvasProps = {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  onNodesChange: OnNodesChange<CanvasNode>;
  onEdgesChange: OnEdgesChange<CanvasEdge>;
  onConnect: OnConnect;
  onNodeClick?: NodeMouseHandler<CanvasNode>;
  onEdgeClick?: EdgeMouseHandler<CanvasEdge>;
  onPaneClick?: () => void;
  onDropNode: (nodeType: WorkflowNodeType, position: { x: number; y: number }) => void;
  /** False for reviewers: blocks dragging, connecting, and deleting; viewing/selecting still works. */
  editable?: boolean;
  children?: React.ReactNode;
};

function WorkflowCanvasInner({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onNodeClick,
  onEdgeClick,
  onPaneClick,
  onDropNode,
  editable = true,
  children,
}: WorkflowCanvasProps) {
  const { screenToFlowPosition, fitView } = useReactFlow();
  const hadNodesRef = useRef(false);

  useEffect(() => {
    if (nodes.length > 0 && !hadNodesRef.current) {
      hadNodesRef.current = true;
      window.requestAnimationFrame(() => fitView({ padding: 0.2, duration: 200 }));
    }
    if (nodes.length === 0) {
      hadNodesRef.current = false;
    }
  }, [nodes.length, fitView]);

  const handleDragOver = useCallback((event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDrop = useCallback((event: DragEvent) => {
    event.preventDefault();
    if (!editable) return;
    try {
      const { nodeType } = JSON.parse(event.dataTransfer.getData('application/json'));
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      onDropNode(nodeType as WorkflowNodeType, position);
    } catch {
      // Ignore invalid drops
    }
  }, [screenToFlowPosition, onDropNode, editable]);

  return (
    <div className="ff-workflow-canvas" onDragOver={handleDragOver} onDrop={handleDrop}>
      <ReactFlow<CanvasNode, CanvasEdge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        onEdgeClick={onEdgeClick}
        onPaneClick={onPaneClick}
        nodesDraggable={editable}
        nodesConnectable={editable}
        deleteKeyCode={editable ? undefined : null}
        minZoom={0.3}
        maxZoom={1.8}
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="rgba(101, 70, 216, 0.18)" />
        <Controls position="bottom-right" showInteractive={false} />
        <MiniMap
          position="bottom-left"
          pannable
          zoomable
          nodeColor={(node) => NODE_TYPE_COLORS[(node as CanvasNode).data.nodeType] || '#8a94aa'}
        />
        {children}
      </ReactFlow>
    </div>
  );
}

export function WorkflowCanvas(props: WorkflowCanvasProps) {
  return (
    <ReactFlowProvider>
      <WorkflowCanvasInner {...props} />
    </ReactFlowProvider>
  );
}

export default WorkflowCanvas;
