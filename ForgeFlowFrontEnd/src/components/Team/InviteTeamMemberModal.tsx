// components/Team/InviteTeamMemberModal.tsx
import { useState, type FormEvent } from 'react';
import axios from 'axios';
import { inviteProjectMember, type ProjectMemberRole } from '../../api/dashboardApi';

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
  const [errors, setErrors] = useState<{ identifier?: string; form?: string }>({});
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = identifier.trim();
    if (!trimmed) {
      setErrors({ identifier: 'Enter a username or email address.' });
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      const { invitation } = await inviteProjectMember(projectId, { identifier: trimmed, role });
      setSentMessage(`Invitation sent to ${invitation.invited_username}. They'll need to accept it before joining.`);
      onInvited();
    } catch (submitError) {
      const serverMessage = axios.isAxiosError(submitError)
        ? (submitError.response?.data as { detail?: string } | undefined)?.detail
        : undefined;
      setErrors({ identifier: serverMessage || 'Unable to send this invitation. Check the username or email and try again.' });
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
      {sentMessage ? (
        <section aria-labelledby="invite-sent-title" className="ff-model-dialog" role="dialog">
          <div>
            <span className="ff-model-dialog-kicker">Team</span>
            <h2 id="invite-sent-title">Invitation Sent</h2>
            <p>{sentMessage}</p>
          </div>
          <div className="ff-model-dialog-actions">
            <button className="ff-button ff-button-primary" type="button" onClick={onClose}>Done</button>
          </div>
        </section>
      ) : (
        <form
          aria-labelledby="invite-member-title"
          className="ff-model-dialog"
          role="dialog"
          onSubmit={handleSubmit}
        >
          <div>
            <span className="ff-model-dialog-kicker">Team</span>
            <h2 id="invite-member-title">Invite Team Member</h2>
            <p>Send an invite to an existing ForgeFlow user by username or email. They join the project once they accept.</p>
          </div>

          <label>
            <span>Username or email</span>
            <input
              autoFocus
              aria-invalid={!!errors.identifier}
              aria-describedby={errors.identifier ? 'invite-identifier-error' : undefined}
              disabled={isSubmitting}
              placeholder="jane@company.com"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
            />
            {errors.identifier && <small id="invite-identifier-error">{errors.identifier}</small>}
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

          {errors.form && <div className="ff-model-form-error" role="alert">{errors.form}</div>}

          <div className="ff-model-dialog-actions">
            <button className="ff-button ff-button-secondary" disabled={isSubmitting} type="button" onClick={onClose}>
              Cancel
            </button>
            <button className="ff-button ff-button-primary" disabled={isSubmitting} type="submit">
              {isSubmitting ? 'Sending...' : 'Send Invite'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default InviteTeamMemberModal;
