# World 3 · Thung lũng băng giá — 5 màn: báo cáo nghiệm thu

> Báo cáo này là bản 43 khu trước đây. Bản hiện tại (90 khu): [WORLD3-EXPANSION.md](WORLD3-EXPANSION.md).

Nguồn yêu cầu: brief "TWO PAWS – WORLD 3 EXPANSION" + gói `two-paws-world3-claude.zip`. File handoff Markdown là yêu cầu chính. HTML chỉ là mockup tham khảo. JSON chỉ là blueprint, **không** được nạp làm dữ liệu màn.
Phạm vi gồm World 3 (W3-01 … W3-05). **Chưa triển khai World 4–8. Chưa push và chưa deploy trước khi nghiệm thu.**

Quy ước đánh giá:
- **Pass**: đã chạy thật và đạt.
- **Fail**: đã chạy và không đạt.
- **Not Tested**: chưa chạy.
- Thời gian của bot (lời giải tự động biết trước đáp án) **không phải** thời gian người chơi.

Baseline trước khi sửa:
- Commit `c01876a`, nhánh `campsite-summary`.
- `npm test`: Pass 518/518 Node và 34/34 integration.

---

## 1. Tổng quan

| Màn | Tên | Khu | CP | Cửa chuyển khu | Cơ chế / puzzle chính | Bông tuyết 🐻 / 🐯 | Rương chung | Mini game |
|---|---|---|---|---|---|---|---|---|
| W3-01 | Những bước chân trên tuyết | 8 | 5 | 2 | dốc băng/tuyết, hộp, nút xoay, cầu tuyết, ô băng nhớ đường | 7 / 7 | 1 (200) | Ice Race |
| W3-02 | Hang băng tinh thể | 8 | 5 | 2 | phản chiếu ánh sáng (gương xoay), ghép tinh thể, bệ gọi, nhũ băng | 7 / 7 | 1 (200) | — (handoff không yêu cầu) |
| W3-03 | Hồ băng | 8 | 5 | 2 | đường băng an toàn (Hổ dò ✓/✗, bản đồ), băng chịu tải, bè băng nổi (quá tải thì chìm), cầu có công tắc, kho báu dưới băng | 7 / 7 | 1 (500) | Ice Floor |
| W3-04 | Đỉnh núi gió | 9 | 6 | 2 | gió giật theo nhịp (cờ báo), Gấu chắn gió, bệ nâng, nhũ băng theo nhịp, bè đẩy gió, tuyết lở phá vách, hai công tắc chốt | 8 / 8 | 1 (200) | Avalanche Survival |
| W3-05 | Hành trình qua đỉnh tuyết | 10 | 7 | 3 | tổng hợp: hộp + bậc, đường trượt phân nhánh (biển báo, ngõ cụt có bậc về), mê cung băng (sơ đồ + cổng chốt), cổng tinh thể (khóa nguồn sáng), hồ băng nổi, tuyết lở, kho báu bí mật, thử thách ba chốt | 9 / 9 | 1 (500) | Ice Race **hoặc** Snowflake Rush (thưởng 1 lần) |
| **Tổng** | | **43** | **28** | 11 | | **38 / 38** | 5 | 5 ván / 4 loại |

Kết quả so với brief:
- Đủ 43 khu và 28 checkpoint, đúng số khu/CP từng màn trong handoff.
- Mỗi màn có số bông tuyết của Gấu bằng của Hổ.
- ID mới mang tiền tố `w3a-` … `w3e-`. Test kiểm tra ID không trùng với World 1/2.

### Luật dùng chung
- Mọi cơ chế mới nằm trong `public/engine.js`, chỉ một engine dùng chung cho server và client. Dữ liệu màn nằm trong `public/levels.js`. Không có logic trùng ở app.js, game.js hay server.js.
- Transport giữ nguyên SSE + POST. Prediction không bật mặc định.
- Vật khóa (mảnh tinh thể, hộp, cần) không tính điểm.
- Mỗi câu đố thưởng đội 100 điểm, một lần mỗi lượt, ghi trong sổ `ledger.solved`. Sổ điểm nằm ngoài dữ liệu checkpoint, nên Retry hoặc hồi sinh không cộng lại.
- Mini game:
  - Không bắt buộc. Có biển vào riêng, đếm ngược, hết giờ, hòa, thoát giữa ván.
  - Ván đã chốt thì không chơi lại trong lượt.
  - W3-05 có hai biển nhưng chung một ID kết quả, nên khu chỉ thưởng một lần.
- Đường phụ (bông tuyết, rương, kho báu) không chặn đường chính.

## 2. Thay đổi kỹ thuật

| File | Thay đổi |
|---|---|
| `public/engine.js` | Khối World 3 (chỉ chạy khi màn có dữ liệu tương ứng):<br>• Obstacle mới: `dial` (nút xoay nhiều nấc), `latch` (chốt giữ mãi), `beam` (tia sáng + gương + đầu thu), `shards` (ghép mảnh tinh thể, sai hình thì tự về), `snowball`, `avalanche` (phá vách băng), `icicle` (theo cò hoặc theo nhịp `cycle`, có `stop`).<br>• Mở rộng `fragile`: `light` / `box` / `safe` / `probe` (Hổ dò lộ ✓/✗ mà không làm vỡ).<br>• Mở rộng `mover`: tải tối đa `max` (bè chìm rồi nổi lại) và `lock`.<br>• Hộp đứng được trên sàn nứt có cờ `hold`.<br>• Hồ băng (`L.lakes`, báo đúng lý do gặp nạn).<br>• Mini game `race` (Ice Race), `floor` (Ice Floor), skin `snow` cho survival (Avalanche Survival), skin `flake` cho coin (Snowflake Rush, bông hiếm giá trị riêng), và `L.mini.alts` (hai biển một khu).<br>• Điểm bông tuyết 100. |
| `public/levels.js` | Năm màn W3-01 … W3-05 dựng bằng `zoneLevel`. Builder thêm `crack(..., hold)`, `box(..., skin)`, `sign` (có/không đài đọc), `breaker`, `lake`, `mini([...])`. Đấu trường Ice Race / Ice Floor. Theme World 3 `snow`. Mục World 3 trong danh sách World đã cập nhật puzzle và mini game. |
| `public/game.js` | Chỉ phần vẽ:<br>• Nền tuyết, tuyết rơi (tắt khi giảm chuyển động), hang băng.<br>• Gương / tia sáng / đầu thu, ổ và mảnh tinh thể, cầu tuyết, tuyết lở, nhũ băng.<br>• Ô băng (số, dò ✓/✗), bè băng (rung + "⚠ QUÁ TẢI", "BÈ CHÌM"), cột cờ gió (bay / rủ + thanh nhịp).<br>• Biển báo, bản đồ đài đọc, đấu trường + HUD của 4 mini game mới. |
| `public/campsite.js` | Lửa trại cuối W3-05 là lều tuyết với dây đèn vàng, chăn, cacao, tuyết nhẹ. W3-01 … W3-04 là trạm tuyết nhỏ như cũ. End Screen v3.1 và Ready System không đổi. |
| `public/netsync.js` | Khai báo trường nội suy cho các obstacle World 3 (vị trí cầu tuyết, tuyết lở, nhũ băng). Không đổi transport. |
| `tests/world3.test.js`, `tests/helpers/w3-solutions.js` | Bộ test chung cho mọi màn World 3 + test chống lách từng màn. Lời giải bằng input thật, chạy song song hai engine (server + client). |
| `tests/helpers/w2-mini.js` | `playMini` hỗ trợ ván thứ hai (`v`), lối ra riêng từng người, chiến lược Ice Race. |
| `tests/online-world3.test.js` (mới), `package.json` | Test online W3-01 qua server thật + hai client SSE. Đã thêm vào `npm test`. |
| `tests/worlds.test.js`, `tests/campsite.test.js`, `tests/terrain.test.js` | Cập nhật test canh gác phạm vi: cho phép World 3 có màn, có terrain, có đèn vàng ở lều cuối. **World 4–8 vẫn bị cấm có màn.** |

## 3. Bằng chứng kiểm thử

### 3.1 Test tự động World 3 — `node --test tests/world3.test.js`

Kết quả: **Pass 143/143** (trong lần chạy `npm test` cuối).

Mỗi màn chạy các kiểm tra sau:

**Cấu trúc**
- Số khu, CP, khung nhìn.
- Chỗ hồi sinh không chạm mini game, nút trên mặt đất hay hồ.
- ID không trùng.
- Bông tuyết chia đều theo vai.

**Lời giải bằng input thật** (server + client so snapshot từng tick)
- Co-op: đường chính tới lửa trại. Không ai hồi sinh. Mọi câu đố thưởng đội đúng một lần.
- Co-op: đi cả đường phụ, nhặt hết vật phẩm, Gấu = Hổ.
- Solo (mỗi tick chỉ một nhân vật nhận input): đường chính + đường phụ.
- Retry sau **từng** checkpoint và cửa chuyển khu vẫn thắng. Sổ điểm không đổi.

**Mini game** (từng ván, kể cả hai biển của W3-05)
- Vào, thoát giữa ván, vào lại, chơi hết.
- Ghi kết quả một lần, về đúng chỗ, đi tiếp tới lửa trại.
- Biển thứ hai không mở ván mới.
- Retry sau mini game không cộng lại.

**Không lách, không kẹt**
- Một nhân vật (nhảy + kỹ năng liên tục 60 giây) không qua hết trạm.
- Không có vòng chết.
- Test chống lách riêng từng khu, ví dụ:
  - W3-03: Hổ dò ô mà không vỡ, Gấu đứng ô mỏng thì rơi; bè quá tải chìm rồi nổi lại.
  - W3-04: Hổ một mình không đi ngược gió; tuyết lở khi thanh chắn đóng không phá vách, thả lại được, thưởng một lần.
  - W3-05: nút sai không mở mê cung; nguồn sáng khóa khi chưa có tinh thể; kho báu là tùy chọn; một nhân vật không mở được ba chốt cuối.

Số test theo màn (đếm từ log `npm test` cuối):

| Màn | Kết quả |
|---|---|
| W3-01 | Pass 28/28 |
| W3-02 | Pass 26/26 |
| W3-03 | Pass 28/28 |
| W3-04 | Pass 29/29 |
| W3-05 | Pass 32/32 |

### 3.2 Online — `node --test tests/online-world3.test.js`

Kết quả: **Pass 3/3**. Test chạy server.js thật và hai client HTTP/SSE:
- Phòng tạo ở W3-01, snapshot đủ trạng thái obstacle World 3.
- Khu A chơi bằng input gửi qua mạng.
- Hai client có snapshot giống hệt ở cùng tick.
- Retry sau cờ 1 không đổi sổ điểm.

Server chỉ cho tạo phòng ở màn đầu nhóm nên online chỉ kiểm W3-01 khu A. Các màn sau chạy cùng engine, và parity server/client đã được kiểm ở 3.1.

### 3.3 Thời gian lời giải bot (biết đáp án, không sai lần nào) — **không phải thời gian người chơi**

| Màn | Đường chính | Đường chính + toàn bộ đường phụ | Mini game (bot) |
|---|---|---|---|
| W3-01 | 72,5 s | 94,0 s | Ice Race ≈ 14 s |
| W3-02 | 83,5 s | 96,5 s | — |
| W3-03 | 82,8 s | 91,4 s | Ice Floor 30 s |
| W3-04 | 107,0 s | 121,1 s | Avalanche Survival tới 40 s |
| W3-05 | 102,8 s | 121,5 s | Ice Race ≈ 14 s / Snowflake Rush 30 s |
| **Tổng** | **≈ 7,5 phút** | **≈ 8,7 phút** | |

Mục tiêu brief là 78–105 phút người chơi thật: **Not Tested**.
- Bot đi đường tối ưu, không đọc gợi ý, không thử sai, không chờ phối hợp.
- Chưa có playtest người mới, nên không thể kết luận màn đạt hay thiếu thời lượng.
- Không độn thời lượng bằng hành lang trống hay chờ đợi.

### 3.4 Regression toàn dự án — `npm test`

- Lần 1 (sau khi xong W3-05): Node 660/664.
- 4 Fail đều là **test canh gác phạm vi của đợt trước** chặn World 3, cùng một bảng nội suy thiếu khai báo:
  1. `worlds.test.js` cấm World 3 có màn.
  2. `terrain.test.js` chỉ cho W2 có terrain.
  3. `campsite.test.js` chỉ cho đèn ở W1/W8.
  4. `netsync.test.js` báo thiếu bảng nội suy cho obstacle mới. **Lỗi thật, đã sửa** trong `public/netsync.js`.
- Ba test đầu đã cập nhật theo phạm vi mới, vẫn cấm World 4–8. Sau khi sửa, 4 file đó Pass 43/43.
- Lần 2 (bản cuối, sau mọi chỉnh sửa): **Pass 664/664 Node + 34/34 integration, EXIT 0**.

### 3.5 Trình duyệt (preview cục bộ, `localhost:3001`)

Screenshot nằm trong `docs/evidence/world3/`:
- `00-chon-man-world3.jpg`: chọn màn hiện World 3 đủ 5 màn, mô tả puzzle và mini game mới. World 4–8 vẫn "Sắp ra mắt".
- `w3-03-A-do-bang.png`: Hổ dò ô băng, hiện ✓ CHẮC / ✗ MỎNG. Ô an toàn và ô mỏng trông giống nhau khi chưa dò.
- `w3-04-*`:
  - A: cờ gió "GIÓ GIẬT".
  - B: Hổ ngồi trên đầu Gấu chắn gió.
  - D: hẻm nhũ băng, dải tuyết chờ.
  - E: bè gió.
  - F: tuyết lở, thanh chắn, vách băng.
- `w3-05-*`:
  - B: biển báo đường dưới / ngõ cụt.
  - C: mê cung, sơ đồ trên đài.
  - D: cổng tinh thể, tia sáng.
  - G: hốc kho báu.
  - H: hai biển Ice Race / Snowflake Rush.
  - I: thử thách ba chốt.
  - J: **lều tuyết cuối World 3**, End Screen v3.1 "Hoàn thành World 3!", "World 4 chưa mở trong bản hiện tại".
- `resp-*`: 320×568 và 844×390 (thẻ kết quả); 844×390 và 390×844 (đang chơi W3-04).

Cần lưu ý:
- Ảnh được chụp bằng cách dịch chuyển nhân vật qua console **chỉ để chụp**.
- Bằng chứng giải được là lời giải input ở 3.1, **không** dùng warp/debug.
- Screenshot W3-01 / W3-02 đã chụp ở phiên trước, ảnh không được lưu thành file trong thư mục này.

### 3.6 Regression bản cuối

`npm test` chạy sau mọi chỉnh sửa (World 3 + phần vẽ + lều tuyết + test canh gác):
- **Pass 664/664 Node** (Tutorial, World 1, World 2, World 3, mạng, checkpoint, campsite, warp…).
- **Pass 34/34 integration** (`tests/integration.py`).
- EXIT 0.

## 4. Checklist theo handoff

| Mục | Kết quả |
|---|---|
| Baseline source + test trước khi sửa | **Pass** (`c01876a`, 518/518 + 34/34) |
| 5 màn, 43 khu, 28 CP; ID không đè W1/W2; World 4–8 vẫn "Sắp ra mắt" | **Pass** (test cấu trúc + `worlds.test.js`) |
| Geometry/physics thực tế, có đường hợp lệ cho cả hai vai | **Pass** (lời giải input co-op và solo cả 5 màn) |
| Lời giải theo input, Solo/Local, parity server-client | **Pass** |
| Online hai client input thật | **Pass** cho W3-01 khu A. Các khu khác: Not Tested qua mạng thật |
| Retry mọi CP, khôi phục obstacle/gương/tinh thể, giữ ledger; spawn không rơi/chết liên tục | **Pass** |
| Cổng cần đủ puzzle, không lách bằng kỹ năng; test từng vai, cõng, hộp, Dash, Double Jump | **Pass** (test một nhân vật 60 s + chống lách từng khu) |
| Collectible không cộng trùng, cân bằng vai, nhánh phụ không chặn đường chính, vật khóa không tính điểm | **Pass** |
| Mini game start / skip / timeout / tie / restore / thưởng một lần | **Pass** (test bot) |
| Mini game ngắt kết nối giữa ván | Dùng chung luồng mini game đã test ở World 2. Ván World 3 mới: **Not Tested** riêng |
| Ready + End Screen v3.1 giữ nguyên; W3-01…04 trạm tuyết nhỏ, W3-05 lều/chăn/cacao/đèn vàng; không nút debug/toggle ánh sáng mới | **Pass** (screenshot + `campsite.test.js`) |
| Desktop, 320×568, 390×844, 844×390 | **Pass** về hiển thị (screenshot). Cảm ứng thật: **Not Tested** |
| Regression Tutorial/W1/W2, mạng, checkpoint, score | **Pass** (664/664 + 34/34) |
| FPS / latency đo thực tế | **Not Tested** |
| Playtest người mới, đo từng màn | **Not Tested** |

## 5. Known issues · rủi ro regression

**Known issues**
1. Thời lượng người chơi chưa đo. Bot đi hết World 3 trong khoảng 7,5–8,7 phút. Mục tiêu 78–105 phút cần playtest người thật để kết luận và cân bằng.
2. Ở màn hình dọc 390×844 vùng chơi khá nhỏ. Đây là bố cục chung có sẵn từ World 1/2, không phải lỗi riêng World 3.
3. "Bảng xếp hạng" dùng bảng kết quả / Tổng kết World có sẵn, lưu trên thiết bị. **Không có** bảng xếp hạng lưu trên server.
4. Hai biển mini ở W3-05 chung một kết quả. Chơi ván này thì biển kia báo "Đã chơi ván bên cạnh". Đây là chủ đích: chỉ thưởng một lần.
5. Một số khu có gờ chặn thấp (30 px) để hộp không bị đẩy quá nút rồi kẹt vào cổng. Người chơi phải nhảy qua gờ này.
6. Lỗi có sẵn từ trước, chưa sửa: `public/game.js` khoảng dòng 442, vòng vẽ sọc tường bị dính vào chú thích (`viền cỏ xanhfor(...)`). Chỉ ảnh hưởng hình vẽ.
7. Mini game Avalanche Survival dùng lại luồng "Trụ vững" của World 2 với skin tuyết. Ice Floor và Ice Race là luồng mới.

**Rủi ro regression**
- **Engine dùng chung.** Các nhánh World 3 chỉ chạy khi màn có dữ liệu tương ứng (`probe`, `hold`, `max`, `cycle`, `alts`…). Toàn bộ test Tutorial / W1 / W2 / mạng chạy lại ở 3.4 / 3.6.
- **Hộp đứng trên sàn nứt `hold`.** Chỉ màn có cờ này bị ảnh hưởng.
- **`netsync` LERP thêm loại mới.** Không đổi cách nội suy loại cũ.
- **Test canh gác phạm vi đã nới cho World 3.** Nếu đợt sau lỡ thêm màn World 4, `worlds.test.js` vẫn báo lỗi.

## 6. Việc cần làm trước khi phát hành
- Playtest người mới (co-op cùng máy, online, solo), đo thời gian từng màn, tách riêng đường chính / nhánh phụ / mini game.
- Thử cảm ứng thật trên điện thoại. Đo FPS và độ trễ online.
- Chủ dự án nghiệm thu rồi mới commit / push / deploy.
