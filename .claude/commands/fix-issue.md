---
description: Phân tích và sửa lỗi có test tái hiện
argument-hint: <mô tả lỗi hoặc số issue>
---

Sửa lỗi: **$ARGUMENTS**

1. **Hiểu lỗi:** tóm tắt lại hành vi mong đợi vs. hành vi thực tế. Nếu thiếu thông tin, hỏi lại.
2. **Tìm nguyên nhân:** tìm code liên quan, xác định nguyên nhân gốc (không chỉ triệu chứng).
3. **Viết test tái hiện** lỗi → xác nhận test FAIL.
4. **Sửa** với thay đổi tối thiểu, đúng phạm vi.
5. **Xác nhận** test PASS, chạy toàn bộ `npm run lint && npm run typecheck && npm run test`.
6. **Báo cáo:** nguyên nhân, cách sửa, file đã đổi, đề xuất commit message dạng `fix: ...`.
