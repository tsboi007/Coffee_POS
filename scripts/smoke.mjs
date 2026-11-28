#!/usr/bin/env node
/**
 * Smoke test sau khi dựng hệ thống: kiểm tra nhanh các đường sống còn.
 * Mặc định trỏ hệ thống E2E (3100/4100). Không ghi dữ liệu.
 *   FRONTEND_URL=http://localhost:3100 API_URL=http://localhost:4100 node scripts/smoke.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const FRONTEND = process.env.FRONTEND_URL ?? 'http://localhost:3100';
const API = process.env.API_URL ?? 'http://localhost:4100';
const USER = process.env.SMOKE_USER ?? 'thungan1';
const PASS = process.env.SMOKE_PASS ?? 'thungan123';

const results = [];
let token = '';

async function check(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, status: 'PASS', ms: Date.now() - t0 });
    console.log(`PASS  ${name}  (${Date.now() - t0}ms)`);
  } catch (e) {
    results.push({ name, status: 'FAIL', ms: Date.now() - t0, error: String(e.message ?? e) });
    console.log(`FAIL  ${name}  → ${e.message ?? e}`);
  }
}

async function get(url, init) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000), ...init });
  return { status: res.status, body: await res.text() };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

await check('API /api/health trả ok, DB up', async () => {
  const r = await get(`${API}/api/health`);
  assert(r.status === 200, `HTTP ${r.status}`);
  assert(JSON.parse(r.body).db === 'up', r.body);
});

await check('Swagger /api/docs-json có tài liệu', async () => {
  const r = await get(`${API}/api/docs-json`);
  assert(r.status === 200, `HTTP ${r.status}`);
  assert(Object.keys(JSON.parse(r.body).paths).length >= 9, 'thiếu endpoint trong OpenAPI');
});

await check('Frontend /login trả 200', async () => {
  const r = await get(`${FRONTEND}/login`);
  assert(r.status === 200, `HTTP ${r.status}`);
  assert(r.body.includes('CoffeePOS'), 'trang không có chữ CoffeePOS');
});

await check('Frontend chuyển tiếp /api → backend', async () => {
  const r = await get(`${FRONTEND}/api/health`);
  assert(r.status === 200, `HTTP ${r.status}`);
});

await check('Đăng nhập thu ngân qua frontend', async () => {
  const r = await get(`${FRONTEND}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: USER, password: PASS }),
  });
  assert(r.status === 200, `HTTP ${r.status}`);
  token = JSON.parse(r.body).accessToken;
  assert(token, 'không có accessToken');
});

await check('Danh sách món không rỗng', async () => {
  const r = await get(`${FRONTEND}/api/products`, { headers: { Authorization: `Bearer ${token}` } });
  assert(r.status === 200, `HTTP ${r.status}`);
  assert(JSON.parse(r.body).length > 0, 'không có món');
});

await check('Tạo đơn không đăng nhập bị chặn (401)', async () => {
  const r = await get(`${FRONTEND}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: [{ productId: 1, size: 'M', qty: 1 }] }),
  });
  assert(r.status === 401, `HTTP ${r.status}`);
});

const failed = results.filter((r) => r.status === 'FAIL').length;
mkdirSync('reports', { recursive: true });
writeFileSync('reports/smoke.json', JSON.stringify({ date: new Date().toISOString(), FRONTEND, API, results }, null, 2));
console.log(`\nSmoke: ${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);
