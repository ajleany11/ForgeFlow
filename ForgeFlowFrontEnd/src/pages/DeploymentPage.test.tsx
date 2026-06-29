import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  downloadExportPackage,
  getDeploymentReadiness,
  type DeploymentReadiness,
} from '../api/generatorApi';
import { DeploymentPage } from './DeploymentPage';

vi.mock('../api/generatorApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/generatorApi')>()),
  downloadExportPackage: vi.fn(),
  getDeploymentReadiness: vi.fn(),
}));

const currentProject = {
  id: 7,
  name: 'Demo Project',
  slug: 'demo-project',
};

const readiness: DeploymentReadiness = {
  status: 'ready',
  checks: [
    {
      id: 'validation',
      label: 'Project validates successfully',
      status: 'passed',
      detail: 'The project generation IR passes validation.',
    },
  ],
  environmentVariables: [
    {
      key: 'DJANGO_SECRET_KEY',
      required: true,
      example: 'replace-with-a-secure-secret-key',
      description: 'Secret key used by the generated Django project.',
    },
  ],
  setupCommands: ['python manage.py migrate', 'npm run dev'],
  deploymentFiles: [
    {
      name: 'Django app files',
      path: 'backend/<app>/',
      purpose: 'Generated backend source files.',
      included: true,
    },
  ],
};

const backendError = (detail: string) => ({
  isAxiosError: true,
  response: {
    status: 403,
    data: {
      detail,
    },
  },
  config: {
    method: 'get',
    url: 'generator/ir/',
  },
});

describe('DeploymentPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDeploymentReadiness).mockResolvedValue(readiness);
    vi.mocked(downloadExportPackage).mockResolvedValue();
  });

  it('renders readiness status, checklist, env vars, setup commands, and deployment files', async () => {
    render(<DeploymentPage project={currentProject} onNavigate={vi.fn()} />);

    expect(screen.getByRole('heading', { name: /deployment readiness/i })).toBeInTheDocument();
    expect(await screen.findByText('Ready')).toBeInTheDocument();
    expect(screen.getByText('Project validates successfully')).toBeInTheDocument();
    expect(screen.getByText('DJANGO_SECRET_KEY')).toBeInTheDocument();
    expect(screen.getByText('python manage.py migrate')).toBeInTheDocument();
    expect(screen.getByText('Django app files')).toBeInTheDocument();
  });

  it('shows an empty export state when generation has not run', async () => {
    vi.mocked(getDeploymentReadiness).mockResolvedValue({
      ...readiness,
      status: 'needs_attention',
      deploymentFiles: readiness.deploymentFiles.map((file) => ({ ...file, included: false })),
    });

    render(<DeploymentPage project={currentProject} onNavigate={vi.fn()} />);

    expect(await screen.findByText(/no generated export is available yet/i)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /download zip/i })[0]).toBeDisabled();
  });

  it('shows backend detail when readiness validation fails', async () => {
    vi.mocked(getDeploymentReadiness).mockRejectedValue(backendError('You do not have access to this project.'));

    render(<DeploymentPage project={currentProject} onNavigate={vi.fn()} />);

    expect(await screen.findByText(/you do not have access to this project/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('navigates back to Code Generation from the final export call to action', async () => {
    const onNavigate = vi.fn();
    render(<DeploymentPage project={currentProject} onNavigate={onNavigate} />);

    await screen.findByText('Ready');
    fireEvent.click(screen.getAllByRole('button', { name: /open code generation/i })[0]);

    expect(onNavigate).toHaveBeenCalledWith('Code Generation');
  });
});
