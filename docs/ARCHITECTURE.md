# Kiến trúc

## Thành phần

| File | Vai trò |
|---|---|
| `server.js` | HTTP server Node thuần (không phụ thuộc gói ngoài). Quản lý phòng, xác thực token, chạy vòng mô phỏng, phát snapshot. |
| `game-core.js` | Vỏ mỏng phía server: nạp `public/engine.js` + `public/levels.js` thành một ván riêng cho mỗi phòng (`createGame(levelsOverride, startIndex)`; hai tham số chỉ dùng cho test và chọn màn bắt đầu). Không còn logic riêng. |
| `public/levels.js` | Dữ liệu các màn (một nguồn cho cả server và client): Tutorial T01–T08, Adventure W1-01, nhóm Lab L01–L12 (Obstacle) và Terrain R01–R06 (hai nhóm sau chỉ hiện khi mở `?lab`). Danh sách trường của một màn nằm ở đầu file. |
| `public/tutorial.js`, `public/tutorial-ui.js` | Hướng dẫn Tutorial V2: mục tiêu theo trạng thái thật, gợi ý, bài mẫu ghi từ chính engine; phần vẽ và Xem mẫu. Không có luật chơi, không gọi mạng (`docs/TUTORIAL-V2.md`). |
| `public/engine.js` | **Engine duy nhất** (vật lý, cõng, hộp, cần gạt, nút, kỹ năng Slam/Nhảy kép/Dash, checkpoint, camera theo đoạn, hồi sinh, Retry Checkpoint). Là script cổ điển: client nạp bằng `<script>`, server chạy bằng `new Function('levels', src)`. Không chạm DOM. |
| `public/netsync.js` | Phía client của Online mượt: nội suy snapshot, độ trễ tự điều chỉnh, dự đoán thử nghiệm, chẩn đoán, giả lập đường truyền. Bảng `LERP` phải liệt kê mọi loại obstacle. Xem `docs/NETWORK.md`. |
| `public/index.html` | Các màn hình (Menu, Sảnh online, Hướng dẫn, Gameplay, Tạm dừng) và nút cảm ứng. Không có script/style inline. |
| `public/style.css` | Giao diện Mochi, bố cục ngang/dọc, nút cảm ứng, safe-area. |
| `public/game.js` | Chỉ còn phần vẽ và animation Mochi: `animal()`, `updateMotion()`, `drawScene()` (có camera `camX` trượt theo `viewWin()`, vẽ vật thể mới, hiệu ứng kỹ năng), `drawHud()`, lửa trại ở đích `drawCampfire()`/`sitPose()` (chỉ vẽ, tính từ state), `drawHero()`/`drawAvatar()` vẽ Menu và sảnh bằng chính hình của game. Nạp sau `engine.js`, trước `app.js`. |
| `public/campsite.js` | Campsite v2 (xem `docs/CAMPSITE.md`): theme registry 8 World × 2 biến thể và một renderer dùng chung `drawCampScene()` cho khu nghỉ sau khi thắng màn World. Chỉ vẽ, không đổi state. Nạp sau `game.js`, trước `app.js`. |
| `public/app.js` | Điều hướng giữa các màn hình, nhập liệu bàn phím/cảm ứng theo chế độ, vòng lặp, mạng online (SSE + POST). |
| `tests/*.test.js`, `tests/helpers/` | `obstacles` (12 màn Lab, co-op và solo), `terrain` (R01–R06), `netsync` và `net` (nội suy, server thật), `levels` (9 màn × 3 chế độ), `engine-parity` (server so với client từng tick, kể cả kỹ năng và Retry), `checkpoints`, `skills` (Slam / Nhảy kép / Dash / cầu giữ nút / camera / Retry), `world1` (không lách được câu đố, không kẹt, hồi sinh). `helpers/client-engine.js` nạp `levels.js` + `engine.js` + `game.js` trong `vm` với DOM giả. |
| `tools/` | Công cụ phát triển (không chạy trong game): `measure.js`, `measure-ceiling.js` đo tầm nhảy/Dash/khe; `try-level.js` thử một màn; `net-bench.js` đo độ mượt mạng; `lab-smoke.js` chạy thử các màn Lab. |
| `tests/integration.py` | Test tích hợp: chạy server thật và hai client HTTP/SSE. |

## Luồng online

1. Người thứ nhất `POST /api/create {start?}` (`start`: chỉ số màn đầu của Tutorial hoặc Adventure, sai thì 400) → nhận `code`, `role: bear`, `token`.
2. Người thứ hai `POST /api/join {code}` → nhận `role: tiger`, `token`.
3. Mỗi client mở `GET /api/events?code&token` (SSE). Khi cả hai luồng mở, `ready = true` và game chạy.
4. Client gửi `POST /api/input {held[3], jump, skill, seq}` (`skill`: bấm kỹ năng một lần, tùy chọn) khi phím đổi, và mỗi 500 ms như heartbeat. Server bỏ qua `seq` cũ; nếu 1,8 s không có input thì thả phím của người đó.
5. Server step 120 Hz, gửi snapshot toàn bộ trạng thái 60 Hz (kèm `tick`, `st`, `rev`, `ack`; xem `docs/NETWORK.md`) (và ngay sau reset/next/leave/đổi kết nối).
6. `reset`, `next`, `retry`: cả hai người đều có quyền; `next` chỉ có hiệu lực khi đã thắng màn (màn World: cần cả hai `POST /api/ready {on, epoch}` và `epoch` hiện tại; `next` trùng epoch cũ bị bỏ qua, xem `docs/CAMPSITE.md`); `retry` đưa cả hai về checkpoint gần nhất và trả cần gạt/hộp/công tắc/sàn nứt về lúc mở cờ đó (chưa có cờ thì như `reset`).
7. Snapshot SSE có thêm `ready` và `players: {bear, tiger, tigerJoined}` (luồng SSE của từng người đang mở, và Hổ đã vào phòng chưa) để sảnh và HUD hiện trạng thái từng người.
8. Mất một luồng SSE → `ready = false`, game tạm dừng, input được thả. Client tự nối lại (`EventSource`) và gọi `resume`.

Phòng lưu trong RAM (tối đa 100). Phòng chưa đủ người bị dọn sau 30 phút không hoạt động. Khởi động lại server là mất mọi phòng.

## Điểm cần biết khi sửa code

- **Logic game chỉ có một bản**: `public/engine.js`, dùng chung cho server (Online) và client (Chơi cùng thiết bị / Chơi một mình). Sửa gameplay thì sửa ở đó (và `levels.js` cho dữ liệu màn). `tests/engine-parity.test.js` vẫn chạy server và client song song từng tick để bắt lỗi ở phần ghép (ví dụ `game.js` chạm vào state). Ở chế độ online, client không chạy `step`: chỉ áp snapshot qua `loadState()`. Engine không được dùng DOM; hook `resetMotion` chỉ gọi nếu `game.js` định nghĩa.
- **Ba chế độ trong `app.js`:** `online` (input gửi lên server, chỉ nhân vật của mình), `local` (hai bộ phím/nút, client tự chạy `step`), `solo` (một bộ điều khiển trỏ vào nhân vật đang chọn; nhân vật kia bị thả phím mỗi lần đổi nhưng vẫn `step`). Mọi đường vào input (bàn phím, nút cảm ứng, đổi nhân vật, mất focus) đi qua cùng tập `keys`/`pressed`, và mỗi phím game có tập nguồn đang giữ (`holders`: mã phím vật lý hoặc nút cảm ứng) nên chỉ thả khi nguồn cuối thả; `releaseAll()` thả hết khi mất focus, ẩn tab, xoay màn hình hoặc đổi màn hình.
- **Camera / màn dài:** `L.cams[k]` là mép trái khung nhìn (rộng 960) sau khi mở k checkpoint liên tiếp; nhân vật bị kẹp trong khung (không quay lại, không ra ngoài) nên vị trí hồi sinh (`L.spawns`) phải nằm trong khung đoạn đó. Màn không có `cams` chạy như cũ (khung 0–960).
- **Tín hiệu cơ cấu:** `on`/`show` dùng biểu thức `p0` (nút giữ), `l0` (cần gạt), `s0` (công tắc dậm), `c0` (sàn nứt), `!`, `|`, `&`. Cầu giữ nút tắt sau 0,3 s báo trước (nhấp nháy) khi không còn tín hiệu.
- **Kỹ năng bật theo màn** (`L.skills`): T05 Slam, T06 Nhảy kép, T07 Dash, các màn Tutorial khác không có; Adventure có cả ba. Nhấn kỹ năng là sự kiện một lần (`pressed`), không phải phím giữ.
- Tên biến toàn cục của `game.js`/`app.js` không được trùng thuộc tính của `window` (ví dụ `screen`, `status`, `name`): khai báo `let`/`const` cùng tên sẽ gây lỗi cú pháp.
- Hoạt ảnh Mochi (`animal()`, `updateMotion()`) chỉ nằm ở client và là phần đã chốt; không thay đổi nếu chưa được yêu cầu.
- **Obstacle System** (`OB.<type>` trong `engine.js`, tài liệu `docs/OBSTACLES.md`) và **Terrain System** (khối "Terrain System", `docs/TERRAIN.md`): thêm cơ chế mới thì khai báo `OB.<type>`, thêm loại đó vào bảng `LERP` của `netsync.js` và viết lời giải trong `tests/helpers/`. Terrain chỉ bật khi màn có `terrain`.
- Khi sửa file bằng lệnh shell, tránh ghi `` qua sed/heredoc: ký tự backspace thô đã từng lọt vào regex trong `app.js`.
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
