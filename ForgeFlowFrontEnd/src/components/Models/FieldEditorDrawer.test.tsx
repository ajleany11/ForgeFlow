import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createModelField,
  deleteModelField,
  getModelFields,
  updateModelField,
} from '../../api/fieldsApi';
import type { FieldDefinition, ModelDefinition } from '../../api/featurePagesApi';
import { FieldEditorDrawer } from './FieldEditorDrawer';

vi.mock('../../api/fieldsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/fieldsApi')>();
  return {
    ...actual,
    getModelFields: vi.fn(),
    createModelField: vi.fn(),
    updateModelField: vi.fn(),
    deleteModelField: vi.fn(),
  };
});

const field: FieldDefinition = {
  id: 10,
  model: 2,
  name: 'email',
  field_type: 'email',
  required: true,
  unique: true,
  default: '',
  help_text: 'Primary contact address.',
  order: 0,
};

const model: ModelDefinition = {
  id: 2,
  name: 'Customer',
  app_label: 'crm',
  description: 'Customer records.',
  project: 7,
  fields: [field],
  created_at: '2026-06-01T12:00:00Z',
  updated_at: '2026-06-10T12:00:00Z',
};

describe('FieldEditorDrawer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getModelFields).mockResolvedValue([field]);
    vi.mocked(createModelField).mockResolvedValue(field);
    vi.mocked(updateModelField).mockResolvedValue(field);
    vi.mocked(deleteModelField).mockResolvedValue();
  });

  it('loads fields and closes with Escape', async () => {
    const onClose = vi.fn();

    render(<FieldEditorDrawer model={model} onClose={onClose} onModelsChanged={vi.fn()} />);

    expect(await screen.findByText('Primary contact address.')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('adds a field and refreshes fields and models', async () => {
    const onModelsChanged = vi.fn();

    render(<FieldEditorDrawer model={model} onClose={vi.fn()} onModelsChanged={onModelsChanged} />);
    await screen.findByText('Primary contact address.');

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'display_name' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'char' } });
    fireEvent.click(screen.getByLabelText('Required'));
    fireEvent.click(screen.getByRole('button', { name: 'Add field' }));

    await waitFor(() => expect(createModelField).toHaveBeenCalledWith(2, expect.objectContaining({
      name: 'display_name',
      field_type: 'char',
      required: true,
      order: 1,
    })));
    expect(getModelFields).toHaveBeenCalledTimes(2);
    expect(onModelsChanged).toHaveBeenCalledTimes(1);
  });

  it('edits an existing field', async () => {
    render(<FieldEditorDrawer model={model} onClose={vi.fn()} onModelsChanged={vi.fn()} />);
    const fieldRow = (await screen.findByText('Primary contact address.')).closest('article');
    expect(fieldRow).not.toBeNull();

    fireEvent.click(within(fieldRow as HTMLElement).getByRole('button', { name: 'Edit' }));
    const nameInput = screen.getByLabelText('Name');
    fireEvent.change(nameInput, { target: { value: 'primary_email' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(updateModelField).toHaveBeenCalledWith(2, 10, expect.objectContaining({
      name: 'primary_email',
    })));
  });

  it('requires inline confirmation before deleting', async () => {
    render(<FieldEditorDrawer model={model} onClose={vi.fn()} onModelsChanged={vi.fn()} />);
    const fieldRow = (await screen.findByText('Primary contact address.')).closest('article');

    fireEvent.click(within(fieldRow as HTMLElement).getByRole('button', { name: 'Delete' }));
    expect(deleteModelField).not.toHaveBeenCalled();
    fireEvent.click(within(fieldRow as HTMLElement).getByRole('button', { name: 'Confirm' }));

    await waitFor(() => expect(deleteModelField).toHaveBeenCalledWith(2, 10));
  });

  it('validates duplicate field names before calling the API', async () => {
    render(<FieldEditorDrawer model={model} onClose={vi.fn()} onModelsChanged={vi.fn()} />);
    await screen.findByText('Primary contact address.');

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'EMAIL' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add field' }));

    expect(await screen.findByText('A field with this name already exists.')).toBeInTheDocument();
    expect(createModelField).not.toHaveBeenCalled();
  });

  it('preserves form values after an API failure', async () => {
    vi.mocked(createModelField).mockRejectedValue(new Error('Network failure'));

    render(<FieldEditorDrawer model={model} onClose={vi.fn()} onModelsChanged={vi.fn()} />);
    await screen.findByText('Primary contact address.');

    const nameInput = screen.getByLabelText('Name');
    fireEvent.change(nameInput, { target: { value: 'phone_number' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add field' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to save the field');
    expect(nameInput).toHaveValue('phone_number');
  });
});
