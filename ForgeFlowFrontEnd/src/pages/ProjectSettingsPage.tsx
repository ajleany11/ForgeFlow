import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import axios from 'axios';
import {
  getProjectMembers,
  removeProjectMember,
  updateProjectMemberRole,
  type ProjectMemberRole,
  type ProjectSummary,
  type TeamMember,
} from '../api/dashboardApi';
import {
  deleteProject,
  getProjectSettings,
  updateProjectSettings,
  type ProjectEnvironmentKey,
  type ProjectSettings,
  type UpdateProjectSettingsPayload,
} from '../api/projectSettingsApi';
import { InviteTeamMemberModal } from '../components/Team/InviteTeamMemberModal';
import {
  getProjectSettingsTab,
  projectSettingsTabs,
  updateProjectSettingsUrl,
  type ProjectSettingsTab,
} from './projectSettingsNavigation';

type ProjectSettingsPageProps = {
  project: ProjectSummary | null;
  currentUserId?: number;
  currentUserRole?: ProjectMemberRole;
  isReviewer?: boolean;
  onProjectSaved: () => void | Promise<void>;
  onProjectDeleted: () => void | Promise<void>;
};

type SettingsField = Exclude<keyof UpdateProjectSettingsPayload, 'environments'>;
type FieldErrors = Partial<Record<SettingsField, string>>;
type EnvironmentFieldErrors = Partial<Record<`${ProjectEnvironmentKey}.${'url' | 'description'}`, string>>;

const tabCopy: Record<ProjectSettingsTab, { label: string; description: string }> = {
  general: { label: 'General', description: 'Project identity and delivery timeline.' },
  stack: { label: 'Stack', description: 'Application framework and data targets.' },
  environments: { label: 'Environments', description: 'URLs and notes for each delivery stage.' },
  permissions: { label: 'Permissions', description: 'Project members and role-based access.' },
};

const environmentCopy: Record<ProjectEnvironmentKey, { label: string; description: string }> = {
  development: { label: 'Development', description: 'Local or shared development workspace.' },
  staging: { label: 'Staging', description: 'Pre-production validation and review.' },
  production: { label: 'Production', description: 'Live application environment.' },
};

const roleOptions: { value: ProjectMemberRole; label: string }[] = [
  { value: 'owner', label: 'Owner' },
  { value: 'developer', label: 'Developer' },
  { value: 'reviewer', label: 'Reviewer' },
];

const requiredFields = [
  'name',
  'backend_target',
  'django_version',
  'frontend_framework',
  'api_style',
  'database_target',
] as const;

const requiredLabels: Record<(typeof requiredFields)[number], string> = {
  name: 'Project name',
  backend_target: 'Backend target',
  django_version: 'Django version',
  frontend_framework: 'Frontend framework',
  api_style: 'API style',
  database_target: 'Database target',
};

function toForm(settings: ProjectSettings): UpdateProjectSettingsPayload {
  return {
    name: settings.name,
    description: settings.description,
    backend_target: settings.backend_target,
    django_version: settings.django_version,
    frontend_framework: settings.frontend_framework,
    api_style: settings.api_style,
    database_target: settings.database_target,
    start_date: settings.start_date,
    target_end_date: settings.target_end_date,
    environments: settings.environments,
  };
}

function isValidEnvironmentUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateForm(form: UpdateProjectSettingsPayload): {
  fields: FieldErrors;
  environments: EnvironmentFieldErrors;
} {
  const fields: FieldErrors = {};
  const environments: EnvironmentFieldErrors = {};
  requiredFields.forEach((field) => {
    const value = form[field];
    if (typeof value !== 'string' || !value.trim()) {
      fields[field] = `${requiredLabels[field]} is required.`;
    }
  });
  if (form.start_date && form.target_end_date && form.target_end_date < form.start_date) {
    fields.target_end_date = 'Target end date must be on or after the start date.';
  }
  (Object.keys(environmentCopy) as ProjectEnvironmentKey[]).forEach((key) => {
    if (!isValidEnvironmentUrl(form.environments[key].url)) {
      environments[`${key}.url`] = 'Enter a valid HTTP or HTTPS URL.';
    }
  });
  return { fields, environments };
}

function parseApiError(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) return fallback;
  const data = error.response?.data as { detail?: string; error?: string; non_field_errors?: string[] } | undefined;
  return data?.detail || data?.error || data?.non_field_errors?.join(' ') || fallback;
}

function parseSettingsApiErrors(error: unknown): {
  fields: FieldErrors;
  environments: EnvironmentFieldErrors;
  message: string;
} {
  if (!axios.isAxiosError(error) || !error.response?.data) {
    return { fields: {}, environments: {}, message: 'Unable to save project settings. Please try again.' };
  }
  const data = error.response.data as Record<string, unknown>;
  const fields: FieldErrors = {};
  const environments: EnvironmentFieldErrors = {};
  Object.entries(data).forEach(([key, value]) => {
    if (key in requiredLabels || ['description', 'start_date', 'target_end_date'].includes(key)) {
      fields[key as SettingsField] = Array.isArray(value) ? value.join(' ') : String(value);
    }
  });
  const environmentData = data.environments as Record<string, Record<string, string[]>> | undefined;
  (Object.keys(environmentCopy) as ProjectEnvironmentKey[]).forEach((key) => {
    const urlErrors = environmentData?.[key]?.url;
    if (urlErrors) environments[`${key}.url`] = urlErrors.join(' ');
  });
  return {
    fields,
    environments,
    message: parseApiError(error, 'Unable to save project settings. Review the highlighted fields and try again.'),
  };
}

export function ProjectSettingsPage({
  project,
  currentUserId,
  currentUserRole,
  isReviewer = false,
  onProjectSaved,
  onProjectDeleted,
}: ProjectSettingsPageProps) {
  const projectId = project?.id;
  const [activeTab, setActiveTab] = useState<ProjectSettingsTab>(() => getProjectSettingsTab());
  const [snapshot, setSnapshot] = useState<ProjectSettings | null>(null);
  const [form, setForm] = useState<UpdateProjectSettingsPayload | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [environmentErrors, setEnvironmentErrors] = useState<EnvironmentFieldErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [isMembersLoading, setIsMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [busyMemberId, setBusyMemberId] = useState<number | null>(null);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteNameInput, setDeleteNameInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isOwner = currentUserRole === 'owner';
  const isDirty = useMemo(() => (
    Boolean(form && snapshot && JSON.stringify(form) !== JSON.stringify(toForm(snapshot)))
  ), [form, snapshot]);
  const ownerCount = useMemo(() => members.filter((member) => member.role === 'owner').length, [members]);

  const loadSettings = useCallback(async () => {
    if (!projectId) {
      setSnapshot(null);
      setForm(null);
      return;
    }
    setIsLoading(true);
    setError(null);
    setNotice(null);
    try {
      const next = await getProjectSettings(projectId);
      setSnapshot(next);
      setForm(toForm(next));
      setFieldErrors({});
      setEnvironmentErrors({});
    } catch {
      setError('Unable to load project settings from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  const loadMembers = useCallback(async () => {
    if (!projectId) return;
    setIsMembersLoading(true);
    setMembersError(null);
    try {
      setMembers(await getProjectMembers(projectId));
    } catch (loadError) {
      setMembersError(parseApiError(loadError, 'Unable to load project members.'));
    } finally {
      setIsMembersLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void loadSettings(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadSettings]);

  useEffect(() => {
    if (activeTab !== 'permissions') return;
    const timeoutId = window.setTimeout(() => void loadMembers(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [activeTab, loadMembers]);

  useEffect(() => {
    const syncTabFromLocation = () => setActiveTab(getProjectSettingsTab());
    window.addEventListener('popstate', syncTabFromLocation);
    window.addEventListener('hashchange', syncTabFromLocation);
    return () => {
      window.removeEventListener('popstate', syncTabFromLocation);
      window.removeEventListener('hashchange', syncTabFromLocation);
    };
  }, []);

  const selectTab = (tab: ProjectSettingsTab) => {
    setActiveTab(tab);
    updateProjectSettingsUrl(tab);
    setError(null);
    setNotice(null);
  };

  const updateField = (field: SettingsField, value: string | null) => {
    setForm((current) => current ? { ...current, [field]: value } : current);
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setNotice(null);
  };

  const updateEnvironment = (key: ProjectEnvironmentKey, field: 'url' | 'description', value: string) => {
    setForm((current) => current ? {
      ...current,
      environments: {
        ...current.environments,
        [key]: { ...current.environments[key], [field]: value },
      },
    } : current);
    setEnvironmentErrors((current) => ({ ...current, [`${key}.${field}`]: undefined }));
    setNotice(null);
  };

  const handleReset = () => {
    if (!snapshot) return;
    setForm(toForm(snapshot));
    setFieldErrors({});
    setEnvironmentErrors({});
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!projectId || !form || isReviewer) return;
    const validationErrors = validateForm(form);
    if (Object.keys(validationErrors.fields).length || Object.keys(validationErrors.environments).length) {
      setFieldErrors(validationErrors.fields);
      setEnvironmentErrors(validationErrors.environments);
      setError('Review the highlighted fields and try again.');
      return;
    }

    setIsSaving(true);
    setError(null);
    setNotice(null);
    setFieldErrors({});
    setEnvironmentErrors({});
    try {
      const saved = await updateProjectSettings(projectId, {
        ...form,
        name: form.name.trim(),
        description: form.description.trim(),
        backend_target: form.backend_target.trim(),
        django_version: form.django_version.trim(),
        frontend_framework: form.frontend_framework.trim(),
        api_style: form.api_style.trim(),
        database_target: form.database_target.trim(),
        environments: Object.fromEntries(
          (Object.keys(environmentCopy) as ProjectEnvironmentKey[]).map((key) => [key, {
            url: form.environments[key].url.trim(),
            description: form.environments[key].description.trim(),
          }]),
        ) as UpdateProjectSettingsPayload['environments'],
      });
      setSnapshot(saved);
      setForm(toForm(saved));
      setNotice('Project settings saved.');
      void onProjectSaved();
    } catch (saveError) {
      const parsed = parseSettingsApiErrors(saveError);
      setFieldErrors(parsed.fields);
      setEnvironmentErrors(parsed.environments);
      setError(parsed.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRoleChange = async (member: TeamMember, role: ProjectMemberRole) => {
    if (!projectId || !member.id || !isOwner || role === member.role) return;
    setBusyMemberId(member.id);
    setMembersError(null);
    try {
      await updateProjectMemberRole(projectId, member.id, role);
      await loadMembers();
      void onProjectSaved();
    } catch (changeError) {
      setMembersError(parseApiError(changeError, "Unable to update this member's role."));
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleRemove = async (member: TeamMember) => {
    if (!projectId || !member.id || !isOwner) return;
    setBusyMemberId(member.id);
    setMembersError(null);
    try {
      await removeProjectMember(projectId, member.id);
      await loadMembers();
      void onProjectSaved();
    } catch (removeError) {
      setMembersError(parseApiError(removeError, 'Unable to remove this member.'));
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleDeleteProject = async () => {
    if (!projectId || deleteNameInput !== project?.name) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteProject(projectId);
      await onProjectDeleted();
    } catch (deleteErr) {
      setDeleteError(parseApiError(deleteErr, 'Unable to delete this project. Please try again.'));
      setIsDeleting(false);
    }
  };

  if (!projectId) {
    return (
      <section className="ff-project-settings-page">
        <div className="ff-state-banner error">Select a project before opening Project Settings.</div>
      </section>
    );
  }

  return (
    <section className="ff-project-settings-page" aria-labelledby="project-settings-title">
      <div className="ff-project-settings-header">
        <div>
          <span className="ff-feature-kicker">Project control</span>
          <h1 id="project-settings-title">Project Settings</h1>
          <p>Manage project details, application targets, environments, and member access.</p>
        </div>
        {activeTab !== 'permissions' ? (
          <button className="ff-button" disabled={isLoading || isSaving} type="button" onClick={() => void loadSettings()}>
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        ) : (
          <button className="ff-button" disabled={isMembersLoading} type="button" onClick={() => void loadMembers()}>
            {isMembersLoading ? 'Refreshing...' : 'Refresh Members'}
          </button>
        )}
      </div>

      <div className="ff-project-settings-tabs" role="tablist" aria-label="Project settings sections">
        {projectSettingsTabs.map((tab) => (
          <button
            aria-controls={`project-settings-panel-${tab}`}
            aria-selected={activeTab === tab}
            id={`project-settings-tab-${tab}`}
            key={tab}
            role="tab"
            type="button"
            onClick={() => selectTab(tab)}
          >
            <strong>{tabCopy[tab].label}</strong>
            <span>{tabCopy[tab].description}</span>
          </button>
        ))}
      </div>

      {isReviewer && activeTab !== 'permissions' ? (
        <div className="ff-state-banner">Reviewers can view project settings but cannot edit them.</div>
      ) : null}
      {error ? <div className="ff-state-banner error" role="alert"><span>{error}</span></div> : null}
      {notice ? <div className="ff-state-banner" role="status"><span>{notice}</span></div> : null}

      {activeTab === 'permissions' ? (
        <section
          aria-labelledby="project-settings-tab-permissions"
          className="ff-project-settings-tab-panel"
          id="project-settings-panel-permissions"
          role="tabpanel"
        >
          <section className="ff-card ff-project-settings-section">
            <div className="ff-project-settings-section-header">
              <div><span>Workspace access</span><h2>Permissions &amp; Members</h2></div>
              <p>Owners manage membership and assign the owner, developer, or reviewer role.</p>
            </div>
            {!isOwner ? (
              <div className="ff-state-banner">Only project owners can invite, remove, or change the role of members.</div>
            ) : null}
            {membersError ? <div className="ff-state-banner error" role="alert">{membersError}</div> : null}
            <div className="ff-project-members-toolbar">
              <div>
                <strong>Project members</strong>
                <span>{members.length} active {members.length === 1 ? 'member' : 'members'}</span>
              </div>
              <button
                className="ff-button ff-button-primary"
                disabled={!isOwner || !projectId}
                title={!isOwner ? 'Only project owners can invite members' : undefined}
                type="button"
                onClick={() => setIsInviteOpen(true)}
              >
                Invite Member
              </button>
            </div>
            {isMembersLoading && members.length === 0 ? (
              <div className="ff-state-banner">Loading project members...</div>
            ) : members.length === 0 ? (
              <div className="ff-project-settings-empty">No project members are available.</div>
            ) : (
              <div className="ff-project-members-list">
                {members.map((member) => {
                  const isLastOwner = member.role === 'owner' && ownerCount <= 1;
                  const isBusy = busyMemberId === member.id;
                  const controlsDisabled = !isOwner || isBusy || isLastOwner;
                  const displayName = member.full_name || member.username || member.email || 'Unknown member';
                  return (
                    <article className="ff-project-member-row" key={member.id ?? `${member.username}-${member.email}`}>
                      <span className="ff-workspace-avatar" style={{ background: member.color }}>{member.initials}</span>
                      <div className="ff-project-member-info">
                        <strong>{displayName}{member.user_id === currentUserId ? ' (you)' : ''}</strong>
                        <span>{member.email || member.username}</span>
                      </div>
                      <label>
                        <span>Role</span>
                        <select
                          aria-label={`Role for ${displayName}`}
                          disabled={controlsDisabled}
                          title={isLastOwner ? 'Cannot change the role of the only owner' : !isOwner ? 'Only project owners can change roles' : undefined}
                          value={member.role || 'developer'}
                          onChange={(event) => void handleRoleChange(member, event.target.value as ProjectMemberRole)}
                        >
                          {roleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </select>
                      </label>
                      <button
                        className="ff-button ff-button-danger"
                        disabled={controlsDisabled}
                        title={isLastOwner ? 'Cannot remove the only owner' : !isOwner ? 'Only project owners can remove members' : undefined}
                        type="button"
                        onClick={() => void handleRemove(member)}
                      >
                        Remove
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
          {isInviteOpen && projectId ? (
            <InviteTeamMemberModal
              projectId={projectId}
              onClose={() => setIsInviteOpen(false)}
              onInvited={() => {
                setIsInviteOpen(false);
                void loadMembers();
                void onProjectSaved();
              }}
            />
          ) : null}
        </section>
      ) : isLoading && !form ? (
        <div className="ff-state-banner">Loading project settings...</div>
      ) : !form ? (
        <div className="ff-card ff-project-settings-empty">
          <span>Project settings could not be loaded.</span>
          <button className="ff-button" type="button" onClick={() => void loadSettings()}>Retry</button>
        </div>
      ) : (
        <form className="ff-project-settings-form" noValidate onSubmit={handleSubmit}>
          <div
            aria-labelledby={`project-settings-tab-${activeTab}`}
            className="ff-project-settings-tab-panel"
            id={`project-settings-panel-${activeTab}`}
            role="tabpanel"
          >
            {activeTab === 'general' ? (
              <>
                <section className="ff-card ff-project-settings-section">
                  <div className="ff-project-settings-section-header">
                    <div><span>Identity</span><h2>Project Details</h2></div>
                    <p>The name updates across the project shell; the project slug remains unchanged.</p>
                  </div>
                  <div className="ff-project-settings-fields">
                    <label>
                      <span>Project name</span>
                      <input aria-invalid={Boolean(fieldErrors.name)} disabled={isReviewer || isSaving} value={form.name} onChange={(event) => updateField('name', event.target.value)} />
                      {fieldErrors.name ? <small>{fieldErrors.name}</small> : null}
                    </label>
                    <label className="ff-project-settings-field-wide">
                      <span>Description</span>
                      <textarea disabled={isReviewer || isSaving} rows={4} value={form.description} onChange={(event) => updateField('description', event.target.value)} />
                    </label>
                  </div>
                </section>
                <section className="ff-card ff-project-settings-section">
                  <div className="ff-project-settings-section-header">
                    <div><span>Delivery window</span><h2>Timeline</h2></div>
                    <p>Dates are optional, but the target end date cannot precede the start date.</p>
                  </div>
                  <div className="ff-project-settings-fields">
                    <label>
                      <span>Start date</span>
                      <input aria-invalid={Boolean(fieldErrors.start_date)} disabled={isReviewer || isSaving} type="date" value={form.start_date || ''} onChange={(event) => updateField('start_date', event.target.value || null)} />
                      {fieldErrors.start_date ? <small>{fieldErrors.start_date}</small> : null}
                    </label>
                    <label>
                      <span>Target end date</span>
                      <input aria-invalid={Boolean(fieldErrors.target_end_date)} disabled={isReviewer || isSaving} type="date" value={form.target_end_date || ''} onChange={(event) => updateField('target_end_date', event.target.value || null)} />
                      {fieldErrors.target_end_date ? <small>{fieldErrors.target_end_date}</small> : null}
                    </label>
                  </div>
                </section>
              </>
            ) : activeTab === 'stack' ? (
              <section className="ff-card ff-project-settings-section">
                <div className="ff-project-settings-section-header">
                  <div><span>Application targets</span><h2>Stack Settings</h2></div>
                  <p>These values describe the source stack ForgeFlow is targeting.</p>
                </div>
                <div className="ff-project-settings-fields">
                  {([
                    ['backend_target', 'Backend target'],
                    ['django_version', 'Django version'],
                    ['frontend_framework', 'Frontend framework'],
                    ['api_style', 'API style'],
                    ['database_target', 'Database target'],
                  ] as Array<[SettingsField, string]>).map(([field, label]) => (
                    <label key={field}>
                      <span>{label}</span>
                      <input aria-invalid={Boolean(fieldErrors[field])} disabled={isReviewer || isSaving} value={form[field] || ''} onChange={(event) => updateField(field, event.target.value)} />
                      {fieldErrors[field] ? <small>{fieldErrors[field]}</small> : null}
                    </label>
                  ))}
                </div>
              </section>
            ) : (
              <div className="ff-project-environments-grid">
                {(Object.keys(environmentCopy) as ProjectEnvironmentKey[]).map((key) => (
                  <section className="ff-card ff-project-settings-section" key={key}>
                    <div className="ff-project-settings-section-header">
                      <div><span>Environment</span><h2>{environmentCopy[key].label}</h2></div>
                      <p>{environmentCopy[key].description}</p>
                    </div>
                    <div className="ff-project-settings-fields ff-project-environment-fields">
                      <label>
                        <span>Application URL</span>
                        <input
                          aria-invalid={Boolean(environmentErrors[`${key}.url`])}
                          disabled={isReviewer || isSaving}
                          placeholder="https://app.example.com"
                          type="url"
                          value={form.environments[key].url}
                          onChange={(event) => updateEnvironment(key, 'url', event.target.value)}
                        />
                        {environmentErrors[`${key}.url`] ? <small>{environmentErrors[`${key}.url`]}</small> : null}
                      </label>
                      <label>
                        <span>Description</span>
                        <textarea disabled={isReviewer || isSaving} rows={3} value={form.environments[key].description} onChange={(event) => updateEnvironment(key, 'description', event.target.value)} />
                      </label>
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>

          <div className="ff-project-settings-actions">
            <button className="ff-button ff-button-secondary" disabled={!isDirty || isSaving} type="button" onClick={handleReset}>Reset Changes</button>
            <button className="ff-button ff-button-primary" disabled={isReviewer || !isDirty || isSaving} type="submit">{isSaving ? 'Saving...' : 'Save Settings'}</button>
          </div>
        </form>
      )}

      {isOwner && activeTab === 'general' && (
        <section className="ff-card ff-danger-zone" aria-labelledby="danger-zone-title">
          <div className="ff-project-settings-section-header">
            <div><span>Danger zone</span><h2 id="danger-zone-title">Delete Project</h2></div>
            <p>Permanently deletes this project and all its data — models, tasks, milestones, timeline, team members, and generated files. This cannot be undone.</p>
          </div>
          {deleteError && <div className="ff-model-form-error" role="alert">{deleteError}</div>}
          {showDeleteConfirm ? (
            <div className="ff-danger-zone-confirm">
              <label>
                <span>Type <strong>{project?.name}</strong> to confirm deletion</span>
                <input
                  autoFocus
                  disabled={isDeleting}
                  placeholder={project?.name}
                  value={deleteNameInput}
                  onChange={(e) => setDeleteNameInput(e.target.value)}
                />
              </label>
              <div className="ff-danger-zone-actions">
                <button
                  className="ff-button ff-button-secondary"
                  disabled={isDeleting}
                  type="button"
                  onClick={() => { setShowDeleteConfirm(false); setDeleteNameInput(''); setDeleteError(null); }}
                >
                  Cancel
                </button>
                <button
                  className="ff-button ff-button-danger"
                  disabled={isDeleting || deleteNameInput !== project?.name}
                  type="button"
                  onClick={() => void handleDeleteProject()}
                >
                  {isDeleting ? 'Deleting...' : 'Delete permanently'}
                </button>
              </div>
            </div>
          ) : (
            <button
              className="ff-button ff-button-danger"
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
            >
              Delete this project
            </button>
          )}
        </section>
      )}
    </section>
  );
}

export default ProjectSettingsPage;
