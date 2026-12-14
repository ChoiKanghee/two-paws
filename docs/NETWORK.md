# Online: độ mượt và chẩn đoán mạng

Vẫn là server-authoritative qua SSE + POST (không đổi transport).
- **Server** (`server.js`): engine chạy 120 Hz, input theo frame `{seq, held, jump, skill}` xếp hàng một frame/tick; snapshot 60 Hz kèm `tick`, `st` (ms thời gian mô phỏng), `rev`, `ack`; `/api/diag` (đếm gói, hàng đợi), action `ping`.
- **Client** (`public/netsync.js`): nội suy snapshot (trạng thái vẽ tách khỏi trạng thái thật), độ trễ tự điều chỉnh theo khoảng gửi + p95 trễ, không ngoại suy, reset khi `rev`/màn đổi; gói cũ hơn bị bỏ.
- **Công cụ**: overlay `?debug` (RTT, jitter, tuổi snapshot, hàng đợi); Network Lab trong trình duyệt mô phỏng RTT/jitter/mất gói kiểu TCP; `tools/net-bench.js` chạy thời gian ảo, kết quả trong `docs/NETWORK-BENCH.md`.
- Test: `tests/netsync.test.js`, `tests/net.test.js` (server thật + hai client HTTP/SSE).
- Chưa kiểm thử: hai thiết bị thật trên mạng thật (Not Tested).

## Multiplayer Smoothness v2 (12/2026)

Báo cáo đầy đủ (baseline, nguyên nhân, trước/sau): `docs/SMOOTHNESS-V2.md`.

- **Snapshot delta** (`createSnapEncoder` / `createSnapDecoder`): client mở SSE với `d=1` thì sau tin đầy đủ đầu tiên chỉ nhận phần game đã đổi (`gd`). Ghép lại đúng từng byte (không làm tròn số). Kết nối mới hoặc vừa lỡ một tin vì nghẽn (`writableNeedDrain`) → tin kế là bản đầy đủ. Client không có `d=1` (bản cũ, test cũ) vẫn nhận bản đầy đủ như trước. `?delta=0` để so sánh. Vẫn là SSE + POST.
- **Dự đoán v2** (`createPredictView`): **bật mặc định từ 15/12/2026** (PC và điện thoại, Online). `?predict=0` tắt (QA, về nội suy); `?predict=1` và nút trong `?debug` vẫn dùng được. Lỗi nghiêm trọng khi dự đoán (exception, vị trí NaN) → tự tắt, vẽ bằng nội suy tới khi tải lại trang; overlay `?debug` ghi lý do. Retry / Restart / qua màn: frame input đời cũ bị bỏ khỏi hàng dự đoán (`predictor.drop(rev)`), không replay vào màn mới:
  - nhân vật của mình: mỗi snapshot mới reconcile một lần (replay từ snapshot với input chưa xác nhận), giữa hai lần thì engine tự chạy tiếp 120 Hz với input mới; sai lệch được trả dần (τ 50 ms), lệch > 72 px (hồi sinh, dịch chuyển) thì nhảy thẳng; máy chậm (replay > 4 ms) tự giãn nhịp reconcile;
  - người kia: nội suy (không đoán phím người khác); đứng trên bệ → cộng độ lệch bệ dự đoán − nội suy; đang cõng nhau → cả hai lấy từ dự đoán; hộp mình không chạm → nội suy;
  - kết quả chơi (thắng, checkpoint, chết, điểm) vẫn chỉ lấy từ server.
- `applyNetView` chỉ chạy trong vòng vẽ khi đang ở màn chơi (trước đây chạy cả ở callback SSE lẫn mỗi khung).
- Overlay `?debug` thêm: Input-to-Visual Latency (đi / dừng / nhảy / kỹ năng, trung bình / p95), kbit/s SSE, chi phí replay và độ sửa lệch của dự đoán.
- Test: `tests/smoothness.test.js`. Mô phỏng: `node tools/net-bench.js` (chế độ `predict2`), đo CPU/byte từng màn: `node tools/perf-audit.js`.
