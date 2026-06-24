// components/Team/ManageRolesModal.tsx
import { useState } from 'react';
import axios from 'axios';
import {
  removeProjectMember,
  updateProjectMemberRole,
  type ProjectMemberRole,
  type TeamMember,
} from '../../api/dashboardApi';

type ManageRolesModalProps = {
  projectId: number;
  members: TeamMember[];
  currentUserId?: number;
  onClose: () => void;
  onChanged: () => void;
};

const roleOptions: { value: ProjectMemberRole; label: string }[] = [
  { value: 'owner', label: 'Owner' },
  { value: 'developer', label: 'Developer' },
  { value: 'reviewer', label: 'Reviewer' },
];

function extractError(err: unknown, fallback: string): string {
  const serverMessage = axios.isAxiosError(err)
    ? (err.response?.data as { error?: string } | undefined)?.error
    : undefined;
  return serverMessage || fallback;
}

export function ManageRolesModal({ projectId, members, currentUserId, onClose, onChanged }: ManageRolesModalProps) {
  const [busyMemberId, setBusyMemberId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ownerCount = members.filter((m) => m.role === 'owner').length;

  const handleRoleChange = async (member: TeamMember, role: ProjectMemberRole) => {
    if (!member.id || role === member.role) return;
    setBusyMemberId(member.id);
    setError(null);
    try {
      await updateProjectMemberRole(projectId, member.id, role);
      onChanged();
    } catch (changeError) {
      console.error('Unable to update member role:', changeError);
      setError(extractError(changeError, 'Unable to update this member\'s role.'));
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleRemove = async (member: TeamMember) => {
    if (!member.id) return;
    setBusyMemberId(member.id);
    setError(null);
    try {
      await removeProjectMember(projectId, member.id);
      onChanged();
    } catch (removeError) {
      console.error('Unable to remove member:', removeError);
      setError(extractError(removeError, 'Unable to remove this member.'));
    } finally {
      setBusyMemberId(null);
    }
  };

  return (
    <div className="ff-model-dialog-layer" role="presentation">
      <button
        aria-label="Close manage roles dialog"
        className="ff-model-dialog-backdrop"
        type="button"
        onClick={onClose}
      />
      <section
        aria-labelledby="manage-roles-title"
        className="ff-model-dialog ff-manage-roles-dialog"
        role="dialog"
      >
        <div>
          <span className="ff-model-dialog-kicker">Team</span>
          <h2 id="manage-roles-title">Manage Roles</h2>
          <p>Change a member's role or remove them from this project. Every project needs at least one owner.</p>
        </div>

        {error && <div className="ff-model-form-error" role="alert">{error}</div>}

        <div className="ff-manage-roles-list">
          {members.map((member) => {
            const isLastOwner = member.role === 'owner' && ownerCount <= 1;
            const isBusy = busyMemberId === member.id;
            const displayName = member.full_name || member.username || member.email || 'Unknown member';
            return (
              <div className="ff-manage-roles-row" key={member.id ?? `${member.username}-${member.email}`}>
                <span className="ff-workspace-avatar" style={{ background: member.color }}>{member.initials}</span>
                <div className="ff-manage-roles-info">
                  <strong>{displayName}{member.user_id === currentUserId ? ' (you)' : ''}</strong>
                  <span>{member.email || member.username}</span>
                </div>
                <select
                  disabled={isBusy || isLastOwner}
                  title={isLastOwner ? 'Cannot change the role of the only owner' : undefined}
                  value={member.role || 'developer'}
                  onChange={(event) => void handleRoleChange(member, event.target.value as ProjectMemberRole)}
                >
                  {roleOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                <button
                  className="ff-button ff-button-danger"
                  disabled={isBusy || isLastOwner}
                  title={isLastOwner ? 'Cannot remove the only owner' : undefined}
                  type="button"
                  onClick={() => void handleRemove(member)}
                >
                  Remove
                </button>
              </div>
            );
          })}
        </div>

        <div className="ff-model-dialog-actions">
          <button className="ff-button ff-button-secondary" type="button" onClick={onClose}>Close</button>
        </div>
      </section>
    </div>
  );
}

export default ManageRolesModal;
