# Two Paws: handover tiến trình (2026-12-10)

Dành cho người/tài khoản tiếp quản. Đọc file này trước, rồi `README.md`, `CHANGELOG.md`, `docs/MILESTONE-REPORT.md`.

## 1. Dự án là gì
Game web platformer 2D hợp tác 2 người (Gấu + Hổ, phong cách Mochi). Node.js thuần, không cần `npm install`. Ba chế độ: Online (mã phòng, SSE + POST, server-authoritative), Chơi cùng thiết bị, Chơi một mình. Có Tutorial T01–T08 và Adventure World 1 (W1-01 … W1-05; W1-02…05 thêm ở nhánh `w1-levels`, xem 6b). Chi tiết: `README.md`, `docs/ARCHITECTURE.md`.

## 2. Trạng thái git (lúc handover)
- Nhánh hiện tại: `v0.5.1-version-bump`, cắt từ `main` sau khi gộp PR #6–#10 (world-1, room-closed-modal…). Toàn bộ công việc cũ (Tutorial, kỹ năng, W1-01, netsync, Obstacle System, Terrain System, ổn định hoá v0.5.1) **đã nằm trong lịch sử**.
- **Chưa commit** (thay đổi duy nhất đang treo): nâng version lên 0.5.1 trong `package.json`, `public/index.html` (tiêu đề + nhãn `.ver`), `README.md` (dòng đầu), và mục "v0.5.1" mới trong `CHANGELOG.md`.
- `.claude/` (chỉ có `launch.json` chạy `node server.js` cổng 3000) chưa được track. Quyết định có commit hay không là của chủ repo.
- Chưa push, chưa mở PR cho nhánh này, chưa deploy.

## 3. Đã xong (không làm lại)
- Tutorial T01–T08, kỹ năng Slam / Double Jump / Dash, Retry Checkpoint, W1-01 (4 khu, 3 checkpoint, camera chia đoạn).
- Online mượt: snapshot 60 Hz, nội suy `public/netsync.js`, `?debug`, `?netsim=`, `tools/net-bench.js` (`docs/NETWORK.md`, `docs/NETWORK-BENCH.md`). Dự đoán v2 **bật mặc định từ 15/12/2026** theo yêu cầu chủ dự án (`?predict=0` để tắt; `docs/PREDICT-DEFAULT-HINT.md`).
- Obstacle System OBS-01–12 (màn thử L01–L12, mở bằng `?lab`) và Terrain System TER-01–06 (R01–R06): `docs/OBSTACLES.md`, `docs/TERRAIN.md`.
- Sửa lỗi sau code review v0.5.1: `drain()` gộp sự kiện, `rockStop()` xuyên tường, input cũ sau Restart/Retry (`rev`/`inStale`), 8 nút mobile ở 320 px.

## 4. Kiểm thử (đã chạy trong phiên này)
- `npm test` chạy hết: **212 test Node pass, 0 fail**. Phần `tests/integration.py` cũng chạy (máy này có Python), các dòng cuối đều PASS; mình không đếm tổng số kiểm tra.
- Chưa chạy lại bằng trình duyệt trong phiên này.

## 5. Chưa kiểm thử (Not Tested, theo `docs/MILESTONE-REPORT.md`)
- Retry Checkpoint / Restart bằng phím thật trong trình duyệt.
- Hai thiết bị thật trên mạng thật (cùng Wi-Fi, khác mạng, PC–Mobile, reconnect); cảm ứng thật trên điện thoại.
- Lab ở chế độ Online hai tab và Solo trong trình duyệt.
- So khớp hình ảnh với `docs/handoff/two-paws-obstacle-lab.html`.
- Ở 320 px, nút Local Co-op nhỏ nhất 30 px (dưới mức 44 px khuyến nghị); là đánh đổi đã biết.

## 6. Việc tiếp theo (đề xuất, chưa ai giao)
1. Chốt v0.5.1: review diff version bump, commit, mở PR vào `main`.
2. Nghiệm thu các mục Not Tested ở mục 5, ưu tiên hai thiết bị thật.
3. Thiết kế và làm **W1-02 → W1-05** (chưa có). Dùng obstacle và terrain đã có; mọi màn mới phải thắng được ở cả 3 chế độ, không bypass bắt buộc bằng Double Jump + Dash, không softlock (xem "Master acceptance" trong `docs/handoff/two-paws-claude-prompt.md`).
4. Đo dự đoán v2 (đã bật mặc định) trên điện thoại thật; chỉ cân nhắc WebSocket sau khi đo với thiết bị thật, đừng tự đổi transport.

## 6b. Cập nhật 10/12/2026 (phiên tiếp quản)
- v0.5.1 đã commit và push lên `origin/v0.5.1-version-bump` (kèm sửa focus hộp thoại); PR vào `main` do chủ repo tự tạo.
- Nhánh `w1-levels` (cắt từ `v0.5.1-version-bump`): thêm **W1-02 … W1-05**, lời giải co-op/solo, `tests/world1-levels.test.js`. `npm test`: 285 test Node pass, `integration.py` 34 PASS.
- Ghi chú thiết kế: W1-03 khu C (nước dâng) và khu D (bệ tự chạy) là chướng ngại canh nhịp, mỗi nhân vật tự qua được; W1-04 khu C Hổ tự nhảy qua được vực 240 nhưng Gấu vẫn cần Hổ giữ nút. Các câu đố phối hợp còn lại đều có test chống lách.
- Chưa: thời lượng 5–10 phút mỗi màn chưa đo với người chơi thật; Online hai tab và phím thật cho W1-02…05 trong trình duyệt chưa thử (xem `docs/MILESTONE-REPORT.md`).

## 7. Cách chạy nhanh
```sh
npm start        # http://localhost:3000  (hoặc start.bat trên Windows)
npm test
node tools/lab-smoke.js
```
Màn thử Lab/Terrain: mở `http://localhost:3000/?lab`.

## 8. Lưu ý khi tiếp quản
- Một engine duy nhất: `public/engine.js` + `public/levels.js` dùng chung server và client; sửa luật ở đó, không nhân đôi.
- Báo cáo trung thực: chỉ ghi Pass cho thứ đã chạy thật, còn lại ghi Not Tested (quy ước của `MILESTONE-REPORT.md`).
- Tài liệu spec gốc nằm trong `docs/handoff/` (prompt, game design v2, obstacle handoff, hai file lab HTML).
