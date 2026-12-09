# Online: độ mượt và chẩn đoán mạng

Vẫn là server-authoritative qua SSE + POST (không đổi transport).
- **Server** (`server.js`): engine chạy 120 Hz, input theo frame `{seq, held, jump, skill}` xếp hàng một frame/tick; snapshot 60 Hz kèm `tick`, `st` (ms thời gian mô phỏng), `rev`, `ack`; `/api/diag` (đếm gói, hàng đợi), action `ping`.
- **Client** (`public/netsync.js`): nội suy snapshot (trạng thái vẽ tách khỏi trạng thái thật), độ trễ tự điều chỉnh theo khoảng gửi + p95 trễ, không ngoại suy, reset khi `rev`/màn đổi; gói cũ hơn bị bỏ. Dự đoán bằng `replay()` là thử nghiệm.
- **Công cụ**: overlay `?debug` (RTT, jitter, tuổi snapshot, hàng đợi); Network Lab trong trình duyệt mô phỏng RTT/jitter/mất gói kiểu TCP; `tools/net-bench.js` chạy thời gian ảo, kết quả trong `docs/NETWORK-BENCH.md`.
- Test: `tests/netsync.test.js`, `tests/net.test.js` (server thật + hai client HTTP/SSE).
- Chưa kiểm thử: hai thiết bị thật trên mạng thật (Not Tested).
