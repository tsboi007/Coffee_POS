---
name: seo-audit
description: Kiểm tra SEO kỹ thuật và on-page cho các trang của website (metadata, heading, link, sitemap, JSON-LD, hiệu năng). Dùng khi người dùng nói "kiểm tra SEO", "audit SEO", "tối ưu SEO trang", "trang này chuẩn SEO chưa", hoặc trước khi ra mắt trang mới.
---

# SEO Audit

## Phạm vi
Quét `src/app/**/page.tsx`, `layout.tsx`, `sitemap.ts`, `robots.ts`, và component được dùng trong trang.

## Checklist cho từng trang
1. **Metadata:** có `title` (≤ 60 ký tự), `description` (120–160), `openGraph.images`, `alternates.canonical`.
2. **Heading:** đúng 1 `h1`, thứ bậc h2→h3 không nhảy cấp, h1 chứa từ khóa chính.
3. **URL:** kebab-case, không dấu, ngắn gọn.
4. **Ảnh:** dùng `next/image`, có `alt` mô tả, có `sizes`.
5. **Link nội bộ:** dùng `<Link>`, anchor text có nghĩa (không "bấm vào đây").
6. **JSON-LD:** trang chủ (Organization/WebSite), bài viết (Article), sản phẩm (Product), FAQ (FAQPage).
7. **Toàn site:** `sitemap.ts` liệt kê đủ route, `robots.ts` hợp lệ, có `not-found.tsx`.
8. **Hiệu năng:** font qua `next/font`, ảnh hero có `priority`, không chặn render bằng script bên thứ ba.

## Đầu ra
Bảng: `Trang | Vấn đề | Mức độ (Cao/Trung bình/Thấp) | Cách sửa`, sau đó tóm tắt 3 việc ưu tiên nhất.
Chỉ sửa khi người dùng đồng ý.
