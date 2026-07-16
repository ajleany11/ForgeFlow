import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { expect, type Page } from '@playwright/test';

const VIEWPORT = { width: 1440, height: 900 } as const;
const repositoryRoot = fileURLToPath(new URL('../../../../', import.meta.url));
const consoleProblems = new WeakMap<Page, string[]>();

export const screenshots = {
  createProject: 'getting-started/assets/create-project-form.png',
  dashboard: 'product/assets/project-dashboard.png',
  architecture: 'design/assets/architecture-designer-canvas.png',
  modelFields: 'design/assets/models-routing-asset-fields.png',
  databaseErd: 'design/assets/database-explorer-erd.png',
  uiBuilder: 'design/assets/ui-builder-component-tree.png',
  workflow: 'design/assets/workflow-node-properties.png',
  apiDesigner: 'design/assets/api-designer-endpoint-editor.png',
  generatedFile: 'development/assets/generated-file-preview.png',
  projectSettings: 'settings/assets/project-settings-general.png',
} as const;

export type ScreenshotKey = keyof typeof screenshots;

export async function prepareCapturePage(page: Page) {
  const problems: string[] = [];
  consoleProblems.set(page, problems);
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      problems.push(`${message.type()}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  await page.emulateMedia({ reducedMotion: 'reduce' });
}

export async function loginToDocsAccount(page: Page) {
  const username = process.env.FORGEFLOW_DOCS_USERNAME || 'forgeflow-demo';
  const password = process.env.FORGEFLOW_DOCS_PASSWORD;
  if (!password) throw new Error('FORGEFLOW_DOCS_PASSWORD is required for documentation capture.');

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'ForgeFlow Sign In' })).toBeVisible();
  await page.getByPlaceholder('Username').fill(username);
  await page.getByPlaceholder('Password').fill(password);
  await Promise.all([
    page.waitForResponse((response) => response.url().includes('/api/auth/login/') && response.ok()),
    page.getByRole('button', { name: 'Log In' }).click(),
  ]);
  await expect(page.getByRole('heading', { name: /^Hello,/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Asset Operations Platform/ })).toBeVisible();
  await expect(page.locator('.ff-state-banner.error')).toHaveCount(0);
}

export async function navigateFromSidebar(page: Page, label: string, heading: string) {
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  const link = navigation.getByRole('link', { name: label, exact: true });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  await expect(page.locator('.ff-state-banner.error')).toHaveCount(0);
}

export async function waitForGraph(page: Page, expectedNodes: number) {
  await expect(page.locator('.react-flow__node')).toHaveCount(expectedNodes);
  const viewport = page.locator('.react-flow__viewport');
  await expect(viewport).toBeVisible();
  let previousTransform = '';
  await expect.poll(async () => {
    const currentTransform = await viewport.getAttribute('style') || '';
    const isStable = currentTransform === previousTransform && currentTransform.includes('transform');
    previousTransform = currentTransform;
    return isStable;
  }).toBe(true);
}

async function assertSafeRenderedState(page: Page) {
  await expect(page.locator('.ff-state-banner.error')).toHaveCount(0);
  await expect(page.locator('vite-error-overlay, #webpack-dev-server-client-overlay')).toHaveCount(0);
  await page.evaluate(async () => { await document.fonts.ready; });

  const visibleText = await page.locator('body').innerText();
  expect(visibleText, 'Visible email address found in documentation screenshot state')
    .not.toMatch(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i);
  expect(visibleText, 'Visible token-like value found in documentation screenshot state')
    .not.toMatch(/\b(?:access|refresh)[_-]?token\b\s*[:=]\s*\S+/i);
  expect(consoleProblems.get(page) || [], 'Unexpected browser console output').toEqual([]);
}

export async function captureDocsScreenshot(page: Page, key: ScreenshotKey, section: string) {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation-delay: 0s !important;
        animation-duration: 0s !important;
        caret-color: transparent !important;
        scroll-behavior: auto !important;
        transition-delay: 0s !important;
        transition-duration: 0s !important;
      }
    `,
  });
  await assertSafeRenderedState(page);
  expect(page.viewportSize()).toEqual(VIEWPORT);

  const target = join(repositoryRoot, 'documentation', 'user-guide', screenshots[key]);
  await mkdir(dirname(target), { recursive: true });
  const png = await page.screenshot({ path: target, fullPage: false, animations: 'disabled', caret: 'hide', scale: 'css' });
  expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
  expect(png.readUInt32BE(16)).toBe(VIEWPORT.width);
  expect(png.readUInt32BE(20)).toBe(VIEWPORT.height);
  console.log(`[docs-capture] ${section}: ${target}`);
}
