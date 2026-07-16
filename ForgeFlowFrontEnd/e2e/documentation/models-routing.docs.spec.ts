import { expect, test } from '@playwright/test';
import { captureDocsScreenshot, loginToDocsAccount, navigateFromSidebar, prepareCapturePage, waitForGraph } from './helpers/docsCapture';

test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  await prepareCapturePage(page);
  await loginToDocsAccount(page);
});

test('@models-routing captures the Asset field editor', async ({ page }) => {
  await navigateFromSidebar(page, 'Models & Routing', 'Models & Routing');
  const assetCard = page.locator('article.ff-model-card').filter({ has: page.getByRole('heading', { name: 'Asset', exact: true }) });
  await expect(assetCard).toHaveCount(1);
  await assetCard.getByRole('button', { name: 'Manage fields' }).click();
  await expect(page.getByRole('dialog', { name: 'Asset fields' })).toBeVisible();
  await expect(page.getByText('asset_tag', { exact: true })).toBeVisible();
  await captureDocsScreenshot(page, 'modelFields', 'Models & Routing / Models and fields');
});

test('@models-routing captures the seeded database ERD', async ({ page }) => {
  await navigateFromSidebar(page, 'Database Explorer', 'Database Explorer');
  await waitForGraph(page, 3);
  const assetTable = page.getByRole('article', { name: 'Inspect Asset', exact: true });
  await expect(assetTable).toBeVisible();
  await assetTable.click();
  await expect(page.getByRole('complementary', { name: 'Asset details' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset View' }).click();
  await waitForGraph(page, 3);
  await captureDocsScreenshot(page, 'databaseErd', 'Database Explorer / Inspect the ERD');
});
