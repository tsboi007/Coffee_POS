import type { NextConfig } from 'next';

// Trình duyệt chỉ gọi /api/* trên cùng domain; Next chuyển tiếp sang NestJS.
// Giá trị được chốt lúc build (Docker build-arg BACKEND_URL).
const backend = process.env.BACKEND_URL ?? 'http://localhost:4000';
const isDev = process.env.NODE_ENV !== 'production';

// Next.js injects inline hydration scripts, so script-src needs 'unsafe-inline'
// (a nonce-based CSP would force every page to render dynamically).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  // vietqr.app renders the dynamic VietQR for bank-transfer payments (SePay docs).
  "img-src 'self' data: blob: https://vietqr.app",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? ' ws:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [{ source: '/((?!api/).*)', headers: securityHeaders }];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
