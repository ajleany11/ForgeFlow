import { expect, test } from '@playwright/test';
import { captureDocsScreenshot, loginToDocsAccount, navigateFromSidebar, prepareCapturePage } from './helpers/docsCapture';

test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  await prepareCapturePage(page);
  await loginToDocsAccount(page);
});

test('@code-generation captures a generated source preview', async ({ page }) => {
  await navigateFromSidebar(page, 'Code Generation', 'Code Generation');
  const fileTree = page.getByRole('list', { name: 'Generated file tree' });
  await expect(fileTree).toBeVisible();
  const modelsFile = fileTree.getByRole('button', { name: 'python models.py', exact: true });
  await expect(modelsFile).toHaveCount(1);
  await modelsFile.click();
  const preview = page.getByLabel('Selected generated file content');
  await expect(preview).toContainText('class Asset');
  await captureDocsScreenshot(page, 'generatedFile', 'Code Generation / Generate safely');
});

test('@project-settings captures the general settings tab', async ({ page }) => {
  await navigateFromSidebar(page, 'Project Settings', 'Project Settings');
  await expect(page).toHaveURL(/\?tab=general#project-settings$/);
  await expect(page.getByRole('tab', { name: /General/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Project Details' })).toBeVisible();
  await captureDocsScreenshot(page, 'projectSettings', 'Project Settings / General');
});
