// components/Workflow/WorkflowValidationPanel.tsx
import { useState } from 'react';
import { CheckCircle2, Minus, Plus, TriangleAlert, XCircle, type LucideIcon } from 'lucide-react';
import type { WorkflowValidationResult, WorkflowSimulationResult, WorkflowValidationIssue } from '../../api/workflowApi';

type WorkflowValidationPanelProps = {
  validationResult: WorkflowValidationResult | null;
  simulationResult: WorkflowSimulationResult | null;
  isLoading: boolean;
  error: string | null;
  onValidate: () => void;
  onSimulate: () => void;
  onSelectNode: (nodeId: string) => void;
};

type IssueSeverity = 'error' | 'warning';

const issueIconMap: Record<IssueSeverity, LucideIcon> = {
  error: XCircle,
  warning: TriangleAlert,
};

const issueColorMap: Record<IssueSeverity, string> = {
  error: '#ef476f',
  warning: '#f7b538',
};

export function WorkflowValidationPanel({
  validationResult,
  simulationResult,
  isLoading,
  error,
  onValidate,
  onSimulate,
  onSelectNode,
}: WorkflowValidationPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [showSimulation, setShowSimulation] = useState(false);

  if (isLoading) {
    return (
      <section className="ff-workflow-validation">
        <div className="ff-validation-loading">Processing...</div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="ff-workflow-validation">
        <div className="ff-validation-error" role="alert">
          <span>Error: {error}</span>
          <button className="ff-button" type="button" onClick={onValidate}>Retry</button>
        </div>
      </section>
    );
  }

  if (!validationResult && !simulationResult) {
    return (
      <section className="ff-workflow-validation">
        <div className="ff-validation-empty">
          <span>Run validation to check workflow health</span>
          <div className="ff-validation-actions">
            <button className="ff-button ff-button-primary" type="button" onClick={onValidate}>
              Validate
            </button>
            <button className="ff-button" type="button" onClick={onSimulate}>
              Simulate
            </button>
          </div>
        </div>
      </section>
    );
  }

  const isValid = validationResult?.valid !== false;

  return (
    <section className={`ff-workflow-validation ${isValid ? 'valid' : 'invalid'}`}>
      <div className="ff-validation-header" onClick={() => setIsExpanded(!isExpanded)}>
        <div className="ff-validation-status">
          <span className={`ff-validation-badge ${isValid ? 'pass' : 'fail'}`}>
            {isValid ? <CheckCircle2 size={14} aria-hidden="true" /> : <XCircle size={14} aria-hidden="true" />}
            {isValid ? 'Valid' : 'Invalid'}
          </span>
          {validationResult && (
            <span className="ff-validation-summary">
              {validationResult.errors.length} errors, {validationResult.warnings.length} warnings
            </span>
          )}
          {simulationResult && (
            <span className="ff-validation-summary">
              {simulationResult.steps_executed} steps
            </span>
          )}
        </div>
        <button className="ff-validation-toggle" type="button">
          {isExpanded ? <Minus size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
        </button>
      </div>

      {isExpanded && (
        <div className="ff-validation-body">
          {/* Tabs */}
          <div className="ff-validation-tabs">
            <button
              className={`ff-validation-tab ${!showSimulation ? 'active' : ''}`}
              type="button"
              onClick={() => setShowSimulation(false)}
            >
              Issues
            </button>
            <button
              className={`ff-validation-tab ${showSimulation ? 'active' : ''}`}
              type="button"
              onClick={() => setShowSimulation(true)}
            >
              Simulation
            </button>
          </div>

          {!showSimulation && validationResult && (
            <>
              <div className="ff-validation-metrics">
                <div className="ff-metric-item">
                  <strong>{validationResult.node_count || 0}</strong>
                  <span>Nodes</span>
                </div>
                <div className="ff-metric-item">
                  <strong>{validationResult.edge_count || 0}</strong>
                  <span>Edges</span>
                </div>
                <div className={`ff-metric-item ${validationResult.errors.length > 0 ? 'error' : ''}`}>
                  <strong>{validationResult.errors.length}</strong>
                  <span>Errors</span>
                </div>
                <div className={`ff-metric-item ${validationResult.warnings.length > 0 ? 'warning' : ''}`}>
                  <strong>{validationResult.warnings.length}</strong>
                  <span>Warnings</span>
                </div>
              </div>

              <div className="ff-validation-issues">
                {validationResult.errors.length === 0 && validationResult.warnings.length === 0 && (
                  <div className="ff-issue-item info">
                    <span className="ff-issue-icon"><CheckCircle2 size={14} aria-hidden="true" /></span>
                    <span className="ff-issue-message">All validation checks passed!</span>
                  </div>
                )}

                {validationResult.errors.map((issue, index) => (
                  <ValidationIssueItem
                    key={`error-${index}`}
                    issue={issue}
                    severity="error"
                    onSelectNode={onSelectNode}
                  />
                ))}
                {validationResult.warnings.map((issue, index) => (
                  <ValidationIssueItem
                    key={`warning-${index}`}
                    issue={issue}
                    severity="warning"
                    onSelectNode={onSelectNode}
                  />
                ))}
              </div>
            </>
          )}

          {showSimulation && simulationResult && (
            <div className="ff-simulation-results">
              <div className="ff-simulation-metrics">
                <div className="ff-metric-item">
                  <strong>{simulationResult.steps_executed}</strong>
                  <span>Steps</span>
                </div>
                <div className="ff-metric-item">
                  <strong>{simulationResult.end_nodes_reached.length}</strong>
                  <span>End nodes reached</span>
                </div>
                <div className="ff-metric-item">
                  <strong>{simulationResult.completed ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}</strong>
                  <span>Completed</span>
                </div>
                <div className="ff-metric-item">
                  <strong>{simulationResult.unvisited_nodes.length}</strong>
                  <span>Unvisited</span>
                </div>
              </div>

              <div className="ff-simulation-path">
                <strong>Execution Path</strong>
                {simulationResult.simulation_path.map((step) => (
                  <div
                    className={`ff-simulation-step ${step.node_type}`}
                    key={step.step}
                    onClick={() => onSelectNode(step.node_id)}
                  >
                    <span className="ff-step-number">{step.step}</span>
                    <span className="ff-step-label">{step.label}</span>
                    <span className="ff-step-type">{step.node_type_display}</span>
                    {step.via_edge && (
                      <span className="ff-step-edge">via {step.via_edge}</span>
                    )}
                  </div>
                ))}
              </div>

              {simulationResult.unvisited_nodes.length > 0 && (
                <div className="ff-simulation-unvisited">
                  <strong>Unvisited Nodes</strong>
                  {simulationResult.unvisited_nodes.map((node) => (
                    <div
                      className="ff-unvisited-node"
                      key={node.node_id}
                      onClick={() => onSelectNode(node.node_id)}
                    >
                      <span>{node.label}</span>
                      <span className="ff-node-type">{node.node_type}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="ff-validation-actions">
            <button className="ff-button ff-button-primary" type="button" onClick={onValidate}>
              Re-validate
            </button>
            <button className="ff-button" type="button" onClick={onSimulate}>
              Re-simulate
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function ValidationIssueItem({
  issue,
  severity,
  onSelectNode,
}: {
  issue: WorkflowValidationIssue;
  severity: IssueSeverity;
  onSelectNode: (nodeId: string) => void;
}) {
  const Icon = issueIconMap[severity];
  const color = issueColorMap[severity];

  return (
    <div className={`ff-issue-item ${severity}`}>
      <span className="ff-issue-icon" style={{ color }}><Icon size={14} aria-hidden="true" /></span>
      <span className="ff-issue-message">{issue.message}</span>
      {issue.node_id && (
        <button
          className="ff-issue-locate"
          type="button"
          onClick={() => onSelectNode(issue.node_id!)}
        >
          Locate
        </button>
      )}
    </div>
  );
}
