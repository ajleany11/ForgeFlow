type GraphNode = {
  id: string;
  position: { x: number; y: number };
};

type GraphEdge = {
  source: string;
  target: string;
};

export type LayeredLayoutOptions<NodeType extends GraphNode> = {
  direction?: 'LR' | 'TB';
  nodeWidth?: number | ((node: NodeType) => number);
  nodeHeight?: number | ((node: NodeType) => number);
  columnGap?: number;
  rowGap?: number;
  origin?: { x: number; y: number };
};

const getDimension = <NodeType extends GraphNode>(
  value: number | ((node: NodeType) => number),
  node: NodeType,
) => typeof value === 'function' ? value(node) : value;

export function layoutLayeredGraph<NodeType extends GraphNode, EdgeType extends GraphEdge>(
  nodes: NodeType[],
  edges: EdgeType[],
  options: LayeredLayoutOptions<NodeType> = {},
): NodeType[] {
  if (nodes.length === 0) return [];

  const {
    direction = 'LR',
    nodeWidth = 210,
    nodeHeight = 110,
    columnGap = 90,
    rowGap = 44,
    origin = { x: 70, y: 70 },
  } = options;
  const nodeIds = new Set(nodes.map((node) => node.id));
  const order = new Map(nodes.map((node, index) => [node.id, index]));
  const outgoing = new Map(nodes.map((node) => [node.id, [] as string[]]));
  const indegree = new Map(nodes.map((node) => [node.id, 0]));

  edges.forEach((edge) => {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) return;
    outgoing.get(edge.source)?.push(edge.target);
    indegree.set(edge.target, (indegree.get(edge.target) || 0) + 1);
  });
  outgoing.forEach((targets) => targets.sort((a, b) => (order.get(a) || 0) - (order.get(b) || 0)));

  const roots = nodes.filter((node) => indegree.get(node.id) === 0).map((node) => node.id);
  const depth = new Map<string, number>();
  const queue = [...roots];
  roots.forEach((id) => depth.set(id, 0));

  const visitQueue = () => {
    while (queue.length > 0) {
      const current = queue.shift()!;
      const currentDepth = depth.get(current) || 0;
      (outgoing.get(current) || []).forEach((target) => {
        if (depth.has(target)) return;
        depth.set(target, currentDepth + 1);
        queue.push(target);
      });
    }
  };
  visitQueue();

  let trailingDepth = Math.max(-1, ...depth.values());
  nodes.forEach((node) => {
    if (depth.has(node.id)) return;
    trailingDepth += 1;
    depth.set(node.id, trailingDepth);
    queue.push(node.id);
    visitQueue();
    trailingDepth = Math.max(trailingDepth, ...depth.values());
  });

  const groups = new Map<number, NodeType[]>();
  nodes.forEach((node) => {
    const level = depth.get(node.id) || 0;
    groups.set(level, [...(groups.get(level) || []), node]);
  });

  const positioned = new Map<string, { x: number; y: number }>();
  let primaryOffset = 0;
  [...groups.entries()].sort(([a], [b]) => a - b).forEach(([, group]) => {
    let secondaryOffset = 0;
    let maxPrimarySize = 0;
    group.forEach((node) => {
      const width = getDimension(nodeWidth, node);
      const height = getDimension(nodeHeight, node);
      const position = direction === 'LR'
        ? { x: origin.x + primaryOffset, y: origin.y + secondaryOffset }
        : { x: origin.x + secondaryOffset, y: origin.y + primaryOffset };
      positioned.set(node.id, position);
      secondaryOffset += (direction === 'LR' ? height : width) + rowGap;
      maxPrimarySize = Math.max(maxPrimarySize, direction === 'LR' ? width : height);
    });
    primaryOffset += maxPrimarySize + columnGap;
  });

  return nodes.map((node) => ({ ...node, position: positioned.get(node.id) || node.position }));
}

export function layoutGridGraph<NodeType extends GraphNode>(
  nodes: NodeType[],
  options: { columns?: number; columnGap?: number; rowGap?: number; origin?: { x: number; y: number } } = {},
): NodeType[] {
  const { columns = 3, columnGap = 360, rowGap = 320, origin = { x: 60, y: 70 } } = options;
  return nodes.map((node, index) => ({
    ...node,
    position: {
      x: origin.x + (index % columns) * columnGap,
      y: origin.y + Math.floor(index / columns) * rowGap,
    },
  }));
}
