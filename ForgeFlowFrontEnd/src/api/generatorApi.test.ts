import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './api';
import {
  adaptGeneratedFileTree,
  adaptValidationResponse,
  downloadExportPackage,
  formatGeneratorApiError,
  getDeploymentReadiness,
  getGeneratedFiles,
  validateProjectForGeneration,
} from './generatorApi';
import axios from 'axios';

vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const mockedGet = vi.mocked(api.get);
const mockedPost = vi.mocked(api.post);

describe('generatorApi', () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedPost.mockReset();
  });

  it('validates a project by fetching IR and posting it to the validation endpoint', async () => {
    const ir = { models: [{ name: 'Customer' }] };
    mockedGet.mockResolvedValueOnce({ data: ir });
    mockedPost.mockResolvedValueOnce({
      data: {
        valid: false,
        errors: [{ level: 'error', message: "Model 'Order' has no fields" }],
      },
    });

    const result = await validateProjectForGeneration(7);

    expect(mockedGet).toHaveBeenCalledWith('generator/ir/', {
      params: {
        project_id: 7,
      },
    });
    expect(mockedPost).toHaveBeenCalledWith('generator/ir/validate/', ir);
    expect(result.issues[0]).toMatchObject({
      severity: 'error',
      area: 'models',
      blocking: true,
    });
  });

  it('adapts backend validation levels to frontend issues', () => {
    const result = adaptValidationResponse({
      valid: true,
      errors: [
        { level: 'warning', message: 'Workflow Main Flow has no end node' },
        { level: 'info', message: 'Page slug checked' },
      ],
    });

    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([
      expect.objectContaining({ severity: 'warning', area: 'workflow', blocking: false }),
      expect.objectContaining({ severity: 'info', area: 'ui', blocking: false }),
    ]);
  });

  it('adapts flat generated file rows into a backend tree', async () => {
    mockedGet.mockResolvedValueOnce({
      data: [
        { id: 1, app_label: 'shop', category: 'models', path: 'shop/models.py' },
        { id: 2, app_label: 'shop', category: 'serializers', path: 'shop/serializers.py' },
      ],
    });

    const tree = await getGeneratedFiles(7);

    expect(mockedGet).toHaveBeenCalledWith('generator/files/', {
      params: {
        project_id: 7,
      },
    });
    expect(tree[0].name).toBe('backend');
    expect(tree[0].children?.[0].name).toBe('shop');
    expect(tree[0].children?.[0].children?.map((node) => node.path)).toEqual([
      'backend/shop/models.py',
      'backend/shop/serializers.py',
    ]);
  });

  it('uses explicit roots while preserving legacy category inference', () => {
    const tree = adaptGeneratedFileTree([
      { id: 4, root: 'docs', app_label: '_project', category: 'documentation', path: 'README.md' },
      { id: 5, app_label: 'shop', category: 'frontend_component', path: 'src/components/Shop.tsx' },
    ]);

    expect(tree.find((node) => node.name === 'docs')?.children?.[0]).toMatchObject({
      fileId: 4,
      language: 'markdown',
      path: 'docs/README.md',
    });
    expect(tree.find((node) => node.name === 'frontend')).toBeDefined();
  });

  it('downloads the export package as a blob', async () => {
    const blob = new Blob(['zip-content'], { type: 'application/zip' });
    const createObjectUrl = vi.spyOn(window.URL, 'createObjectURL').mockReturnValue('blob:forgeflow');
    const revokeObjectUrl = vi.spyOn(window.URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    mockedGet.mockResolvedValueOnce({ data: blob });

    await downloadExportPackage(7, 'demo-project');

    expect(mockedGet).toHaveBeenCalledWith('generator/export/', {
      params: {
        project_id: 7,
      },
      responseType: 'blob',
    });
    expect(createObjectUrl).toHaveBeenCalledWith(blob);
    expect(click).toHaveBeenCalled();

    createObjectUrl.mockRestore();
    revokeObjectUrl.mockRestore();
    click.mockRestore();
  });

  it('resolves generator paths under the shared /api base URL', () => {
    const client = axios.create({ baseURL: 'http://localhost:8000/api' });

    expect(client.getUri({
      url: 'generator/files/',
      params: {
        project_id: 7,
      },
    })).toBe('http://localhost:8000/api/generator/files/?project_id=7');
  });

  it('formats backend detail from axios errors', () => {
    const message = formatGeneratorApiError({
      isAxiosError: true,
      response: {
        status: 403,
        data: {
          detail: 'You do not have access to this project.',
        },
      },
      config: {
        method: 'get',
        url: 'generator/files/',
      },
    }, 'Unable to load generated files from the backend.');

    expect(message).toBe(
      'Unable to load generated files from the backend. You do not have access to this project. (403 GET generator/files/).',
    );
  });

  it('keeps deployment readiness renderable when generated files fail to load', async () => {
    mockedGet
      .mockResolvedValueOnce({ data: { models: [] } })
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: { status: 500, data: { detail: 'Generator file list failed.' } },
        config: { method: 'get', url: 'generator/files/' },
      });
    mockedPost.mockResolvedValueOnce({ data: { valid: true, errors: [] } });

    const readiness = await getDeploymentReadiness(7);

    expect(readiness.status).toBe('needs_attention');
    expect(readiness.checks.find((check) => check.id === 'backend-files')).toMatchObject({
      status: 'warning',
      detail: expect.stringContaining('Generator file list failed.'),
    });
  });
});
