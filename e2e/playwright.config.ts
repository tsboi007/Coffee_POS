import { defineConfig, devices } from '@playwright/test';

/** Chạy trên hệ thống E2E riêng (docker-compose.e2e.yml), không bao giờ trỏ vào production. */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1, // các kịch bản dùng chung một DB seed, chạy tuần tự cho ổn định
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: '../reports/e2e/html', open: 'never' }],
    ['json', { outputFile: '../reports/e2e-tests.json' }],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3100',
    locale: 'vi-VN',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  outputDir: '../reports/e2e/artifacts',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
