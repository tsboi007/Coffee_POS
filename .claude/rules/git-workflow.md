# Quy tắc Git

- Không commit trực tiếp lên `main`. Tạo nhánh: `feature/<tên>`, `fix/<tên>`, `chore/<tên>`.
- Commit theo Conventional Commits:
  - `feat: thêm trang liên hệ`
  - `fix: sửa lỗi menu mobile không đóng`
  - `docs:`, `style:`, `refactor:`, `test:`, `chore:`, `perf:`
- Mỗi commit là một thay đổi logic hoàn chỉnh, build được.
- Trước khi commit: `npm run lint && npm run typecheck && npm run test`.
- Pull Request mô tả: Mục đích · Thay đổi chính · Cách test · Ảnh chụp (nếu đổi UI).
- Claude chỉ commit/push khi người dùng yêu cầu rõ ràng.
