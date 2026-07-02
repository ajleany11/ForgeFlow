// components/Timeline/TimelineFormModal.tsx
import { useState, type FormEvent } from 'react';
import axios from 'axios';
import type { CreateTimelineEventPayload, TimelineEvent } from '../../api/timelineApi';

type TimelineFormModalProps = {
  /** When provided, the form edits this phase instead of creating a new one. */
  event?: TimelineEvent | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateTimelineEventPayload) => Promise<void>;
};

const colorOptions = [
  { value: '#45b965', label: 'Green' },
  { value: '#3678dc', label: 'Blue' },
  { value: '#f7b538', label: 'Yellow' },
  { value: '#ef476f', label: 'Red' },
  { value: '#6a45d8', label: 'Purple' },
];

export function TimelineFormModal({ event = null, isSubmitting, onClose, onSubmit }: TimelineFormModalProps) {
  const isEditing = event !== null;
  const [label, setLabel] = useState(event?.label || '');
  const [start, setStart] = useState(event?.start ?? 0);
  const [width, setWidth] = useState(event?.width ?? 10);
  const [color, setColor] = useState(event?.color || '#55b95e');
  const [errors, setErrors] = useState<{ label?: string; form?: string }>({});

  const handleSubmit = async (formEvent: FormEvent) => {
    formEvent.preventDefault();
    const trimmedLabel = label.trim();
    if (!trimmedLabel) {
      setErrors({ label: 'Enter a phase label.' });
      return;
    }

    setErrors({});

    try {
      await onSubmit({
        label: trimmedLabel,
        start: Math.min(100, Math.max(0, Number(start) || 0)),
        width: Math.min(100, Math.max(1, Number(width) || 1)),
        color,
      });
    } catch (submitError) {
      const serverMessage = axios.isAxiosError(submitError)
        ? (submitError.response?.data as Record<string, unknown> | undefined)
        : undefined;
      const flatMessage = serverMessage ? Object.values(serverMessage).flat().join(' ') : undefined;
      setErrors({ form: flatMessage || `Unable to ${isEditing ? 'update' : 'create'} this phase. Please try again.` });
    }
  };

  return (
    <div className="ff-model-dialog-layer" role="presentation">
      <button
        aria-label={`Close ${isEditing ? 'edit' : 'add'} timeline phase dialog`}
        className="ff-model-dialog-backdrop"
        disabled={isSubmitting}
        type="button"
        onClick={onClose}
      />
      <form aria-labelledby="timeline-dialog-title" className="ff-model-dialog" role="dialog" onSubmit={handleSubmit}>
        <div>
          <span className="ff-model-dialog-kicker">Timeline</span>
          <h2 id="timeline-dialog-title">{isEditing ? 'Edit Phase' : 'Add Phase'}</h2>
          <p>
            {isEditing
              ? "Update this phase's position on the timeline."
              : 'Add a phase bar positioned across the project timeline.'}
          </p>
        </div>

        <label>
          <span>Label</span>
          <input
            autoFocus
            aria-invalid={!!errors.label}
            aria-describedby={errors.label ? 'timeline-label-error' : undefined}
            disabled={isSubmitting}
            placeholder="Design phase"
            value={label}
            onChange={(formEvent) => setLabel(formEvent.target.value)}
          />
          {errors.label && <small id="timeline-label-error">{errors.label}</small>}
        </label>

        <label>
          <span>Start (% of timeline)</span>
          <input
            type="number"
            min={0}
            max={100}
            disabled={isSubmitting}
            value={start}
            onChange={(formEvent) => setStart(Number(formEvent.target.value))}
          />
        </label>

        <label>
          <span>Width (% of timeline)</span>
          <input
            type="number"
            min={1}
            max={100}
            disabled={isSubmitting}
            value={width}
            onChange={(formEvent) => setWidth(Number(formEvent.target.value))}
          />
        </label>

        <label>
          <span>Color</span>
          <select disabled={isSubmitting} value={color} onChange={(formEvent) => setColor(formEvent.target.value)}>
            {colorOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>

        {errors.form && <div className="ff-model-form-error" role="alert">{errors.form}</div>}

        <div className="ff-model-dialog-actions">
          <button className="ff-button ff-button-secondary" disabled={isSubmitting} type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="ff-button ff-button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting
              ? (isEditing ? 'Saving...' : 'Creating...')
              : (isEditing ? 'Save Changes' : 'Add Phase')}
          </button>
        </div>
      </form>
    </div>
  );
}

export default TimelineFormModal;
