# Changelog

## 0.4.0

Giao diện và điều khiển. Không đổi gameplay, vật lý, thiết kế màn, tạo hình Mochi hay animation squash & stretch.

- Tách `public/index.html` thành `index.html` (các màn hình), `style.css`, `game.js` (engine + tạo hình Mochi, giữ nguyên từ v0.3.0), `app.js` (điều hướng, nhập liệu, mạng).
- Ba chế độ, mỗi chế độ một luồng riêng: **Chơi Online**, **Chơi cùng thiết bị**, **Chơi một mình** (Tab hoặc nút "Đổi nhân vật" để đổi nhân vật; nhân vật còn lại không nhận input nhưng vẫn chịu vật lý).
- Màn hình: Menu chính, Sảnh online (tạo phòng, nhập mã, copy/chia sẻ mã, trạng thái Gấu/Hổ), Hướng dẫn, Gameplay gọn (tên màn, nhân vật đang điều khiển, trạng thái kết nối, Menu/Tạm dừng, Chơi lại).
- Bàn phím theo chế độ (Online/Solo: A W D hoặc ← ↑ →; Local: A W D cho Gấu, ← ↑ → cho Hổ). Sửa lỗi cũ: gõ A/D/W trong ô nhập mã phòng bị chặn.
- Nút cảm ứng `[←][↑][→]` (nhảy ở giữa, to hơn), Gấu nâu / Hổ cam, bán trong suốt, hiệu ứng nhấn thu 90% rồi bật lại; đa chạm theo từng ngón; thả hết nút khi mất focus, ẩn tab, xoay màn hình, `pointercancel`. Chỉ hiện khi phát hiện cảm ứng.
- Mobile: ưu tiên ngang, safe-area, chặn cuộn/zoom/chọn chữ trong màn chơi, nút Toàn màn hình (khi trình duyệt hỗ trợ).
- Server: thêm trường `players` (`bear`, `tiger`, `tigerJoined`) vào snapshot SSE để sảnh/HUD hiện trạng thái từng người (trường cũ giữ nguyên). Chỉ phục vụ danh sách file tĩnh cố định. CSP bỏ `unsafe-inline`. `/local.html` chuyển hướng về `/`; `public/local.html` bị xóa (gộp vào trang chính).
- **Sửa lỗi nghiêm trọng (có từ v0.3.0):** Gấu gửi `leave` khi Hổ đang kết nối SSE làm server ném `ERR_STREAM_WRITE_AFTER_END` và sập tiến trình (mất mọi phòng). Đã sửa và có test hồi quy.
- Test: `levels.test.js` chạy 5 màn ở cả ba chế độ trên đúng engine của chế độ đó (Solo ép mỗi tick một nhân vật); thêm `engine-parity.test.js` so sánh `game-core.js` với `public/game.js` từng tick; mở rộng test tích hợp.

## 0.3.1 (chuẩn hóa, hardening, deploy)

- Chuẩn hóa repository: `.gitignore`, `.gitattributes`, `npm test`, CI, tài liệu trong `docs/`.
- Thêm giấy phép MIT.
- Server: giới hạn 5 phòng/IP và 10 lần tạo phòng, 30 lần vào phòng mỗi phút/IP (`TRUST_PROXY` cho môi trường sau proxy); header bảo mật và CSP; `/healthz`; so sánh token bằng `timingSafeEqual`; xử lý lỗi khi đọc file tĩnh.
- Test: `tests/levels.test.js` kiểm tra cả 5 màn hoàn thành được; mở rộng test tích hợp cho các giới hạn mới.
- Thêm `render.yaml` (Blueprint cho Render, gói free, `TRUST_PROXY=2`) và hướng dẫn deploy; ghi rõ giới hạn IP trên Render chưa được xác minh.
- Không thay đổi gameplay, vật lý, tạo hình Mochi hay giao thức mạng.

## 0.3.0

- Multiplayer prototype qua mã phòng: Gấu (người tạo phòng) và Hổ (người tham gia).
- Server mô phỏng 120 Hz, gửi snapshot SSE 30 Hz, nhận input qua POST.
- Nối lại phiên bằng `sessionStorage`; tạm dừng khi mất kết nối.

## 0.2.1

- Bản local 5 màn: Gấu và Hổ phong cách Mochi, cõng nhau, checkpoint, hồi sinh. Còn lại ở `public/local.html`.
