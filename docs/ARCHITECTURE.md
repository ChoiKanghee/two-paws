# Kiến trúc

## Thành phần

| File | Vai trò |
|---|---|
| `server.js` | HTTP server Node thuần (không phụ thuộc gói ngoài). Quản lý phòng, xác thực token, chạy vòng mô phỏng, phát snapshot. |
| `game-core.js` | Logic game phía server: 5 màn, vật lý, cõng, hộp, cần gạt, nút, checkpoint, hồi sinh. Xuất `createGame()`. |
| `public/index.html` | Client online: sảnh phòng, vẽ canvas theo snapshot, gửi input. |
| `public/local.html` | Bản chơi local, hai bộ điều khiển trên một thiết bị. |
| `tests/integration.py` | Test tích hợp: chạy server thật và hai client HTTP/SSE. |

## Luồng online

1. Người thứ nhất `POST /api/create` → nhận `code`, `role: bear`, `token`.
2. Người thứ hai `POST /api/join {code}` → nhận `role: tiger`, `token`.
3. Mỗi client mở `GET /api/events?code&token` (SSE). Khi cả hai luồng mở, `ready = true` và game chạy.
4. Client gửi `POST /api/input {held[3], jump, seq}` khi phím đổi, và mỗi 500 ms như heartbeat. Server bỏ qua `seq` cũ; nếu 1,8 s không có input thì thả phím của người đó.
5. Server step 120 Hz, gửi snapshot toàn bộ trạng thái tối đa 30 Hz (và ngay sau reset/next/leave/đổi kết nối).
6. `reset`, `next`: cả hai người đều có quyền; `next` chỉ có hiệu lực khi đã thắng màn.
7. Mất một luồng SSE → `ready = false`, game tạm dừng, input được thả. Client tự nối lại (`EventSource`) và gọi `resume`.

Phòng lưu trong RAM (tối đa 100). Phòng chưa đủ người bị dọn sau 30 phút không hoạt động. Khởi động lại server là mất mọi phòng.

## Điểm cần biết khi sửa code

- **Logic game có ba bản** giống hệt nhau (kiểm tra bằng `diff`, chỉ khác phần gắn UI): `game-core.js`, khối vật lý trong `public/index.html` và trong `public/local.html`. Khi chỉnh gameplay phải sửa cả ba. Ở chế độ online, client không chạy `step`; vật lý trong `index.html` chỉ dùng khi chưa vào phòng.
- Hoạt ảnh Mochi (`animal()`, `updateMotion()`) chỉ nằm ở client và là phần đã chốt; không thay đổi nếu chưa được yêu cầu.
- Vì phòng nằm trong RAM và SSE kéo dài, chỉ chạy **một instance** server.

## Giới hạn lạm dụng và bảo mật (Giai đoạn 2)

| Cơ chế | Giá trị | Ghi chú |
|---|---|---|
| Phòng cùng lúc mỗi IP | 5 | Gấu rời phòng thì phòng đóng và giải phóng hạn mức. |
| Tạo phòng | 10 lần/phút/IP | Trả 429. |
| Vào phòng | 30 lần/phút/IP | Chống dò mã phòng (32^6 mã). Trả 429. |
| Tổng số phòng | 100 | Trả 503. |
| `TRUST_PROXY` | số proxy tin cậy, mặc định 0 | Khi lớn hơn 0, IP lấy từ phần tử thứ N tính từ cuối `X-Forwarded-For` (phần do proxy của bạn thêm vào, client không giả được). Khi bằng 0, header này bị bỏ qua. |

Các hằng số nằm đầu `server.js` (`MAX_ROOMS_PER_IP`, `CREATE_LIMIT`, `JOIN_LIMIT`). Trang HTML được trả kèm CSP (cho phép script/style inline vì chúng nằm trong HTML), `X-Content-Type-Options: nosniff` và `Referrer-Policy: no-referrer`. `GET /healthz` trả `ok` cho health check của nền tảng.
