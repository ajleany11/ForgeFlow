import { useState, type FormEvent } from 'react';
import axios from 'axios';
import type { CreateTimelineEventPayload, TimelineEvent } from '../../api/timelineApi';

type TimelineFormModalProps = {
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
  { value: '#24b8bf', label: 'Teal' },
];

const today = new Date().toISOString().slice(0, 10);

export function TimelineFormModal({ event = null, isSubmitting, onClose, onSubmit }: TimelineFormModalProps) {
  const isEditing = event !== null;
  const [label, setLabel] = useState(event?.label ?? '');
  const [startDate, setStartDate] = useState(event?.start_date ?? today);
  const [endDate, setEndDate] = useState(event?.end_date ?? today);
  const [color, setColor] = useState(event?.color ?? '#45b965');
  const [errors, setErrors] = useState<{ label?: string; dates?: string; form?: string }>({});

  const handleSubmit = async (formEvent: FormEvent) => {
    formEvent.preventDefault();
    const trimmedLabel = label.trim();
    const nextErrors: typeof errors = {};

    if (!trimmedLabel) nextErrors.label = 'Enter a phase label.';
    if (!startDate || !endDate) nextErrors.dates = 'Both dates are required.';
    else if (endDate <= startDate) nextErrors.dates = 'End date must be after start date.';

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    try {
      await onSubmit({ label: trimmedLabel, start_date: startDate, end_date: endDate, color });
    } catch (submitError) {
      const serverData = axios.isAxiosError(submitError)
        ? (submitError.response?.data as Record<string, unknown> | undefined)
        : undefined;
      const flat = serverData ? Object.values(serverData).flat().join(' ') : undefined;
      setErrors({ form: flat || `Unable to ${isEditing ? 'update' : 'create'} this phase. Please try again.` });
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
          <p>{isEditing ? 'Update this phase.' : 'Define a new phase with a start and end date.'}</p>
        </div>

        <label>
          <span>Label</span>
          <input
            autoFocus
            aria-invalid={!!errors.label}
            aria-describedby={errors.label ? 'tl-label-err' : undefined}
            disabled={isSubmitting}
            placeholder="Design phase"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          {errors.label && <small id="tl-label-err">{errors.label}</small>}
        </label>

        <div className="ff-model-dialog-row">
          <label>
            <span>Start date</span>
            <input
              type="date"
              disabled={isSubmitting}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label>
            <span>End date</span>
            <input
              type="date"
              disabled={isSubmitting}
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
        </div>
        {errors.dates && <small style={{ color: 'var(--ff-danger, #ef476f)' }}>{errors.dates}</small>}

        <label>
          <span>Color</span>
          <select disabled={isSubmitting} value={color} onChange={(e) => setColor(e.target.value)}>
            {colorOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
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
