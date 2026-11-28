import type { NextConfig } from 'next';

// Trình duyệt chỉ gọi /api/* trên cùng domain; Next chuyển tiếp sang NestJS.
// Giá trị được chốt lúc build (Docker build-arg BACKEND_URL).
const backend = process.env.BACKEND_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  output: 'standalone',
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
