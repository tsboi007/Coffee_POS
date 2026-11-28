---
name: accessibility-check
description: Kiểm tra khả năng truy cập (WCAG 2.1 AA) cho component và trang web — ngữ nghĩa HTML, alt, label, focus, bàn phím, contrast, ARIA. Dùng khi người dùng nói "kiểm tra accessibility", "a11y", "kiểm tra truy cập", "người khiếm thị dùng được không", hoặc sau khi tạo component tương tác (menu, modal, form, tab).
---

# Accessibility Check (WCAG 2.1 AA)

## Các bước
1. Xác định phạm vi (file/thư mục người dùng chỉ định, mặc định `src/components` + `src/app`).
2. Đọc code và kiểm tra:
   - **Ngữ nghĩa:** landmark (`header/nav/main/footer`), heading theo thứ bậc, list dùng `ul/ol`.
   - **Ảnh & icon:** `alt` có nghĩa; icon trang trí có `aria-hidden="true"`; nút chỉ có icon phải có `aria-label`.
   - **Form:** mỗi input có `label`; lỗi gắn `aria-describedby` + `aria-invalid`.
   - **Tương tác:** không `div onClick`; modal bẫy focus và đóng bằng Esc; menu dùng `aria-expanded`.
   - **Focus:** không `outline-none` mà thiếu `focus-visible:` thay thế.
   - **Màu:** contrast token chữ/nền ≥ 4.5:1; không truyền tải thông tin chỉ bằng màu.
   - **Chuyển động:** có `motion-reduce:` cho animation.
3. Nếu có Playwright, gợi ý thêm test `@axe-core/playwright` cho trang chính.

## Đầu ra
Danh sách vấn đề `file:dòng — tiêu chí WCAG — cách sửa`, sắp xếp theo mức độ nghiêm trọng.
