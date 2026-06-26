import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adaptGeneratedFileTree,
  downloadExportPackage,
  generateProjectFiles,
  getGeneratedFileContent,
  getGeneratedFiles,
  validateProjectForGeneration,
  type ValidationResult,
} from '../api/generatorApi';
import { GeneratedFilesPage } from './GeneratedFilesPage';

vi.mock('../api/generatorApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/generatorApi')>()),
  downloadExportPackage: vi.fn(),
  generateProjectFiles: vi.fn(),
  getGeneratedFileContent: vi.fn(),
  getGeneratedFiles: vi.fn(),
  validateProjectForGeneration: vi.fn(),
}));

const currentProject = {
  id: 7,
  name: 'Demo Project',
  slug: 'demo-project',
};

const emptyValidation: ValidationResult = {
  valid: true,
  errors: [],
  issues: [],
};

const blockingValidation: ValidationResult = {
  valid: false,
  errors: [
    {
      level: 'error',
      message: "Model 'Order' has no fields",
    },
  ],
  issues: [
    {
      id: 'validation-1',
      severity: 'error',
      area: 'models',
      message: "Model 'Order' has no fields",
      blocking: true,
    },
  ],
};

const fileTree = adaptGeneratedFileTree([
  { id: 1, app_label: 'shop', category: 'models', path: 'shop/models.py' },
]);

const backendError = (detail: string, url = 'generator/files/') => ({
  isAxiosError: true,
  response: {
    status: 403,
    data: {
      detail,
    },
  },
  config: {
    method: 'get',
    url,
  },
});

describe('GeneratedFilesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getGeneratedFiles).mockResolvedValue([]);
    vi.mocked(getGeneratedFileContent).mockResolvedValue({
      id: '1',
      path: 'backend/shop/models.py',
      language: 'python',
      content: 'class Widget(models.Model):\n    pass\n',
    });
    vi.mocked(validateProjectForGeneration).mockResolvedValue(emptyValidation);
    vi.mocked(generateProjectFiles).mockResolvedValue(fileTree);
    vi.mocked(downloadExportPackage).mockResolvedValue();
  });

  it('renders the page title and empty states before generation', async () => {
    render(<GeneratedFilesPage project={currentProject} isReviewer={false} />);

    expect(screen.getByRole('heading', { name: /generated files/i })).toBeInTheDocument();
    expect(screen.getByText(/validation has not been run/i)).toBeInTheDocument();
    expect(await screen.findByText(/no generated files yet/i)).toBeInTheDocument();
  });

  it('allows selecting generation targets', async () => {
    render(<GeneratedFilesPage project={currentProject} isReviewer={false} />);

    const reactTarget = await screen.findByLabelText(/react frontend/i);
    fireEvent.click(reactTarget);

    expect(reactTarget).not.toBeChecked();
  });

  it('shows validation issues and disables generation when blocking errors exist', async () => {
    vi.mocked(validateProjectForGeneration).mockResolvedValue(blockingValidation);

    render(<GeneratedFilesPage project={currentProject} isReviewer={false} />);

    await screen.findByText(/no generated files yet/i);
    fireEvent.click(screen.getByRole('button', { name: /run validation/i }));

    expect(await screen.findByText("Model 'Order' has no fields")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /generate files/i })).toBeDisabled();
  });

  it('generates files, shows the file tree, and displays selected file content', async () => {
    render(<GeneratedFilesPage project={currentProject} isReviewer={false} />);

    await screen.findByText(/no generated files yet/i);
    fireEvent.click(screen.getByRole('button', { name: /generate files/i }));

    expect(await screen.findByText(/generated 1 backend file/i)).toBeInTheDocument();
    expect(await screen.findByText('models.py')).toBeInTheDocument();

    await waitFor(() => {
      expect(getGeneratedFileContent).toHaveBeenCalledWith(1);
    });
    expect(await screen.findByText(/class Widget/i)).toBeInTheDocument();
  });

  it('shows backend detail when generated files fail to load', async () => {
    vi.mocked(getGeneratedFiles).mockRejectedValue(backendError('You do not have access to this project.'));

    render(<GeneratedFilesPage project={currentProject} isReviewer={false} />);

    expect(await screen.findByText(/you do not have access to this project/i)).toBeInTheDocument();
  });

  it('shows backend detail when generation fails', async () => {
    vi.mocked(generateProjectFiles).mockRejectedValue(backendError('This project has no models defined yet.', 'generator/generate/'));

    render(<GeneratedFilesPage project={currentProject} isReviewer={false} />);

    await screen.findByText(/no generated files yet/i);
    fireEvent.click(screen.getByRole('button', { name: /generate files/i }));

    expect(await screen.findByText(/this project has no models defined yet/i)).toBeInTheDocument();
  });

  it('shows backend detail when ZIP export fails', async () => {
    vi.mocked(getGeneratedFiles).mockResolvedValue(fileTree);
    vi.mocked(downloadExportPackage).mockRejectedValue(backendError('No generated files for this project yet.', 'generator/export/'));

    render(<GeneratedFilesPage project={currentProject} isReviewer={false} />);

    await screen.findByText('models.py');
    fireEvent.click(screen.getByRole('button', { name: /download zip/i }));

    await waitFor(() => {
      expect(downloadExportPackage).toHaveBeenCalledWith(7, 'demo-project');
    });
    expect(await screen.findByText(/no generated files for this project yet/i)).toBeInTheDocument();
  });
});
