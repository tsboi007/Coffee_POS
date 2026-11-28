# Quy tắc bảo mật

- **Không bao giờ** commit `.env*`, API key, token, mật khẩu. Dùng `.env.local` + `.env.example`.
- Biến môi trường phía client phải có tiền tố `NEXT_PUBLIC_` — **không** đặt secret vào đó.
- Validate mọi input (form, query, body API) bằng Zod ở phía server.
- Không dùng `dangerouslySetInnerHTML` với dữ liệu người dùng; nếu bắt buộc, sanitize (DOMPurify).
- Route handler / Server Action: kiểm tra xác thực & phân quyền trước khi xử lý.
- Đặt security headers trong `next.config` (CSP, X-Frame-Options, Referrer-Policy).
- Rate-limit các endpoint công khai (form liên hệ, đăng nhập).
- Không log dữ liệu nhạy cảm (mật khẩu, token, thông tin cá nhân).
- Cập nhật dependency định kỳ; chạy `npm audit` trước khi deploy.
