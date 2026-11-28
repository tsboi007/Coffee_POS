---
paths:
  - "src/**/*.test.{ts,tsx}"
  - "e2e/**/*.ts"
---

# Quy tắc kiểm thử

- Unit test đặt cạnh file: `Button.tsx` → `Button.test.tsx`.
- Test hành vi người dùng (Testing Library: `getByRole`, `getByLabelText`), không test chi tiết triển khai.
- Mỗi bug fix phải kèm test tái hiện lỗi.
- E2E (Playwright) cho luồng chính: trang chủ, điều hướng, form liên hệ, (đăng nhập/thanh toán nếu có).
- Không gọi API thật trong unit test — mock bằng MSW.
- Độ bao phủ mục tiêu: ≥ 80% cho `src/lib/` và `src/hooks/`.
