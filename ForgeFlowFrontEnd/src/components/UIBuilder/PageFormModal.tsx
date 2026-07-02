// components/UIBuilder/PageFormModal.tsx
import { useState, type FormEvent } from 'react';
import axios from 'axios';
import type { CreatePagePayload, PageStatus } from '../../api/uiBuilderApi';

type PageFormModalProps = {
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: CreatePagePayload) => Promise<void>;
};

const statusOptions: { value: PageStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];

const slugify = (value: string) => value
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

export function PageFormModal({ isSubmitting, onClose, onSubmit }: PageFormModalProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<PageStatus>('draft');
  const [errors, setErrors] = useState<{ name?: string; slug?: string; form?: string }>({});

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(slugify(value));
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    const nextErrors: typeof errors = {};
    if (!trimmedName) nextErrors.name = 'Enter a page name.';
    if (!trimmedSlug) nextErrors.slug = 'Enter a URL slug.';
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }

    setErrors({});

    try {
      await onSubmit({
        name: trimmedName,
        slug: trimmedSlug,
        description: description.trim(),
        status,
      });
    } catch (submitError) {
      const serverMessage = axios.isAxiosError(submitError)
        ? (submitError.response?.data as Record<string, unknown> | undefined)
        : undefined;
      const flatMessage = serverMessage
        ? Object.values(serverMessage).flat().join(' ')
        : undefined;
      setErrors({ form: flatMessage || 'Unable to create this page. Please try again.' });
    }
  };

  return (
    <div className="ff-model-dialog-layer" role="presentation">
      <button
        aria-label="Close new page dialog"
        className="ff-model-dialog-backdrop"
        disabled={isSubmitting}
        type="button"
        onClick={onClose}
      />
      <form aria-labelledby="new-page-title" className="ff-model-dialog" role="dialog" onSubmit={handleSubmit}>
        <div>
          <span className="ff-model-dialog-kicker">UI Builder</span>
          <h2 id="new-page-title">New Page</h2>
          <p>Create a page to start adding components to it.</p>
        </div>

        <label>
          <span>Name</span>
          <input
            autoFocus
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'page-name-error' : undefined}
            disabled={isSubmitting}
            placeholder="Customer Dashboard"
            value={name}
            onChange={(event) => handleNameChange(event.target.value)}
          />
          {errors.name && <small id="page-name-error">{errors.name}</small>}
        </label>

        <label>
          <span>Slug</span>
          <input
            aria-invalid={!!errors.slug}
            aria-describedby={errors.slug ? 'page-slug-error' : undefined}
            disabled={isSubmitting}
            placeholder="customer-dashboard"
            value={slug}
            onChange={(event) => {
              setSlugTouched(true);
              setSlug(event.target.value);
            }}
          />
          {errors.slug && <small id="page-slug-error">{errors.slug}</small>}
        </label>

        <label>
          <span>Description</span>
          <textarea
            rows={2}
            disabled={isSubmitting}
            placeholder="Optional description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>

        <label>
          <span>Status</span>
          <select disabled={isSubmitting} value={status} onChange={(event) => setStatus(event.target.value as PageStatus)}>
            {statusOptions.map((option) => (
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
            {isSubmitting ? 'Creating...' : 'Create Page'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default PageFormModal;
