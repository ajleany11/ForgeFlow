import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import axios from 'axios';
import type { ProjectSummary } from '../api/dashboardApi';
import {
  getProjectSettings,
  updateProjectSettings,
  type ProjectSettings,
  type UpdateProjectSettingsPayload,
} from '../api/projectSettingsApi';

type ProjectSettingsPageProps = {
  project: ProjectSummary | null;
  isReviewer?: boolean;
  onProjectSaved: () => void | Promise<void>;
};

type SettingsField = keyof UpdateProjectSettingsPayload;
type FieldErrors = Partial<Record<SettingsField, string>>;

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
  };
}

function validateForm(form: UpdateProjectSettingsPayload): FieldErrors {
  const errors: FieldErrors = {};
  requiredFields.forEach((field) => {
    const value = form[field];
    if (typeof value !== 'string' || !value.trim()) {
      errors[field] = `${requiredLabels[field]} is required.`;
    }
  });
  if (form.start_date && form.target_end_date && form.target_end_date < form.start_date) {
    errors.target_end_date = 'Target end date must be on or after the start date.';
  }
  return errors;
}

function parseApiErrors(error: unknown): { fields: FieldErrors; message: string } {
  if (!axios.isAxiosError(error) || !error.response?.data) {
    return { fields: {}, message: 'Unable to save project settings. Please try again.' };
  }
  const data = error.response.data as Record<string, string | string[]>;
  const fields: FieldErrors = {};
  Object.entries(data).forEach(([key, value]) => {
    if (key in requiredLabels || key === 'description' || key === 'start_date' || key === 'target_end_date') {
      fields[key as SettingsField] = Array.isArray(value) ? value.join(' ') : value;
    }
  });
  const general = data.detail || data.non_field_errors;
  return {
    fields,
    message: general
      ? (Array.isArray(general) ? general.join(' ') : general)
      : 'Unable to save project settings. Review the highlighted fields and try again.',
  };
}

export function ProjectSettingsPage({
  project,
  isReviewer = false,
  onProjectSaved,
}: ProjectSettingsPageProps) {
  const projectId = project?.id;
  const [snapshot, setSnapshot] = useState<ProjectSettings | null>(null);
  const [form, setForm] = useState<UpdateProjectSettingsPayload | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isDirty = useMemo(() => (
    Boolean(form && snapshot && JSON.stringify(form) !== JSON.stringify(toForm(snapshot)))
  ), [form, snapshot]);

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
    } catch {
      setError('Unable to load project settings from the backend.');
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadSettings();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadSettings]);

  const updateField = (field: SettingsField, value: string | null) => {
    setForm((current) => current ? { ...current, [field]: value } : current);
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setNotice(null);
  };

  const handleReset = () => {
    if (!snapshot) return;
    setForm(toForm(snapshot));
    setFieldErrors({});
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!projectId || !form || isReviewer) return;
    const validationErrors = validateForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError('Review the highlighted fields and try again.');
      return;
    }

    setIsSaving(true);
    setError(null);
    setNotice(null);
    setFieldErrors({});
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
      });
      setSnapshot(saved);
      setForm(toForm(saved));
      setNotice('Project settings saved.');
      void onProjectSaved();
    } catch (saveError) {
      const parsed = parseApiErrors(saveError);
      setFieldErrors(parsed.fields);
      setError(parsed.message);
    } finally {
      setIsSaving(false);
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
          <p>Manage the project identity, application stack, and delivery timeline.</p>
        </div>
        <button className="ff-button" disabled={isLoading || isSaving} type="button" onClick={() => void loadSettings()}>
          {isLoading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {isReviewer ? (
        <div className="ff-state-banner">Reviewers can view project settings but cannot edit them.</div>
      ) : null}
      {error ? <div className="ff-state-banner error" role="alert"><span>{error}</span></div> : null}
      {notice ? <div className="ff-state-banner" role="status"><span>{notice}</span></div> : null}

      {isLoading && !form ? (
        <div className="ff-state-banner">Loading project settings...</div>
      ) : !form ? (
        <div className="ff-card ff-project-settings-empty">
          <span>Project settings could not be loaded.</span>
          <button className="ff-button" type="button" onClick={() => void loadSettings()}>Retry</button>
        </div>
      ) : (
        <form className="ff-project-settings-form" onSubmit={handleSubmit}>
          <section className="ff-card ff-project-settings-section">
            <div className="ff-project-settings-section-header">
              <div>
                <span>Identity</span>
                <h2>Project Details</h2>
              </div>
              <p>The name updates across the project shell; the project slug remains unchanged.</p>
            </div>
            <div className="ff-project-settings-fields">
              <label>
                <span>Project name</span>
                <input
                  aria-invalid={Boolean(fieldErrors.name)}
                  disabled={isReviewer || isSaving}
                  value={form.name}
                  onChange={(event) => updateField('name', event.target.value)}
                />
                {fieldErrors.name ? <small>{fieldErrors.name}</small> : null}
              </label>
              <label className="ff-project-settings-field-wide">
                <span>Description</span>
                <textarea
                  disabled={isReviewer || isSaving}
                  rows={4}
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                />
                {fieldErrors.description ? <small>{fieldErrors.description}</small> : null}
              </label>
            </div>
          </section>

          <section className="ff-card ff-project-settings-section">
            <div className="ff-project-settings-section-header">
              <div>
                <span>Application targets</span>
                <h2>Stack Settings</h2>
              </div>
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
                  <input
                    aria-invalid={Boolean(fieldErrors[field])}
                    disabled={isReviewer || isSaving}
                    value={form[field] || ''}
                    onChange={(event) => updateField(field, event.target.value)}
                  />
                  {fieldErrors[field] ? <small>{fieldErrors[field]}</small> : null}
                </label>
              ))}
            </div>
          </section>

          <section className="ff-card ff-project-settings-section">
            <div className="ff-project-settings-section-header">
              <div>
                <span>Delivery window</span>
                <h2>Timeline</h2>
              </div>
              <p>Dates are optional, but the target end date cannot precede the start date.</p>
            </div>
            <div className="ff-project-settings-fields">
              <label>
                <span>Start date</span>
                <input
                  aria-invalid={Boolean(fieldErrors.start_date)}
                  disabled={isReviewer || isSaving}
                  type="date"
                  value={form.start_date || ''}
                  onChange={(event) => updateField('start_date', event.target.value || null)}
                />
                {fieldErrors.start_date ? <small>{fieldErrors.start_date}</small> : null}
              </label>
              <label>
                <span>Target end date</span>
                <input
                  aria-invalid={Boolean(fieldErrors.target_end_date)}
                  disabled={isReviewer || isSaving}
                  type="date"
                  value={form.target_end_date || ''}
                  onChange={(event) => updateField('target_end_date', event.target.value || null)}
                />
                {fieldErrors.target_end_date ? <small>{fieldErrors.target_end_date}</small> : null}
              </label>
            </div>
          </section>

          <div className="ff-project-settings-actions">
            <button
              className="ff-button ff-button-secondary"
              disabled={!isDirty || isSaving}
              type="button"
              onClick={handleReset}
            >
              Reset Changes
            </button>
            <button
              className="ff-button ff-button-primary"
              disabled={isReviewer || !isDirty || isSaving}
              type="submit"
            >
              {isSaving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export default ProjectSettingsPage;
