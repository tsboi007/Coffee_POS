# CLAUDE.md

Hướng dẫn cho Claude Code khi làm việc trong dự án này. Đọc file này trước mọi tác vụ.

## 1. Tổng quan dự án

- **Tên dự án:** `<TÊN WEBSITE>`
- **Mục tiêu:** `<Mô tả 1–2 câu: website làm gì, cho ai>`
- **Ngôn ngữ giao diện:** Tiếng Việt (chính), tiếng Anh (phụ — nếu có)
- **Trạng thái:** Đang phát triển

## 2. Tech stack

Dự án hiện tại: **CoffeePOS** — monorepo gồm `frontend/`, `backend/` và `docker-compose.yml`.

| Thành phần | Công nghệ                                                         |
| ---------- | ----------------------------------------------------------------- |
| Database   | PostgreSQL 16 (Docker)                                            |
| Backend    | NestJS 11 + Prisma 6, JWT, class-validator — `backend/`           |
| Frontend   | Next.js 15 (App Router) + React 19 + Tailwind CSS 4 — `frontend/` |
| Test       | Jest + Supertest (backend)                                        |
| Chạy/Build | Docker Compose (db, backend, frontend)                            |

**Luật nghiệp vụ nằm ở một chỗ:** [backend/src/pricing/pricing.ts](backend/src/pricing/pricing.ts). Giá luôn đọc từ DB, size L +6.000đ, mỗi món 1–50 ly, đơn ≥ 1 món. Mọi route API mặc định cần đăng nhập (guard toàn cục); route công khai phải gắn `@Public()`.

## 3. Lệnh thường dùng

```bash
docker compose up -d --build        # Chạy toàn bộ: http://localhost:3000
docker compose logs -f backend      # Xem log API

# backend/
npm run start:dev                   # API dev (cần PostgreSQL + backend/.env)
npm test                            # Unit + integration test
npx prisma migrate dev --name <ten> # Tạo migration khi sửa schema.prisma

# frontend/
npm run dev                         # http://localhost:3000, /api/* chuyển tới :4000
npm run build
```

**Trước khi báo "xong" một tác vụ code:** chạy `npm run typecheck && npm test` trong `backend/` và `npm run build` trong `frontend/`.

## 4. Cấu trúc thư mục

```
.
├── CLAUDE.md                 # File này — hướng dẫn chính cho Claude
├── .claude/
│   ├── settings.json         # Quyền & cấu hình Claude Code (commit)
│   ├── settings.local.json   # Cấu hình cá nhân (KHÔNG commit)
│   ├── rules/                # Quy tắc chi tiết theo chủ đề / theo đường dẫn
│   ├── commands/             # Slash command: /new-page, /new-component, ...
│   ├── skills/               # Skill: seo-audit, accessibility-check, ...
│   └── agents/               # Subagent: code-reviewer, test-writer, ...
├── docs/                     # Tài liệu dự án (kiến trúc, design system, API...)
├── public/                   # Ảnh, font, favicon, robots.txt
└── src/
    ├── app/                  # Route (App Router): page.tsx, layout.tsx
    ├── components/
    │   ├── ui/               # Component cơ bản (Button, Input...)
    │   ├── layout/           # Header, Footer, Sidebar
    │   └── sections/         # Khối nội dung trang (Hero, Features...)
    ├── lib/                  # Tiện ích, client API, hằng số
    ├── hooks/                # Custom React hooks
    ├── types/                # Kiểu TypeScript dùng chung
    └── styles/               # globals.css, design tokens
```

## 5. Quy tắc cốt lõi (bắt buộc)

1. **TypeScript strict** — không dùng `any`; dùng `unknown` + type guard nếu cần.
2. **Server Component mặc định**; chỉ thêm `"use client"` khi cần state/effect/event.
3. **Không hard-code màu, spacing** — dùng token Tailwind trong [docs/design-system.md](docs/design-system.md).
4. **Mobile-first, responsive** — kiểm tra ở 375px, 768px, 1280px.
5. **Accessibility (WCAG 2.1 AA)** — HTML ngữ nghĩa, `alt` cho ảnh, focus nhìn thấy được, contrast ≥ 4.5:1.
6. **SEO** — mỗi trang có `metadata` (title, description, OG image); 1 thẻ `h1` duy nhất.
7. **Bảo mật** — không commit secret; biến môi trường trong `.env.local`; validate mọi input bằng Zod.
8. **Không tự ý cài thư viện mới** — hỏi trước, nêu lý do và phương án thay thế.
9. **Thay đổi nhỏ, tập trung** — không refactor ngoài phạm vi yêu cầu.

Chi tiết từng nhóm quy tắc: xem thư mục [.claude/rules/](.claude/rules/).

## 6. Quy ước đặt tên

- Component: `PascalCase.tsx` (vd. `ProductCard.tsx`)
- Hook: `useCamelCase.ts` (vd. `useCart.ts`)
- Tiện ích / lib: `kebab-case.ts` (vd. `format-price.ts`)
- Route folder: `kebab-case` (vd. `app/gioi-thieu/page.tsx`)
- Hằng số: `UPPER_SNAKE_CASE`
- Git branch: `feature/...`, `fix/...`, `chore/...`
- Commit: Conventional Commits — `feat: ...`, `fix: ...`, `docs: ...`

## 7. Tài liệu tham khảo

- Kiến trúc: [docs/architecture.md](docs/architecture.md)
- Design system: [docs/design-system.md](docs/design-system.md)
- API & dữ liệu: [docs/api.md](docs/api.md)
- Deploy: [docs/deployment.md](docs/deployment.md)
- Nội dung & SEO: [docs/content-seo.md](docs/content-seo.md)

## 8. Slash command có sẵn

| Lệnh                     | Chức năng                                     |
| ------------------------ | --------------------------------------------- |
| `/new-page <tên>`        | Tạo trang mới đầy đủ metadata, layout, test   |
| `/new-component <tên>`   | Tạo component mới theo chuẩn design system    |
| `/review`                | Review thay đổi hiện tại theo checklist dự án |
| `/fix-issue <mô tả>`     | Phân tích & sửa lỗi có test tái hiện          |
| `/pre-deploy`            | Kiểm tra toàn diện trước khi deploy           |

## 9. Cách làm việc với Claude

- Với tác vụ lớn: **lập kế hoạch trước**, liệt kê file sẽ sửa, chờ xác nhận.
- Luôn giải thích ngắn gọn bằng **tiếng Việt**; code và comment bằng **tiếng Anh**.
- Khi không chắc về yêu cầu nghiệp vụ → hỏi lại, không đoán.
- Cập nhật `docs/` khi thay đổi kiến trúc, API hoặc design token.
