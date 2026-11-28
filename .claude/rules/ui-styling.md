---
paths:
  - "src/components/**/*.tsx"
  - "src/app/**/*.tsx"
  - "src/styles/**/*.css"
---

# Quy tắc UI & Styling

- Chỉ dùng Tailwind utility + token trong `tailwind.config` / `src/styles/globals.css`.
- **Cấm** màu hex/rgb trực tiếp trong className (`text-[#ff0000]`) — dùng token (`text-primary`).
- Spacing theo thang 4px (`p-1` = 4px, `p-4` = 16px). Không dùng giá trị lẻ tùy tiện.
- Gộp class bằng helper `cn()` trong `src/lib/utils.ts`.
- Biến thể component dùng `class-variance-authority` (cva), không if/else className.
- Mobile-first: viết style mobile trước, thêm `md:`, `lg:` sau.
- Hỗ trợ dark mode qua class `dark:` và CSS variables.
- Ảnh: dùng `next/image`, luôn có `width`/`height` hoặc `fill` + `sizes`, có `alt`.
- Font: dùng `next/font`, không link Google Fonts thủ công.
- Animation: tôn trọng `prefers-reduced-motion`.

Tham chiếu: [docs/design-system.md](../../docs/design-system.md)
