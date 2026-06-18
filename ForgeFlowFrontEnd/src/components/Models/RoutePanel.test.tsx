import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ModelDefinition, RouteDefinition } from '../../api/featurePagesApi';
import {
  createRoute,
  deleteRoute,
  updateRoute,
} from '../../api/routesApi';
import { RoutePanel } from './RoutePanel';

vi.mock('../../api/routesApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/routesApi')>();
  return {
    ...actual,
    createRoute: vi.fn(),
    updateRoute: vi.fn(),
    deleteRoute: vi.fn(),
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
];

const route: RouteDefinition = {
  id: 12,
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

describe('RoutePanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createRoute).mockResolvedValue(route);
    vi.mocked(updateRoute).mockResolvedValue(route);
    vi.mocked(deleteRoute).mockResolvedValue();
  });

  it('renders route definitions', () => {
    render(
      <RoutePanel
        models={models}
        routes={[route]}
        isLoading={false}
        error={null}
        onRoutesChanged={vi.fn()}
      />,
    );

    expect(screen.getByText('/orders/')).toBeInTheDocument();
    expect(screen.getByText('Order collection.')).toBeInTheDocument();
    expect(screen.getByLabelText('/orders/ methods')).toHaveTextContent('GET');
    expect(screen.getByLabelText('/orders/ methods')).toHaveTextContent('POST');
  });

  it('creates a route and refreshes data', async () => {
    const onRoutesChanged = vi.fn();

    render(
      <RoutePanel
        models={models}
        routes={[]}
        isLoading={false}
        error={null}
        onRoutesChanged={onRoutesChanged}
      />,
    );

    fireEvent.change(screen.getByLabelText('Model'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Route pattern'), { target: { value: '/orders/' } });
    fireEvent.click(screen.getByLabelText('POST'));
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Order collection.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add route' }));

    await waitFor(() => expect(createRoute).toHaveBeenCalledWith(expect.objectContaining({
      model: 1,
      url_pattern: '/orders/',
      methods: ['GET', 'POST'],
      description: 'Order collection.',
    })));
    expect(onRoutesChanged).toHaveBeenCalledTimes(1);
  });

  it('edits an existing route', async () => {
    render(
      <RoutePanel
        models={models}
        routes={[route]}
        isLoading={false}
        error={null}
        onRoutesChanged={vi.fn()}
      />,
    );

    const row = screen.getByText('Order collection.').closest('article');
    expect(row).not.toBeNull();

    fireEvent.click(within(row as HTMLElement).getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Route pattern'), { target: { value: '/orders/{id}/' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save route' }));

    await waitFor(() => expect(updateRoute).toHaveBeenCalledWith(12, expect.objectContaining({
      url_pattern: '/orders/{id}/',
    })));
  });

  it('requires confirmation before deleting', async () => {
    render(
      <RoutePanel
        models={models}
        routes={[route]}
        isLoading={false}
        error={null}
        onRoutesChanged={vi.fn()}
      />,
    );

    const row = screen.getByText('Order collection.').closest('article');
    fireEvent.click(within(row as HTMLElement).getByRole('button', { name: 'Delete' }));
    expect(deleteRoute).not.toHaveBeenCalled();

    fireEvent.click(within(row as HTMLElement).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(deleteRoute).toHaveBeenCalledWith(12));
  });

  it('validates route patterns and duplicate routes before calling the API', async () => {
    render(
      <RoutePanel
        models={models}
        routes={[route]}
        isLoading={false}
        error={null}
        onRoutesChanged={vi.fn()}
      />,
    );

    const patternInput = screen.getByLabelText('Route pattern');
    fireEvent.change(patternInput, { target: { value: 'orders' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add route' }));
    expect(await screen.findByText("Route pattern must start with '/'.")).toBeInTheDocument();

    fireEvent.change(patternInput, { target: { value: '/orders/' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add route' }));
    expect(await screen.findByText('This model already has a route with that pattern.')).toBeInTheDocument();
    expect(createRoute).not.toHaveBeenCalled();
  });

  it('preserves form values after an API failure', async () => {
    vi.mocked(createRoute).mockRejectedValue(new Error('Network failure'));

    render(
      <RoutePanel
        models={models}
        routes={[]}
        isLoading={false}
        error={null}
        onRoutesChanged={vi.fn()}
      />,
    );

    const patternInput = screen.getByLabelText('Route pattern');
    fireEvent.change(patternInput, { target: { value: '/customers/' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add route' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to save the route');
    expect(patternInput).toHaveValue('/customers/');
  });
});
