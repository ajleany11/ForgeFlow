// components/Milestones/MilestoneFormModal.tsx
import { useState, type FormEvent } from 'react';
import axios from 'axios';
import type { CreateMilestonePayload, Milestone } from '../../api/milestonesApi';

type MilestoneFormModalProps = {
  /** When provided, the form edits this milestone instead of creating a new one. */
  milestone?: Milestone | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateMilestonePayload) => Promise<void>;
};

const toneOptions = [
  { value: '#45b965', label: 'Green' },
  { value: '#3678dc', label: 'Blue' },
  { value: '#f7b538', label: 'Yellow' },
  { value: '#ef476f', label: 'Red' },
  { value: '#6a45d8', label: 'Purple' },
];

export function MilestoneFormModal({ milestone = null, isSubmitting, onClose, onSubmit }: MilestoneFormModalProps) {
  const isEditing = milestone !== null;
  const [title, setTitle] = useState(milestone?.title || '');
  const [date, setDate] = useState(milestone?.date || '');
  const [percent, setPercent] = useState(milestone?.percent ?? 0);
  const [tone, setTone] = useState(milestone?.tone || '#6a45d8');
  const [completed, setCompleted] = useState(milestone?.completed ?? false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || !date) {
      setError('Enter a title and a date.');
      return;
    }

    setError(null);

    try {
      await onSubmit({
        title: trimmedTitle,
        date,
        percent: Math.min(100, Math.max(0, Number(percent) || 0)),
        tone,
        completed,
      });
    } catch (submitError) {
      const serverMessage = axios.isAxiosError(submitError)
        ? (submitError.response?.data as Record<string, unknown> | undefined)
        : undefined;
      const flatMessage = serverMessage ? Object.values(serverMessage).flat().join(' ') : undefined;
      setError(flatMessage || `Unable to ${isEditing ? 'update' : 'create'} this milestone. Please try again.`);
    }
  };

  return (
    <div className="ff-model-dialog-layer" role="presentation">
      <button
        aria-label={`Close ${isEditing ? 'edit' : 'add'} milestone dialog`}
        className="ff-model-dialog-backdrop"
        disabled={isSubmitting}
        type="button"
        onClick={onClose}
      />
      <form aria-labelledby="milestone-dialog-title" className="ff-model-dialog" role="dialog" onSubmit={handleSubmit}>
        <div>
          <span className="ff-model-dialog-kicker">Milestone</span>
          <h2 id="milestone-dialog-title">{isEditing ? 'Edit Milestone' : 'Add Milestone'}</h2>
          <p>{isEditing ? "Update this milestone's details." : 'Create a checkpoint with a target date.'}</p>
        </div>

        <label>
          <span>Title</span>
          <input
            autoFocus
            disabled={isSubmitting}
            placeholder="Beta launch"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>

        <label>
          <span>Date</span>
          <input
            type="date"
            disabled={isSubmitting}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>

        <label>
          <span>Completion</span>
          <input
            type="number"
            min={0}
            max={100}
            disabled={isSubmitting}
            value={percent}
            onChange={(event) => setPercent(Number(event.target.value))}
          />
        </label>

        <label>
          <span>Color</span>
          <select disabled={isSubmitting} value={tone} onChange={(event) => setTone(event.target.value)}>
            {toneOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>

        <label className="ff-milestonespage-checkbox-row">
          <input
            type="checkbox"
            disabled={isSubmitting}
            checked={completed}
            onChange={(event) => setCompleted(event.target.checked)}
          />
          <span>Mark as completed</span>
        </label>

        {error && <div className="ff-model-form-error" role="alert">{error}</div>}

        <div className="ff-model-dialog-actions">
          <button className="ff-button ff-button-secondary" disabled={isSubmitting} type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="ff-button ff-button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting
              ? (isEditing ? 'Saving...' : 'Creating...')
              : (isEditing ? 'Save Changes' : 'Create Milestone')}
          </button>
        </div>
      </form>
    </div>
  );
}

export default MilestoneFormModal;
