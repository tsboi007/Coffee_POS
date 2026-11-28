---
description: Tạo một trang (route) mới chuẩn SEO, responsive, có test
argument-hint: <tên-trang> [mô tả nội dung]
---

Tạo trang mới cho website: **$ARGUMENTS**

Thực hiện theo thứ tự:

1. Xác định route kebab-case không dấu (vd. "Giới thiệu" → `src/app/gioi-thieu/`).
2. Tạo `page.tsx` (Server Component) gồm:
   - `export const metadata` đầy đủ: title, description, openGraph, alternates.canonical.
   - Đúng 1 thẻ `h1`, cấu trúc HTML ngữ nghĩa.
   - Tái sử dụng component có sẵn trong `src/components/` trước khi tạo mới.
3. Nếu cần, tạo `loading.tsx` và `error.tsx` cho route.
4. Thêm route vào menu điều hướng (`src/components/layout/`) và `app/sitemap.ts`.
5. Viết test render cơ bản cho trang.
6. Chạy `npm run lint && npm run typecheck && npm run test` và báo kết quả.

Tuân thủ: @.claude/rules/accessibility-seo.md và @.claude/rules/ui-styling.md
