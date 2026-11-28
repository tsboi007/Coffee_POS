# Design System

> Nguồn sự thật duy nhất cho màu, chữ, khoảng cách. Thay giá trị mẫu bằng nhận diện thương hiệu thật.

## Màu sắc (CSS variables trong `src/styles/globals.css`)
| Token            | Light      | Dark       | Dùng cho                    |
| ---------------- | ---------- | ---------- | --------------------------- |
| `--background`   | `#FFFFFF`  | `#0B0F19`  | Nền trang                   |
| `--foreground`   | `#0F172A`  | `#F1F5F9`  | Chữ chính                   |
| `--primary`      | `#2563EB`  | `#3B82F6`  | Nút chính, liên kết         |
| `--secondary`    | `#F1F5F9`  | `#1E293B`  | Nút phụ, nền khối           |
| `--muted`        | `#64748B`  | `#94A3B8`  | Chữ phụ                     |
| `--accent`       | `#F59E0B`  | `#FBBF24`  | Điểm nhấn, badge            |
| `--destructive`  | `#DC2626`  | `#EF4444`  | Lỗi, xóa                    |
| `--border`       | `#E2E8F0`  | `#1E293B`  | Viền                        |

Tailwind: `bg-background`, `text-foreground`, `bg-primary`, `text-muted`...

## Typography
- Font chính: `Be Vietnam Pro` (hỗ trợ tiếng Việt tốt) qua `next/font/google`.
- Thang chữ: `text-sm` 14 · `text-base` 16 · `text-lg` 18 · `text-xl` 20 · `text-2xl` 24 · `text-4xl` 36 · `text-5xl` 48.
- h1: `text-4xl md:text-5xl font-bold` · h2: `text-3xl font-semibold` · body: `text-base leading-relaxed`.

## Khoảng cách & bố cục
- Thang 4px. Container: `max-w-7xl mx-auto px-4 md:px-6`.
- Section: `py-16 md:py-24`. Khoảng cách giữa các phần tử trong card: `gap-4`.
- Breakpoint: `sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280.

## Bo góc & đổ bóng
- Radius: `rounded-md` (input, nút) · `rounded-xl` (card) · `rounded-full` (avatar, badge).
- Shadow: `shadow-sm` (card) · `shadow-lg` (dropdown, modal).

## Component cơ bản
Button (primary / secondary / outline / ghost / destructive; size sm / md / lg), Input, Textarea, Select, Card, Badge, Dialog, Toast — đặt trong `src/components/ui/`.
