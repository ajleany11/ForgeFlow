import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import { getFeaturePageData } from './featurePagesApi';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
  },
}));

const mockedGet = vi.mocked(api.get);

describe('getFeaturePageData', () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  it('requests the authenticated ModelDefinition endpoint', async () => {
    mockedGet
      .mockResolvedValueOnce({ data: { page: 'Models & Routing', status: 'ready', description: 'Live metadata' } })
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [] });

    await getFeaturePageData('Models & Routing');

    expect(mockedGet).toHaveBeenCalledWith('/models-routing/models/');
    expect(mockedGet).toHaveBeenCalledTimes(4);
  });

  it('scopes models, relationships, and routes to the active project', async () => {
    mockedGet
      .mockResolvedValueOnce({ data: { page: 'Models & Routing', status: 'ready', description: 'Live metadata' } })
      .mockResolvedValueOnce({
        data: [
          { id: 1, name: 'Customer', app_label: 'sales', description: '', project: 10, fields: [] },
          { id: 2, name: 'Order', app_label: 'sales', description: '', project: 10, fields: [] },
          { id: 3, name: 'Ticket', app_label: 'support', description: '', project: 20, fields: [] },
        ],
      })
      .mockResolvedValueOnce({
        data: [
          {
            id: 1,
            from_model: 1,
            from_model_name: 'Customer',
            from_model_app_label: 'sales',
            to_model: 2,
            to_model_name: 'Order',
            to_model_app_label: 'sales',
            relationship_type: 'fk',
            required: false,
          },
          {
            id: 2,
            from_model: 1,
            from_model_name: 'Customer',
            from_model_app_label: 'sales',
            to_model: 3,
            to_model_name: 'Ticket',
            to_model_app_label: 'support',
            relationship_type: 'fk',
            required: false,
          },
        ],
      })
      .mockResolvedValueOnce({
        data: [
          {
            id: 1,
            model: 1,
            model_name: 'Customer',
            model_app_label: 'sales',
            project: 10,
            url_pattern: '/customers/',
            methods: ['GET'],
          },
          {
            id: 2,
            model: 3,
            model_name: 'Ticket',
            model_app_label: 'support',
            project: 20,
            url_pattern: '/tickets/',
            methods: ['GET'],
          },
          {
            id: 3,
            model: 2,
            model_name: 'Order',
            model_app_label: 'sales',
            project: null,
            url_pattern: '/orders/',
            methods: ['POST'],
          },
        ],
      });

    const data = await getFeaturePageData('Models & Routing', {
      id: 10,
      name: 'Sales',
      slug: 'sales',
    });

    expect(data.models.map((model) => model.id)).toEqual([1, 2]);
    expect(data.relationships.map((relationship) => relationship.id)).toEqual([1]);
    expect(data.routes.map((route) => route.id)).toEqual([1, 3]);
  });

  it('returns empty project data when no active project id is available', async () => {
    mockedGet
      .mockResolvedValueOnce({ data: { page: 'Models & Routing', status: 'ready', description: 'Live metadata' } })
      .mockResolvedValueOnce({
        data: [{ id: 1, name: 'Customer', app_label: 'sales', description: '', project: 10, fields: [] }],
      })
      .mockResolvedValueOnce({
        data: [{
          id: 1,
          from_model: 1,
          from_model_name: 'Customer',
          from_model_app_label: 'sales',
          to_model: 1,
          to_model_name: 'Customer',
          to_model_app_label: 'sales',
          relationship_type: 'fk',
          required: false,
        }],
      })
      .mockResolvedValueOnce({
        data: [{
          id: 1,
          model: 1,
          model_name: 'Customer',
          model_app_label: 'sales',
          project: 10,
          url_pattern: '/customers/',
          methods: ['GET'],
        }],
      });

    const data = await getFeaturePageData('Models & Routing', null);

    expect(data.models).toEqual([]);
    expect(data.relationships).toEqual([]);
    expect(data.routes).toEqual([]);
  });
});
