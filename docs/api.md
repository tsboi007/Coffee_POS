# API & Dữ liệu

## Nguồn dữ liệu
- `<điền: CMS / Database / API bên thứ ba>`

## Route Handlers (`src/app/api/`)
| Method | Endpoint        | Mô tả              | Auth | Body (Zod schema)           |
| ------ | --------------- | ------------------ | ---- | --------------------------- |
| POST   | `/api/contact`  | Gửi form liên hệ   | Không | `ContactSchema` (name, email, message) |
| GET    | `/api/health`   | Kiểm tra hệ thống  | Không | —                           |

## Định dạng phản hồi
```json
// Thành công
{ "data": { ... } }
// Lỗi
{ "error": { "code": "VALIDATION_ERROR", "message": "Email không hợp lệ" } }
```

## Mã lỗi
| HTTP | code               | Ý nghĩa                     |
| ---- | ------------------ | --------------------------- |
| 400  | `VALIDATION_ERROR` | Dữ liệu đầu vào sai         |
| 401  | `UNAUTHORIZED`     | Chưa đăng nhập              |
| 403  | `FORBIDDEN`        | Không có quyền              |
| 429  | `RATE_LIMITED`     | Gửi quá nhiều yêu cầu       |
| 500  | `INTERNAL_ERROR`   | Lỗi máy chủ                 |

## Kiểu dữ liệu chính
Định nghĩa trong `src/types/` và schema Zod trong `src/lib/validations/`.
