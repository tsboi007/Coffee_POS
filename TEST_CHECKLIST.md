# TEST_CHECKLIST — CoffeePOS

Theo dõi 15 hạng mục kiểm thử tự động. Cập nhật khi thêm/sửa test.
Kết quả chạy gần nhất: [reports/TEST_REPORT.md](reports/TEST_REPORT.md) (sinh bởi `npm run test:all`).

**Stack được kiểm thử:** NestJS 11 + Prisma 6 · PostgreSQL 16 · Next.js 15 + React 19 + Tailwind 4 · Docker Compose.

**Nguyên tắc dữ liệu:** test chỉ dùng DB `coffeepos_test` (helper từ chối DB không kết thúc bằng `_test`) và hệ thống E2E riêng (`coffeepos-e2e`, DB trong tmpfs, cổng 3100/4100). Không dùng DB production. Không có bước deploy.

Ký hiệu: ✅ đạt · ⚠️ đạt có ghi chú / rủi ro còn mở · ❌ chưa đạt · ➖ cố ý không làm riêng (đã phủ ở hạng mục khác)

## Kết quả chạy gần nhất (01/12/2026, `npm run test:all` + chạy lại E2E)

| Bộ test | Pass / Tổng | Ghi chú |
|---|---|---|
| Static (ESLint + tsc, BE + FE) | 4/4 bước | 0 lỗi, 0 cảnh báo |
| Backend Jest (unit + integration trên PostgreSQL test) | 186/186 | gồm 43 test thanh toán SePay (chữ ký HMAC, khớp đơn, thiếu/dư, gửi trùng, đồng thời) |
| Frontend Vitest (unit + component) | 52/52 | gồm khung thanh toán QR (`PaymentPanel`) |
| Smoke | 7/7 | |
| E2E + Accessibility (Playwright + axe) | 18/18 | gồm 4 test thanh toán: webhook ký HMAC đi qua Next.js → hoá đơn tự cập nhật |
| Load test k6 (20 người dùng đồng thời) | đạt mọi ngưỡng | lỗi 0% trên 1.135 request |
| npm audit (production) | không có critical | còn mức high → cần nâng major Prisma 7 / Next 16 |

Coverage: Backend 98.3% statements / 93.0% branches. Frontend 47.5% tính trên toàn bộ file; các thư mục có đặt ngưỡng (`lib`, `components`, `login`, `checkout`) đều đạt ngưỡng. Màn Quầy pha, Sản phẩm, Hóa đơn được phủ bằng E2E.

## Tổng quan

| # | Hạng mục | Trạng thái | Công cụ | Vị trí | Chạy trong CI |
|---|---|---|---|---|---|
| 1 | Static Code Analysis | ✅ | ESLint 9 (typescript-eslint, next/core-web-vitals) + `tsc --noEmit` | `backend/eslint.config.mjs`, `frontend/eslint.config.mjs` | job `static` |
| 2 | Unit Testing | ✅ | Jest (BE), Vitest 4 (FE) | `backend/src/**/*.spec.ts`, `frontend/src/lib/*.test.ts` | `backend-tests`, `frontend-tests` |
| 3 | Component Testing | ✅ | Vitest + Testing Library + jsdom | `frontend/src/**/*.test.tsx` | `frontend-tests` |
| 4 | Integration Testing | ✅ | Jest + Supertest + PostgreSQL thật | `backend/test/api/` (gộp với #5) | `backend-tests` |
| 5 | API Testing | ✅ | Jest + Supertest; Swagger `/api/docs` | `backend/test/api/` | `backend-tests` |
| 6 | End-to-End | ✅ | Playwright 1.65 (Chromium) | `e2e/tests/*.spec.ts` | `e2e` |
| 7 | Authentication & Authorization | ✅ | Jest (API) + Playwright (UI) | `backend/test/auth/`, `e2e/tests/auth.spec.ts` | `backend-tests`, `e2e` |
| 8 | Database Testing | ✅ | Jest + Prisma + PostgreSQL | `backend/test/db/` | `backend-tests` |
| 9 | Security Testing | ⚠️ | Jest (ứng dụng) + `npm audit` (dependency) | `backend/test/security/` | `backend-tests`, `security` |
| 10 | Performance & Load | ✅ | k6 0.54 (Docker) | `perf/orders-load.js` | workflow `performance` (chạy tay / hằng tuần) |
| 11 | Accessibility | ✅ | axe-core + Playwright, WCAG 2.1 AA | `e2e/tests/a11y.spec.ts` | `e2e` |
| 12 | Regression | ✅ | Jest | `backend/test/regression/` | `backend-tests` |
| 13 | Smoke | ✅ | Node script | `scripts/smoke.mjs` | `e2e` (trước Playwright) |
| 14 | Coverage Reporting | ✅ | Jest/V8 coverage, có ngưỡng | `reports/coverage/` | artifact + Job Summary |
| 15 | CI/CD Automated Testing | ✅ | GitHub Actions | `.github/workflows/ci.yml`, `performance.yml` | khi mở PR / push main |

## Chi tiết từng hạng mục

### 1. Static Code Analysis ✅
- [x] ESLint backend (`typescript-eslint` recommended), 0 lỗi, 0 cảnh báo (`--max-warnings 0`)
- [x] ESLint frontend (`next/core-web-vitals` + `next/typescript`, gồm react-hooks và một phần jsx-a11y)
- [x] TypeScript strict `tsc --noEmit` cho backend, frontend, e2e

### 2. Unit Testing ✅
- [x] Luật giá `pricing.ts`: size S/M/L, +6.000đ, qty biên 1/50, qty 0/-1/51/1.5, đơn rỗng, món ngừng bán, size L không có — **coverage 100%, có ngưỡng 100%**
- [x] `AuthGuard`: không header, sai kiểu, token rác, sai secret, hết hạn, route `@Public()`
- [x] `RolesGuard`: có/không vai, thiếu user
- [x] `OrdersService.updateStatus`: 3 bước hợp lệ, 5 bước nhảy cóc/quay lui bị chặn, 404
- [x] Frontend `lib/`: định dạng VND/ngày giờ, luật giá phía client khớp backend, session, api client (Bearer, 401 → /login, gộp lỗi validate)

### 3. Component Testing ✅
- [x] `Button`, `Alert` (role alert/status), `Dialog` (aria-modal, đóng bằng × và Esc)
- [x] Màn Đăng nhập: nhãn ô nhập, đăng nhập đúng → chuyển màn theo vai, sai → báo lỗi
- [x] Màn Bán hàng: lọc danh mục, tìm món, size L +6.000đ, khóa L cho món không có, gộp dòng, tăng/giảm/xóa, chặn qty 0/51, chặn vượt 50 ly khi gộp, đơn rỗng khóa Thanh toán, **payload không chứa giá (B3)**, lỗi server giữ giỏ
- ➖ Màn Quầy pha, Sản phẩm, Hóa đơn: phủ bằng E2E (#6), không viết component test trùng

### 4–5. Integration & API Testing ✅
Một bộ test duy nhất chạy NestJS app thật + PostgreSQL test, kiểm cả hợp đồng API lẫn tích hợp DB:
- [x] `GET/POST/PATCH /api/products`: lọc món đang bán, `?all=1` chỉ admin, validate (thiếu tên, giá 0/âm/lẻ/chuỗi), 404, id không phải số
- [x] `POST /api/orders`: đơn mẫu 141.000đ lưu `orders` + `order_items`, mã `CP-000001` tăng dần, size lạ/qty chuỗi/món không tồn tại/ngừng bán/L không hợp lệ → 400
- [x] `GET /api/orders/:code` (kèm tên thu ngân), 404
- [x] Luồng trạng thái quầy pha + lọc `?status=`
- [x] `POST /api/integrations/delivery-orders` (GrabFood, mã `GRAB-…`, giá theo DB)
- [x] `GET /api/health`
- [x] Tài liệu API: Swagger UI `/api/docs`, OpenAPI JSON `/api/docs-json` (smoke test kiểm ≥ 9 endpoint)

### 6. End-to-End ✅
- [x] Thu ngân bán 2 Latte L + 1 CFSĐ M = 131.000đ → hóa đơn CP-… → Đơn mới; Pha chế: Chờ pha → Đang pha → Đã xong → Đã giao
- [x] Admin sửa giá Americano → bảng cập nhật giá L → thu ngân bán theo giá mới (**Q1**)
- [x] Admin thêm món (có kiểm lỗi để trống) → thu ngân thấy món; ẩn món → biến khỏi màn bán
- [x] Qty 0 bị chặn trên giao diện

### 7. Authentication & Authorization ✅
- [x] Đăng nhập đúng/sai; sai tên và sai mật khẩu trả **cùng thông báo**
- [x] Token hết hạn, token ký bằng secret khác (giả vai ADMIN), token `alg=none` → 401
- [x] **Ma trận vai × route** (anon / thu ngân / pha chế / admin × 7 route = 28 ca)
- [x] Chuyển trạng thái đơn: thu ngân 403, pha chế 200
- [x] API đối tác: thiếu/sai partner key → 401; JWT nhân viên không thay được partner key
- [x] UI: chưa đăng nhập → /login; thu ngân không thấy/không vào Sản phẩm; pha chế chỉ thấy Quầy pha; đăng xuất; token hỏng → /login

### 8. Database Testing ✅
- [x] Migration áp đủ, không có migration lỗi; đủ 4 bảng
- [x] Ràng buộc unique: `username`, `orders.code`
- [x] FK RESTRICT: không xóa được món đã bán (giữ lịch sử)
- [x] CASCADE: xóa đơn xóa luôn dòng món
- [x] **Đơn cũ giữ giá lúc bán** sau khi admin sửa giá
- [x] Seed chạy 2 lần không trùng dữ liệu

### 9. Security Testing ⚠️
Đã kiểm:
- [x] Không lộ `passwordHash` / chuỗi bcrypt trong mọi phản hồi
- [x] Chuỗi kiểu SQL injection ở đăng nhập → 401 (không 500); username dạng object → 400
- [x] Mass assignment: `total/status/cashierId/code/source/price/unitPrice` của client bị bỏ qua; `id/createdAt` khi tạo món bị bỏ qua
- [x] HTML/script lưu dạng text, trả JSON (React tự escape)
- [x] Chặn đơn > 100 dòng
- [x] Lỗi không lộ stack trace
- [x] `npm audit` production deps: **chặn mức critical** trong CI

Rủi ro bảo mật đã xử lý (có test trong `test/security/security.e2e-spec.ts` và `src/auth/auth-security.spec.ts`):
- [x] Giới hạn đăng nhập: 5 lần/phút cho mỗi tên đăng nhập (`@nestjs/throttler`), quá giới hạn → 429
- [x] Security headers: `helmet` ở API; CSP, X-Frame-Options, nosniff, Referrer-Policy ở `frontend/next.config.ts`
- [x] `JWT_SECRET` bắt buộc ≥ 32 ký tự khi `NODE_ENV=production`, thiếu thì app không khởi động
- [x] JWT chuyển sang cookie `httpOnly` + `SameSite=Strict`; localStorage chỉ còn thông tin hiển thị; có `POST /api/auth/logout`

Rủi ro còn mở:
- [ ] CSP frontend còn `'unsafe-inline'` cho script (yêu cầu của Next.js khi không dùng nonce)
- [ ] npm audit mức high: cần nâng Prisma 7 và Next 16
- [ ] `npm audit` mức **high** ở production deps, cần nâng phiên bản major:
  - `prisma` 6 → 7 (qua `deepmerge-ts`; CLI dùng khi chạy migration)
  - `next` 15 → 16 (qua `postcss` dùng lúc build)
- [ ] Dev deps mức moderate: `@nestjs/cli` (glob/minimatch) → cần `@nestjs/cli` 12
- [x] Đã xử lý: `vitest` critical (dev) → nâng lên Vitest 4

### 10. Performance & Load ✅
- [x] Kịch bản giờ cao điểm 7h–9h: tăng lên 20 người dùng đồng thời, mỗi vòng xem món + tạo đơn 2 dòng
- [x] Ngưỡng: lỗi < 1%, tạo đơn p95 < 500 ms, xem món p95 < 300 ms, checks > 99%
- [x] Không chạy mỗi PR (tốn thời gian, runner dùng chung dao động) → workflow riêng chạy tay / thứ Hai hằng tuần

### 11. Accessibility ✅
- [x] axe-core WCAG 2.1 A/AA trên: Đăng nhập, Bán hàng (có giỏ), Hóa đơn, Quầy pha, Sản phẩm, hộp thoại Sửa giá — fail nếu có vi phạm serious/critical
- [x] **Lỗi thật đã tìm và sửa:** chữ phụ màn Quầy pha không đủ tương phản 4.5:1 → đổi token `--color-muted` từ `#66706a` sang `#545d57`

### 12. Regression ✅
`backend/test/regression/known-bugs.e2e-spec.ts` — không được xóa/skip:
- [x] **B1** `POST /api/orders` không gọi `authorize()` → 401, không lưu đơn
- [x] **B2** qty âm vẫn 201 → qty -1/-50/0/51/1000 → 400; một dòng sai thì cả đơn bị từ chối
- [x] **B3** tổng tiền lấy `price` trình duyệt gửi → bị bỏ qua, tính theo DB
- [x] **Δ** size L +6.000đ (L/S/M trong một đơn)
- [x] **Q1** sửa giá → đơn mới đúng giá mới
- [x] Đơn rỗng → 400; chỉ admin sửa giá

### 13. Smoke ✅
`scripts/smoke.mjs` — 7 kiểm tra, không ghi dữ liệu: health + DB, Swagger, trang /login, proxy /api, đăng nhập, danh sách món, tạo đơn không token bị 401.

### 14. Test Coverage Reporting ✅
- [x] Backend: text + HTML + lcov + json-summary tại `reports/coverage/backend`; ngưỡng toàn cục 85/70/85/85, `src/pricing/` 100%
- [x] Frontend: tại `reports/coverage/frontend`; ngưỡng theo thư mục (`lib`, `components`, `login` ≥ 90%, `checkout` ≥ 80%)
- [x] CI ghi coverage vào Job Summary và upload artifact

### 15. CI/CD Automated Testing ✅
`.github/workflows/ci.yml` chạy khi mở/cập nhật PR và push `main`:

```
static ──┐
backend-tests (Postgres service) ──┼──► e2e (docker compose, smoke, Playwright + axe)
frontend-tests (+ build) ──┘
security (npm audit)
```
- [x] Không có bước deploy; quyền `contents: read`
- [x] Huỷ lần chạy cũ khi push mới (`concurrency`)
- [x] Upload báo cáo (coverage, JSON, Playwright HTML/trace/video) dưới dạng artifact
- [ ] **Việc cần bạn làm:** thư mục chưa là git repo → `git init`, đẩy lên GitHub, bật branch protection yêu cầu job CI pass trước khi merge

## Lệnh chạy

| Mục đích | Lệnh (tại thư mục gốc) |
|---|---|
| Toàn bộ + báo cáo | `npm run test:all` |
| Nhanh (không E2E) | `npm run test:quick` |
| Backend | `npm run test:backend` (cần Postgres: `docker compose up -d db` + DB `coffeepos_test`) |
| Frontend | `npm run test:frontend` |
| Chỉ regression | `npm run test:regression` |
| E2E | `npm run e2e:up && npm run test:smoke && npm run test:e2e` |
| Load test | `npm run e2e:up && npm run test:perf` |
