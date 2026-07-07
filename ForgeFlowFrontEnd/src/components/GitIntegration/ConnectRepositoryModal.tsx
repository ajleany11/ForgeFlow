// components/GitIntegration/ConnectRepositoryModal.tsx
import { useState, type FormEvent } from 'react';
import axios from 'axios';
import {
  PROVIDER_LABELS,
  PROVIDER_OPTIONS,
  type GitIntegration,
  type GitProvider,
  type UpdateRepositoryPayload,
} from '../../api/gitIntegrationApi';

type ConnectRepositoryModalProps = {
  /** When provided, the form edits this connection instead of creating a new one. */
  integration?: GitIntegration | null;
  isSubmitting: boolean;
  onClose: () => void;
  /**
   * Emits only the form fields — never 'project'. The caller (GitIntegrationPage)
   * owns injecting the project id on create, since this modal has no access to
   * it when there's no existing integration to read it from.
   */
  onSubmit: (payload: UpdateRepositoryPayload) => Promise<void>;
};

export function ConnectRepositoryModal({ integration = null, isSubmitting, onClose, onSubmit }: ConnectRepositoryModalProps) {
  const isEditing = integration !== null;
  const [provider, setProvider] = useState<GitProvider>(integration?.provider ?? 'github');
  const [repositoryUrl, setRepositoryUrl] = useState(integration?.repository_url ?? '');
  const [defaultBranch, setDefaultBranch] = useState(integration?.default_branch ?? 'main');
  const [accessToken, setAccessToken] = useState('');
  const [errors, setErrors] = useState<{ repositoryUrl?: string; form?: string }>({});

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedUrl = repositoryUrl.trim();
    if (!trimmedUrl) {
      setErrors({ repositoryUrl: 'Enter a repository URL.' });
      return;
    }

    setErrors({});

    try {
      const payload: UpdateRepositoryPayload = {
        provider,
        repository_url: trimmedUrl,
        default_branch: defaultBranch.trim() || 'main',
        ...(accessToken.trim() ? { access_token: accessToken.trim() } : {}),
      };
      await onSubmit(payload);
    } catch (submitError) {
      const serverMessage = axios.isAxiosError(submitError)
        ? (submitError.response?.data as Record<string, unknown> | undefined)
        : undefined;
      const flatMessage = serverMessage ? Object.values(serverMessage).flat().join(' ') : undefined;
      setErrors({ form: flatMessage || `Unable to ${isEditing ? 'update' : 'connect'} this repository. Please try again.` });
    }
  };

  return (
    <div className="ff-model-dialog-layer" role="presentation">
      <button
        aria-label={`Close ${isEditing ? 'edit' : 'connect'} repository dialog`}
        className="ff-model-dialog-backdrop"
        disabled={isSubmitting}
        type="button"
        onClick={onClose}
      />
      <form aria-labelledby="git-dialog-title" className="ff-model-dialog" role="dialog" onSubmit={handleSubmit}>
        <div>
          <span className="ff-model-dialog-kicker">Git Integration</span>
          <h2 id="git-dialog-title">{isEditing ? 'Edit Connection' : 'Connect Repository'}</h2>
          <p>
            {isEditing
              ? 'Update this project\'s repository connection settings.'
              : 'Connect this project to a Git repository to track its commits.'}
          </p>
        </div>

        <label>
          <span>Provider</span>
          <select disabled={isSubmitting} value={provider} onChange={(event) => setProvider(event.target.value as GitProvider)}>
            {PROVIDER_OPTIONS.map((option) => (
              <option key={option} value={option}>{PROVIDER_LABELS[option]}</option>
            ))}
          </select>
        </label>

        <label>
          <span>Repository URL</span>
          <input
            autoFocus
            aria-invalid={!!errors.repositoryUrl}
            aria-describedby={errors.repositoryUrl ? 'repo-url-error' : undefined}
            disabled={isSubmitting}
            placeholder="https://github.com/owner/repo"
            value={repositoryUrl}
            onChange={(event) => setRepositoryUrl(event.target.value)}
          />
          {errors.repositoryUrl && <small id="repo-url-error">{errors.repositoryUrl}</small>}
        </label>

        <label>
          <span>Default Branch</span>
          <input
            disabled={isSubmitting}
            placeholder="main"
            value={defaultBranch}
            onChange={(event) => setDefaultBranch(event.target.value)}
          />
        </label>

        <label>
          <span>Access Token {isEditing ? '(leave blank to keep current)' : '(optional, for private repos)'}</span>
          <input
            type="password"
            disabled={isSubmitting}
            placeholder={isEditing && integration?.has_access_token ? '••••••••' : ''}
            value={accessToken}
            onChange={(event) => setAccessToken(event.target.value)}
          />
        </label>

        {provider !== 'github' && (
          <p className="ff-model-form-note">
            Live sync (commits, stars, issues) is currently only supported for GitHub repositories. Other providers can still be connected for reference.
          </p>
        )}

        {errors.form && <div className="ff-model-form-error" role="alert">{errors.form}</div>}

        <div className="ff-model-dialog-actions">
          <button className="ff-button ff-button-secondary" disabled={isSubmitting} type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="ff-button ff-button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting
              ? (isEditing ? 'Saving...' : 'Connecting...')
              : (isEditing ? 'Save Changes' : 'Connect')}
          </button>
        </div>
      </form>
    </div>
  );
}

export default ConnectRepositoryModal;
