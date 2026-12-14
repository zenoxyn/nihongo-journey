import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  reporter: 'line',
  workers: process.env.CI ? 2 : 1,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-pixel',
      testMatch: /device-smoke\.spec\.ts/,
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'mobile-iphone',
      testMatch: /device-smoke\.spec\.ts/,
      // iPhone descriptor (viewport/UA/isMobile) on the chromium engine:
      // layout dynamics under test are engine-agnostic and WebKit binaries
      // are heavyweight in CI.
      use: { ...devices['iPhone 12'], browserName: 'chromium' },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
