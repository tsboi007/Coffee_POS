# Triển khai (Deployment)

## Môi trường
| Môi trường | Nhánh       | URL                        |
| ---------- | ----------- | -------------------------- |
| Preview    | mọi PR      | `*.vercel.app` (tự động)   |
| Production | `main`      | `https://<ten-mien>.vn`    |

## Biến môi trường
Khai báo đầy đủ trong `.env.example` (không chứa giá trị thật):

| Tên                          | Bắt buộc | Phía    | Mô tả                    |
| ---------------------------- | -------- | ------- | ------------------------ |
| `NEXT_PUBLIC_SITE_URL`       | Có       | Client  | URL gốc của website      |
| `NEXT_PUBLIC_GA_ID`          | Không    | Client  | Google Analytics         |
| `CONTACT_EMAIL_TO`           | Có       | Server  | Email nhận form liên hệ  |
| `RESEND_API_KEY`             | Có       | Server  | Gửi email                |

## Quy trình
1. Tạo PR → Vercel tạo bản Preview → review + test thủ công.
2. Chạy `/pre-deploy` trong Claude Code.
3. Merge vào `main` → Vercel tự deploy Production.
4. Kiểm tra sau deploy: trang chủ, form liên hệ, sitemap, Lighthouse ≥ 90.

## Rollback
Vercel Dashboard → Deployments → chọn bản trước → **Promote to Production**.
