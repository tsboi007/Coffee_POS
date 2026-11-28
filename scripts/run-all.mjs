#!/usr/bin/env node
/**
 * Chạy toàn bộ kiểm thử theo thứ tự và xuất reports/TEST_REPORT.md.
 *   node scripts/run-all.mjs            # đủ mọi bước (kể cả E2E + load test)
 *   node scripts/run-all.mjs --no-e2e   # chỉ static + unit/integration + audit
 *   node scripts/run-all.mjs --no-perf  # bỏ load test
 *   node scripts/run-all.mjs --keep     # giữ hệ thống E2E sau khi chạy
 * Chỉ dùng DB test (coffeepos_test) và hệ thống E2E tmpfs. Không deploy.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const args = new Set(process.argv.slice(2));
const E2E = 'docker compose -p coffeepos-e2e -f docker-compose.yml -f docker-compose.e2e.yml';
mkdirSync('reports', { recursive: true });

const steps = [];
function run(id, name, cmd, cwd = '.', { optional = false } = {}) {
  const t0 = Date.now();
  process.stdout.write(`\n▶ [${id}] ${name}\n  $ ${cmd}${cwd !== '.' ? `   (cwd: ${cwd})` : ''}\n`);
  const r = spawnSync(cmd, { cwd, shell: true, stdio: 'inherit', env: { ...process.env, FORCE_COLOR: '0' } });
  const status = r.status === 0 ? 'PASS' : optional ? 'WARN' : 'FAIL';
  steps.push({ id, name, cmd, status, seconds: Math.round((Date.now() - t0) / 1000) });
  process.stdout.write(`  → ${status} (${steps.at(-1).seconds}s)\n`);
  return r.status === 0;
}

// 1. Static analysis
run('1', 'Backend ESLint', 'npm run lint -- --max-warnings 0', 'backend');
run('1', 'Backend TypeScript', 'npm run typecheck', 'backend');
run('1', 'Frontend ESLint', 'npm run lint -- --max-warnings 0', 'frontend');
run('1', 'Frontend TypeScript', 'npm run typecheck', 'frontend');
// 2,4,5,7,8,9,12,14 - backend
run('2·4·5·7·8·9·12·14', 'Backend unit + integration (PostgreSQL test) + coverage', 'npm run test:cov', 'backend');
// 2,3,14 - frontend
run('2·3·14', 'Frontend unit + component + coverage', 'npm run test:cov', 'frontend');
// 9 - dependency audit: chặn critical, cảnh báo high
run('9', 'npm audit backend (prod, chặn critical)', 'npm audit --omit=dev --audit-level=critical', 'backend');
run('9', 'npm audit frontend (prod, chặn critical)', 'npm audit --omit=dev --audit-level=critical', 'frontend');
run('9', 'npm audit backend (prod, mức high - cảnh báo)', 'npm audit --omit=dev --audit-level=high', 'backend', { optional: true });
run('9', 'npm audit frontend (prod, mức high - cảnh báo)', 'npm audit --omit=dev --audit-level=high', 'frontend', { optional: true });

if (!args.has('--no-e2e')) {
  run('-', 'Dựng hệ thống E2E sạch (DB tmpfs)', `${E2E} down -v && ${E2E} up -d --build --wait`);
  run('13', 'Smoke test', 'node scripts/smoke.mjs');
  run('6·7·11', 'E2E + Accessibility (Playwright + axe)', 'npx playwright test', 'e2e');
  if (!args.has('--no-perf')) run('10', 'Load test giờ cao điểm (k6)', 'node scripts/perf.mjs');
  if (!args.has('--keep')) run('-', 'Dọn hệ thống E2E', `${E2E} down -v`);
}

// ---------- Báo cáo ----------
const read = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
const pct = (x) => `${x.pct}%`;
const be = read('reports/backend-tests.json');
const fe = read('reports/frontend-tests.json');
const e2e = read('reports/e2e-tests.json');
const smoke = read('reports/smoke.json');
const perf = read('reports/perf-summary.json');
const beCov = read('reports/coverage/backend/coverage-summary.json')?.total;
const feCov = read('reports/coverage/frontend/coverage-summary.json')?.total;

const L = [];
L.push('# Báo cáo kiểm thử CoffeePOS', '', `Thời điểm: ${new Date().toLocaleString('vi-VN')}`, '');
L.push('## Các bước', '', '| Hạng mục | Bước | Kết quả | Thời gian |', '|---|---|---|---|');
for (const s of steps) L.push(`| ${s.id} | ${s.name} | ${s.status === 'PASS' ? '✅ PASS' : s.status === 'WARN' ? '⚠️ WARN' : '❌ FAIL'} | ${s.seconds}s |`);

L.push('', '## Số lượng test', '', '| Bộ test | Tổng | Pass | Fail | Ghi chú |', '|---|---|---|---|---|');
if (be) L.push(`| Backend (Jest) | ${be.total} | ${be.passed} | ${be.failed} | ${be.todo} todo = lỗ hổng đã biết |`);
if (fe) L.push(`| Frontend (Vitest) | ${fe.numTotalTests} | ${fe.numPassedTests} | ${fe.numFailedTests} | |`);
if (e2e) L.push(`| E2E + a11y (Playwright) | ${e2e.stats.expected + e2e.stats.unexpected + e2e.stats.flaky} | ${e2e.stats.expected} | ${e2e.stats.unexpected} | flaky: ${e2e.stats.flaky} |`);
if (smoke) {
  const ok = smoke.results.filter((r) => r.status === 'PASS').length;
  L.push(`| Smoke | ${smoke.results.length} | ${ok} | ${smoke.results.length - ok} | |`);
}

if (be) {
  L.push('', '### Backend theo file', '', '| File | Pass | Fail | Todo |', '|---|---|---|---|');
  for (const s of be.suites) L.push(`| \`${s.file}\` | ${s.passed} | ${s.failed} | ${s.todo} |`);
}

L.push('', '## Coverage', '', '| Phần | Statements | Branches | Functions | Lines |', '|---|---|---|---|---|');
if (beCov) L.push(`| Backend | ${pct(beCov.statements)} | ${pct(beCov.branches)} | ${pct(beCov.functions)} | ${pct(beCov.lines)} |`);
if (feCov) L.push(`| Frontend* | ${pct(feCov.statements)} | ${pct(feCov.branches)} | ${pct(feCov.functions)} | ${pct(feCov.lines)} |`);
L.push('', '\\* Frontend: màn Quầy pha, Sản phẩm, Hóa đơn được phủ bằng E2E, không tính vào coverage Vitest. Ngưỡng áp theo thư mục trong `frontend/vitest.config.mts`.');
L.push('', 'Báo cáo HTML: `reports/coverage/backend/index.html`, `reports/coverage/frontend/index.html`, `reports/e2e/html/index.html`.');

if (perf) {
  const m = perf.metrics;
  const d = m['http_req_duration{name:create_order}'];
  const l = m['http_req_duration{name:list_products}'];
  L.push('', '## Hiệu năng (k6, 20 người dùng đồng thời)', '', '| Chỉ số | Giá trị | Ngưỡng |', '|---|---|---|');
  L.push(`| Tổng request | ${m.http_reqs.count} | |`);
  L.push(`| Tỉ lệ lỗi | ${(m.http_req_failed.value * 100).toFixed(2)}% | < 1% |`);
  L.push(`| Tạo đơn p95 | ${Math.round(d['p(95)'])} ms | < 500 ms |`);
  L.push(`| Xem món p95 | ${Math.round(l['p(95)'])} ms | < 300 ms |`);
  L.push(`| Số đơn tạo được | ${m.iterations.count} | (thực tế ~150 đơn/ngày) |`);
}

writeFileSync('reports/TEST_REPORT.md', L.join('\n') + '\n');
const failed = steps.filter((s) => s.status === 'FAIL');
console.log(`\n=== ${steps.length - failed.length}/${steps.length} bước không FAIL. Báo cáo: reports/TEST_REPORT.md`);
process.exit(failed.length ? 1 : 0);
