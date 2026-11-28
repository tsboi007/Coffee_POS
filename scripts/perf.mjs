#!/usr/bin/env node
/** Chạy k6 bằng Docker trong cùng network với hệ thống E2E, xuất reports/perf-summary.json. */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const network = process.env.E2E_NETWORK ?? 'coffeepos-e2e_default';
const reports = resolve('reports');
mkdirSync(reports, { recursive: true });

const args = [
  'run', '--rm',
  '--network', network,
  '-e', 'BASE_URL=http://backend:4000',
  '-v', `${resolve('perf')}:/scripts:ro`,
  '-v', `${reports}:/out`,
  'grafana/k6:0.54.0',
  'run', '--summary-export', '/out/perf-summary.json', '/scripts/orders-load.js',
];

const r = spawnSync('docker', args, { stdio: 'inherit', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
process.exit(r.status ?? 1);
