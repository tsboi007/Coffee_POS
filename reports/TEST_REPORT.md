# Báo cáo kiểm thử CoffeePOS

Thời điểm: 13:21:44 28/11/2026

## Các bước

| Hạng mục | Bước | Kết quả | Thời gian |
|---|---|---|---|
| 1 | Backend ESLint | ✅ PASS | 10s |
| 1 | Backend TypeScript | ✅ PASS | 8s |
| 1 | Frontend ESLint | ✅ PASS | 20s |
| 1 | Frontend TypeScript | ✅ PASS | 7s |
| 2·4·5·7·8·9·12·14 | Backend unit + integration (PostgreSQL test) + coverage | ✅ PASS | 125s |
| 2·3·14 | Frontend unit + component + coverage | ✅ PASS | 33s |
| 9 | npm audit backend (prod, chặn critical) | ✅ PASS | 16s |
| 9 | npm audit frontend (prod, chặn critical) | ✅ PASS | 11s |
| 9 | npm audit backend (prod, mức high - cảnh báo) | ⚠️ WARN | 14s |
| 9 | npm audit frontend (prod, mức high - cảnh báo) | ⚠️ WARN | 7s |
| - | Dựng hệ thống E2E sạch (DB tmpfs) | ✅ PASS | 1148s |
| 13 | Smoke test | ✅ PASS | 1s |
| 6·7·11 | E2E + Accessibility (Playwright + axe) | ✅ PASS | 51s |
| 10 | Load test giờ cao điểm (k6) | ✅ PASS | 55s |
| - | Dọn hệ thống E2E | ✅ PASS | 6s |

## Số lượng test

| Bộ test | Tổng | Pass | Fail | Ghi chú |
|---|---|---|---|---|
| Backend (Jest) | 143 | 143 | 0 | 0 todo = lỗ hổng đã biết |
| Frontend (Vitest) | 41 | 41 | 0 | |
| E2E + a11y (Playwright) | 14 | 14 | 0 | flaky: 0 |
| Smoke | 7 | 7 | 0 | |

### Backend theo file

| File | Pass | Fail | Todo |
|---|---|---|---|
| `test/db/database.e2e-spec.ts` | 8 | 0 | 0 |
| `src/auth/auth-security.spec.ts` | 9 | 0 | 0 |
| `test/security/security.e2e-spec.ts` | 16 | 0 | 0 |
| `test/api/products.e2e-spec.ts` | 12 | 0 | 0 |
| `test/auth/authz.e2e-spec.ts` | 37 | 0 | 0 |
| `test/api/orders.e2e-spec.ts` | 14 | 0 | 0 |
| `test/regression/known-bugs.e2e-spec.ts` | 12 | 0 | 0 |
| `src/auth/guards.spec.ts` | 12 | 0 | 0 |
| `src/orders/orders.service.spec.ts` | 10 | 0 | 0 |
| `src/pricing/pricing.spec.ts` | 13 | 0 | 0 |

## Coverage

| Phần | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| Backend | 97.97% | 97.46% | 98.14% | 97.97% |
| Frontend* | 47.48% | 47.77% | 45.28% | 49.36% |

\* Frontend: màn Quầy pha, Sản phẩm, Hóa đơn được phủ bằng E2E, không tính vào coverage Vitest. Ngưỡng áp theo thư mục trong `frontend/vitest.config.mts`.

Báo cáo HTML: `reports/coverage/backend/index.html`, `reports/coverage/frontend/index.html`, `reports/e2e/html/index.html`.

## Hiệu năng (k6, 20 người dùng đồng thời)

| Chỉ số | Giá trị | Ngưỡng |
|---|---|---|
| Tổng request | 1157 | |
| Tỉ lệ lỗi | 0.00% | < 1% |
| Tạo đơn p95 | 44 ms | < 500 ms |
| Xem món p95 | 15 ms | < 300 ms |
| Số đơn tạo được | 578 | (thực tế ~150 đơn/ngày) |
