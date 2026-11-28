/**
 * URL database dùng cho test. Chặn cứng: tên DB phải kết thúc bằng "_test"
 * để không bao giờ xóa nhầm database dev/production.
 */
export function testDatabaseUrl(): string {
  const url =
    process.env.TEST_DATABASE_URL ??
    'postgresql://coffeepos:coffeepos@localhost:5432/coffeepos_test?schema=public';
  const dbName = new URL(url).pathname.replace('/', '');
  if (!dbName.endsWith('_test')) {
    throw new Error(`Từ chối chạy test trên database "${dbName}". Tên DB test phải kết thúc bằng "_test".`);
  }
  return url;
}
