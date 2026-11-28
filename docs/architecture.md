# Kiến trúc hệ thống

## Tổng quan
Website Next.js (App Router) render phía server (SSR/SSG/ISR), deploy trên Vercel.

```
Trình duyệt ──► Vercel Edge/CDN ──► Next.js (Server Components, Route Handlers)
                                         │
                                         ├──► CMS / Database (<điền: Supabase, Sanity...>)
                                         └──► Dịch vụ ngoài (email, analytics, thanh toán)
```

## Chiến lược render
| Loại trang                | Chiến lược | Ghi chú                          |
| ------------------------- | ---------- | -------------------------------- |
| Trang tĩnh (giới thiệu)   | SSG        | Build sẵn                        |
| Blog / sản phẩm           | ISR        | `revalidate` theo phút/giờ       |
| Trang cá nhân hóa         | SSR        | Đọc cookie/session               |
| Tương tác (giỏ hàng, form)| Client     | Component lá có `"use client"`   |

## Luồng dữ liệu
- Đọc dữ liệu: trong Server Component qua hàm ở `src/lib/api/`.
- Ghi dữ liệu: Server Actions hoặc Route Handler `src/app/api/**/route.ts`, validate bằng Zod.
- State client: React state / Context; chỉ thêm Zustand khi state phức tạp dùng chung nhiều nơi.

## Quyết định kiến trúc (ADR)
Ghi lại mỗi quyết định quan trọng:

| # | Ngày | Quyết định | Lý do |
| - | ---- | ---------- | ----- |
| 1 | `<yyyy-mm-dd>` | Dùng Next.js App Router | SEO tốt, Server Components, hệ sinh thái lớn |
