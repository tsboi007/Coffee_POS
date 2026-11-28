import { execSync } from 'child_process';
import { testDatabaseUrl } from './test-db-url';

/**
 * Chạy 1 lần trước nhóm integration: áp migration lên DB test (không phá hủy dữ liệu).
 * Mỗi file test tự TRUNCATE và nạp lại dữ liệu cố định qua resetDatabase() trong test/helpers.ts.
 */
export default async function globalSetup() {
  const url = testDatabaseUrl();
  execSync('npx prisma migrate deploy', {
    stdio: 'pipe',
    env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: '1' },
  });
}
