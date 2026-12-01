# Triển khai (Deployment)

CoffeePOS chạy trên 3 dịch vụ, đều dùng gói miễn phí:

```
Trình duyệt ──► Vercel (Next.js)  ──/api/* rewrite──►  Render (NestJS, Docker)  ──►  Neon (PostgreSQL)
             coffeepos-vn.vercel.app            coffee-pos-api-j1bs.onrender.com       ap-southeast-1
```

Trình duyệt chỉ gọi domain Vercel. Next.js chuyển `/api/*` sang backend (cấu hình trong `frontend/next.config.ts`), nên không cần CORS.

Đăng nhập: API đặt JWT vào cookie `coffeepos_token` (`httpOnly`, `SameSite=Strict`, `Secure` ở production, `Path=/api`). Vì trình duyệt chỉ thấy domain Vercel, cookie là cookie cùng origin. API client (Swagger, đối tác) vẫn dùng header `Authorization: Bearer`.

## Môi trường

| Thành phần | Dịch vụ | Tên | URL |
|---|---|---|---|
| Frontend | Vercel, team `thanh-sang007` | project `coffee-pos`, Root Directory `frontend` | https://coffeepos-vn.vercel.app |
| Backend | Render, region Singapore | web service `coffee-pos-api` (Docker) | https://coffee-pos-api-j1bs.onrender.com |
| API docs | Render | Swagger | https://coffee-pos-api-j1bs.onrender.com/api/docs |
| Database | Neon qua Vercel Marketplace | `coffee-pos-db`, region `sin1` | chỉ dùng qua `DATABASE_URL` |
| Preview | Vercel | mỗi Pull Request | link do bot Vercel comment trên PR |

> Preview của Vercel dùng **cùng backend và database production**. Không thử tạo đơn hay sửa món trên bản Preview.

## Biến môi trường

Giá trị thật chỉ nằm trên dashboard của từng dịch vụ, không commit. Mẫu cho máy local nằm ở `env.example` và `backend/env.example`.

**Render (`coffee-pos-api`)**: khai báo trong [render.yaml](../render.yaml).

| Biến | Giá trị | Ghi chú |
|---|---|---|
| `DATABASE_URL` | chuỗi **direct** (không pooled) của Neon, có `?sslmode=require` | nhập tay. Lấy từ Vercel → Storage → `coffee-pos-db`, biến `DATABASE_URL_UNPOOLED` |
| `JWT_SECRET` | Render tự sinh | **bắt buộc, ≥ 32 ký tự** khi `NODE_ENV=production`, thiếu thì app không khởi động. Đổi giá trị sẽ đăng xuất mọi người |
| `LOGIN_RATE_LIMIT` | (không đặt) | số lần đăng nhập tối đa mỗi phút cho một tên đăng nhập, mặc định 5. Chỉ tăng cho môi trường test |
| `PARTNER_API_KEY` | Render tự sinh | header `x-partner-key` cho đối tác giao hàng |
| `PORT` | `4000` | |
| `SEED_ON_START` | `true` | seed idempotent (upsert), chạy lại không tạo trùng |
| `SEPAY_WEBHOOK_SECRET` | Secret Key của webhook SePay (chế độ HMAC-SHA256) | nhập tay. Thiếu thì webhook trả 503 |
| `SEPAY_BANK` | `Vietcombank` | ngân hàng nhận chuyển khoản, dùng để tạo VietQR |
| `SEPAY_ACCOUNT_NUMBER` | số tài khoản nhận tiền | nhập tay. **Không commit** (repo công khai). Thiếu thì màn hoá đơn báo chưa cấu hình |
| `SEPAY_ACCOUNT_NAME` | tên chủ tài khoản, không dấu | hiển thị dưới mã QR |

**Vercel (`coffee-pos`)**

| Biến | Giá trị | Ghi chú |
|---|---|---|
| `BACKEND_URL` | `https://coffee-pos-api-j1bs.onrender.com` | đặt cho Production và Preview. Chốt lúc **build**: đổi xong phải redeploy |
| `DATABASE_URL`, `PG*`, `POSTGRES_*` | do tích hợp Neon tự thêm | frontend không dùng, để nguyên |

## Thanh toán chuyển khoản (SePay)

Luồng: hoá đơn hiện VietQR (số tiền + nội dung `CP000123`) → khách chuyển khoản → SePay gọi `POST /api/webhooks/sepay` → backend kiểm tra chữ ký HMAC, khớp đơn theo mã, cộng `paidAmount` → màn hoá đơn (kiểm tra mỗi 3 giây) chuyển sang **Đã thanh toán**. Lệch tiền → **Chuyển khoản thiếu/dư**, chủ quán xử lý ở menu **Giao dịch**.

Cấu hình một lần trên https://my.sepay.vn:

1. **Liên kết tài khoản ngân hàng** nhận tiền.
2. Công ty → Cấu hình chung → **Cấu trúc mã thanh toán**: tiền tố `CP`, hậu tố 6 chữ số. (Không bắt buộc: backend vẫn tự tìm `CP` + 6 số trong nội dung.)
3. Webhooks → **Thêm webhook**:
   - URL: `https://coffeepos-vn.vercel.app/api/webhooks/sepay`
   - Loại giao dịch: **Tiền vào** · Định dạng: **JSON** · Bật **Tự động gửi lại khi server trả lỗi**
   - Bảo mật: **HMAC-SHA256** → copy **Secret Key** (chỉ hiện một lần) vào `SEPAY_WEBHOOK_SECRET` trên Render.
4. Bấm **Gửi thử** trên trang webhook: log SePay phải ghi nhận `200 {"success": true}`, menu Giao dịch hiện một dòng "Không khớp đơn".

Hành vi webhook:

| Trường hợp | Phản hồi | Kết quả |
|---|---|---|
| Thiếu/sai chữ ký, lệch giờ > 5 phút | `401` | không lưu gì |
| Chưa đặt `SEPAY_WEBHOOK_SECRET` | `503` | SePay tự gửi lại |
| Giao dịch hợp lệ (kể cả không khớp đơn, tiền ra) | `200 {"success": true}` | lưu vào `sepay_transactions` |
| SePay gửi lại cùng `id` | `200 {"success": true}` | bỏ qua, không cộng tiền lần hai |

> Render free ngủ sau 15 phút: lần gọi đầu có thể quá 30 giây và SePay ghi nhận lỗi, rồi **tự gửi lại sau 1 phút** (cần bật tuỳ chọn ở bước 3). Hoá đơn cập nhật trễ tương ứng.

## Quy trình deploy

Deploy tự động, không cần chạy lệnh:

1. Tạo nhánh `feature/...` hoặc `fix/...` và mở PR. GitHub Actions chạy CI, Vercel tạo bản Preview.
2. Chạy `/pre-deploy` trong Claude Code nếu thay đổi lớn.
3. CI xanh thì **Squash and merge** vào `main`.
4. Sau khi merge:
   - Vercel build lại frontend (khoảng 1 phút).
   - Render build lại backend **chỉ khi có file trong `backend/` thay đổi** (`buildFilter`, khoảng 3–5 phút). Khi khởi động, container chạy `prisma migrate deploy` rồi seed.
5. Kiểm tra sau deploy:
   ```bash
   curl https://coffee-pos-api-j1bs.onrender.com/api/health   # {"status":"ok","db":"up",...}
   ```
   Sau đó mở https://coffeepos-vn.vercel.app và đăng nhập.

**Sửa `schema.prisma`:** tạo migration ở local bằng `npx prisma migrate dev --name <ten>` rồi commit cả thư mục `prisma/migrations/`. Render tự áp migration khi khởi động. Không chạy `migrate dev` hay `migrate reset` trỏ vào database Neon.

## Lưu ý gói miễn phí

- Render tắt backend sau 15 phút không có request. Lần mở đầu tiên sau đó chờ khoảng **50 giây**.
- Neon free có giới hạn dung lượng và giờ chạy compute. Theo dõi trong Vercel → Storage.
- Tài khoản seed (`admin/admin123`...) là dữ liệu mẫu: **đổi mật khẩu trước khi chia sẻ link**.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Render "Deploy failed", log `P1012 ... URL must start with postgresql://` | `DATABASE_URL` trống hoặc sai | Render → `coffee-pos-api` → Environment → sửa `DATABASE_URL` → Save, rebuild, and deploy |
| Web mở được nhưng đăng nhập báo lỗi mạng | backend đang ngủ, hoặc `BACKEND_URL` sai | chờ khoảng 50 giây rồi thử lại; kiểm tra `/api/health`; kiểm tra `BACKEND_URL` rồi redeploy Vercel |
| Đổi `BACKEND_URL` mà không có tác dụng | rewrite chốt lúc build | Vercel → Deployments → Redeploy |
| Migration lỗi khi khởi động | migration xung đột với dữ liệu | xem log Render; sửa bằng migration mới, không sửa migration đã áp |

## Rollback

- **Frontend:** Vercel → `coffee-pos` → Deployments → chọn bản trước → **Promote to Production**.
- **Backend:** Render → `coffee-pos-api` → Deploys → chọn bản trước → **Rollback**. Rollback không hoàn tác migration database. Nếu cần đảo schema, viết migration mới.
- **Database:** Neon có point-in-time restore (gói free giữ lịch sử ngắn), thao tác trong Neon Console.

## Chạy local và môi trường test

Xem [CLAUDE.md](../CLAUDE.md) mục 3 và [TEST_CHECKLIST.md](../TEST_CHECKLIST.md). Test chỉ dùng database `coffeepos_test` hoặc stack E2E tmpfs, **không trỏ vào Neon**.
