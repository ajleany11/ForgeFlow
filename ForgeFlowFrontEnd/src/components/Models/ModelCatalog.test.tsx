import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getModelFields } from '../../api/fieldsApi';
import { createModelDefinition, deleteModelDefinition, updateModelDefinition } from '../../api/modelsApi';
import type { ModelDefinition, RelationshipDefinition, RouteDefinition } from '../../api/featurePagesApi';
import { ModelCatalog } from './ModelCatalog';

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

vi.mock('../../api/modelsApi', () => ({
  createModelDefinition: vi.fn(),
  updateModelDefinition: vi.fn(),
  deleteModelDefinition: vi.fn(),
}));

const buildModel = (overrides: Partial<ModelDefinition> = {}): ModelDefinition => ({
  id: 1,
  name: 'Order',
  app_label: 'commerce',
  description: 'Tracks customer orders.',
  project: 7,
  fields: [
    {
      id: 11,
      model: 1,
      name: 'reference',
      field_type: 'char',
      required: true,
      unique: true,
      default: '',
      help_text: '',
      order: 0,
    },
    {
      id: 12,
      model: 1,
      name: 'total',
      field_type: 'float',
      required: true,
      unique: false,
      default: '',
      help_text: '',
      order: 1,
    },
  ],
  created_at: '2026-05-01T12:00:00Z',
  updated_at: '2026-06-10T12:00:00Z',
  ...overrides,
});

const relationship: RelationshipDefinition = {
  id: 21,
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

const route: RouteDefinition = {
  id: 31,
  model: 1,
  model_name: 'Order',
  model_app_label: 'commerce',
  project: 7,
  project_name: 'Demo',
  url_pattern: '/orders/',
  methods: ['GET', 'POST'],
  method_count: 2,
  description: 'Order collection.',
};

const currentProject = {
  id: 7,
  name: 'Demo Project',
  slug: 'demo-project',
};

describe('ModelCatalog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getModelFields).mockResolvedValue([]);
    vi.mocked(createModelDefinition).mockResolvedValue(buildModel({ id: 99, name: 'Invoice', app_label: 'demo_project' }));
    vi.mocked(updateModelDefinition).mockResolvedValue(buildModel({ name: 'Invoice' }));
    vi.mocked(deleteModelDefinition).mockResolvedValue(undefined);
  });

  it('renders all models sorted by most recently updated', () => {
    const models = [
      buildModel({ id: 1, name: 'Order', updated_at: '2026-06-01T12:00:00Z' }),
      buildModel({ id: 2, name: 'Customer', updated_at: '2026-06-12T12:00:00Z' }),
      buildModel({ id: 3, name: 'Invoice', updated_at: '2026-06-05T12:00:00Z' }),
    ];

    render(<ModelCatalog models={models} relationships={[]} routes={[]} isLoading={false} error={null} onRetry={vi.fn()} />);

    const cards = screen.getAllByTestId(/model-card-/);
    expect(cards).toHaveLength(3);
    expect(within(cards[0]).getByRole('heading', { name: 'Customer' })).toBeInTheDocument();
    expect(within(cards[1]).getByRole('heading', { name: 'Invoice' })).toBeInTheDocument();
    expect(within(cards[2]).getByRole('heading', { name: 'Order' })).toBeInTheDocument();
  });

  it('calculates and displays model metadata', () => {
    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} isLoading={false} error={null} onRetry={vi.fn()} />);

    expect(screen.getByText('2 fields')).toBeInTheDocument();
    expect(screen.getByText('char 1')).toBeInTheDocument();
    expect(screen.getByText('float 1')).toBeInTheDocument();
    expect(screen.getByText('Project ID')).toBeInTheDocument();

    const card = screen.getByTestId('model-card-1');
    expect(within(card).getByText('Required').nextElementSibling).toHaveTextContent('2');
    expect(within(card).getByText('Unique').nextElementSibling).toHaveTextContent('1');
  });

  it('renders long model text without truncating content', () => {
    const longName = 'ExtremelyLongEnterpriseModelDefinitionNameThatMustRemainReadable';
    const longDescription = 'A detailed model description that explains a complex domain object without losing any of its content in the catalog.';

    render(
      <ModelCatalog
        models={[buildModel({ name: longName, description: longDescription })]}
        relationships={[]}
        routes={[]}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { name: longName })).toBeInTheDocument();
    expect(screen.getByText(longDescription)).toBeInTheDocument();
  });

  it('shows loading skeletons', () => {
    render(<ModelCatalog models={[]} relationships={[]} routes={[]} isLoading error={null} onRetry={vi.fn()} />);

    expect(screen.getByLabelText('Loading models')).toBeInTheDocument();
    expect(screen.queryByText('No models yet')).not.toBeInTheDocument();
  });

  it('shows an empty state when no models exist', () => {
    render(<ModelCatalog models={[]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={vi.fn()} />);

    expect(screen.getByText('No models yet')).toBeInTheDocument();
    expect(screen.getByText(/Create a model definition/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Add Model' })[0]).toBeEnabled();
  });

  it('renders edit and delete actions for models', () => {
    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} isLoading={false} error={null} onRetry={vi.fn()} />);

    const card = screen.getByTestId('model-card-1');
    expect(within(card).getByRole('button', { name: 'Manage fields' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('shows an error and retries the request', () => {
    const onRetry = vi.fn();

    render(<ModelCatalog models={[]} relationships={[]} routes={[]} isLoading={false} error="Backend unavailable." onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('Backend unavailable.');
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('opens the field drawer and restores focus when it closes', async () => {
    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} isLoading={false} error={null} onRetry={vi.fn()} />);
    const manageButton = screen.getByRole('button', { name: 'Manage fields' });

    fireEvent.click(manageButton);
    expect(await screen.findByRole('dialog', { name: 'Order fields' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close field editor' }));

    await waitFor(() => expect(manageButton).toHaveFocus());
  });

  it('shows relationships below the model catalog', () => {
    render(
      <ModelCatalog
        models={[buildModel(), buildModel({ id: 2, name: 'Customer', app_label: 'crm' })]}
        relationships={[relationship]}
        routes={[]}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Relationships' })).toBeInTheDocument();
    expect(screen.getAllByText('Order -> Customer')[0]).toBeInTheDocument();
    expect(screen.getByLabelText('Relationship map')).toBeInTheDocument();
  });

  it('shows routes below the relationship panel', () => {
    render(
      <ModelCatalog
        models={[buildModel()]}
        relationships={[]}
        routes={[route]}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Routes' })).toBeInTheDocument();
    expect(screen.getByText('/orders/')).toBeInTheDocument();
    expect(screen.getByLabelText('Route definitions')).toBeInTheDocument();
  });

  it('opens and closes the add model dialog', () => {
    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add Model' }));
    const dialog = screen.getByRole('dialog', { name: 'Add model' });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByLabelText('App label')).toHaveValue('demo_project');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Add model' })).not.toBeInTheDocument();
  });

  it('validates required and invalid model fields', async () => {
    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add Model' }));
    const dialog = screen.getByRole('dialog', { name: 'Add model' });
    fireEvent.change(within(dialog).getByLabelText('App label'), { target: { value: 'bad-label' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create model' }));

    expect(await screen.findByText('Model name is required.')).toBeInTheDocument();
    expect(screen.getByText('Use letters, numbers, and underscores. The first character cannot be a number.')).toBeInTheDocument();
    expect(createModelDefinition).not.toHaveBeenCalled();
  });

  it('creates a model, refreshes data, and closes the dialog', async () => {
    const onRetry = vi.fn().mockResolvedValue(undefined);

    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={onRetry} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add Model' }));
    const dialog = screen.getByRole('dialog', { name: 'Add model' });
    fireEvent.change(within(dialog).getByLabelText('Model name'), { target: { value: 'Invoice' } });
    fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Billing records.' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create model' }));

    await waitFor(() => expect(createModelDefinition).toHaveBeenCalledWith({
      name: 'Invoice',
      app_label: 'demo_project',
      description: 'Billing records.',
      project: 7,
    }));
    await waitFor(() => expect(onRetry).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog', { name: 'Add model' })).not.toBeInTheDocument();
  });

  it('shows backend errors and keeps the add model dialog open', async () => {
    vi.mocked(createModelDefinition).mockRejectedValueOnce(new Error('Duplicate model'));

    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add Model' }));
    const dialog = screen.getByRole('dialog', { name: 'Add model' });
    fireEvent.change(within(dialog).getByLabelText('Model name'), { target: { value: 'Order' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create model' }));

    expect(await screen.findByText(/Unable to create model/)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Add model' })).toBeInTheDocument();
  });

  it('opens edit mode with the selected model values', () => {
    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={vi.fn()} />);

    fireEvent.click(within(screen.getByTestId('model-card-1')).getByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit model' });

    expect(within(dialog).getByLabelText('Model name')).toHaveValue('Order');
    expect(within(dialog).getByLabelText('App label')).toHaveValue('commerce');
    expect(within(dialog).getByLabelText('Description')).toHaveValue('Tracks customer orders.');
  });

  it('validates required and invalid values while editing a model', async () => {
    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={vi.fn()} />);

    fireEvent.click(within(screen.getByTestId('model-card-1')).getByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit model' });
    fireEvent.change(within(dialog).getByLabelText('Model name'), { target: { value: '' } });
    fireEvent.change(within(dialog).getByLabelText('App label'), { target: { value: 'bad-label' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save model' }));

    expect(await screen.findByText('Model name is required.')).toBeInTheDocument();
    expect(screen.getByText('Use letters, numbers, and underscores. The first character cannot be a number.')).toBeInTheDocument();
    expect(updateModelDefinition).not.toHaveBeenCalled();
  });

  it('updates a model, refreshes data, and closes edit mode', async () => {
    const onRetry = vi.fn().mockResolvedValue(undefined);

    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={onRetry} />);

    fireEvent.click(within(screen.getByTestId('model-card-1')).getByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit model' });
    fireEvent.change(within(dialog).getByLabelText('Model name'), { target: { value: 'Invoice' } });
    fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Updated model.' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save model' }));

    await waitFor(() => expect(updateModelDefinition).toHaveBeenCalledWith(1, {
      name: 'Invoice',
      app_label: 'commerce',
      description: 'Updated model.',
      project: 7,
    }));
    await waitFor(() => expect(onRetry).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog', { name: 'Edit model' })).not.toBeInTheDocument();
  });

  it('shows backend errors and keeps edit mode open', async () => {
    vi.mocked(updateModelDefinition).mockRejectedValueOnce(new Error('Duplicate model'));

    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={vi.fn()} />);

    fireEvent.click(within(screen.getByTestId('model-card-1')).getByRole('button', { name: 'Edit' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Edit model' })).getByRole('button', { name: 'Save model' }));

    expect(await screen.findByText(/Unable to update model/)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Edit model' })).toBeInTheDocument();
  });

  it('opens and cancels delete confirmation without deleting', () => {
    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={vi.fn()} />);

    fireEvent.click(within(screen.getByTestId('model-card-1')).getByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('dialog', { name: 'Delete Order?' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(deleteModelDefinition).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Delete Order?' })).not.toBeInTheDocument();
  });

  it('deletes a model, refreshes data, and closes confirmation', async () => {
    const onRetry = vi.fn().mockResolvedValue(undefined);

    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={onRetry} />);

    fireEvent.click(within(screen.getByTestId('model-card-1')).getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete model' }));

    await waitFor(() => expect(deleteModelDefinition).toHaveBeenCalledWith(1));
    await waitFor(() => expect(onRetry).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog', { name: 'Delete Order?' })).not.toBeInTheDocument();
  });

  it('shows backend errors and keeps delete confirmation open', async () => {
    vi.mocked(deleteModelDefinition).mockRejectedValueOnce(new Error('Delete failed'));

    render(<ModelCatalog models={[buildModel()]} relationships={[]} routes={[]} currentProject={currentProject} isLoading={false} error={null} onRetry={vi.fn()} />);

    fireEvent.click(within(screen.getByTestId('model-card-1')).getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete model' }));

    expect(await screen.findByText(/Unable to delete model/)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Delete Order?' })).toBeInTheDocument();
  });

  it('disables model creation without an active project id', () => {
    render(<ModelCatalog models={[]} relationships={[]} routes={[]} currentProject={null} isLoading={false} error={null} onRetry={vi.fn()} />);

    expect(screen.getByText('Select a project before adding model definitions.')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Add Model' })[0]).toBeDisabled();
  });
});
