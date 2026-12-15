# Multiplayer Smoothness v2 — báo cáo (14/12/2026)

> **Cập nhật 15/12/2026:** dự đoán v2 đã bật mặc định theo yêu cầu chủ dự án (`?predict=0` để tắt). Xem `docs/PREDICT-DEFAULT-HINT.md`. Phần dưới giữ nguyên như lúc viết.

Task P0 bổ sung vào đợt World 1–3 Puzzle Replayability & Polish. Vẫn là **SSE + POST**, server vẫn authoritative. Không đổi gameplay, art style, scoring, Campsite, End Screen. Không làm World 4.

> **Đọc trước:** mọi số đo trong báo cáo này là **mô phỏng** (thời gian ảo trong Node: `tools/net-bench.js`), **đo CPU trên PC** (Node / Chrome trong app, i5-9400F) hoặc **trình duyệt trên PC**. **Chưa đo trên điện thoại thật, chưa đo trên mạng thật giữa hai thiết bị.** Mọi mục thiết bị thật ghi **Not Tested**.

## 1. Kết luận ngắn

| | Trước | Sau | Nguồn số |
|---|---|---|---|
| Bấm đi → thấy nhân vật của mình chạy, RTT 100 / jitter 20 | 183 ms (nội suy, mặc định) | **17 ms** khi bật dự đoán v2; mặc định vẫn 183 ms | mô phỏng |
| Như trên, RTT 200 / jitter 50 / mất 3% | 533 ms | **17 ms** (dự đoán v2) | mô phỏng |
| Băng thông SSE mỗi người, W2-04 (nặng nhất) | 1.243 kbit/s | **366 kbit/s** (−71%) | đo byte thật của snapshot |
| Băng thông SSE, W3-05 | 1.203 kbit/s | **163 kbit/s** (−86%) | như trên |
| Lệnh canvas mỗi khung, W3-05 | ~4.640 | **~1.450–1.890** | đếm trong Chrome (PC) |
| CPU `draw()` mỗi khung, W3-05 | 0,96 ms | **0,49 ms** | Chrome (PC), JS, chưa tính GPU |
| Dự đoán v1 → v2, Dash của người kia, RTT 200 / mất 3%: bước nhảy hình lớn nhất | 98,9 px | **19,3 px** (= nội suy) | mô phỏng |

- **Dự đoán v2 vẫn TẮT mặc định.** Nó qua toàn bộ acceptance test mô phỏng (mục 6), nhưng chưa được đo trên điện thoại thật. Luật dự án: không bật mặc định khi chưa đo trên thiết bị thật. Bật thử: `?predict=1`, hoặc nút `predict` trong `?debug`.
- **Snapshot delta và Viewport Culling đang BẬT mặc định.** Cả hai không đổi kết quả. Delta ghép lại đúng từng byte trên mọi màn Tutorial và World 1–3 (test tự động). Culling cho hình giống hệt từng pixel trên 142/142 khung kiểm tra được.
- **Không chuyển sang WebSocket.** Benchmark không cho thấy SSE + POST là nút thắt. Nút thắt là độ trễ nội suy của chính nhân vật mình, và kích thước snapshot.

## 2. Baseline (đo trước khi sửa code)

### 2.1 Băng thông và CPU từng màn (`node tools/perf-audit.js --root <bản 6291899>`)
Server: 60 tin/s, mỗi người. Kịch bản: cả hai giữ phải, nhảy mỗi 0,9 s, kỹ năng mỗi 2,3 s, Retry mỗi 15 s.

| màn | byte/tin | kbit/s | step µs (tb / p99) | loadState µs | replay 24 tick ms | 48 tick ms |
|---|---|---|---|---|---|---|
| T01 | 799 | 384 | 4,7 / 48 | 5,7 | 0,25 | 0,48 |
| W1-03 | 1.923 | 923 | 23,6 / 72 | 15,9 | 0,83 | 1,62 |
| W2-01 | 2.359 | 1.132 | 54,7 / 176 | 22,3 | 2,91 | 5,40 |
| W2-04 | 2.590 | 1.243 | 40,4 / 122 | 20,6 | 1,74 | 3,91 |
| W3-03 | 2.309 | 1.108 | 40,0 / 87 | 19,8 | 1,57 | 3,08 |
| W3-05 | 2.505 | 1.203 | 72,0 / 132 | 22,9 | 2,52 | 4,89 |

Bảng đủ 23 màn, trước và sau: mục 8.

### 2.2 Input-to-Visual Latency (mô phỏng, nhân vật CỦA MÌNH, chế độ mặc định = nội suy)

| RTT / jitter / mất | đi | dừng | đổi hướng | nhảy |
|---|---|---|---|---|
| 30 / 0 / 0 | 100 ms | 83 | 67 | 67 |
| 100 / 20 / 0 | 183 | 183 | 167 | 150 |
| 100 / 20 / 1% | 317 | 300 | 250 | 283 |
| 200 / 50 / 0 | 300 | 333 | 317 | 283 |
| 200 / 50 / 3% | 533 | 550 | 517 | 517 |

### 2.3 Vẽ (Chrome trên PC, đếm lệnh canvas mỗi khung)
- T01: ~400–490 lệnh. W1: 1.050–2.000. W2: 2.850–3.720. W3: 3.200–4.650.
- Số lệnh **không đổi theo vị trí camera**: mỗi khung vẽ toàn bộ màn (dài 6.000–8.600 px), trong khi khung nhìn chỉ 960 px.
- Riêng vật phẩm của W3-05: ~1.080 lệnh mỗi khung.

### 2.4 Các điểm khác đã rà
- `applyNetView` chạy **hai lần**: một lần trong callback SSE (mỗi snapshot), một lần trong vòng vẽ (mỗi khung).
  - Chế độ nội suy: `loadState` thừa.
  - Chế độ dự đoán v1: replay toàn bộ, tới 48 tick, nhiều lần mỗi khung. Ở W2-01 tốn 5,4 ms/lần trên PC. Điện thoại tầm trung có thể chậm hơn 3–6 lần (ước lượng, chưa đo), tức vượt ngân sách 16,7 ms của một khung.
- Vòng vẽ ghi DOM mỗi khung dù giá trị không đổi: biến CSS `--cd` của nút kỹ năng; `transform` và `--vc` khi lia khung ở Mobile Portrait. Đổi biến CSS buộc trình duyệt tính lại style.
- Touch Input: mỗi nút theo dõi con trỏ riêng (multi-touch), có pointer capture, lưới an toàn `pointerup`/`touchend`/`blur`/`visibilitychange`. Không thấy lỗi mất input trong code. Chưa thử trên cảm ứng thật.
- Server: event loop tick 120 Hz. Trên Windows có loop lag nền ~15 ms do độ phân giải timer (đã biết từ trước, không phải lỗi game).

## 3. Nguyên nhân gốc (root cause)

1. **Phản hồi chậm khi bấm di chuyển (nguyên nhân chính):** ở chế độ mặc định, nhân vật CỦA MÌNH cũng được vẽ bằng nội suy. Mỗi lần bấm phải chờ đủ RTT, cộng độ trễ nội suy (50–300 ms, tự tăng khi jitter lớn), cộng hàng đợi input. Trên mạng điện thoại (RTT 60–200 ms, jitter cao), tổng là 200–550 ms (mô phỏng mục 2.2).
2. **Giật / đứng hình khi mạng di động yếu:** snapshot W2/W3 tốn 1,1–1,25 Mbit/s mỗi người, liên tục. Khi đường xuống yếu hoặc nghẽn, TCP xếp hàng, jitter tăng, bộ đệm nội suy cạn ("starve") rồi nới độ trễ. Gói free của Render cũng giới hạn băng thông ra mỗi tháng.
3. **FPS điện thoại:** mỗi khung vẽ cả màn (3.200–4.650 lệnh canvas ở W2/W3).
4. **Dự đoán v1 (`?predict=1` cũ) không dùng được trên điện thoại:**
   - replay toàn bộ nhiều lần mỗi khung (chi phí, mục 2.4);
   - nhân vật NGƯỜI KIA cũng bị đoán theo phím họ đang giữ, nên giật mỗi khi họ đổi phím (Dash: tới 99 px);
   - sai lệch bị kéo về ngay, không làm mượt.

## 4. Thay đổi

### Phase 2 · Mạng
- **Snapshot delta** (`public/netsync.js` `createSnapEncoder` / `createSnapDecoder`, `server.js`):
  - client mở SSE với `d=1`: tin đầu đầy đủ, sau đó chỉ phần game đã đổi;
  - mảng object (obstacle, hộp, puzzle…) so từng phần tử; object (Gấu, Hổ, sổ điểm…) so từng trường;
  - lossless: không làm tròn số; client ghép lại đúng từng byte;
  - kết nối mới, hoặc lỡ một tin vì nghẽn (`writableNeedDrain`), thì tin kế là bản đầy đủ;
  - client không gửi `d=1` (bản cũ, test cũ) vẫn nhận bản đầy đủ;
  - `?delta=0` tắt để so sánh;
  - chi phí server thêm ~15 µs mỗi snapshot (W2-04: JSON đầy đủ 4,9 µs, so delta + JSON 21,5 µs), tức ≈ 0,1% một nhân CPU mỗi phòng.
- **Dự đoán v2** (`createPredictView`):
  - **Nhân vật của mình:** mỗi snapshot mới, reconcile **một lần** (replay từ snapshot với input chưa xác nhận). Giữa hai lần, engine tự chạy tiếp 120 Hz với input mới, không replay lại từ đầu mỗi khung.
  - Trước khi so, quỹ đạo cũ được chạy tiếp tới hiện tại. Nhờ vậy độ lệch đo được chỉ là phần đoán sai, không nuốt phản hồi của phím vừa bấm.
  - Lệch nhỏ được trả dần (τ = 50 ms). Lệch > 72 px (hồi sinh, dịch chuyển) thì nhảy thẳng.
  - Input mới rơi đúng tick như lịch replay (đi tiếp và reconcile cho cùng kết quả: test "offset 0 khi mạng ổn định").
  - Máy chậm (replay > 4 ms) tự giãn nhịp reconcile, tối đa 100 ms.
  - **Người kia:** nội suy (quá khứ, mượt). Đứng trên bệ: cộng độ lệch bệ (dự đoán − nội suy) để không trôi khỏi bệ. **Đang cõng nhau:** cả hai lấy từ dự đoán (dính liền). **Hộp** mình không chạm: nội suy (người kia đẩy thì hộp đi theo tay họ).
  - Thắng, checkpoint, chết, điểm: vẫn chỉ lấy từ server.
- `applyNetView` chỉ chạy trong vòng vẽ khi đang ở màn chơi. Callback SSE chỉ đẩy snapshot vào bộ đệm.
- Engine (`public/engine.js`, cùng kết quả):
  - `rockStop` nhớ phần địa hình tĩnh theo màn;
  - vòng checkpoint / cửa chuyển khu kiểm điều kiện rẻ trước `stage()`;
  - kết quả: W2-01 nhanh hơn ~20% ở trạng thái ổn định (lần chạy đầu 121 → 53 µs/tick); các màn khác gần như không đổi.
- Đo **Input-to-Visual Latency** cho đi / dừng / nhảy / kỹ năng trong overlay `?debug`, cùng kbit/s SSE, chi phí replay và độ sửa lệch.

### Phase 3 · Vẽ
- **Viewport Culling** (`public/game.js`): bỏ phần nằm ngoài khung nhìn ±160 px.
  - Áp dụng cho: nền, cỏ, vực, bục, tường, cần gạt, nút, nắp nứt, cầu, chông, checkpoint, cửa khu, vật phẩm, hồ, viền đồi, và obstacle có hình đơn giản (chông, cửa hẹn giờ, sàn vỡ, bập bênh, nút xoay, nhũ băng, bệ chạy, đá rơi).
  - Gió, tia sáng, cầu tuyết, tuyết lở, đối trọng, nước dâng: luôn vẽ (hình có thể vươn xa).
  - `?nocull` tắt để so sánh.
- Bỏ ghi DOM thừa trong vòng vẽ: `--cd` và class của nút kỹ năng; `transform` và `--vc` khi lia khung dọc. Chỉ ghi khi giá trị đổi.
- **Chưa làm:** cache nền parallax tĩnh (tuyết / hang, ~300 lệnh mỗi khung), tối ưu riêng tuyết rơi / nước / ánh sáng. Lý do: không đổi chất lượng hình mặc định là ưu tiên, và chưa có số đo điện thoại để biết có cần không.

## 5. Sau thay đổi (before / after)

### 5.1 Input-to-Visual Latency, nhân vật của mình (mô phỏng, ms)

| RTT / jitter / mất | nội suy (mặc định): đi / dừng / đổi hướng / nhảy | dự đoán v1 | **dự đoán v2** |
|---|---|---|---|
| 30 / 0 / 0 | 100 / 83 / 67 / 67 | 17 / 17 / 17 / 0 | **17 / 17 / 17 / 17** |
| 100 / 20 / 0 | 183 / 183 / 167 / 150 | 17 / 17 / 17 / 0 | **17 / 17 / 17 / 17** |
| 100 / 20 / 1% | 317 / 300 / 250 / 283 | 17 / 17 / 17 / 0 | **17 / 17 / 17 / 17** |
| 200 / 50 / 0 | 300 / 333 / 317 / 283 | 17 / 17 / 17 / 0 | **17 / 17 / 17 / 17** |
| 200 / 50 / 3% | 533 / 550 / 517 / 517 | 17 / 17 / 17 / 0 | **17 / 17 / 17 / 17** |

17 ms = khung hình kế tiếp ở 60 FPS. Đủ lưới RTT 30/50/100/200/300 × jitter 0/20/50/100 × mất 1/3%: `docs/NETWORK-BENCH.md`.

### 5.2 Người kia và độ ổn định (mô phỏng)
Từ `docs/NETWORK-BENCH.md` và `docs/PREDICTION-BENCH.md`.
- **Hổ (người kia) đang chạy đều:** dự đoán v2 giật đúng bằng nội suy (độ giật 0,00–0,64; số khung đứng hình bằng nội suy). Dự đoán v1 ở 200 / 50 / 3% giật 2,02, kém hơn.
- **Sai số nhân vật của mình** so với server tại thời điểm input có hiệu lực: 0,0–1,2 px (nội suy: 4,8–37,4 px).
- **Bệ + Gấu cõng Hổ:** lệch tương đối 0,00 px ở mọi điều kiện.
- **Kịch bản khó, RTT 200 / jitter 60 / mất 3%:** sai số Gấu (của mình) trung bình, số lần giật > 8 px, và bước lớn nhất.

| kịch bản | nội suy | dự đoán v1 | dự đoán v2 |
|---|---|---|---|
| cõng nhau | 44,5 px, 7 lần, 18 px | 3,9 px, 11 lần, 36 px | **1,5 px, 1 lần, 15 px** |
| cõng trên bệ chạy | 39,7 px, 4 lần | 1,2 px, 5 lần | **0,5 px, 3 lần** |
| chông (chết / hồi sinh) | 82,3 px, 5 lần | 3,4 px, 8 lần | **1,1 px, 2 lần** |
| Ground Slam | 47,4 px, 4 lần, 15 px | 2,3 px, 7 lần, 30 px | **1,0 px, 1 lần, 15 px** |
| Dash của người kia (Hổ) | Hổ: 7 lần, 19 px | Hổ: 7 lần, **99 px** | **Hổ: 7 lần, 19 px** |

### 5.3 Băng thông (byte thật của snapshot, 60 tin/s)
- Tutorial: 380–420 → 116–145 kbit/s.
- World 1: 465–923 → 138–276 kbit/s.
- World 2: 897–1.243 → 135–366 kbit/s.
- World 3: 930–1.203 → 135–349 kbit/s.
- Trình duyệt (2 tab, localhost, T01): overlay báo 84–98 kbit/s delta, server 199 B/tin.

### 5.4 Vẽ (Chrome trên PC)

| màn | lệnh canvas / khung trước → sau | CPU `draw()` trước → sau |
|---|---|---|
| T01 | 491 → 491 | 0,12 → 0,10 ms |
| W1-03 | 1.859 → 690–1.200 | 0,29 → 0,20 ms |
| W2-01 | 3.460–3.470 → 1.380–1.580 | 0,58 → 0,38 ms |
| W2-04 | 2.840–2.850 → 1.030–1.230 | 0,47 → 0,28 ms |
| W3-03 | 3.840–3.860 → 990–1.530 | 0,71 → 0,39 ms |
| W3-05 | 4.640–4.650 → 1.450–1.890 | 0,96 → 0,49 ms |

- Hình giống hệt từng pixel: **142/142** khung tất định (Tutorial + World 1–3, 7 vị trí camera mỗi màn, thời gian và Math.random cố định).
- 19 khung còn lại có một chuyển động nội tại tự đổi giữa hai lần vẽ, kể cả khi không culling. Hai chế độ cho cùng tập hash, nên khác biệt đó không do culling.
- **Chưa đo:** thời gian raster GPU, FPS và frame-time trên điện thoại thật.

## 6. Acceptance test cho dự đoán v2 (`tests/smoothness.test.js`, mô phỏng)

**Pass (mô phỏng)** ở RTT 30/0/0, 100/20/1%, 200/50/3%:
- đi / dừng / đổi hướng / nhảy ≤ 34 ms;
- sai số nhân vật mình < 3 px;
- người kia không giật hơn nội suy;
- bệ + cõng lệch < 1 px.

**Pass (mô phỏng)** ở 100/30/0 và 200/60/3%, kịch bản cõng, bệ chạy, chông, Slam, Dash:
- sai số và số lần giật của nhân vật mình không tệ hơn nội suy hay dự đoán v1;
- người kia: bước lớn nhất không lớn hơn nội suy. Cho phép +2 lần đếm, vì chuyển động thật (đi + bệ chạy ≈ 10–11 px/khung) cũng vượt ngưỡng 8 px.

**Tiêu chí chưa qua: đo trên điện thoại thật** (FPS, cảm giác, rubber-banding). Vì vậy dự đoán v2 vẫn tắt mặc định.

## 7. Kiểm thử (Phase 4)

| hạng mục | kết quả | ghi chú |
|---|---|---|
| `npm test` (Node + integration) | **Pass** 1012/1012 Node + integration, chạy hai lần (trước và sau khi thêm culling) | gồm regression Tutorial + World 1–3 |
| Snapshot delta ghép đúng từng byte, mọi màn Tutorial + W1–3 (kèm Retry, biến thể puzzle `pv`/`seed`) | **Pass** | `smoothness.test.js` |
| Server: client `d=1` nhận delta khớp bản đầy đủ cùng tick; client cũ nhận bản đầy đủ; kết nối lại → bản đầy đủ | **Pass** | server thật + 2 client SSE |
| Bấm / thả liên tục (41 frame, 3 POST cùng bay, gửi chồng lấn) → server áp tới frame cuối, phím giữ cuối đúng | **Pass** | |
| RTT 30/100/200 · jitter 0/20/50 · mất 0/1/3% | **Pass (mô phỏng)** | `tools/net-bench.js` |
| Giữ di chuyển + nhảy, Double Jump, Dash, Ground Slam | **Pass (mô phỏng)** + test engine sẵn có | nhảy kép qua mạng: `net.test.js` |
| Cõng đồng đội, bệ chạy (L03) | **Pass (mô phỏng)** | |
| Băng trơn, thang máy, bệ nổi (floe) với dự đoán v2 | **Not Tested** | chưa có kịch bản mô phỏng riêng; replay dùng chính engine |
| Retry Checkpoint, Disconnect / Reconnect | **Pass** (server + test sẵn có) | dự đoán v2 reset theo `rev` / màn (mã), chưa có kịch bản mô phỏng riêng |
| Randomized Puzzle synchronization | **Pass** | delta giữ nguyên `pv` / `seed`; `online-puzzles.test.js` |
| Online 2 tab cùng PC (Chrome trong app, `?netsim=100,20,1`, `?predict=1`) | **Pass (chức năng)** | delta chạy, không lỗi console. **Số đo thời gian trong trình duyệt: Not Tested**: pane của app chạy nền (1 FPS) nên latency / FPS đo được không có giá trị |
| Solo Mobile · PC + PC (hai máy) · PC + Mobile · Mobile + Mobile · Landscape / Portrait thật · multi-touch thật | **Not Tested** | cần thiết bị thật |
| Video gameplay | **Not Tested** | không quay được trong môi trường này |

## 8. Bảng đầy đủ: byte và CPU từng màn, trước (6291899) → sau

| màn | byte/tin trước | sau (delta) | step µs trước | sau | replay 24 tick ms trước | sau |
|---|---|---|---|---|---|---|
| T01 | 799 | 271 | 4,7 | 4,9 | 0,25 | 0,25 |
| T02 | 811 | 242 | 2,6 | 2,8 | 0,19 | 0,23 |
| T03 | 825 | 269 | 4,6 | 4,8 | 0,27 | 0,27 |
| T04 | 794 | 262 | 5,2 | 5,3 | 0,23 | 0,23 |
| T05 | 853 | 301 | 7,2 | 7,1 | 0,23 | 0,23 |
| T06 | 835 | 279 | 7,7 | 7,7 | 0,29 | 0,30 |
| T07 | 828 | 277 | 7,3 | 6,9 | 0,27 | 0,28 |
| T08 | 871 | 302 | 7,2 | 7,3 | 0,29 | 0,30 |
| W1-01 | 968 | 288 | 10,2 | 10,6 | 0,41 | 0,43 |
| W1-02 | 1.544 | 294 | 18,4 | 14,3 | 0,61 | 0,61 |
| W1-03 | 1.923 | 575 | 23,6 | 21,2 | 0,83 | 0,80 |
| W1-04 | 1.212 | 311 | 8,2 | 9,2 | 0,42 | 0,42 |
| W1-05 | 1.398 | 303 | 10,3 | 10,0 | 0,46 | 0,48 |
| W2-01 | 2.359 | 674 | 54,7 | 45,3 | 2,91 | 2,33 |
| W2-02 | 1.869 | 344 | 31,0 | 31,0 | 2,04 | 1,98 |
| W2-03 | 2.110 | 288 | 49,4 | 33,4 | 1,71 | 1,57 |
| W2-04 | 2.590 | 762 | 40,4 | 39,5 | 1,74 | 1,31 |
| W2-05 | 2.194 | 282 | 46,0 | 47,6 | 1,56 | 1,52 |
| W3-01 | 1.938 | 301 | 40,6 | 47,5 | 2,07 | 2,00 |
| W3-02 | 2.251 | 282 | 52,9 | 51,9 | 1,98 | 1,90 |
| W3-03 | 2.309 | 333 | 40,0 | 41,4 | 1,57 | 1,48 |
| W3-04 | 2.213 | 727 | 34,2 | 36,3 | 1,95 | 1,66 |
| W3-05 | 2.505 | 340 | 72,0 | 63,8 | 2,52 | 2,33 |

Số step µs dao động ±10–15% giữa các lần chạy (JIT, máy nền). Chênh lệch nhỏ hơn mức đó coi là "không đổi".

## 9. Known issues

1. **Dự đoán v2 chưa bật mặc định**: cần đo trên hai điện thoại thật (FPS, frame-time, cảm giác bấm, rubber-banding) trước khi bật. Overlay `?debug` đã có số đo Input-to-Visual Latency, nên lúc thử thật chỉ cần mở `?debug&predict=1` và đọc.
2. **Chế độ mặc định (nội suy) vẫn chậm phản hồi như cũ** (mục 2.2). Delta và culling chỉ giảm giật / tải, không giảm độ trễ của nhân vật mình. Muốn giảm độ trễ phải bật dự đoán.
3. **Người kia vẫn "trễ" 35–370 ms so với server** (bản chất của nội suy). Lúc mình chết khi đang cõng người kia, người kia nhảy từ vị trí dự đoán về vị trí nội suy (nằm trong khoảng hồi sinh).
4. **Khung hình đầu sau mỗi lần nối lại SSE** vẫn là bản đầy đủ (~2,5 KB ở W2/W3). Bình thường, không phải lỗi.
5. **Chưa cache nền parallax và chưa tối ưu tuyết / nước / ánh sáng.** Nền tuyết / hang vẫn ~300 lệnh mỗi khung.
6. **Engine:** cải thiện CPU nhỏ (~20% ở W2-01). Server Render gói free có 0,1 CPU: chưa đo tải thật trên Render.
7. **Trong trình duyệt nhúng của app, pane chạy nền** nên không đo được FPS / latency thật. Cần đo trên trình duyệt thật đang hiển thị (PC và điện thoại).

## 10. Cách tự đo lại
- Mô phỏng mạng: `node tools/net-bench.js --md docs/NETWORK-BENCH.md` và `node tools/net-bench.js --pred --md docs/PREDICTION-BENCH.md`.
- Byte / CPU từng màn: `node tools/perf-audit.js`. So với bản cũ: `git archive <commit> | tar -x -C <thư mục>` rồi thêm `--root <thư mục>`.
- Trên thiết bị: mở `/?debug&predict=1` ở hai máy.
  - Overlay hiện FPS, RTT, kbit/s, `input→hình` (đi / dừng / nhảy / kỹ năng: trung bình / p95 / số mẫu), chi phí replay và độ sửa lệch.
  - So với `/?debug` (nội suy). `?delta=0` để so băng thông, `?nocull` để so FPS vẽ.
