// components/Workflow/WorkflowPropertiesPanel.tsx
import { useState, type FormEvent } from 'react';
import { NODE_TYPE_LABELS, type WorkflowStatus, type Workflow } from '../../api/workflowApi';
import type { CanvasNode, CanvasEdge, CanvasNodeData } from './workflowTypes';

type WorkflowPropertiesPanelProps = {
  selectedNode: CanvasNode | null;
  selectedEdge: CanvasEdge | null;
  workflow: Workflow | null;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  onUpdateNode: (nodeId: string, data: Partial<CanvasNodeData>) => void;
  onUpdateEdge: (edgeId: string, data: Partial<CanvasEdge>) => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onSelect: (nodeId: string | null, edgeId: string | null) => void;
  onUpdateWorkflow: (data: { name?: string; description?: string; status?: WorkflowStatus }) => void;
  /** Reviewers can browse tabs and outgoing paths, but can't edit or delete anything. */
  readOnly?: boolean;
};

type PropertyTab = 'general' | 'assignments' | 'actions' | 'conditions';

const statusOptions: { value: WorkflowStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
];

const priorityOptions = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

function configString(config: Record<string, unknown>, key: string, fallback = ''): string {
  const value = config[key];
  return typeof value === 'string' ? value : fallback;
}

function configNumber(config: Record<string, unknown>, key: string, fallback = 0): number {
  const value = config[key];
  return typeof value === 'number' ? value : fallback;
}

function configBoolean(config: Record<string, unknown>, key: string, fallback = false): boolean {
  const value = config[key];
  return typeof value === 'boolean' ? value : fallback;
}

export function WorkflowPropertiesPanel({
  selectedNode,
  selectedEdge,
  workflow,
  nodes,
  edges,
  onUpdateNode,
  onUpdateEdge,
  onDeleteNode,
  onDeleteEdge,
  onSelect,
  onUpdateWorkflow,
  readOnly = false,
}: WorkflowPropertiesPanelProps) {
  const [activeTab, setActiveTab] = useState<PropertyTab>('general');

  // Node form state
  const [title, setTitle] = useState(selectedNode?.data.title || '');
  const [description, setDescription] = useState(selectedNode?.data.description || '');
  const [assignee, setAssignee] = useState(configString(selectedNode?.data.config || {}, 'assignee'));
  const [dueInValue, setDueInValue] = useState(configNumber(selectedNode?.data.config || {}, 'dueInValue', 2));
  const [dueInUnit, setDueInUnit] = useState(configString(selectedNode?.data.config || {}, 'dueInUnit', 'days'));
  const [priority, setPriority] = useState(configString(selectedNode?.data.config || {}, 'priority', 'medium'));
  const [allowRejection, setAllowRejection] = useState(configBoolean(selectedNode?.data.config || {}, 'allowRejection', true));
  const [allowReassignment, setAllowReassignment] = useState(configBoolean(selectedNode?.data.config || {}, 'allowReassignment', true));
  const [requireComment, setRequireComment] = useState(configBoolean(selectedNode?.data.config || {}, 'requireComment', false));
  const [conditionExpression, setConditionExpression] = useState(configString(selectedNode?.data.config || {}, 'conditionExpression'));
  const [notifyMessage, setNotifyMessage] = useState(configString(selectedNode?.data.config || {}, 'notifyMessage'));

  // Edge form state
  const [edgeLabel, setEdgeLabel] = useState<string>(
    typeof selectedEdge?.label === 'string' ? selectedEdge.label : ''
  );

  // Workflow settings form state
  const [workflowName, setWorkflowName] = useState(workflow?.name || '');
  const [workflowDescription, setWorkflowDescription] = useState(workflow?.description || '');
  const [workflowStatus, setWorkflowStatus] = useState<WorkflowStatus>(workflow?.status || 'draft');

  const persistNode = (overrides: Partial<CanvasNodeData['config']> = {}) => {
    if (!selectedNode || readOnly) return;
    onUpdateNode(selectedNode.id, {
      title: title.trim() || selectedNode.data.title,
      description: description.trim(),
      config: {
        ...selectedNode.data.config,
        assignee,
        dueInValue,
        dueInUnit,
        priority,
        allowRejection,
        allowReassignment,
        requireComment,
        conditionExpression,
        notifyMessage,
        ...overrides,
      },
    });
  };

  const handleNodeSave = (event: FormEvent) => {
    event.preventDefault();
    persistNode();
  };

  const handleEdgeSave = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedEdge || readOnly) return;
    onUpdateEdge(selectedEdge.id, {
      label: edgeLabel.trim() || undefined,
    });
  };

  const handleWorkflowSave = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) return;
    onUpdateWorkflow({
      name: workflowName.trim() || workflow?.name,
      description: workflowDescription.trim(),
      status: workflowStatus,
    });
  };

  // --- Workflow settings (nothing selected) ---
  if (!selectedNode && !selectedEdge && workflow) {
    return (
      <aside className="ff-workflow-properties">
        <div className="ff-workflow-properties-header">
          <h3>Workflow Settings</h3>
          <span className={`ff-workflow-status-badge ${workflow.status}`}>{workflow.status_display}</span>
        </div>

        <form className="ff-workflow-properties-form" onSubmit={handleWorkflowSave}>
          <label>
            <span>Name</span>
            <input
              value={workflowName}
              onChange={(e) => setWorkflowName(e.target.value)}
              placeholder="Workflow name"
              disabled={readOnly}
            />
          </label>

          <label>
            <span>Description</span>
            <textarea
              rows={3}
              value={workflowDescription}
              onChange={(e) => setWorkflowDescription(e.target.value)}
              placeholder="Workflow description"
              disabled={readOnly}
            />
          </label>

          <label>
            <span>Status</span>
            <select
              value={workflowStatus}
              onChange={(e) => setWorkflowStatus(e.target.value as WorkflowStatus)}
              disabled={readOnly}
            >
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </label>

          {!readOnly && (
            <div className="ff-workflow-properties-actions">
              <button className="ff-button ff-button-primary" type="submit">
                Save Settings
              </button>
            </div>
          )}
        </form>

        <div className="ff-workflow-node-metadata">
          <dl>
            <dt>ID</dt>
            <dd>{workflow.id}</dd>
            <dt>Project</dt>
            <dd>{workflow.project_name || 'None'}</dd>
            <dt>Nodes</dt>
            <dd>{workflow.node_count}</dd>
            <dt>Edges</dt>
            <dd>{workflow.edge_count}</dd>
            <dt>Created</dt>
            <dd>{new Date(workflow.created_at).toLocaleDateString()}</dd>
          </dl>
        </div>
      </aside>
    );
  }

  if (!selectedNode && !selectedEdge) {
    return (
      <aside className="ff-workflow-properties">
        <div className="ff-workflow-properties-empty">
          <span>Select a node, connection, or view workflow settings</span>
        </div>
      </aside>
    );
  }

  // --- Node selected ---
  if (selectedNode) {
    const nodeType = selectedNode.data.nodeType;
    const isApprovalLike = nodeType === 'approval' || nodeType === 'task';
    const isCondition = nodeType === 'condition';
    const isNotification = nodeType === 'notification';
    const outgoingEdges = edges.filter((edge) => edge.source === selectedNode.id);
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));

    const tabs: { id: PropertyTab; label: string }[] = [
      { id: 'general', label: 'General' },
      { id: 'assignments', label: 'Assignments' },
      { id: 'actions', label: 'Actions' },
      { id: 'conditions', label: 'Conditions' },
    ];

    return (
      <aside className="ff-workflow-properties">
        <div className="ff-workflow-properties-header">
          <h3>Node Properties</h3>
          <span className={`ff-node-type-badge ${nodeType}`}>
            {NODE_TYPE_LABELS[nodeType]}
          </span>
        </div>

        <div className="ff-properties-tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`ff-properties-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form className="ff-workflow-properties-form" onSubmit={handleNodeSave}>
          {activeTab === 'general' && (
            <>
              <label>
                <span>Node Name</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter node label"
                  disabled={readOnly}
                />
              </label>

              <label>
                <span>Type</span>
                <input value={NODE_TYPE_LABELS[nodeType]} disabled readOnly />
              </label>

              <label>
                <span>Description</span>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what this node does"
                  disabled={readOnly}
                />
              </label>

              {isNotification && (
                <label>
                  <span>Message</span>
                  <textarea
                    rows={2}
                    value={notifyMessage}
                    onChange={(e) => setNotifyMessage(e.target.value)}
                    placeholder="Message sent to recipients"
                    disabled={readOnly}
                  />
                </label>
              )}
            </>
          )}

          {activeTab === 'assignments' && (
            <>
              <label>
                <span>Assignee</span>
                <input
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  placeholder="Person or role responsible"
                  disabled={readOnly}
                />
              </label>

              <label>
                <span>Due in</span>
                <div className="ff-inline-fields">
                  <input
                    type="number"
                    min={0}
                    value={dueInValue}
                    onChange={(e) => setDueInValue(Number(e.target.value))}
                    disabled={readOnly}
                  />
                  <select value={dueInUnit} onChange={(e) => setDueInUnit(e.target.value)} disabled={readOnly}>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                  </select>
                </div>
              </label>

              <label>
                <span>Priority</span>
                <select value={priority} onChange={(e) => setPriority(e.target.value)} disabled={readOnly}>
                  {priorityOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </label>

              {!isApprovalLike && !isNotification && (
                <p className="ff-properties-hint">
                  Assignments apply to task and approval nodes; they're saved here regardless of type.
                </p>
              )}
            </>
          )}

          {activeTab === 'actions' && (
            <>
              <label className="ff-toggle-row">
                <span>Allow Rejection</span>
                <span className="ff-toggle-switch">
                  <input
                    type="checkbox"
                    checked={allowRejection}
                    onChange={(e) => setAllowRejection(e.target.checked)}
                    disabled={readOnly}
                  />
                  <span className="ff-toggle-track" />
                </span>
              </label>

              <label className="ff-toggle-row">
                <span>Allow Reassignment</span>
                <span className="ff-toggle-switch">
                  <input
                    type="checkbox"
                    checked={allowReassignment}
                    onChange={(e) => setAllowReassignment(e.target.checked)}
                    disabled={readOnly}
                  />
                  <span className="ff-toggle-track" />
                </span>
              </label>

              <label className="ff-toggle-row">
                <span>Require Comment</span>
                <span className="ff-toggle-switch">
                  <input
                    type="checkbox"
                    checked={requireComment}
                    onChange={(e) => setRequireComment(e.target.checked)}
                    disabled={readOnly}
                  />
                  <span className="ff-toggle-track" />
                </span>
              </label>
            </>
          )}

          {activeTab === 'conditions' && (
            <>
              {isCondition && (
                <label>
                  <span>Condition Expression</span>
                  <textarea
                    rows={2}
                    value={conditionExpression}
                    onChange={(e) => setConditionExpression(e.target.value)}
                    placeholder="e.g. request.amount > 1000"
                    disabled={readOnly}
                  />
                </label>
              )}

              <div className="ff-outgoing-paths">
                <span className="ff-outgoing-paths-label">Outgoing Paths</span>
                {outgoingEdges.length === 0 && (
                  <p className="ff-properties-hint">
                    No outgoing connections yet. Connect this node to another to define a path.
                  </p>
                )}
                {outgoingEdges.map((edge) => (
                  <button
                    key={edge.id}
                    type="button"
                    className="ff-outgoing-path-item"
                    onClick={() => onSelect(null, edge.id)}
                  >
                    <span>{edge.label || 'Unlabeled'}</span>
                    <span className="ff-outgoing-path-target">
                      → {nodeMap.get(edge.target)?.data.title || edge.target}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {!readOnly && (
            <div className="ff-workflow-properties-actions">
              <button className="ff-button ff-button-primary" type="submit">
                Save
              </button>
              <button
                className="ff-button ff-button-danger"
                type="button"
                onClick={() => {
                  onDeleteNode(selectedNode.id);
                  onSelect(null, null);
                }}
              >
                Delete Node
              </button>
            </div>
          )}
        </form>

        <div className="ff-workflow-node-metadata">
          <dl>
            <dt>Node ID</dt>
            <dd>{selectedNode.id}</dd>
            <dt>Position</dt>
            <dd>({Math.round(selectedNode.position.x)}, {Math.round(selectedNode.position.y)})</dd>
          </dl>
        </div>
      </aside>
    );
  }

  // --- Edge selected ---
  const edge = selectedEdge as CanvasEdge;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const presetLabels = ['Yes', 'No', 'Approved', 'Rejected'];

  return (
    <aside className="ff-workflow-properties">
      <div className="ff-workflow-properties-header">
        <h3>Connection Properties</h3>
        <span className="ff-connection-badge">Edge</span>
      </div>

      <form className="ff-workflow-properties-form" onSubmit={handleEdgeSave}>
        <label>
          <span>Label</span>
          <input
            value={edgeLabel}
            onChange={(e) => setEdgeLabel(e.target.value)}
            placeholder="Label this connection"
            disabled={readOnly}
          />
        </label>

        {!readOnly && (
          <div className="ff-preset-chips">
            {presetLabels.map((preset) => (
              <button
                key={preset}
                type="button"
                className="ff-preset-chip"
                onClick={() => setEdgeLabel(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
        )}

        {!readOnly && (
          <div className="ff-workflow-properties-actions">
            <button className="ff-button ff-button-primary" type="submit">
              Save
            </button>
            <button
              className="ff-button ff-button-danger"
              type="button"
              onClick={() => {
                onDeleteEdge(edge.id);
                onSelect(null, null);
              }}
            >
              Delete Connection
            </button>
          </div>
        )}
      </form>

      <div className="ff-workflow-node-metadata">
        <dl>
          <dt>Source</dt>
          <dd>{nodeMap.get(edge.source)?.data.title || edge.source}</dd>
          <dt>Target</dt>
          <dd>{nodeMap.get(edge.target)?.data.title || edge.target}</dd>
        </dl>
      </div>
    </aside>
  );
}

export default WorkflowPropertiesPanel;
