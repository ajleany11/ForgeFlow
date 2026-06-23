// components/Team/InviteTeamMemberModal.tsx
import { useState, type FormEvent } from 'react';
import axios from 'axios';
import { addProjectMember, type ProjectMemberRole } from '../../api/dashboardApi';

type InviteTeamMemberModalProps = {
  projectId: number;
  onClose: () => void;
  onInvited: () => void;
};

const roleOptions: { value: ProjectMemberRole; label: string }[] = [
  { value: 'developer', label: 'Developer' },
  { value: 'reviewer', label: 'Reviewer' },
  { value: 'owner', label: 'Owner' },
];

export function InviteTeamMemberModal({ projectId, onClose, onInvited }: InviteTeamMemberModalProps) {
  const [identifier, setIdentifier] = useState('');
  const [role, setRole] = useState<ProjectMemberRole>('developer');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = identifier.trim();
    if (!trimmed) {
      setError('Enter a username or email address.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await addProjectMember(projectId, { identifier: trimmed, role });
      onInvited();
      onClose();
    } catch (submitError) {
      console.error('Unable to add team member:', submitError);
      const serverMessage = axios.isAxiosError(submitError)
        ? (submitError.response?.data as { error?: string } | undefined)?.error
        : undefined;
      setError(serverMessage || 'Unable to add this team member. Check the username/email and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="ff-model-dialog-layer" role="presentation">
      <button
        aria-label="Close invite team member dialog"
        className="ff-model-dialog-backdrop"
        disabled={isSubmitting}
        type="button"
        onClick={onClose}
      />
      <form
        aria-labelledby="invite-member-title"
        className="ff-model-dialog"
        role="dialog"
        onSubmit={handleSubmit}
      >
        <div>
          <span className="ff-model-dialog-kicker">Team</span>
          <h2 id="invite-member-title">Invite Team Member</h2>
          <p>Add an existing ForgeFlow user to this project by their username or email.</p>
        </div>

        <label>
          <span>Username or email</span>
          <input
            autoFocus
            disabled={isSubmitting}
            placeholder="jane@company.com"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
          />
        </label>

        <label>
          <span>Role</span>
          <select
            disabled={isSubmitting}
            value={role}
            onChange={(event) => setRole(event.target.value as ProjectMemberRole)}
          >
            {roleOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </label>

        {error && <div className="ff-model-form-error" role="alert">{error}</div>}

        <div className="ff-model-dialog-actions">
          <button className="ff-button ff-button-secondary" disabled={isSubmitting} type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="ff-button ff-button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Adding...' : 'Add Member'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default InviteTeamMemberModal;
