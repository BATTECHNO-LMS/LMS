const { defineConfig } = require('@playwright/test');
const path = require('path');

const FE_ROOT = path.join(__dirname, '../..');

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: '**/*.spec.cjs',
  timeout: 60_000,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    trace: 'off',
    video: 'off',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npx --yes vite preview --host 127.0.0.1 --port 4173 --strictPort',
    cwd: FE_ROOT,
    port: 4173,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
