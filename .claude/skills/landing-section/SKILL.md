---
name: landing-section
description: Dựng các khối (section) cho trang landing/marketing — Hero, Features, Testimonials, Pricing, FAQ, CTA, Footer — đúng design system, responsive, chuẩn SEO. Dùng khi người dùng nói "làm hero", "thêm section", "dựng landing page", "thêm khối bảng giá/FAQ/đánh giá khách hàng".
---

# Landing Section Builder

## Nguyên tắc
- Mỗi section là 1 component trong `src/components/sections/`, nhận dữ liệu qua props (không hard-code nội dung trong JSX).
- Nội dung mẫu đặt trong `src/lib/content/<trang>.ts` để dễ chỉnh sửa.
- Bố cục: `<section aria-labelledby>` + container `max-w-7xl mx-auto px-4 md:px-6`, khoảng cách dọc `py-16 md:py-24`.
- Chỉ dùng token màu/typography từ [docs/design-system.md](../../../docs/design-system.md).

## Mẫu cấu trúc từng section
| Section      | Thành phần bắt buộc                                       | Ghi chú SEO/A11y                 |
| ------------ | -------------------------------------------------------- | -------------------------------- |
| Hero         | h1, mô tả, 1–2 CTA, ảnh/visual                           | Ảnh hero `priority`              |
| Features     | h2, lưới 3–6 item (icon + tiêu đề + mô tả)               | Icon `aria-hidden`               |
| Testimonials | h2, trích dẫn, tên, chức danh, ảnh đại diện              | Dùng `<blockquote>` + `<cite>`   |
| Pricing      | h2, các gói, giá, danh sách tính năng, CTA               | Gói nổi bật có nhãn rõ ràng      |
| FAQ          | h2, accordion câu hỏi/đáp                                | JSON-LD `FAQPage`                |
| CTA          | h2, câu kêu gọi, nút                                     | Anchor text có nghĩa             |

## Quy trình
1. Hỏi (nếu chưa rõ): nội dung, CTA đích, có ảnh thật chưa.
2. Tạo component + file nội dung + test render.
3. Gắn vào `page.tsx` tương ứng, kiểm tra ở 375 / 768 / 1280px.
