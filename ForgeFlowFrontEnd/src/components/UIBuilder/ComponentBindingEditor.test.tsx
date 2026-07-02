import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getApiEndpoints } from '../../api/apiDesignerApi';
import { getModelDefinitions } from '../../api/modelsApi';
import { createComponentBinding, getComponentBindings } from '../../api/uiBuilderApi';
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
  });

  it('loads available sources and saves the stable model binding convention', async () => {
    render(<ComponentBindingEditor componentId={4} projectId={3} isReviewer={false} />);

    const select = await screen.findByRole('combobox');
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
});
