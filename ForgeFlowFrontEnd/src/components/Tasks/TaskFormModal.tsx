// components/Tasks/TaskFormModal.tsx
import { useState, type FormEvent } from 'react';
import axios from 'axios';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type CreateTaskPayload,
  type TaskPriority,
  type TaskStatus,
} from '../../api/tasksApi';
import type { Sprint } from '../../api/sprintsApi';
import type { TeamMember } from '../../api/dashboardApi';

type TaskFormModalProps = {
  members: TeamMember[];
  sprints: Sprint[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateTaskPayload) => Promise<void>;
};

const statusOptions: TaskStatus[] = ['todo', 'in_progress', 'in_review', 'done'];
const priorityOptions: TaskPriority[] = ['high', 'medium', 'low'];

export function TaskFormModal({ members, sprints, isSubmitting, onClose, onSubmit }: TaskFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskStatus, setTaskStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [ownerId, setOwnerId] = useState('');
  const [sprintId, setSprintId] = useState('');
  const [estimate, setEstimate] = useState('');
  const [labelsText, setLabelsText] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Enter a task title.');
      return;
    }

    setError(null);

    try {
      await onSubmit({
        title: trimmedTitle,
        description: description.trim(),
        status: taskStatus,
        priority,
        owner: ownerId ? Number(ownerId) : null,
        sprint: sprintId ? Number(sprintId) : null,
        estimate: estimate ? Number(estimate) : null,
        labels: labelsText.split(',').map((label) => label.trim()).filter(Boolean),
        due_date: dueDate || null,
      });
    } catch (submitError) {
      const serverMessage = axios.isAxiosError(submitError)
        ? (submitError.response?.data as { error?: string } | undefined)?.error
        : undefined;
      setError(serverMessage || 'Unable to create this task. Please try again.');
    }
  };

  return (
    <div className="ff-model-dialog-layer" role="presentation">
      <button
        aria-label="Close add task dialog"
        className="ff-model-dialog-backdrop"
        disabled={isSubmitting}
        type="button"
        onClick={onClose}
      />
      <form
        aria-labelledby="add-task-title"
        className="ff-model-dialog ff-task-dialog"
        role="dialog"
        onSubmit={handleSubmit}
      >
        <div>
          <span className="ff-model-dialog-kicker">Task</span>
          <h2 id="add-task-title">Add Task</h2>
          <p>Create a task and place it on the board.</p>
        </div>

        <label>
          <span>Title</span>
          <input
            autoFocus
            disabled={isSubmitting}
            placeholder="Implement login form"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>

        <label>
          <span>Description</span>
          <textarea
            rows={2}
            disabled={isSubmitting}
            placeholder="Optional details"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>

        <div className="ff-taskboard-form-grid">
          <label>
            <span>Status</span>
            <select disabled={isSubmitting} value={taskStatus} onChange={(event) => setTaskStatus(event.target.value as TaskStatus)}>
              {statusOptions.map((option) => (
                <option key={option} value={option}>{TASK_STATUS_LABELS[option]}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Priority</span>
            <select disabled={isSubmitting} value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)}>
              {priorityOptions.map((option) => (
                <option key={option} value={option}>{TASK_PRIORITY_LABELS[option]}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Assignee</span>
            <select disabled={isSubmitting} value={ownerId} onChange={(event) => setOwnerId(event.target.value)}>
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member.id} value={member.user_id}>
                  {member.full_name || member.username || member.email}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Sprint</span>
            <select disabled={isSubmitting} value={sprintId} onChange={(event) => setSprintId(event.target.value)}>
              <option value="">No sprint</option>
              {sprints.map((sprint) => (
                <option key={sprint.id} value={sprint.id}>{sprint.name}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Estimate</span>
            <input
              type="number"
              min={0}
              step={0.5}
              disabled={isSubmitting}
              placeholder="e.g. 3"
              value={estimate}
              onChange={(event) => setEstimate(event.target.value)}
            />
          </label>

          <label>
            <span>Due date</span>
            <input
              type="date"
              disabled={isSubmitting}
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </label>
        </div>

        <label>
          <span>Labels</span>
          <input
            disabled={isSubmitting}
            placeholder="frontend, urgent, bug"
            value={labelsText}
            onChange={(event) => setLabelsText(event.target.value)}
          />
          <small>Comma-separated.</small>
        </label>

        {error && <div className="ff-model-form-error" role="alert">{error}</div>}

        <div className="ff-model-dialog-actions">
          <button className="ff-button ff-button-secondary" disabled={isSubmitting} type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="ff-button ff-button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Creating...' : 'Create Task'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default TaskFormModal;
