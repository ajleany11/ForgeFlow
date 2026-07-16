import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/documentation',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 12_000 },
  reporter: [['list']],
  outputDir: '../var/demo/playwright-results',
  use: {
    baseURL: 'http://127.0.0.1:8080',
    browserName: 'chromium',
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'off',
    video: 'off',
  },
  webServer: {
    command: 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File ..\\scripts\\docs\\serve-docs-demo.ps1',
    url: 'http://127.0.0.1:8080/api/auth/test/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
