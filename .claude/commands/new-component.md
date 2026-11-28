---
description: Tạo component UI mới theo design system của dự án
argument-hint: <TênComponent> [ui|layout|sections] [mô tả]
---

Tạo component: **$ARGUMENTS**

1. Kiểm tra `src/components/` xem đã có component tương tự chưa — nếu có, đề xuất mở rộng thay vì tạo mới.
2. Đặt file đúng nhóm: `ui/` (cơ bản), `layout/` (khung trang), `sections/` (khối nội dung).
3. Viết component:
   - `PascalCase.tsx`, props có kiểu `<Tên>Props`, export named.
   - Biến thể bằng `cva`, gộp class bằng `cn()`.
   - Chỉ dùng design token (xem @docs/design-system.md).
   - Accessible: role/aria đúng, điều khiển được bằng bàn phím.
   - Chỉ thêm `"use client"` nếu thực sự cần tương tác.
4. Viết `<Tên>.test.tsx` kiểm tra render + tương tác chính.
5. Chạy lint, typecheck, test và báo kết quả.
