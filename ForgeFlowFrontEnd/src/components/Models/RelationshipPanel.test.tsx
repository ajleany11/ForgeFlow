import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ModelDefinition, RelationshipDefinition } from '../../api/featurePagesApi';
import {
  createRelationship,
  deleteRelationship,
  updateRelationship,
} from '../../api/relationshipsApi';
import { RelationshipPanel } from './RelationshipPanel';

vi.mock('../../api/relationshipsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/relationshipsApi')>();
  return {
    ...actual,
    createRelationship: vi.fn(),
    updateRelationship: vi.fn(),
    deleteRelationship: vi.fn(),
  };
});

const models: ModelDefinition[] = [
  {
    id: 1,
    name: 'Order',
    app_label: 'commerce',
    description: 'Orders.',
    project: 7,
    fields: [],
    created_at: '2026-06-01T12:00:00Z',
    updated_at: '2026-06-10T12:00:00Z',
  },
  {
    id: 2,
    name: 'Customer',
    app_label: 'crm',
    description: 'Customers.',
    project: 7,
    fields: [],
    created_at: '2026-06-01T12:00:00Z',
    updated_at: '2026-06-11T12:00:00Z',
  },
  {
    id: 3,
    name: 'Invoice',
    app_label: 'billing',
    description: 'Invoices.',
    project: 7,
    fields: [],
    created_at: '2026-06-01T12:00:00Z',
    updated_at: '2026-06-12T12:00:00Z',
  },
];

const relationship: RelationshipDefinition = {
  id: 8,
  from_model: 1,
  from_model_name: 'Order',
  from_model_app_label: 'commerce',
  to_model: 2,
  to_model_name: 'Customer',
  to_model_app_label: 'crm',
  relationship_type: 'fk',
  relationship_type_display: 'ForeignKey',
  field_name: 'customer',
  required: true,
  help_text: 'Order owner.',
};

describe('RelationshipPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createRelationship).mockResolvedValue(relationship);
    vi.mocked(updateRelationship).mockResolvedValue(relationship);
    vi.mocked(deleteRelationship).mockResolvedValue();
  });

  it('renders relationship list and graph', () => {
    render(
      <RelationshipPanel
        models={models}
        relationships={[relationship]}
        isLoading={false}
        error={null}
        onRelationshipsChanged={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Relationship map')).toBeInTheDocument();
    expect(screen.getAllByText('Order -> Customer')[0]).toBeInTheDocument();
    expect(screen.getByText('Order owner.')).toBeInTheDocument();
  });

  it('creates a relationship and refreshes data', async () => {
    const onRelationshipsChanged = vi.fn();

    render(
      <RelationshipPanel
        models={models}
        relationships={[]}
        isLoading={false}
        error={null}
        onRelationshipsChanged={onRelationshipsChanged}
      />,
    );

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'fk' } });
    fireEvent.change(screen.getByLabelText('Field name'), { target: { value: 'customer' } });
    fireEvent.click(screen.getByLabelText('Required'));
    fireEvent.click(screen.getByRole('button', { name: 'Add relationship' }));

    await waitFor(() => expect(createRelationship).toHaveBeenCalledWith(expect.objectContaining({
      from_model: 1,
      to_model: 2,
      relationship_type: 'fk',
      field_name: 'customer',
      required: true,
    })));
    expect(onRelationshipsChanged).toHaveBeenCalledTimes(1);
  });

  it('edits an existing relationship', async () => {
    render(
      <RelationshipPanel
        models={models}
        relationships={[relationship]}
        isLoading={false}
        error={null}
        onRelationshipsChanged={vi.fn()}
      />,
    );

    const row = screen.getByText('Order owner.').closest('article');
    expect(row).not.toBeNull();

    fireEvent.click(within(row as HTMLElement).getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Field name'), { target: { value: 'buyer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save relationship' }));

    await waitFor(() => expect(updateRelationship).toHaveBeenCalledWith(8, expect.objectContaining({
      field_name: 'buyer',
    })));
  });

  it('requires confirmation before deleting', async () => {
    render(
      <RelationshipPanel
        models={models}
        relationships={[relationship]}
        isLoading={false}
        error={null}
        onRelationshipsChanged={vi.fn()}
      />,
    );

    const row = screen.getByText('Order owner.').closest('article');
    fireEvent.click(within(row as HTMLElement).getByRole('button', { name: 'Delete' }));
    expect(deleteRelationship).not.toHaveBeenCalled();

    fireEvent.click(within(row as HTMLElement).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(deleteRelationship).toHaveBeenCalledWith(8));
  });

  it('validates duplicate relationships before calling the API', async () => {
    render(
      <RelationshipPanel
        models={models}
        relationships={[relationship]}
        isLoading={false}
        error={null}
        onRelationshipsChanged={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'fk' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add relationship' }));

    expect(await screen.findByText('This relationship already exists.')).toBeInTheDocument();
    expect(createRelationship).not.toHaveBeenCalled();
  });

  it('preserves form values after an API failure', async () => {
    vi.mocked(createRelationship).mockRejectedValue(new Error('Network failure'));

    render(
      <RelationshipPanel
        models={models}
        relationships={[]}
        isLoading={false}
        error={null}
        onRelationshipsChanged={vi.fn()}
      />,
    );

    const fieldNameInput = screen.getByLabelText('Field name');
    fireEvent.change(fieldNameInput, { target: { value: 'invoice' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add relationship' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to save the relationship');
    expect(fieldNameInput).toHaveValue('invoice');
  });
});
