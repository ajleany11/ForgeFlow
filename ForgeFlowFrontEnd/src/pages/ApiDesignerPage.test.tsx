import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getApiEndpoints, updateApiEndpoint, type ApiEndpoint } from '../api/apiDesignerApi';
import { ApiDesignerPage } from './ApiDesignerPage';

vi.mock('../api/apiDesignerApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/apiDesignerApi')>()),
  getApiEndpoints: vi.fn(),
  updateApiEndpoint: vi.fn(),
}));

const currentProject = {
  id: 7,
  name: 'Demo Project',
  slug: 'demo-project',
};

const buildEndpoint = (overrides: Partial<ApiEndpoint> = {}): ApiEndpoint => ({
  id: 1,
  project: 7,
  project_name: 'Demo Project',
  name: 'Customer List',
  method: 'GET',
  method_display: 'GET',
  path: '/api/customers/',
  description: 'List customer records.',
  request_schema: null,
  request_schema_name: null,
  response_schema: 4,
  response_schema_name: 'CustomerResponse',
  route_definition: 9,
  route_path: '/customers/',
  created_at: '2026-06-22T12:00:00Z',
  updated_at: '2026-06-23T12:00:00Z',
  ...overrides,
});

const endpoints = [
  buildEndpoint(),
  buildEndpoint({
    id: 2,
    name: 'Create Customer',
    method: 'POST',
    path: '/api/customers/',
    description: 'Create a customer.',
    response_schema_name: 'CustomerCreateResponse',
  }),
];

describe('ApiDesignerPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getApiEndpoints).mockResolvedValue(endpoints);
    vi.mocked(updateApiEndpoint).mockResolvedValue(buildEndpoint());
  });

  it('shows a project-required state without calling the endpoint API', () => {
    render(<ApiDesignerPage project={null} />);

    expect(screen.getByText(/select a project before opening api designer/i)).toBeInTheDocument();
    expect(getApiEndpoints).not.toHaveBeenCalled();
  });

  it('shows loading state while endpoints load', () => {
    vi.mocked(getApiEndpoints).mockReturnValue(new Promise(() => {}));

    render(<ApiDesignerPage project={currentProject} />);

    expect(screen.getByText(/loading endpoints/i)).toBeInTheDocument();
  });

  it('shows an empty state when no endpoints exist', async () => {
    vi.mocked(getApiEndpoints).mockResolvedValue([]);

    render(<ApiDesignerPage project={currentProject} />);

    expect(await screen.findByText(/no endpoints found/i)).toBeInTheDocument();
    expect(screen.getByText(/no endpoint selected/i)).toBeInTheDocument();
  });

  it('shows an error state when endpoint fetching fails', async () => {
    vi.mocked(getApiEndpoints).mockRejectedValue(new Error('Network failure'));

    render(<ApiDesignerPage project={currentProject} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to load api endpoints/i);
  });

  it('selects the first endpoint by default when data loads', async () => {
    render(<ApiDesignerPage project={currentProject} />);

    expect(await screen.findByDisplayValue('Customer List')).toBeInTheDocument();
    expect(screen.getByDisplayValue('/api/customers/')).toBeInTheDocument();
    expect(screen.getByText('CustomerResponse')).toBeInTheDocument();
  });

  it('updates the detail panel when another endpoint is selected', async () => {
    render(<ApiDesignerPage project={currentProject} />);

    const customerListButton = (await screen.findAllByText('Customer List'))
      .map((element) => element.closest('button'))
      .find(Boolean);
    expect(customerListButton).toHaveClass('method-get', 'selected');
    const createCustomer = await screen.findByText('Create Customer');
    fireEvent.click(createCustomer);

    expect(createCustomer.closest('button')).toHaveClass('method-post', 'selected');
    expect(screen.getByDisplayValue('Create Customer')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Create a customer.')).toBeInTheDocument();
  });

  it('edits and saves endpoint details', async () => {
    vi.mocked(updateApiEndpoint).mockResolvedValue(buildEndpoint({
      name: 'Customer Index',
      method: 'PATCH',
      path: '/api/customer-index/',
      description: 'Updated endpoint.',
    }));

    render(<ApiDesignerPage project={currentProject} />);

    fireEvent.change(await screen.findByLabelText('Endpoint name'), { target: { value: 'Customer Index' } });
    fireEvent.change(screen.getByLabelText('HTTP method'), { target: { value: 'PATCH' } });
    fireEvent.change(screen.getByLabelText('Endpoint path'), { target: { value: '/api/customer-index/' } });
    fireEvent.change(screen.getByLabelText('Endpoint description'), { target: { value: 'Updated endpoint.' } });
    fireEvent.click(screen.getByRole('button', { name: /save endpoint/i }));

    await waitFor(() => {
      expect(updateApiEndpoint).toHaveBeenCalledWith(1, {
        name: 'Customer Index',
        method: 'PATCH',
        path: '/api/customer-index/',
        description: 'Updated endpoint.',
      });
    });
    expect(await screen.findByText(/endpoint saved successfully/i)).toBeInTheDocument();
    expect(screen.getAllByText('Customer Index').length).toBeGreaterThan(0);
  });

  it('keeps edits visible and shows an inline error when save fails', async () => {
    vi.mocked(updateApiEndpoint).mockRejectedValue(new Error('Save failed'));

    render(<ApiDesignerPage project={currentProject} />);

    fireEvent.change(await screen.findByLabelText('Endpoint name'), { target: { value: 'Broken Save' } });
    fireEvent.click(screen.getByRole('button', { name: /save endpoint/i }));

    expect(await screen.findByText(/save failed/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Broken Save')).toBeInTheDocument();
  });
});
