import { expect, test } from '@playwright/test';
import { captureDocsScreenshot, loginToDocsAccount, navigateFromSidebar, prepareCapturePage, waitForGraph } from './helpers/docsCapture';

test('@architecture captures the seeded architecture canvas and details', async ({ page }) => {
  await prepareCapturePage(page);
  await loginToDocsAccount(page);
  await navigateFromSidebar(page, 'Architecture', 'Architecture Designer');
  await waitForGraph(page, 5);

  const assetApiNode = page.locator('.react-flow__node').filter({ hasText: 'Asset API' });
  await expect(assetApiNode).toHaveCount(1);
  await assetApiNode.click();
  await expect(page.locator('.ff-architecture-detail-card').getByRole('heading', { name: 'Asset API' })).toBeVisible();
  await page.getByRole('button', { name: 'Fit View' }).click();
  await waitForGraph(page, 5);
  await captureDocsScreenshot(page, 'architecture', 'Architecture Designer / Create a diagram');
});
