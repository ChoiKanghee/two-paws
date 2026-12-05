# Kiến trúc

## Thành phần

| File | Vai trò |
|---|---|
| `server.js` | HTTP server Node thuần (không phụ thuộc gói ngoài). Quản lý phòng, xác thực token, chạy vòng mô phỏng, phát snapshot. |
| `game-core.js` | Logic game phía server: 5 màn, vật lý, cõng, hộp, cần gạt, nút, checkpoint, hồi sinh. Xuất `createGame(levelsOverride)` (tham số chỉ dùng cho test). `L.cp` là một số hoặc mảng số; `cpHit[]` là trạng thái từng cờ (có trong snapshot); thắng cần `cpHit.every(Boolean)`. |
| `public/index.html` | Các màn hình (Menu, Sảnh online, Hướng dẫn, Gameplay, Tạm dừng) và nút cảm ứng. Không có script/style inline. |
| `public/style.css` | Giao diện Mochi, bố cục ngang/dọc, nút cảm ứng, safe-area. |
| `public/game.js` | Engine phía client (vật lý, 5 màn) và toàn bộ phần vẽ Mochi (`animal()`, `updateMotion()`, `drawScene()`, `drawHud()`, lửa trại ở đích `drawCampfire()`/`sitPose()`: chỉ vẽ, tính từ state); thêm `drawHero()`/`drawAvatar()` vẽ Menu và sảnh bằng chính hình của game (hoán đổi biến `c` tạm thời). Nạp trước `app.js`; hai file chia chung phạm vi toàn cục. |
| `public/app.js` | Điều hướng giữa các màn hình, nhập liệu bàn phím/cảm ứng theo chế độ, vòng lặp, mạng online (SSE + POST). |
| `tests/levels.test.js`, `tests/engine-parity.test.js`, `tests/checkpoints.test.js`, `tests/helpers/` | Test 5 màn ở ba chế độ và test hai engine khớp nhau từng tick. `helpers/client-engine.js` nạp `public/game.js` trong `vm` với DOM giả. |
| `tests/integration.py` | Test tích hợp: chạy server thật và hai client HTTP/SSE. |

## Luồng online

1. Người thứ nhất `POST /api/create` → nhận `code`, `role: bear`, `token`.
2. Người thứ hai `POST /api/join {code}` → nhận `role: tiger`, `token`.
3. Mỗi client mở `GET /api/events?code&token` (SSE). Khi cả hai luồng mở, `ready = true` và game chạy.
4. Client gửi `POST /api/input {held[3], jump, seq}` khi phím đổi, và mỗi 500 ms như heartbeat. Server bỏ qua `seq` cũ; nếu 1,8 s không có input thì thả phím của người đó.
5. Server step 120 Hz, gửi snapshot toàn bộ trạng thái tối đa 30 Hz (và ngay sau reset/next/leave/đổi kết nối).
6. `reset`, `next`: cả hai người đều có quyền; `next` chỉ có hiệu lực khi đã thắng màn.
7. Snapshot SSE có thêm `ready` và `players: {bear, tiger, tigerJoined}` (luồng SSE của từng người đang mở, và Hổ đã vào phòng chưa) để sảnh và HUD hiện trạng thái từng người.
8. Mất một luồng SSE → `ready = false`, game tạm dừng, input được thả. Client tự nối lại (`EventSource`) và gọi `resume`.

Phòng lưu trong RAM (tối đa 100). Phòng chưa đủ người bị dọn sau 30 phút không hoạt động. Khởi động lại server là mất mọi phòng.

## Điểm cần biết khi sửa code

- **Logic game có hai bản** giống hệt nhau: `game-core.js` (server, chế độ Online) và khối vật lý trong `public/game.js` (client, Chơi cùng thiết bị / Chơi một mình). Khi chỉnh gameplay phải sửa cả hai; `tests/engine-parity.test.js` so sánh chúng từng tick và sẽ đỏ nếu lệch. Ở chế độ online, client không chạy `step`: chỉ áp snapshot rồi vẽ.
- **Ba chế độ trong `app.js`:** `online` (input gửi lên server, chỉ nhân vật của mình), `local` (hai bộ phím/nút, client tự chạy `step`), `solo` (một bộ điều khiển trỏ vào nhân vật đang chọn; nhân vật kia bị thả phím mỗi lần đổi nhưng vẫn `step`). Mọi đường vào input (bàn phím, nút cảm ứng, đổi nhân vật, mất focus) đi qua cùng tập `keys`/`pressed`, và mỗi phím game có tập nguồn đang giữ (`holders`: mã phím vật lý hoặc nút cảm ứng) nên chỉ thả khi nguồn cuối thả; `releaseAll()` thả hết khi mất focus, ẩn tab, xoay màn hình hoặc đổi màn hình.
- Tên biến toàn cục của `game.js`/`app.js` không được trùng thuộc tính của `window` (ví dụ `screen`, `status`, `name`): khai báo `let`/`const` cùng tên sẽ gây lỗi cú pháp.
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

Các hằng số nằm đầu `server.js` (`MAX_ROOMS_PER_IP`, `CREATE_LIMIT`, `JOIN_LIMIT`). Chỉ các file trong danh sách `FILES` của `server.js` được phục vụ (không có đường dẫn động). Trang HTML được trả kèm CSP không cho phép inline (`script-src 'self'; style-src 'self'`), `X-Content-Type-Options: nosniff` và `Referrer-Policy: no-referrer`. Khi đóng phòng, server phải gỡ `res` của người kia khỏi phòng **trước** khi `end()` (và `broadcast` bỏ qua response đã kết thúc), nếu không ghi tiếp vào luồng đã đóng sẽ làm sập tiến trình. `GET /healthz` trả `ok` cho health check của nền tảng.
