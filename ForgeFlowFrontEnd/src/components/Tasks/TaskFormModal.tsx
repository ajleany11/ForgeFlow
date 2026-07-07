import { useState, type FormEvent } from 'react';
import axios from 'axios';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type CreateTaskPayload,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../../api/tasksApi';
import type { Sprint } from '../../api/sprintsApi';
import type { TimelineEvent } from '../../api/timelineApi';
import type { Milestone } from '../../api/milestonesApi';
import type { TeamMember } from '../../api/dashboardApi';

type TaskFormModalProps = {
  task?: Task | null;
  members: TeamMember[];
  sprints: Sprint[];
  timelineEvents: TimelineEvent[];
  milestones: Milestone[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateTaskPayload) => Promise<void>;
};

const statusOptions: TaskStatus[] = ['todo', 'in_progress', 'in_review', 'done'];
const priorityOptions: TaskPriority[] = ['high', 'medium', 'low'];

export function TaskFormModal({
  task = null,
  members,
  sprints,
  timelineEvents,
  milestones,
  isSubmitting,
  onClose,
  onSubmit,
}: TaskFormModalProps) {
  const isEditing = task !== null;
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [taskStatus, setTaskStatus] = useState<TaskStatus>(task?.status ?? 'todo');
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium');
  const [ownerId, setOwnerId] = useState(task?.owner ? String(task.owner) : '');
  const [sprintId, setSprintId] = useState(task?.sprint ? String(task.sprint) : '');
  const [timelineEventId, setTimelineEventId] = useState(task?.timeline_event ? String(task.timeline_event) : '');
  const [milestoneId, setMilestoneId] = useState(task?.milestone ? String(task.milestone) : '');
  const [estimate, setEstimate] = useState(task?.estimate ? String(task.estimate) : '');
  const [labelsText, setLabelsText] = useState(task?.labels.join(', ') ?? '');
  const [dueDate, setDueDate] = useState(task?.due_date ?? '');
  const [errors, setErrors] = useState<{ title?: string; form?: string }>({});

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrors({ title: 'Enter a task title.' });
      return;
    }
    setErrors({});
    try {
      await onSubmit({
        title: trimmedTitle,
        description: description.trim(),
        status: taskStatus,
        priority,
        owner: ownerId ? Number(ownerId) : null,
        sprint: sprintId ? Number(sprintId) : null,
        timeline_event: timelineEventId ? Number(timelineEventId) : null,
        milestone: milestoneId ? Number(milestoneId) : null,
        estimate: estimate ? Number(estimate) : null,
        labels: labelsText.split(',').map((l) => l.trim()).filter(Boolean),
        due_date: dueDate || null,
      });
    } catch (submitError) {
      const serverMessage = axios.isAxiosError(submitError)
        ? (submitError.response?.data as { detail?: string } | undefined)?.detail
        : undefined;
      setErrors({ form: serverMessage || `Unable to ${isEditing ? 'update' : 'create'} this task. Please try again.` });
    }
  };

  return (
    <div className="ff-model-dialog-layer" role="presentation">
      <button
        aria-label={`Close ${isEditing ? 'edit' : 'add'} task dialog`}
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
          <h2 id="add-task-title">{isEditing ? 'Edit Task' : 'Add Task'}</h2>
          <p>{isEditing ? "Update this task's details." : 'Create a task and place it on the board.'}</p>
        </div>

        <label>
          <span>Title</span>
          <input
            autoFocus
            aria-invalid={!!errors.title}
            aria-describedby={errors.title ? 'task-title-error' : undefined}
            disabled={isSubmitting}
            placeholder="Implement login form"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {errors.title && <small id="task-title-error">{errors.title}</small>}
        </label>

        <label>
          <span>Description</span>
          <textarea
            rows={2}
            disabled={isSubmitting}
            placeholder="Optional details"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        <div className="ff-taskboard-form-grid">
          <label>
            <span>Status</span>
            <select disabled={isSubmitting} value={taskStatus} onChange={(e) => setTaskStatus(e.target.value as TaskStatus)}>
              {statusOptions.map((opt) => (
                <option key={opt} value={opt}>{TASK_STATUS_LABELS[opt]}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Priority</span>
            <select disabled={isSubmitting} value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
              {priorityOptions.map((opt) => (
                <option key={opt} value={opt}>{TASK_PRIORITY_LABELS[opt]}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Assignee</span>
            <select disabled={isSubmitting} value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.user_id}>
                  {m.full_name || m.username || m.email}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Sprint</span>
            <select disabled={isSubmitting} value={sprintId} onChange={(e) => setSprintId(e.target.value)}>
              <option value="">No sprint</option>
              {sprints.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Timeline phase</span>
            <select disabled={isSubmitting} value={timelineEventId} onChange={(e) => setTimelineEventId(e.target.value)}>
              <option value="">No phase</option>
              {timelineEvents.map((te) => (
                <option key={te.id} value={te.id}>
                  {te.label} ({te.start_date} → {te.end_date})
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Milestone</span>
            <select disabled={isSubmitting} value={milestoneId} onChange={(e) => setMilestoneId(e.target.value)}>
              <option value="">No milestone</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>{m.title}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Estimate (hrs)</span>
            <input
              type="number"
              min={0}
              step={0.5}
              disabled={isSubmitting}
              placeholder="e.g. 3"
              value={estimate}
              onChange={(e) => setEstimate(e.target.value)}
            />
          </label>

          <label>
            <span>Due date</span>
            <input
              type="date"
              disabled={isSubmitting}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>
        </div>

        <label>
          <span>Labels</span>
          <input
            disabled={isSubmitting}
            placeholder="frontend, urgent, bug"
            value={labelsText}
            onChange={(e) => setLabelsText(e.target.value)}
          />
          <small>Comma-separated.</small>
        </label>

        {errors.form && <div className="ff-model-form-error" role="alert">{errors.form}</div>}

        <div className="ff-model-dialog-actions">
          <button className="ff-button ff-button-secondary" disabled={isSubmitting} type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="ff-button ff-button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting
              ? (isEditing ? 'Saving...' : 'Creating...')
              : (isEditing ? 'Save Changes' : 'Create Task')}
          </button>
        </div>
      </form>
    </div>
  );
}

export default TaskFormModal;
