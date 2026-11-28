# Quy tắc Accessibility & SEO

## Accessibility (WCAG 2.1 AA)
- HTML ngữ nghĩa: `header`, `nav`, `main`, `section`, `article`, `footer`.
- Mỗi trang đúng 1 `h1`; heading không nhảy cấp (h2 → h4 là sai).
- Mọi `img` có `alt` có nghĩa (ảnh trang trí: `alt=""`).
- Nút bấm dùng `<button>`, liên kết dùng `<a>`/`<Link>` — không dùng `div onClick`.
- Input luôn có `<label>` liên kết; lỗi form thông báo qua `aria-describedby`.
- Focus ring luôn nhìn thấy; điều hướng được hoàn toàn bằng bàn phím.
- Contrast chữ ≥ 4.5:1 (chữ lớn ≥ 3:1).
- Vùng chạm tối thiểu 44×44px trên mobile.

## SEO
- Mỗi `page.tsx` export `metadata` hoặc `generateMetadata`: `title`, `description`, `openGraph`, `alternates.canonical`.
- Title ≤ 60 ký tự, description 120–160 ký tự.
- URL tiếng Việt không dấu, kebab-case: `/dich-vu/thiet-ke-web`.
- Có `app/sitemap.ts` và `app/robots.ts`.
- Dữ liệu có cấu trúc (JSON-LD) cho trang chủ, bài viết, sản phẩm.
- Core Web Vitals mục tiêu: LCP < 2.5s, CLS < 0.1, INP < 200ms.
