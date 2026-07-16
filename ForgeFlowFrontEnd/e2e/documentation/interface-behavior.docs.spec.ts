import { expect, test } from '@playwright/test';
import { captureDocsScreenshot, loginToDocsAccount, navigateFromSidebar, prepareCapturePage, waitForGraph } from './helpers/docsCapture';

test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  await prepareCapturePage(page);
  await loginToDocsAccount(page);
});

test('@ui-builder captures the selected Active Assets component', async ({ page }) => {
  await navigateFromSidebar(page, 'UI Builder', 'UI Builder');
  await expect(page.getByRole('button', { name: /Asset Operations Dashboard/ })).toBeVisible();
  const componentTree = page.getByRole('region', { name: 'Asset Operations Dashboard component tree' });
  await componentTree.getByRole('button', { name: /Active Assets/ }).click();
  await expect(page.getByRole('heading', { name: 'Component Settings' })).toBeVisible();
  await captureDocsScreenshot(page, 'uiBuilder', 'UI Builder / Build a page');
});

test('@workflows captures the Maintenance Approval node properties', async ({ page }) => {
  await navigateFromSidebar(page, 'Workflows', 'Workflow Designer');
  await waitForGraph(page, 5);
  await expect(page.getByLabel('Workflow toolbar').getByText('Active', { exact: true })).toBeVisible();
  const approvalNode = page.locator('.react-flow__node').filter({ hasText: 'Manager approval' });
  await expect(approvalNode).toHaveCount(1);
  await approvalNode.click();
  await expect(page.getByRole('heading', { name: 'Node Properties' })).toBeVisible();
  await captureDocsScreenshot(page, 'workflow', 'Workflow Designer / Create a workflow');
});

test('@api-designer captures endpoint details and linked schemas', async ({ page }) => {
  await navigateFromSidebar(page, 'API Designer', 'API Designer');
  const endpointList = page.getByRole('complementary', { name: 'API endpoints' });
  const endpoint = endpointList.getByRole('button').filter({ hasText: 'POST' }).filter({ hasText: '/api/maintenance-requests/' });
  await expect(endpoint).toHaveCount(1);
  await endpoint.click();
  await expect(page.getByLabel('HTTP method')).toHaveValue('POST');
  await expect(page.getByLabel('Endpoint path')).toHaveValue('/api/maintenance-requests/');
  await expect(page.getByText('Demo Asset Request', { exact: true })).toBeVisible();
  await captureDocsScreenshot(page, 'apiDesigner', 'API Designer / Define an endpoint');
});
