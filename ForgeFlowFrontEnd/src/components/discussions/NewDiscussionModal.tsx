import { useState, type FormEvent } from 'react';
import axios from 'axios';
import type {
  CreateDiscussionPayload,
  DiscussionTargetType,
} from '../../api/discussionsApi';

type NewDiscussionModalProps = {
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateDiscussionPayload) => Promise<void>;
};

const targetOptions: Array<{ value: DiscussionTargetType; label: string }> = [
  { value: 'project', label: 'Project' },
  { value: 'task', label: 'Task' },
  { value: 'model', label: 'Model' },
  { value: 'page', label: 'Page' },
  { value: 'workflow', label: 'Workflow' },
  { value: 'endpoint', label: 'Endpoint' },
];

function getSubmitError(error: unknown): string {
  if (!axios.isAxiosError(error)) return 'Unable to create this discussion. Please try again.';
  const data = error.response?.data as Record<string, string[] | string> | undefined;
  if (!data) return 'Unable to create this discussion. Please try again.';
  const firstValue = Object.values(data)[0];
  return Array.isArray(firstValue) ? firstValue[0] : firstValue;
}

export function NewDiscussionModal({
  isSubmitting,
  onClose,
  onSubmit,
}: NewDiscussionModalProps) {
  const [title, setTitle] = useState('');
  const [targetType, setTargetType] = useState<DiscussionTargetType>('project');
  const [targetObjectId, setTargetObjectId] = useState('');
  const [targetLabel, setTargetLabel] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    if (!trimmedTitle || !trimmedBody) {
      setError('Enter a title and first message.');
      return;
    }

    setError(null);
    try {
      await onSubmit({
        title: trimmedTitle,
        target_type: targetType,
        target_object_id: targetObjectId.trim() || null,
        target_label: targetLabel.trim(),
        body: trimmedBody,
      });
    } catch (submitError) {
      setError(getSubmitError(submitError));
    }
  };

  return (
    <div className="ff-model-dialog-layer" role="presentation">
      <button
        aria-label="Close new discussion dialog"
        className="ff-model-dialog-backdrop"
        disabled={isSubmitting}
        type="button"
        onClick={onClose}
      />
      <form
        aria-labelledby="new-discussion-title"
        className="ff-model-dialog ff-discussion-dialog"
        role="dialog"
        onSubmit={handleSubmit}
      >
        <div>
          <span className="ff-model-dialog-kicker">Conversation</span>
          <h2 id="new-discussion-title">New Discussion</h2>
          <p>Start a project conversation or tie it to a ForgeFlow artifact.</p>
        </div>

        <label>
          <span>Title</span>
          <input
            autoFocus
            disabled={isSubmitting}
            placeholder="Review customer approval workflow"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>

        <div className="ff-discussion-form-grid">
          <label>
            <span>Target type</span>
            <select
              disabled={isSubmitting}
              value={targetType}
              onChange={(event) => setTargetType(event.target.value as DiscussionTargetType)}
            >
              {targetOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Target ID (optional)</span>
            <input
              disabled={isSubmitting}
              placeholder="e.g. 12 or customer-detail"
              value={targetObjectId}
              onChange={(event) => setTargetObjectId(event.target.value)}
            />
          </label>
        </div>

        <label>
          <span>Target label (optional)</span>
          <input
            disabled={isSubmitting}
            placeholder="Customer approval workflow"
            value={targetLabel}
            onChange={(event) => setTargetLabel(event.target.value)}
          />
        </label>

        <label>
          <span>First message</span>
          <textarea
            disabled={isSubmitting}
            placeholder="Describe the question, decision, or feedback."
            rows={5}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </label>

        {error ? <div className="ff-model-form-error" role="alert">{error}</div> : null}

        <div className="ff-model-dialog-actions">
          <button
            className="ff-button ff-button-secondary"
            disabled={isSubmitting}
            type="button"
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="ff-button ff-button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Creating...' : 'Create Discussion'}
          </button>
        </div>
      </form>
    </div>
  );
}
