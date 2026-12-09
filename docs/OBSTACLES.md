# Obstacle System (OBS-01–12)

Dùng chung engine client/server (`public/engine.js`, khối `OB.*`). Màn khai báo trong `levels.js` qua `obstacles: [{ type, … }]`; không hardcode theo màn.
Tham số chi tiết nằm ở comment ngay trên từng `OB.<type>` trong engine. Phòng thử: nhóm **Lab** (L01–L12), mở bằng `?lab`.

| OBS | type | Màn thử | Ghi chú |
|---|---|---|---|
| 01–02 | `mover` mode `call` | L01, L02 | Nút gọi bệ; `ride` tự sang đầu kia khi có người đứng |
| 03 | `mover` mode `auto` | L03 | Tự chạy qua lại, dừng `dwell` ở hai đầu |
| 04 | `mover` mode `hold` | L04 | Giữ nút thì chạy; báo trước `warn` khi đổi hướng |
| 05 | `spikes` | L05 | Chông thu theo `down` hoặc `cycle` |
| 06 | `rocks` | L06 | Đá rơi theo chu kỳ, có báo trước (bóng + bụi) |
| 07 | `fragile` | L07 | Sàn nứt dần theo trọng lượng (Gấu 3, Hổ 1) |
| 08 | `tgate` | L08 | Cửa hẹn giờ |
| 09 | `counter` | L09 | Hai bệ nối dây, bên nặng hơn xuống |
| 10 | `seesaw` | L10 | Bập bênh hai nửa |
| 11 | `wind` | L11 | Vùng gió ngang / thổi lên, bật theo `on` |
| 12 | `flood` | L12 | Nước dâng có báo trước, không dâng mãi |

Quy tắc chung: tín hiệu `p/l/s/c/o` (biểu thức `p0|p1`, `!s0`, `l0&p2`); bệ chạy là mặt một chiều, nhân vật đứng trên được mang theo bằng độ dịch thật; trọng lượng Gấu 3 / Hổ 1 (Hổ ngồi trên Gấu tính cả hai).
Test: `tests/obstacles.test.js` — lời giải bằng input thật ở co-op và solo, server + client engine so snapshot mỗi tick, hồi sinh/Retry, không softlock.

## Retry Checkpoint: quy ước (đã chốt)
`obRetry(c, saved)` khôi phục từ snapshot lúc mở checkpoint cho **mover, counter, seesaw** (vị trí/pha/độ nghiêng). Sáu loại còn lại **reset về trạng thái đầu màn** (`init`): fragile (sàn nguyên vẹn), spikes (pha đầu), rocks (chu kỳ đầu), tgate (cổng đóng), wind (pha đầu), flood (mực nước ban đầu). Đây là chủ ý: Retry là nút cứu hộ, trả về trạng thái an toàn và dễ chơi, không tái hiện đúng tình huống đã kẹt.

Quy tắc thiết kế màn:
- Sau checkpoint không được yêu cầu một tgate/flood/fragile **đã được xử lý trước checkpoint** vẫn ở trạng thái đó. Sau Retry chúng trở về đầu, nên phải có cách kích hoạt lại ở phía sau checkpoint.
- Đừng đặt checkpoint ở chỗ người chơi cần cổng hẹn giờ đã mở sẵn mà không có công tắc/nút ở cùng khu.
