import { expect, test } from '@playwright/test';
import { captureDocsScreenshot, loginToDocsAccount, prepareCapturePage } from './helpers/docsCapture';

test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  await prepareCapturePage(page);
  await loginToDocsAccount(page);
});

test('@getting-started captures the seeded project dashboard', async ({ page }) => {
  await expect(page.getByText('Project Progress', { exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByText('Asset Operations MVP', { exact: true })).toBeVisible();
  await captureDocsScreenshot(page, 'dashboard', 'Dashboard / Use the dashboard');
});

test('@getting-started captures the create-project form without submitting', async ({ page }) => {
  await page.getByRole('button', { name: /Asset Operations Platform/ }).click();
  const projectMenu = page.getByRole('region', { name: 'Switch or create project' });
  await expect(projectMenu).toBeVisible();
  await projectMenu.getByRole('button', { name: 'Create new project' }).click();
  await expect(page.getByRole('heading', { name: 'Create project' })).toBeVisible();
  await page.getByLabel('Project name').fill('Sample Operations App');
  await page.getByLabel('Description').fill('A fictional operations workspace used for documentation capture.');
  await expect(page.getByLabel('Slug')).toHaveValue('sample-operations-app');
  await captureDocsScreenshot(page, 'createProject', 'Accounts and projects / Create a project');
});
