import { useMemo, type HTMLAttributes } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
  type ReactFlowProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  GRAPH_DEFAULT_EDGE_OPTIONS,
  GRAPH_MAX_ZOOM,
  GRAPH_MIN_ZOOM,
} from './graphTheme';

export type ForgeFlowGraphCanvasProps<
  NodeType extends Node = Node,
  EdgeType extends Edge = Edge,
> = ReactFlowProps<NodeType, EdgeType> & {
  containerClassName?: string;
  containerProps?: Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'>;
  readOnly?: boolean;
  miniMapNodeColor?: string | ((node: NodeType) => string);
};

function ForgeFlowGraphCanvasSurface<
  NodeType extends Node = Node,
  EdgeType extends Edge = Edge,
>({
  children,
  containerClassName = '',
  containerProps,
  connectionLineStyle,
  connectionLineType = ConnectionLineType.SmoothStep,
  defaultEdgeOptions,
  fitView = false,
  fitViewOptions,
  maxZoom = GRAPH_MAX_ZOOM,
  miniMapNodeColor = '#6546d8',
  minZoom = GRAPH_MIN_ZOOM,
  readOnly = false,
  ...reactFlowProps
}: ForgeFlowGraphCanvasProps<NodeType, EdgeType>) {
  const mergedEdgeOptions = useMemo(() => ({
    ...GRAPH_DEFAULT_EDGE_OPTIONS,
    ...defaultEdgeOptions,
    style: {
      ...GRAPH_DEFAULT_EDGE_OPTIONS.style,
      ...defaultEdgeOptions?.style,
    },
  }), [defaultEdgeOptions]);

  return (
    <div
      {...containerProps}
      className={`ff-graph-canvas ${containerClassName}`.trim()}
    >
      <ReactFlow<NodeType, EdgeType>
        {...reactFlowProps}
        connectionLineStyle={{ stroke: '#71809f', strokeWidth: 2, ...connectionLineStyle }}
        connectionLineType={connectionLineType}
        defaultEdgeOptions={mergedEdgeOptions}
        deleteKeyCode={readOnly ? null : reactFlowProps.deleteKeyCode}
        edgesFocusable
        elevateEdgesOnSelect
        elementsSelectable
        fitView={fitView}
        fitViewOptions={{ padding: 0.18, duration: 260, ...fitViewOptions }}
        maxZoom={maxZoom}
        minZoom={minZoom}
        nodesConnectable={readOnly ? false : reactFlowProps.nodesConnectable}
        nodesDraggable={readOnly ? false : reactFlowProps.nodesDraggable}
        nodesFocusable
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1.25}
          color="rgba(101, 70, 216, 0.2)"
        />
        <Controls position="bottom-right" showInteractive={false} />
        <MiniMap
          position="bottom-left"
          pannable
          zoomable
          nodeColor={miniMapNodeColor}
          maskColor="rgba(244, 247, 253, 0.72)"
        />
        {children}
      </ReactFlow>
    </div>
  );
}

export function ForgeFlowGraphCanvas<
  NodeType extends Node = Node,
  EdgeType extends Edge = Edge,
>(props: ForgeFlowGraphCanvasProps<NodeType, EdgeType>) {
  return (
    <ReactFlowProvider>
      <ForgeFlowGraphCanvasSurface {...props} />
    </ReactFlowProvider>
  );
}

export default ForgeFlowGraphCanvas;
