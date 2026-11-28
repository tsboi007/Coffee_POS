---
description: Review các thay đổi hiện tại theo checklist của dự án
allowed-tools: Bash(git diff:*), Bash(git status), Read, Grep, Glob
---

## Thay đổi hiện tại

!`git status --short`

!`git diff HEAD`

## Nhiệm vụ

Review các thay đổi trên theo checklist sau, báo cáo bằng tiếng Việt, nhóm theo mức độ **Nghiêm trọng / Nên sửa / Gợi ý**, kèm `file:dòng`:

- [ ] Đúng logic, không có bug rõ ràng, xử lý trường hợp biên
- [ ] TypeScript: không `any`, kiểu chính xác
- [ ] Server/Client Component dùng hợp lý
- [ ] UI dùng design token, responsive, dark mode
- [ ] Accessibility: ngữ nghĩa, alt, label, focus, contrast
- [ ] SEO: metadata, h1, link nội bộ
- [ ] Bảo mật: không lộ secret, validate input, không XSS
- [ ] Hiệu năng: ảnh tối ưu, không re-render thừa, bundle không phình
- [ ] Có test cho logic mới / bug fix

Không tự sửa code — chỉ báo cáo. Nếu người dùng đồng ý mới sửa.
