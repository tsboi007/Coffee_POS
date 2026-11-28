/**
 * 2 nhóm test:
 *  - unit:        src/**\/*.spec.ts  - không cần DB, chạy song song
 *  - integration: test/**\/*.e2e-spec.ts - NestJS app thật + PostgreSQL test (TEST_DATABASE_URL), chạy tuần tự
 */
const base = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  transform: { '^.+\\.ts$': 'ts-jest' },
  testEnvironment: 'node',
};

/** @type {import('jest').Config} */
module.exports = {
  testTimeout: 30000,
  projects: [
    { ...base, displayName: 'unit', testMatch: ['<rootDir>/src/**/*.spec.ts'] },
    {
      ...base,
      displayName: 'integration',
      testMatch: ['<rootDir>/test/**/*.e2e-spec.ts'],
      globalSetup: '<rootDir>/test/setup/global-setup.ts',
      setupFiles: ['<rootDir>/test/setup/env.ts'],
    },
  ],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.spec.ts',
    '!src/main.ts',
    '!src/database/seed.ts',
  ],
  coverageDirectory: '../reports/coverage/backend',
  coverageReporters: ['text-summary', 'text', 'html', 'lcov', 'json-summary'],
  coverageThreshold: {
    global: { statements: 85, branches: 70, functions: 85, lines: 85 },
    './src/pricing/': { statements: 100, branches: 100, functions: 100, lines: 100 },
  },
  reporters: [
    'default',
    ['<rootDir>/test/setup/summary-reporter.js', { output: '../reports/backend-tests.json' }],
  ],
};
