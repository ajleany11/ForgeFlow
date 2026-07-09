import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getApiEndpoints } from '../../api/apiDesignerApi';
import { getModelDefinitions } from '../../api/modelsApi';
import {
  createComponentBinding,
  deleteComponentBinding,
  getComponentBindings,
  updateComponentBinding,
} from '../../api/uiBuilderApi';
import { ComponentBindingEditor } from './ComponentBindingEditor';

vi.mock('../../api/apiDesignerApi', () => ({ getApiEndpoints: vi.fn() }));
vi.mock('../../api/modelsApi', () => ({ getModelDefinitions: vi.fn() }));
vi.mock('../../api/uiBuilderApi', () => ({
  createComponentBinding: vi.fn(),
  deleteComponentBinding: vi.fn(),
  getComponentBindings: vi.fn(),
  updateComponentBinding: vi.fn(),
}));

describe('ComponentBindingEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getModelDefinitions).mockResolvedValue([
      { id: 7, project: 3, name: 'Book', app_label: 'library', description: '', fields: [] },
    ]);
    vi.mocked(getApiEndpoints).mockResolvedValue([
      { id: 9, name: 'List books', method: 'GET', path: '/library/books/' },
    ]);
    vi.mocked(getComponentBindings).mockResolvedValue([]);
    vi.mocked(createComponentBinding).mockResolvedValue({
      id: 11,
      component: 4,
      binding_type: 'context',
      source: 'model:7',
      property_name: 'data',
      settings: {},
    });
    vi.mocked(updateComponentBinding).mockResolvedValue({
      id: 11,
      component: 4,
      binding_type: 'context',
      source: 'endpoint:9',
      property_name: 'data',
      settings: {},
    });
    vi.mocked(deleteComponentBinding).mockResolvedValue();
  });

  it('loads available sources and creates the stable model binding convention', async () => {
    render(<ComponentBindingEditor componentId={4} projectId={3} isReviewer={false} />);

    const select = await screen.findByRole('combobox');
    expect(screen.getByRole('heading', { name: 'Generated data source' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'library.Book' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'GET /library/books/' })).toBeInTheDocument();

    fireEvent.change(select, { target: { value: 'model:7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Binding' }));

    await waitFor(() => expect(createComponentBinding).toHaveBeenCalledWith(4, {
      binding_type: 'context',
      source: 'model:7',
      property_name: 'data',
      settings: {},
    }));
    expect(await screen.findByText('Data binding saved.')).toBeInTheDocument();
  }, 15000);

  it('updates an existing model binding to an API endpoint source', async () => {
    vi.mocked(getComponentBindings).mockResolvedValue([
      {
        id: 11,
        component: 4,
        binding_type: 'context',
        source: 'model:7',
        property_name: 'data',
        settings: {},
      },
    ]);

    render(<ComponentBindingEditor componentId={4} projectId={3} isReviewer={false} />);

    const select = await screen.findByRole('combobox');
    expect(select).toHaveValue('model:7');
    fireEvent.change(select, { target: { value: 'endpoint:9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Binding' }));

    await waitFor(() => expect(updateComponentBinding).toHaveBeenCalledWith(4, 11, { source: 'endpoint:9' }));
    expect(createComponentBinding).not.toHaveBeenCalled();
    expect(deleteComponentBinding).not.toHaveBeenCalled();
    expect(await screen.findByText('Data binding saved.')).toBeInTheDocument();
  });

  it('clears an existing binding when no data source is selected', async () => {
    vi.mocked(getComponentBindings).mockResolvedValue([
      {
        id: 11,
        component: 4,
        binding_type: 'context',
        source: 'model:7',
        property_name: 'data',
        settings: {},
      },
    ]);

    render(<ComponentBindingEditor componentId={4} projectId={3} isReviewer={false} />);

    const select = await screen.findByRole('combobox');
    fireEvent.change(select, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Binding' }));

    await waitFor(() => expect(deleteComponentBinding).toHaveBeenCalledWith(4, 11));
    expect(createComponentBinding).not.toHaveBeenCalled();
    expect(updateComponentBinding).not.toHaveBeenCalled();
    expect(await screen.findByText('Data binding saved.')).toBeInTheDocument();
  });

  it('shows a save failure when creating a binding fails', async () => {
    vi.mocked(createComponentBinding).mockRejectedValueOnce(new Error('Create failed'));

    render(<ComponentBindingEditor componentId={4} projectId={3} isReviewer={false} />);

    const select = await screen.findByRole('combobox');
    fireEvent.change(select, { target: { value: 'model:7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Binding' }));

    expect(await screen.findByText('Unable to save this data binding.')).toBeInTheDocument();
  });

  it('shows a save failure when updating a binding fails', async () => {
    vi.mocked(getComponentBindings).mockResolvedValue([
      {
        id: 11,
        component: 4,
        binding_type: 'context',
        source: 'model:7',
        property_name: 'data',
        settings: {},
      },
    ]);
    vi.mocked(updateComponentBinding).mockRejectedValueOnce(new Error('Update failed'));

    render(<ComponentBindingEditor componentId={4} projectId={3} isReviewer={false} />);

    const select = await screen.findByRole('combobox');
    fireEvent.change(select, { target: { value: 'endpoint:9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Binding' }));

    expect(await screen.findByText('Unable to save this data binding.')).toBeInTheDocument();
  });

  it('shows a save failure when clearing a binding fails', async () => {
    vi.mocked(getComponentBindings).mockResolvedValue([
      {
        id: 11,
        component: 4,
        binding_type: 'context',
        source: 'model:7',
        property_name: 'data',
        settings: {},
      },
    ]);
    vi.mocked(deleteComponentBinding).mockRejectedValueOnce(new Error('Delete failed'));

    render(<ComponentBindingEditor componentId={4} projectId={3} isReviewer={false} />);

    const select = await screen.findByRole('combobox');
    fireEvent.change(select, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Binding' }));

    expect(await screen.findByText('Unable to save this data binding.')).toBeInTheDocument();
  });
});
