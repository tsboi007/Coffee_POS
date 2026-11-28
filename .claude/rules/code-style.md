---
paths:
  - "src/**/*.{ts,tsx}"
---

# Quy tắc code style (TypeScript / React)

## TypeScript
- Bật `strict`. Không dùng `any`, `@ts-ignore` (trừ khi có comment giải thích).
- Ưu tiên `type` cho props/union, `interface` cho object có thể mở rộng.
- Export kiểu dùng chung từ `src/types/`.
- Dùng `as const` cho mảng/đối tượng hằng.

## React
- Function component + arrow function: `export function Button(props: ButtonProps) {}`.
- Props destructure ngay tham số; đặt tên kiểu `<Component>Props`.
- Một component chính / file. File > 200 dòng → tách nhỏ.
- Server Component mặc định; `"use client"` chỉ ở component lá cần tương tác.
- Không fetch dữ liệu trong `useEffect` nếu có thể fetch ở Server Component.
- Key của list phải là id ổn định, không dùng index.

## Import
Thứ tự: (1) React/Next → (2) thư viện ngoài → (3) alias `@/` → (4) relative → (5) style.
Luôn dùng alias `@/` thay cho `../../..`.

## Xử lý lỗi
- Dùng `error.tsx` / `not-found.tsx` cho từng route segment.
- Không nuốt lỗi im lặng (`catch {}`); log hoặc ném lại có ngữ cảnh.

## Comment
- Code tự giải thích; chỉ comment "tại sao", không comment "cái gì".
- Comment bằng tiếng Anh.
