import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    reporters: ['default', 'json'],
    outputFile: { json: '../reports/frontend-tests.json' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/app/layout.tsx', 'src/lib/types.ts', 'src/test-utils.ts'],
      reportsDirectory: '../reports/coverage/frontend',
      reporter: ['text-summary', 'text', 'html', 'lcov', 'json-summary'],
      // Màn bar/products/receipt được phủ bằng E2E (Playwright), không lặp lại ở component test.
      thresholds: {
        'src/lib/**': { statements: 90, branches: 85, functions: 90, lines: 90 },
        'src/components/**': { statements: 90, branches: 80, functions: 90, lines: 90 },
        'src/app/login/**': { statements: 90, branches: 80, functions: 90, lines: 90 },
        'src/app/(app)/checkout/**': { statements: 80, branches: 70, functions: 75, lines: 80 },
      },
    },
  },
});
