# Báo cáo milestone: bước 3, 5, 6 (Obstacle System)

Nguyên tắc: chỉ ghi **Pass** cho mục đã chạy thật. Mục chưa chạy ghi **Not Tested**.
Chưa commit, push hay deploy. Phạm vi: 12 cơ chế OBS-01–12 đã có sẵn trong `public/engine.js` (khối `OB.*`) từ trước; đợt này chỉ kiểm chứng, không viết lại.

## Bằng chứng chung
- `node --test tests/obstacles.test.js`: 58/58 pass (lời giải bằng input thật ở co-op và solo, server và client engine so snapshot mỗi tick).
- `node tools/lab-smoke.js`: 12 màn Lab (L01–L12) đứng yên 20 s, 0 chết, server và client khớp.
- Trình duyệt (`?lab`): cả 12 màn tải được, không lỗi trang. Chơi trọn bằng phím thật: cả 12 màn L01–L12 thắng, 0 chết (chế độ cùng thiết bị, dùng lời giải của màn). Pane trình duyệt chạy khoảng 7 khung hình/giây nên chạy chậm hơn máy thật; chưa đo độ mượt.
- Test Online: `tests/obstacles.test.js` (client dựng lại obstacle từ snapshot qua `loadState` suốt lời giải 12 màn), `tests/net.test.js` 5/5.

## Bước 3: Moving Platform (OBS-01–04), Phase A
| Mục | Test | Trình duyệt (phím thật) | Kết quả |
|---|---|---|---|
| 01 Thang máy (call, ride) | Pass: chở Gấu, Hổ, Gấu cõng Hổ; không cộng độ dời hai lần; gọi bệ trống ở hai tầng | Pass: L01 thắng trọn; Gấu lên bệ được chở từ y312 lên y62, đứng vững, 0 chết | **Pass** |
| 02 Bệ ngang qua vực | Pass: gọi bệ trống; đứng mép bờ không bị chở đi | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 03 Bệ tự động | Pass: chu kỳ 3,0 s chạy / 1,2 s dừng; lỡ chuyến thì có chuyến sau | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 04 Bệ giữ công tắc | Pass: báo trước 0,3 s; nhả nút giữa đường bệ quay về, không ai gặp nạn; giữ/nhả liên tục không sai trạng thái | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| Bệ chéo, Dash/Slam trên bệ, nút không giữ trạng thái "ma" | Pass | Not Tested (chỉ có test tự động) | Pass (test) |
| Bệ chạm trần: dừng, không nghiền | Pass | Not Tested (chỉ có test tự động) | Pass (test) |

## Bước 5: Dynamic Hazards, Phase B và các bẫy ở Phase C
| Mục | Test | Trình duyệt (phím thật) | Kết quả |
|---|---|---|---|
| 05 Chông (nút và chu kỳ) | Pass: chỉ chết khi bật; báo trước 0,6 s / 0,5 s | Pass: L05, Gấu đi thẳng vào chông, chết và hồi sinh (3 lần) | **Pass** |
| 06 Đá rơi | Pass: chu kỳ cố định, báo trước 1 s; trú dưới mái 20 s không sao | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 07 Sàn dễ vỡ | Pass: Gấu 0,85 s / Hổ 3 s; mọc lại sau 3 s; Slam phá ngay; Retry trả sàn nguyên | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 08 Cửa hẹn giờ | Pass: rời nút còn 3 s; không đóng khi có người trong khung; Dash không xuyên | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 11 Quạt gió | Pass: Hổ một mình không qua (20 s nhảy kép + Dash); Gấu chắn gió; gió dọc | Pass: L11, Hổ một mình bị chặn ở x=259, Gấu cõng Hổ đi ngược gió về lửa trại thắng, 0 chết | **Pass** |
| 12 Nước dâng | Pass: báo 1,5 s, dâng 20 px/s, giữ 6 s, rút 60 px/s; van xả; chết đuối hồi sinh ngoài vùng nước | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| Không có chết liên tục ở chỗ xuất phát / hồi sinh / cờ | Pass (đứng yên 30 s; vùng xuất phát không nằm trong bẫy) | n/a | **Pass** |

## Bước 6: Advanced Co-op (trọng lượng, lực, combo kỹ năng)
| Mục | Test | Trình duyệt (phím thật) | Kết quả |
|---|---|---|---|
| 09 Đối trọng | Pass: Gấu 3, Hổ 1, Gấu cõng Hổ 4; không dao động; `lock`; Hổ một mình và Gấu cõng Hổ không lách được | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 10 Bập bênh + Ground Slam | Pass: chỉ phóng khi Gấu Slam vào đầu đang ở trên và Hổ đứng đầu kia; đầu kia bị trần chặn thì không sập; Hổ một mình và Gấu cõng Hổ không lách được | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 11 Gấu chắn gió (phối hợp) | Pass | Pass (L11, xem trên) | **Pass** |
| 12 Nước dâng: một người giữ van | Pass | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| Co-op ở cả ba chế độ (Online, cùng thiết bị, solo) | Pass: lời giải chạy ở co-op (Online + Local) và solo | Chỉ chế độ cùng thiết bị; Online hai tab và solo (Tab đổi nhân vật) cho Lab chưa thử trong trình duyệt | Pass (test); trình duyệt: cùng thiết bị Pass, Online/solo Not Tested |
| Retry Checkpoint, Restart, snapshot Online cho obstacle | Pass: bẫy về pha an toàn; bệ và đối trọng khôi phục đúng | Not Tested (chỉ có test tự động) | Pass (test) |

## Chưa kiểm thử (Not Tested)
- Retry Checkpoint / Restart bằng phím thật trong trình duyệt (chỉ có test tự động).
- Hai thiết bị thật trên mạng thật cho các màn Lab; màn hình mobile và cảm ứng thật.
- So khớp hình ảnh với mockup (`docs/handoff/two-paws-obstacle-lab.html`): chưa so.
- `tests/integration.py`: máy không có Python.

## Rủi ro regression
- Thấp. Không sửa logic 12 cơ chế đợt này. Các thay đổi `engine.js` chung (snapshot extras, `loadState`, hook terrain) đã chạy cùng toàn bộ 173 test Node cũ, pass.
- Rủi ro còn lại: cảm giác chơi trên thiết bị thật, và các cơ chế chưa thử bằng phím thật trong trình duyệt.

## Blocker
- Không có blocker kỹ thuật. Cần bạn nghiệm thu và quyết định các mục Not Tested trước khi commit, push hay deploy.

---

# Đợt ổn định hoá v0.5.0 (code review trước khi thiết kế Adventure)

Chưa commit, push hay deploy. Không thêm cơ chế mới, không thiết kế W1-02–05, không đổi art/kỹ năng/gameplay đã chốt ngoài các lỗi dưới đây.

## P1: sửa lỗi
| Mục | Kết quả | Bằng chứng | Trạng thái |
|---|---|---|---|
| (a) `drain()` làm mất/gộp Jump / Double Jump / Dash / Slam khi hàng đợi dài | Lỗi thật: hàng đợi > 5 thì áp 2–3 frame trong một tick, engine gộp hai sự kiện cùng loại (`pressed` là Set). Sửa: mỗi tick chỉ áp tối đa MỘT frame có sự kiện, frame sau chờ tick kế; vẫn bắt kịp bằng các frame không sự kiện | `tests/net.test.js` (14 frame: nhảy, nhảy, 12 rảnh → `aj === 1`, ack đúng); test fail khi bỏ bản sửa | **Pass** (test, server thật) |
| (b) `rockStop()` bị comment mất kiểm tra `L.walls` | Lỗi thật: đá xuyên tường tĩnh rơi xuống nền. Sửa: khôi phục kiểm tra tường tĩnh (`!q.on`), giữ nguyên hành vi cũ với tường điều khiển bằng tín hiệu và với địa hình | `tests/stability.test.js` 5 test (đá + tường tĩnh + địa hình + tường có `on`); 3 test fail khi bỏ bản sửa | **Pass** (test) |
| (c) `OB.*.retry()` | Chỉ báo cáo, KHÔNG đổi (xem bảng bên dưới) | đọc `public/engine.js` `obRetry` + `OB.*.retry` | **Có khác biệt với spec: đã chốt giữ nguyên, sửa chữ spec** |
| (d) Input cũ đến muộn sau Restart / Retry / Disconnect / Reconnect | Lỗ hổng thật: frame gửi trước khi `rev` đổi có thể đến sau reset và áp vào ván mới. Sửa: mỗi frame mang `rev` (epoch); server bỏ frame có `rev` cũ (`inStale` trong `/api/diag`, vẫn ack để client không gửi lại); client chuyển epoch theo snapshot và bỏ `unacked/sentLog` cũ, huỷ nhảy/kỹ năng đang chờ; kết nối lại reset epoch | `tests/net.test.js` (frame rev cũ sau reset bị bỏ, `inStale` +1, rev mới có tác dụng); frame trùng seq đã có test từ trước | **Pass** (test, server thật). Reconnect/Disconnect trong trình duyệt: **Not Tested** |
| (e) Mobile Local Co-op đủ 8 nút | Lỗi thật: ở 320×568 hai nút bên phải (→ của Hổ và ⚡ Dash) tràn ra ngoài màn hình. Sửa CSS: cỡ nút ở chế độ dọc co theo bề rộng (`public/style.css`, khối `@media (orientation:portrait)` cho `.controls[data-layout=split]`) | Đo bằng trình duyệt (giả lập viewport): 320×568 → 8 nút, 0 tràn, 0 đè canvas, 0 đè nhau, nút nhỏ nhất 30 px; 390×844 → 0 tràn, nhỏ nhất 38 px; 844×390 → 0 tràn, nhỏ nhất 46 px. Multi-touch (PointerEvent giả, 3 pointer cùng lúc: → Gấu, → Hổ, nhảy Hổ): cả hai đi cùng lúc và Hổ nhảy được | **Pass** (giả lập). Cảm ứng thật trên thiết bị: **Not Tested**. Lưu ý: 30 px ở 320 px nhỏ hơn mức 44 px khuyến nghị; vẫn không thể lớn hơn nếu phải đủ 8 nút trên một hàng |

### Retry Checkpoint: obstacle nào khôi phục snapshot, obstacle nào reset
`obRetry(c, saved)` gọi `OB.<loại>.retry(c, saved)` nếu loại đó có hàm nhận snapshot; còn lại gọi `init(c)` (trạng thái ban đầu, bỏ qua snapshot).

| Loại | Retry làm gì | So với spec (“phase/timer, vị trí bệ, đá, sàn, nước về snapshot hợp lệ”) |
|---|---|---|
| mover (OBS-01–03) | Khôi phục vị trí/pha từ snapshot checkpoint, xoá cờ cảnh báo/chặn | Khớp |
| counter (thang máy đối trọng) | Khôi phục độ cao hai đầu từ snapshot | Khớp |
| seesaw (bập bênh) | Khôi phục độ nghiêng từ snapshot | Khớp |
| fragile (sàn sập) | `init`: sàn nguyên vẹn, KHÔNG nhớ sàn đã sập trước checkpoint | **Khác**: về trạng thái đầu màn, không phải lúc mở checkpoint |
| spikes (chông chu kỳ) | `init`: pha đầu | **Khác** (pha/timer về đầu) |
| rocks (đá rơi) | `init`: đá về vị trí/chu kỳ ban đầu | **Khác** |
| tgate (cổng hẹn giờ) | `init`: cổng đóng | **Khác** (cổng đã mở trước checkpoint bị đóng lại) |
| wind (quạt) | `init` | **Khác** (pha về đầu) |
| flood (nước dâng) | `init`: mực nước ban đầu | **Khác** (không nhớ mực nước/trạng thái kích hoạt lúc checkpoint) |

Nhận xét: sáu loại “reset về trạng thái đầu” đều an toàn (không tạo softlock theo các test hiện có) nhưng không đúng chữ của spec nếu yêu cầu “đúng lúc mở checkpoint”. Chưa sửa vì bạn yêu cầu chỉ báo cáo. Cần bạn chọn: (1) giữ như hiện tại và sửa chữ trong spec, hoặc (2) bổ sung snapshot cho sáu loại này.

## P2: tối ưu Multiplayer
Chi tiết số liệu: `docs/PREDICTION-BENCH.md` (sinh bằng `node tools/net-bench.js --pred --md docs/PREDICTION-BENCH.md`; MÔ PHỎNG thời gian ảo, không phải thiết bị thật).
- **Độ lệch dự đoán vs server**: với RTT 50–100 ms, sai số vị trí so với server giảm từ 8–28 px (chỉ nội suy) xuống ≈ 0–0,3 px cho nhân vật của mình, ở các kịch bản cõng nhau, cõng trên bệ chuyển động, hazard, Ground Slam, Dash. Với RTT 200 ms + 3 % mất gói: trung bình 1–4 px, p95 6–22 px. Với RTT 300 ms + jitter 100 + 5 % mất gói: p95 44–74 px.
- **Điểm yếu**: khi RTT ≥ 200 ms kèm mất gói, bản dự đoán có “giật” (bước nhảy vị trí giữa hai khung) lớn hơn nội suy ở một số kịch bản (ví dụ Slam, RTT 300: bước lớn nhất ≈ 108 px so với ≈ 62 px; cõng nhau RTT 200: 36 px so với 18 px). Dự đoán còn dự đoán sai nhân vật kia (Hổ Dash): sai số p95 tới 150 px ở điều kiện xấu nhất. Hồi sinh luôn tạo bước nhảy lớn (do server dịch chuyển), cả hai chế độ như nhau.
- **Reconciliation smoothing: KHÔNG thêm.** Lý do: dự đoán vẫn tắt mặc định (`?predict=1` mới bật); chỉ cải thiện được đúng cho trường hợp RTT thấp–vừa; làm mượt đúng đắn cho bệ chuyển động + cõng nhau cần thử trên thiết bị thật, và tôi không muốn thêm cơ chế khó kiểm chứng. Đề xuất nếu muốn bật mặc định: làm mượt phần dư với thời hằng ≈ 100 ms (trừ khi lệch > 120 px thì snap) và đo lại.
- **Kết luận: giữ Prediction tắt mặc định.** Bằng chứng mới chỉ đến từ mô phỏng, chưa có thiết bị/mạng thật.
- **CPU, băng thông, 60 Hz** (đo tại máy dev, engine thật): snapshot ≈ 0,7–0,8 KB (JSON) → 60 Hz × 2 client ≈ 80–95 KB/s mỗi phòng (≈ 0,65–0,75 Mbit/s). Một tick mô phỏng ≈ 5 µs, một snapshot + stringify ≈ 2 µs → CPU lý thuyết ≈ 0,07 % một lõi cho mô phỏng 120 Hz + snapshot 60 Hz mỗi phòng (chưa tính ghi SSE và HTTP). Đã đo trước đó trên Render: ≈ 59 snapshot/s, p95 khoảng cách 23 ms (một máy, một phòng). **Not Tested**: nhiều phòng đồng thời trên Render free tier, và đo CPU thực của Render.

## P3: kiểm thử
| Mục | Kết quả | Trạng thái |
|---|---|---|
| Nhảy kép + Dash bypass nước W1-01 | `tests/world1.test.js`: thêm lưới > 500 tổ hợp (3 điểm xuất phát × thời điểm nhảy × nhảy kép × Dash) cùng test cũ; không tổ hợp nào qua nước 520 | **Pass** (test). Thử tay bằng phím thật: Not Tested |
| Toàn bộ `npm test` gồm `tests/integration.py` | Node: 212 test pass, 0 fail (nay gồm `stability`, `online-labs`); `integration.py`: 34 PASS, không FAIL (máy có Python 3.12) | **Pass** |
| Online hai client cho mọi Lab / Terrain | Server chỉ cho tạo phòng ở màn đầu mỗi nhóm; màn sau chỉ tới bằng cách thắng màn trước. Qua mạng thật: L01 và R01 **Pass** (`tests/online-labs.test.js`: hai client, input hai bên, ack, retry/reset tăng rev). L02–L12 và R02–R06: lời giải đầy đủ chạy trên engine server và so với engine client mỗi tick, nhưng KHÔNG đi qua HTTP/SSE thật | L01, R01: **Pass**. L02–L12, R02–R06 qua mạng thật: **Not Tested** |
| Tổ hợp nhiều cơ chế | `tests/stability.test.js`: 27 tổ hợp (obstacle của hai màn lab ghép vào một màn, địa hình nếu có), 30 s input ngẫu nhiên cố định hạt giống, engine server và client khớp, mọi giá trị hữu hạn, không văng khỏi thế giới. Không chứng minh các màn ghép là giải được | **Pass** (chỉ kiểm ổn định và khớp engine, không kiểm giải được) |
| Retry / Restart / Respawn trong trình duyệt | Respawn: Gấu chết ở L05, hồi sinh đúng chỗ. Restart: Chơi lại → xác nhận → số lần hồi sinh về 0, nhân vật về xuất phát. Retry Checkpoint: nút chỉ hiện sau khi mở checkpoint; sau khi đẩy hai nhân vật đi chỗ khác, Retry đưa về checkpoint và hiện “Đã về checkpoint gần nhất”, số lần hồi sinh giữ nguyên | **Pass** (chế độ cùng thiết bị). Reconnect trong trình duyệt: **Not Tested** |
| So hình với mockup (`two-paws-obstacle-lab.html`, `two-paws-terrain-network-lab.html`) | Chưa so | **Not Tested** |

## Còn lại / cần bạn quyết định
1. Retry của sáu loại obstacle: **đã chốt giữ nguyên (reset về trạng thái đầu)**; spec đã sửa chữ, quy tắc thiết kế ở `docs/OBSTACLES.md`.
2. Có muốn tôi làm reconciliation smoothing và đo lại trước khi cân nhắc bật Prediction mặc định không.
3. Not Tested: thiết bị cảm ứng thật, mạng thật nhiều phòng/Render, Online qua mạng cho L02–L12/R02–R06, Reconnect trong trình duyệt, so mockup.

---

# Nghiệm thu trình duyệt v0.5.1 (10/12/2026)

Chạy trên Windows 11, Node 26.14, `npm start` (localhost:3000), trình duyệt nhúng của Claude desktop app (Chromium), pane hiển thị ở khoảng 60 khung hình/giây. Không sửa mã. Trước đó `npm test`: 212 test Node pass, 0 fail; `integration.py` 34 PASS.

**Cách nhập liệu (để đọc kết quả cho đúng):**
- *Phím thật* ở đây là sự kiện bàn phím do trình duyệt sinh (CDP), đi qua đúng đường của phím vật lý: dùng cho Esc, Tab, Enter, W, ↑.
- Riêng **giữ** phím di chuyển nhiều giây thì không làm được bằng công cụ này (mỗi lần nhấn chỉ kéo dài dưới một khung hình, 30 lần nhấn → ≈ 6 px). Các đoạn đi bộ dài dùng `KeyboardEvent` gửi bằng JavaScript vào cùng trình xử lý `keydown`/`keyup` của `app.js`. Đây là **giả lập**, không phải phím vật lý.
- Cảm ứng: chạm bằng chuột qua trình duyệt (pointerType `mouse`) và `PointerEvent` giả lập kiểu `touch`. Không có thiết bị cảm ứng thật.

| Mục | Cách thử | Kết quả | Trạng thái |
|---|---|---|---|
| Solo: đổi nhân vật bằng Tab | Phím thật Tab nhiều lần; HUD đổi "Đang chơi: 🐻 Gấu / 🐯 Hổ"; nhân vật không được chọn đứng yên khi nhân vật kia nhảy | Đúng | **Pass** |
| Solo: thắng trọn T01 | Gấu đứng làm bệ, Hổ nhảy lên đầu Gấu → bục → gạt cần; cả hai mở cờ rồi tới lửa trại; đổi nhân vật bằng Tab thật, di chuyển bằng sự kiện giả lập | "Hoàn thành! Không ai bị bỏ lại phía sau.", hồi sinh 0 | **Pass** (di chuyển giả lập) |
| Solo: Retry Checkpoint bằng bàn phím | Esc → Tab tới "⚑ Về checkpoint gần nhất" → Enter → Tab tới "⚑ Về cờ" → Enter | Hổ từ x≈222 về x=680, Gấu về 635; hiện "Đã về checkpoint gần nhất"; đứng yên 1,5 s không trôi (không kẹt phím); phím thật ↑ sau đó vẫn nhảy được | **Pass** |
| Solo: Restart bằng bàn phím | Esc → Tab → "↻ Chơi lại màn" → Enter → xác nhận → Enter | Về vị trí xuất phát (130 / 50), nút Về cờ ẩn; phím thật W sau đó Gấu nhảy, Hổ đứng yên | **Pass** |
| Online hai tab: vào phòng | Tab 1 tạo phòng (Gấu, Tutorial), tab 2 nhập mã + Enter (Hổ) | Game tự bắt đầu ở T01 | **Pass** |
| Online: đồng bộ di chuyển | Mỗi tab điều khiển nhân vật của mình, đọc vị trí ở tab kia | Hai tab cùng vị trí (ví dụ Hổ x=410 ở cả hai) | **Pass** |
| Online: Retry Checkpoint bằng bàn phím (từ tab Hổ) | Esc → Tab → Enter → Tab → Enter | Cả hai tab cùng về (635 / 680), cả hai hiện "Đã về checkpoint gần nhất"; phím thật ↑ ở tab Hổ sau đó tab Gấu thấy Hổ nhảy | **Pass** |
| Online: Restart bằng bàn phím (từ tab Gấu) | Esc → Tab → Enter → Tab → Enter | Tab Hổ thấy cả hai về xuất phát, nút Về cờ ẩn; phím thật W ở tab Gấu sau đó tab Hổ thấy Gấu nhảy | **Pass** |
| Online: Reconnect (tải lại tab Hổ) | Tải lại tab Hổ | Vào lại thẳng màn chơi với vai Hổ, tab Gấu vẫn trong phòng; Hổ đi tiếp được và tab Gấu thấy cùng vị trí. Màn tạm dừng lúc mất kết nối diễn ra quá nhanh nên không quan sát được (đã có trong `integration.py`) | **Pass** (reload cùng máy). Mất mạng thật: **Not Tested** |
| Online: lỗi | Console hai tab, log server | 0 lỗi | **Pass** |
| Mobile 320×568 (giả lập thiết bị, có cảm ứng) | Chơi cùng thiết bị, W1-01 | 8 nút, 0 tràn, 0 đè canvas, 0 đè nhau, nhỏ nhất 31 px, không cuộn ngang; canvas 304×148 | **Pass** (giả lập). Nút 31 px < 44 px khuyến nghị: đánh đổi đã biết |
| Mobile 390×844 | Như trên | 8 nút, 0 tràn/đè, nhỏ nhất 38 px; canvas 374×183 | **Pass** (giả lập) |
| Mobile 844×390 | Trình duyệt chỉ giả lập cảm ứng khi rộng < 768, nên bật chế độ cảm ứng bằng `setTouchMode(true)` | 8 nút, 0 tràn/đè, nhỏ nhất 47 px; canvas 567×278 | **Pass** (giả lập, bật cảm ứng bằng tay) |
| PC 1280×720 | Không cảm ứng | 0 nút cảm ứng, canvas 1264×618 nằm trọn trong khung, không cuộn | **Pass** |
| Chạm nút "Gấu nhảy" | Bấm chuột thật vào nút ở 320×568 | Gấu nhảy (y 312 → 229) | **Pass** (chuột, không phải ngón tay) |
| Đa chạm | 3 `PointerEvent` touch cùng lúc: → Gấu, → Hổ, nhảy Hổ | Gấu đi 160 px, Hổ đi 251 px và nhảy; thả ra không trôi, không nút nào kẹt `.held` | **Pass** (giả lập) |

**Phát hiện nhỏ:**
1. **Đã sửa (cùng ngày).** Hộp Tạm dừng và hộp xác nhận (Về cờ / Chơi lại) không tự đặt focus, và Tab lọt ra các nút HUD phía sau (1 đến 6 lần Tab mới tới nút xác nhận). Sửa trong `public/app.js`: mở Tạm dừng thì focus "▶ Tiếp tục"; mở hộp xác nhận thì focus **"Hủy"** (Enter ngay không làm mất tiến trình); Tab / Shift+Tab đi vòng trong hộp đang mở (Tạm dừng, xác nhận, chọn màn, thông báo). Esc vẫn đóng hộp như trước.
   Kiểm lại bằng phím thật (Solo, T01): Esc → focus `pResume`; 6 lần Tab + Shift+Tab đi vòng `pRetry → pRestart → pFs → pLeave → pResume → pRetry → pResume`; Esc, Tab, Enter mở hộp Về cờ với focus ở `cCancel`, rồi Tab, Enter → về cờ; Enter ngay trong hộp Chơi lại → huỷ, vị trí giữ nguyên; Tab, Enter → chơi lại; sau đó Tab vẫn đổi nhân vật; hộp chọn màn bỏ qua màn bị khoá và focus không lọt ra ngoài. Console 0 lỗi; `npm test` 212 pass, 0 fail. **Pass.** Trình đọc màn hình: **Not Tested**.
2. Thử nghiệm đã mở khoá T02 trong `localStorage` của trình duyệt nhúng (do thắng T01 ở Solo).

**Vẫn Not Tested sau đợt này:**
- Phím vật lý trên bàn phím thật (giữ phím lâu, nhấn nhiều phím cùng lúc).
- Cảm ứng thật, safe-area và thanh địa chỉ trên iOS/Android, toàn màn hình trên điện thoại.
- Hai thiết bị thật: cùng Wi-Fi, khác mạng, PC–Mobile, mất mạng thật rồi nối lại. Hướng dẫn tự thử: `docs/REAL-DEVICE-TEST.md`.
- Online hai tab cho Lab/Terrain (L01–L12, R01–R06) trong trình duyệt; Solo cho Lab trong trình duyệt.
- So hình với mockup.

## World 1: W1-02 … W1-05 (10/12/2026, nhánh `w1-levels`)

Bốn màn mới theo mục 7 của `docs/handoff/two-paws-game-design-v2.md`, chỉ thêm dữ liệu trong `public/levels.js` (không đổi luật trong `engine.js`, không đổi transport, prediction vẫn tắt).

| Mục | Cách thử | Kết quả | Trạng thái |
|---|---|---|---|
| Thắng được ở 3 chế độ | `tests/levels.test.js`: lời giải bằng input thật trên engine server (Online) và engine client (cùng thiết bị, một mình; solo mỗi tick một nhân vật) | 4/4 màn thắng, 0 lần chết | **Pass** (engine, không phải trình duyệt) |
| Server và client khớp nhau | `tests/engine-parity.test.js`: so snapshot từng tick theo lời giải và fuzz | Khớp | **Pass** |
| Không lách bằng nhảy kép + Dash | `tests/world1-levels.test.js`: lưới 260 tổ hợp thời điểm nhảy / nhảy kép / Dash ở các vực 680, chông dưới trần thấp, nước 520; Hổ một mình và Gấu một mình spam 60 giây | 0 lần lọt; một mình không mở hết cờ | **Pass** |
| Không softlock / vòng chết | Retry ngay sau từng checkpoint (co-op và solo) rồi chạy tiếp lời giải; đứng yên 6 giây ở mọi chỗ hồi sinh; lỡ chuyến bệ W1-03 → rơi → hồi sinh | Đều thắng / không chết / hồi sinh đúng | **Pass** |
| Chỗ hồi sinh | Trong khung nhìn đoạn đó, trên đất, không trên cầu/gai/nước | Đúng | **Pass** |
| Vẽ trong trình duyệt | Chơi một mình, chọn màn từ hộp chọn màn; mở từng đoạn bằng cách đặt checkpoint qua console (chỉ để xem), chụp màn hình 18 đoạn | Đủ địa hình, nhãn nút, cổng, nước, bệ; console 0 lỗi | **Pass** (xem hình, không chơi tay) |
| `npm test` | Toàn bộ | 285 test Node pass, 0 fail; `integration.py` 34 PASS | **Pass** |

**Ghi chú thiết kế (trung thực):**
- W1-03 khu C (nước dâng) và khu D (bệ tự chạy) là chướng ngại canh nhịp, không phải câu đố bắt buộc phối hợp: mỗi nhân vật tự qua được. Gợi ý trong màn đề nghị cõng nhau nhưng không bắt buộc.
- W1-04 khu C: Hổ tự nhảy qua được vực 240, nhưng Gấu vẫn chỉ qua được khi Hổ giữ nút bên kia.
- W1-02 khu D: khi nhảy qua hộp, Hổ có thể đáp lên đầu Gấu (Gấu đang đứng GẤU NẶNG); nhảy tiếp sang phải là xuống được.
- Hổ ngồi trên đầu Gấu không bị kiểm va chạm với trần (lỗi hình đã biết từ W1-01) vẫn còn.

**Not Tested (lúc viết mục này; hai mục đầu đã thử ở mục "Chơi trọn W1-02…05 trong trình duyệt" bên dưới):**
- Chơi tay W1-02…05 trong trình duyệt bằng phím thật (từ đầu tới lửa trại), ở cả ba chế độ.
- Online hai tab cho W1-02…05.
- Thời lượng 5–10 phút mỗi màn với người chơi thật; độ khó cảm nhận.
- Cảm ứng thật / hai thiết bị thật (như mục trước).

## Chơi trọn W1-02 … W1-05 trong trình duyệt (11/12/2026)

**Cách thử.** Trình duyệt nhúng của app, `http://localhost:3000`, server `node server.js` thật. Mình không dùng `run()` hay đặt vị trí: một bộ lái chạy trong trang bấm **sự kiện bàn phím giả lập** (`KeyboardEvent` keydown/keyup) theo đúng kịch bản lời giải trong `tests/helpers/solutions.js` (chuyển sang async), đọc trạng thái game mỗi khung hình để quyết định bước tiếp. Input đi qua đúng đường của người chơi: `app.js` (ánh xạ phím, Tab đổi nhân vật ở Solo, gửi input Online) → engine/server. Vào màn bằng hộp chọn màn và nút "Đi tiếp thôi!" thật. Thời gian là thời gian thật (120 tick/giây).
- **Solo:** đổi nhân vật bằng Tab (sự kiện giả lập), mỗi lúc chỉ một nhân vật nhận phím.
- **Chơi cùng thiết bị:** Gấu A/W/D/S, Hổ ←/↑/→/↓ cùng lúc.
- **Online:** tab 1 tạo phòng (Gấu, bắt đầu từ Adventure), tab 2 nhập mã vào (Hổ). Bộ lái ở tab Gấu đọc snapshot mới nhất của server (`net.latest()`, không nội suy), bấm phím Gấu ngay trong tab, gửi phím Hổ sang tab Hổ qua `BroadcastChannel`; tab Hổ tự bấm phím và gửi input lên server như người chơi. Online bắt đầu ở W1-01 nên cũng chơi luôn W1-01.

| Màn | Solo | Cùng thiết bị | Online hai tab |
|---|---|---|---|
| W1-01 | — | — | **Pass**: thắng, 0 chết, 29 s |
| W1-02 | **Pass**: thắng, 0 chết, 40,7 s, 18 lần Tab | **Pass**: 0 chết, 40,7 s | **Pass** ở lần 2: 0 chết, 40,8 s (lần 1 dừng, xem dưới) |
| W1-03 | **Pass**: 0 chết, 31,2 s, 10 lần Tab | **Pass**: 0 chết, 31,2 s | **Pass**: 0 chết, 42,9 s |
| W1-04 | **Pass**: 0 chết, 40,4 s, 18 lần Tab | **Pass**: 0 chết, 39,8 s | **Pass** ở lần 2: 0 chết, 39,9 s (lần 1 dừng, xem dưới) |
| W1-05 | **Pass**: 0 chết, 39,4 s, 14 lần Tab | **Pass**: 0 chết, 37,8 s | **Pass**: 0 chết, 38 s; tab Hổ cũng thấy thắng, cùng vị trí |

Console hai tab: 0 lỗi. Log server: 0 lỗi. Nút "Đi tiếp thôi!" sang đúng màn kế; màn cuối hiện "Hoàn thành màn W1-05!" và "Về Menu".

**Hai lần dừng ở Online (không phải lỗi màn).** Lần đầu ở W1-02 và W1-04, Hổ đứng yên giữa đoạn đường (không chết) cho tới khi bộ lái hết giờ chờ. Nguyên nhân: hai tab nằm chung một ô trình duyệt nên tab Hổ chạy nền (1 khung hình/giây) và bị chuyển ẩn/hiện; khi tab bị ẩn, `app.js` thả hết phím (`visibilitychange` → `releaseAll`, chủ ý để không kẹt phím). Đã ghi nhận sự kiện ẩn tab trong lúc chạy. Sau khi cho bộ lái gửi lại trạng thái phím đang giữ mỗi khung hình (như người chơi vẫn giữ phím trên máy riêng), chơi lại hai màn đó đều thắng. Trên hai thiết bị thật, mỗi tab đều hiện nên không gặp tình huống này; vẫn cần thử thật (`docs/REAL-DEVICE-TEST.md`).

**Phát hiện nhỏ:** trong hộp chọn màn, màn cuối nhóm (T08, W1-05) không bao giờ hiện ✓ "đã qua" vì tiến trình chỉ lưu "màn cao nhất đã mở". Chưa sửa.

**Vẫn Not Tested:**
- Phím vật lý thật (người bấm), cảm ứng thật, hai thiết bị thật.
- Retry Checkpoint / rơi chết giữa W1-02…05 trong trình duyệt (đã có test Node, chưa thử trong trình duyệt).
- Thời lượng và độ khó với người chơi thật: lời giải "biết trước" chỉ mất 30–43 giây mỗi màn, chưa nói gì về 5–10 phút của người chơi lần đầu.
