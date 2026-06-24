import { useState, type FormEvent } from 'react';
import type { CreateApiSchemaPayload } from '../../api/apiDesignerApi';

type SchemaDialogProps = {
  isOpen: boolean;
  isSaving: boolean;
  error: string | null;
  onClose: () => void;
  onCreate: (payload: CreateApiSchemaPayload) => Promise<void>;
};

const defaultSchemaText = JSON.stringify({
  type: 'object',
  properties: {
    id: { type: 'integer' },
  },
}, null, 2);

export function SchemaDialog({ isOpen, isSaving, error, onClose, onCreate }: SchemaDialogProps) {
  const [name, setName] = useState('');
  const [version, setVersion] = useState('v1');
  const [description, setDescription] = useState('');
  const [schemaText, setSchemaText] = useState(defaultSchemaText);
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    if (!name.trim()) {
      setValidationError('Schema name is required.');
      return;
    }

    let schema: Record<string, unknown>;
    try {
      const parsed = JSON.parse(schemaText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Schema must be a JSON object.');
      }
      schema = parsed;
    } catch {
      setValidationError('Schema JSON must be a valid object.');
      return;
    }

    await onCreate({
      name: name.trim(),
      version: version.trim(),
      description: description.trim(),
      schema,
    });
  };

  return (
    <div className="ff-modal-backdrop" role="presentation">
      <div className="ff-api-schema-dialog" role="dialog" aria-modal="true" aria-labelledby="schema-dialog-title">
        <div className="ff-api-dialog-header">
          <div>
            <span className="ff-feature-kicker">Reusable contract</span>
            <h2 id="schema-dialog-title">Create schema</h2>
          </div>
          <button className="ff-icon-button" type="button" onClick={onClose} aria-label="Close schema dialog">
            x
          </button>
        </div>

        {(validationError || error) ? (
          <div className="ff-state-banner error" role="alert">
            <span>{validationError || error}</span>
          </div>
        ) : null}

        <form className="ff-api-detail-form" onSubmit={handleSubmit}>
          <div className="ff-api-form-grid">
            <label>
              <span>Name</span>
              <input
                aria-label="Schema name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              <span>Version</span>
              <input
                aria-label="Schema version"
                value={version}
                onChange={(event) => setVersion(event.target.value)}
              />
            </label>
          </div>

          <label>
            <span>Description</span>
            <textarea
              aria-label="Schema description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>

          <label>
            <span>JSON Schema</span>
            <textarea
              className="ff-api-schema-editor"
              aria-label="Schema JSON"
              value={schemaText}
              onChange={(event) => setSchemaText(event.target.value)}
            />
          </label>

          <div className="ff-api-detail-actions">
            <button className="ff-button" type="button" onClick={onClose}>
              Cancel
            </button>
            <button className="ff-button ff-button-primary" type="submit" disabled={isSaving}>
              {isSaving ? 'Creating...' : 'Create schema'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
