---
description: Kiểm tra toàn diện trước khi deploy production
---

Thực hiện checklist trước khi deploy và báo cáo kết quả dạng bảng (✅ / ❌ / ⚠️):

1. `npm run lint` — không lỗi
2. `npm run typecheck` — không lỗi
3. `npm run test` — tất cả pass
4. `npm run build` — build thành công, ghi lại kích thước bundle lớn bất thường
5. `npm audit --omit=dev` — không lỗ hổng high/critical
6. Biến môi trường: đối chiếu `.env.example` với danh sách trong @docs/deployment.md (không đọc `.env` thật)
7. SEO: có `sitemap.ts`, `robots.ts`, mọi `page.tsx` có metadata
8. Không còn `console.log`, `TODO`, `FIXME` quan trọng trong `src/`
9. Trang 404 / 500 tùy chỉnh tồn tại

Nếu có mục ❌, dừng lại và đề xuất cách khắc phục — **không tự deploy**.
