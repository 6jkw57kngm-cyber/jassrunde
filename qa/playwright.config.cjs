const { defineConfig, devices } = require('@playwright/test');
const path = require('node:path');

const url = 'http://127.0.0.1:4173/jassrunde/';
module.exports = defineConfig({
  testDir: __dirname,
  testMatch: '**/*.spec.cjs',
  timeout: 45000,
  expect: { timeout: 15000 },
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list'], ['html', { open: 'never', outputFolder: path.join(__dirname, 'playwright-report') }]],
  outputDir: path.join(__dirname, 'test-results'),
  use: { baseURL: url, trace: 'retain-on-failure', screenshot: 'only-on-failure', reducedMotion: 'reduce' },
  projects: [
    { name: 'Chromium desktop', use: { ...devices['Desktop Chrome'], browserName: 'chromium' } },
    { name: 'Firefox desktop', use: { ...devices['Desktop Firefox'], browserName: 'firefox' } },
    { name: 'WebKit iPhone', use: { ...devices['iPhone 13'], browserName: 'webkit', isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } } },
    { name: 'WebKit iPad', use: { ...devices['iPad (gen 7) landscape'], browserName: 'webkit', isMobile: true, hasTouch: true, viewport: { width: 1080, height: 810 } } }
  ],
  webServer: {
    command: 'node qa/server.cjs',
    cwd: path.resolve(__dirname, '..'),
    url,
    reuseExistingServer: false,
    timeout: 30000,
  },
});
