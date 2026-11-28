/**
 * Load test k6 - giả lập giờ cao điểm 7h–9h sáng.
 * Thực tế: ~150 đơn/ngày, 2 quầy + app giao hàng. Kịch bản đẩy gấp nhiều lần mức đó
 * (20 người dùng đồng thời liên tục tạo đơn) để có biên an toàn.
 * Chạy: node scripts/perf.mjs  (dùng Docker image grafana/k6, trỏ hệ thống E2E)
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:4100';

export const options = {
  scenarios: {
    peak_hour: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '10s', target: 10 },
        { duration: '30s', target: 20 },
        { duration: '10s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{name:create_order}': ['p(95)<500'],
    'http_req_duration{name:list_products}': ['p(95)<300'],
    checks: ['rate>0.99'],
  },
};

export function setup() {
  const res = http.post(
    `${BASE}/api/auth/login`,
    JSON.stringify({ username: 'thungan1', password: 'thungan123' }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  check(res, { 'login 200': (r) => r.status === 200 });
  return { token: res.json('accessToken') };
}

export default function (data) {
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${data.token}` };

  const list = http.get(`${BASE}/api/products`, { headers, tags: { name: 'list_products' } });
  check(list, { 'products 200': (r) => r.status === 200 });
  const products = list.json().filter((p) => p.hasSizeL);

  const pick = () => products[Math.floor(Math.random() * products.length)];
  const items = [
    { productId: pick().id, size: 'M', qty: 1 + Math.floor(Math.random() * 3) },
    { productId: pick().id, size: 'L', qty: 1 },
  ];
  const order = http.post(`${BASE}/api/orders`, JSON.stringify({ items }), {
    headers,
    tags: { name: 'create_order' },
  });
  check(order, {
    'order 201': (r) => r.status === 201,
    'order có mã CP-': (r) => /^CP-\d{6}$/.test(r.json('code')),
    'tổng > 0': (r) => r.json('total') > 0,
  });

  sleep(0.5 + Math.random());
}
