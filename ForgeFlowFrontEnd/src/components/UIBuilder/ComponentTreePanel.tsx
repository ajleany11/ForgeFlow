// components/UIBuilder/ComponentTreePanel.tsx
import { useMemo, useState } from 'react';
import {
  COMPONENT_TYPE_LABELS,
  COMPONENT_TYPE_OPTIONS,
  type ComponentType,
  type PageComponent,
} from '../../api/uiBuilderApi';

type ComponentTreePanelProps = {
  pageName: string;
  components: PageComponent[];
  selectedComponentId: number | null;
  isReviewer: boolean;
  onSelect: (componentId: number | null) => void;
  onAddComponent: (componentType: ComponentType, parentId: number | null) => void;
};

type TreeNode = PageComponent & { children: TreeNode[] };

function buildTree(components: PageComponent[]): TreeNode[] {
  const byId = new Map<number, TreeNode>(
    components.map((component) => [component.id, { ...component, children: [] }])
  );
  const roots: TreeNode[] = [];

  byId.forEach((node) => {
    if (node.parent !== null && byId.has(node.parent)) {
      byId.get(node.parent)!.children.push(node);
    } else {
      roots.push(node);
    }
  });

  const sortByOrder = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => a.order - b.order);
    nodes.forEach((node) => sortByOrder(node.children));
  };
  sortByOrder(roots);

  return roots;
}

export function ComponentTreePanel({
  pageName,
  components,
  selectedComponentId,
  isReviewer,
  onSelect,
  onAddComponent,
}: ComponentTreePanelProps) {
  const [newComponentType, setNewComponentType] = useState<ComponentType>('container');
  const tree = useMemo(() => buildTree(components), [components]);

  const renderNode = (node: TreeNode, depth: number) => (
    <div key={node.id}>
      <button
        type="button"
        className={`ff-uibuilder-tree-item ${selectedComponentId === node.id ? 'selected' : ''}`}
        style={{ paddingLeft: 12 + depth * 18 }}
        onClick={() => onSelect(node.id)}
      >
        <span className="ff-uibuilder-tree-type">{COMPONENT_TYPE_LABELS[node.component_type]}</span>
        <span className="ff-uibuilder-tree-label">{node.label || node.component_id}</span>
      </button>
      {node.children.map((child) => renderNode(child, depth + 1))}
    </div>
  );

  return (
    <section className="ff-uibuilder-tree-panel" aria-label={`${pageName} component tree`}>
      <div className="ff-uibuilder-panel-header">
        <h3>Component Tree</h3>
        <span className="ff-uibuilder-count">{components.length}</span>
      </div>

      {!isReviewer && (
        <div className="ff-uibuilder-add-row">
          <select value={newComponentType} onChange={(event) => setNewComponentType(event.target.value as ComponentType)}>
            {COMPONENT_TYPE_OPTIONS.map((option) => (
              <option key={option} value={option}>{COMPONENT_TYPE_LABELS[option]}</option>
            ))}
          </select>
          <button
            className="ff-button ff-button-small"
            type="button"
            onClick={() => onAddComponent(newComponentType, null)}
          >
            Add Component
          </button>
          {selectedComponentId !== null && (
            <button
              className="ff-button ff-button-small"
              type="button"
              onClick={() => onAddComponent(newComponentType, selectedComponentId)}
            >
              Add as Child
            </button>
          )}
        </div>
      )}

      <div className="ff-uibuilder-tree" onClick={(event) => {
        if (event.target === event.currentTarget) onSelect(null);
      }}>
        {tree.length === 0 ? (
          <div className="ff-uibuilder-state">No components on this page yet.</div>
        ) : (
          tree.map((node) => renderNode(node, 0))
        )}
      </div>
    </section>
  );
}

export default ComponentTreePanel;
