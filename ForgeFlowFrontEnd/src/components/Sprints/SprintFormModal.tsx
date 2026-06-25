import { useState, type FormEvent } from 'react';
import axios from 'axios';
import type { CreateSprintPayload, Sprint } from '../../api/sprintsApi';

type SprintFormModalProps = {
  sprint?: Sprint | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateSprintPayload) => Promise<void>;
};

export function SprintFormModal({ sprint = null, isSubmitting, onClose, onSubmit }: SprintFormModalProps) {
  const isEditing = sprint !== null;
  const [name, setName] = useState(sprint?.name || '');
  const [startDate, setStartDate] = useState(sprint?.start_date || '');
  const [endDate, setEndDate] = useState(sprint?.end_date || '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !startDate || !endDate) {
      setError('Enter a sprint name, start date, and end date.');
      return;
    }
    if (endDate < startDate) {
      setError('End date must be on or after the start date.');
      return;
    }

    setError(null);

    try {
      await onSubmit({
        name: trimmedName,
        start_date: startDate,
        end_date: endDate,
        progress: sprint?.progress ?? 0,
      });
    } catch (submitError) {
      const serverMessage = axios.isAxiosError(submitError)
        ? (submitError.response?.data as Record<string, unknown> | undefined)
        : undefined;
      const flatMessage = serverMessage ? Object.values(serverMessage).flat().join(' ') : undefined;
      setError(flatMessage || `Unable to ${isEditing ? 'update' : 'create'} this sprint. Please try again.`);
    }
  };

  return (
    <div className="ff-model-dialog-layer" role="presentation">
      <button
        aria-label={`Close ${isEditing ? 'edit' : 'new'} sprint dialog`}
        className="ff-model-dialog-backdrop"
        disabled={isSubmitting}
        type="button"
        onClick={onClose}
      />
      <form aria-labelledby="sprint-dialog-title" className="ff-model-dialog" role="dialog" onSubmit={handleSubmit}>
        <div>
          <span className="ff-model-dialog-kicker">Sprint</span>
          <h2 id="sprint-dialog-title">{isEditing ? 'Edit Sprint' : 'New Sprint'}</h2>
          <p>{isEditing ? "Update this sprint's dates." : 'Create a time box for project tasks.'}</p>
        </div>

        <label>
          <span>Name</span>
          <input
            autoFocus
            disabled={isSubmitting}
            placeholder="Sprint 4"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>

        <div className="ff-sprintspage-form-grid">
          <label>
            <span>Start date</span>
            <input
              type="date"
              disabled={isSubmitting}
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </label>
          <label>
            <span>End date</span>
            <input
              type="date"
              disabled={isSubmitting}
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </label>
        </div>

        {error && <div className="ff-model-form-error" role="alert">{error}</div>}

        <div className="ff-model-dialog-actions">
          <button className="ff-button ff-button-secondary" disabled={isSubmitting} type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="ff-button ff-button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting
              ? (isEditing ? 'Saving...' : 'Creating...')
              : (isEditing ? 'Save Changes' : 'Create Sprint')}
          </button>
        </div>
      </form>
    </div>
  );
}

export default SprintFormModal;
