# Mobile Controls · Phase 1 (V2 D-pad rê ngang, QA)

Nhánh `feature/mobile-controls-v2` (tách từ `smoothness-v2` @ `9d18099`). Chưa commit, chưa push, chưa merge/deploy.
URL thường **không đổi gì**: V2 chỉ bật với `?controlsLab=1`.

## 1. Audit hiện trạng (đã đọc code, có bằng chứng)

Luồng: `pointerdown` (app.js, mỗi nút `.pbtn` tự `setPointerCapture`) → `down(k, src)` (ghi `holders`, `keys`, `pressed`) →
- Solo/Local: vòng `loop()` chạy `step(1/120)` của engine ngay frame kế tiếp (≤ 8,3 ms + 1 frame vẽ).
- Online: `sendInput()` tạo một frame `{seq, held, jump, skill}` (chỉ khi chữ ký đổi) → POST `input` (tối đa 3 POST cùng bay) → server áp mỗi tick một frame → snapshot delta qua SSE → `createPredictView` replay input chưa xác nhận (dự đoán v2 bật mặc định).

Tính năng đã có, **không làm lại**: Coyote 0,12 s và Jump Buffer 0,15 s (`engine.js:10`), multi-touch theo từng nút, `holders` (bàn phím + chạm cùng giữ một phím), lưới an toàn `pointerup/pointercancel/touchend` ở window, `releaseAll` khi blur / ẩn tab / pagehide / xoay máy / pause / đổi nhân vật / qua màn / restart.

## 2. Nguyên nhân gốc

| Triệu chứng | Nguyên nhân thật trong code | Loại |
|---|---|---|
| Khó vừa chạy vừa nhảy | Solo/Online xếp `← ↑ →` trên **một hàng ở giữa**: nút nhảy nằm giữa hai hướng, một ngón cái phải làm cả hai | Bố cục UI |
| Khó đổi hướng liên tục | Mỗi nút `setPointerCapture` riêng: rê ngón từ ← sang → vẫn giữ ←, phải nhấc tay | Xử lý input |
| "Bấm mà không ăn", hụt chạm | Khe giữa nút ~18 px (landscape `--gap: clamp(8px,2.2vw,22px)`) không thuộc nút nào; nút `.held` co `scale(.9)` làm vùng chạm nhỏ lại khi đang giữ | Vùng chạm |
| Giữ nút sau khi mạng nối lại mà nhân vật đứng | `connected()` xóa `keys` nhưng không xóa `holders`: ngón vẫn đang giữ thì bấm lại cũng không ăn tới khi nhấc tay | Lỗi input (Online, reconnect) |
| Cảm giác chậm | **Không** tìm thấy độ trễ nhân tạo trong luồng Solo/Local (input áp ở tick 120 Hz kế tiếp). Online: độ trễ là RTT, đã có dự đoán v2. Cần đo trên máy thật | Chưa kết luận (NOT TESTED trên thiết bị) |
| Giật khi Online | Ngoài phạm vi input; dự đoán/nội suy giữ nguyên. Không có số đo máy thật | NOT TESTED |

## 3. Đã triển khai

Bắt đầu từ `Two-Paws-Slide.patch` (áp sạch: blob gốc trùng `f8b3812` / `4f698f4`), rồi review và sửa:

- **V2 (QA)**: cặp ← → liền nhau thành một vùng chạm (khe 4 px vẫn tính), rê qua tâm để đổi hướng không nhấc tay, vùng trễ ±12% bề rộng nút (tối thiểu 4 px) chống rung ở tâm. Nhảy + kỹ năng ở tay phải. Local giữ hai cụm riêng. Nút đang giữ không co lại.
- Đổi hướng gửi **đúng một frame** (thả hướng cũ + giữ hướng mới cùng lúc, không có frame "đứng yên" xen giữa), không gửi theo từng `pointermove`.
- Sửa so với patch gốc:
  1. Patch bỏ qua ngón thứ hai trên cùng hàng → nếu ngón đầu nhấc thì ngón còn lại mất hướng. Nay mỗi ngón là một nguồn riêng trong `holders`; thả một ngón không mất phím ngón kia. Đèn `held` tính theo mọi ngón.
  2. Vùng trễ 3 px cố định → theo cỡ nút.
  3. `slideOwners` khai báo cạnh `holders` (patch khai báo sau `releaseAll`, dễ lỗi TDZ nếu sau này có ai gọi sớm).
  4. `setTouchMode(true)` khi chạm vào hàng (patch chặn lan truyền nên nút không tự gọi).
- **Reconnect** (cả V1 và V2): `connected()` gọi `releaseAll()` thay vì chỉ xóa `keys` → không còn "giữ mà không ăn" sau khi mạng nối lại.
- Cài đặt (chỉ khi `?controlsLab=1`): nút "🎮 Điều khiển: V1/V2", đổi ngay khi đang chơi, thả toàn bộ input cũ, **không** reset màn.

Không đổi: engine, physics, hitbox, tốc độ, độ cao nhảy, trọng lực, màn, puzzle, đồ họa, giao thức mạng, dự đoán (vẫn bật mặc định), bàn phím PC.

## 4. File thay đổi

| File | Nội dung |
|---|---|
| `public/app.js` | Khối "Opt-in QA" (V2), `slideOwners`, `up(k, src, deferSend)`, `releaseAll`/`noTouches` thả ngón V2, `connected()` gọi `releaseAll()` |
| `public/style.css` | Bố cục `.slide-pad` (chỉ có hiệu lực khi body có class này) |
| `tests/controls-slide.test.js` | Regression 9 ca (giữ nguyên assertion của `slide-test.cjs` + hai ngón, vùng trễ, đếm frame gửi, URL thường, pause) |
| `package.json` | Thêm test vào `npm test` |
| `docs/MOBILE-CONTROLS-V2.md` | Báo cáo này |

## 5. Trước / sau

| | V1 (gốc, URL thường) | V2 (`?controlsLab=1`) |
|---|---|---|
| Bố cục Solo/Online | `← ↑ →` một cụm giữa | `← →` tay trái, `↑` + kỹ năng tay phải |
| Đổi hướng | Nhấc tay, chạm nút kia | Rê qua tâm, không nhấc |
| Chạm vào khe giữa ← → | Mất | Nhận (theo phía gần hơn) |
| Kéo ngón ra ngoài nút | Giữ nút cũ (capture) | Giữ hướng theo vị trí X, không thả |
| Frame mạng mỗi lần đổi hướng | 2 (thả, rồi nhấn) | 1 |
| Reconnect khi đang giữ | Kẹt "không ăn" tới khi nhấc tay | Thả sạch (sửa cho cả V1) |

## 6. Kết quả test tự động

- `node <gói>/tests/slide-test.cjs`: **PASS** (sau khi tính bề rộng bằng `right − left` để chạy được với DOM giả của harness).
- `node --test tests/controls-slide.test.js`: **9/9 Pass**.
- `npm test` (trừ `tests/replay.test.js`): **857/857 Pass**. `python tests/integration.py`: **34/34 Pass**.
- `tests/replay.test.js`: lượt `npm test` đầu **treo** ở file này (22 phút, 100% CPU, đã dừng). File này không nạp `app.js`/`style.css` (chỉ `game-core` + `levels.js`), nên thay đổi Phase 1 không thể chạm tới nó. Đối chứng trên bản HEAD sạch: xem ghi chú cuối báo cáo.

## 7. Kiểm thử trên trình duyệt (localhost, Browser pane, PointerEvent giả lập `pointerType: 'touch'`)

| Ca | Kết quả |
|---|---|
| URL thường: không class `slide-pad`, không nút QA trong Cài đặt | Pass |
| `?controlsLab=1` → V2; đổi V1 trong Cài đặt giữa màn: cùng màn, cùng vị trí | Pass |
| Giữ ←, thêm ↑, rê sang →, nhả ↑: còn → | Pass |
| Rê ngón ra xa (300 px, lên trên): vẫn giữ hướng | Pass |
| Rung quanh tâm: không đổi hướng | Pass |
| Chạm đúng khe giữa: nhận một hướng | Pass |
| `pointercancel`, `blur` khi đang giữ: thả sạch, `pointermove` sau đó không tự chạy lại | Pass |
| Giữ → + nhảy + Slam cùng lúc (Gấu, W2-01): chạy, nhảy, Slam kích hoạt, nhả xong đứng yên | Pass |
| Bố cục 740×360 (ngang), Solo và Local: không chồng, không tràn | Pass |
| Bố cục 375×812 (dọc), Solo: không tràn, nút ← → 63×49 px | Pass |

## 8. Hiệu năng

Không đo được số có ý nghĩa: Browser pane là trình duyệt máy tính, không phải thiết bị cảm ứng thật. **NOT TESTED**: độ trễ chạm → khung hình, FPS, frame time trên điện thoại. Có sẵn `?debug` (RTT, correction, frame) dùng chung được: `?controlsLab=1&debug`.

## 9. Regression checklist (qa/checklist.md)

| Ca | Trạng thái |
|---|---|
| 01 URL thường / QA / pad=1 | Pass (trình duyệt + test) |
| 02 Giữ phải, rê trái rồi quay lại | Pass (giả lập) · NOT TESTED máy thật |
| 03 Giữ hướng + nhảy, nhả theo hai thứ tự | Pass (giả lập + test) |
| 04 Hổ nhảy kép rồi Dash; Gấu nhảy rồi Slam | Gấu: Pass (giả lập). Hổ: NOT TESTED (đường nhảy/Dash dùng code V1 không đổi) |
| 05 Rê ra ngoài, nhả, xoay máy, chuyển app, đổi vai | Rê ra ngoài/blur/cancel: Pass (giả lập). Xoay máy, chuyển app thật: NOT TESTED (dùng `releaseAll` có sẵn) |
| 06 Đổi V1/V2 khi pause, restart, hồi sinh | Đổi V1/V2 giữ tiến trình: Pass. Restart/hồi sinh: NOT TESTED riêng cho V2 |
| 07 Dừng sát mép, bệ nhỏ, băng, bệ động | NOT TESTED (cần người chơi thật) |
| 08 Co-op hai máy, cõng, mất mạng rồi vào lại | NOT TESTED (reconnect chỉ sửa ở code + chạy integration hiện có) |
| 09 Local hai vai, PC bàn phím | Bố cục Local: Pass. Hai người cùng chạm: NOT TESTED |
| 10 Android Chrome / iOS Safari ngang | NOT TESTED |

## 10. Known issues

- Chạm **đúng** tâm khe (dx = 0) được tính là →. Không ảnh hưởng thực tế (khe 4 px, ngón rộng hơn nhiều).
- Hai ngón cùng hàng giữ ← và → cùng lúc thì cả hai phím đều giữ (giống V1), nhân vật đứng/không đổi theo luật engine.
- Online: tập `keys` dùng chung giữa input và replay dự đoán (có từ trước, không đổi trong Phase 1). Chưa thấy lỗi, nhưng nên lưu ý khi làm Phase 2.
- `Hổ` Dash/nhảy kép khi đang rê: chưa thử riêng.

## 11. V3 / V4 (chỉ đánh giá, chưa tích hợp)

- **V3 Floating Joystick**: khả thi (một vùng chạm nửa trái, gốc đặt tại điểm chạm). Nhưng game chỉ có hướng nhị phân trái/phải, joystick 2D thừa trục dọc và dễ vô tình "nhảy"/"slam" nếu gán trục dọc. Lợi ích so với V2 nhỏ.
- **V4 Analog ngang**: "kéo nhẹ đi chậm" **cần đổi engine** (`held` hiện là boolean, tốc độ cố định) và giao thức (`held[3]` → giá trị analog) → vi phạm ràng buộc Phase 1 (không đổi tốc độ/physics/protocol). Chỉ nên cân nhắc ở Phase 2 với test parity server/client.

## 12. Cách bật để playtest

- Gốc (V1, production): `https://<host>/`
- V2: `https://<host>/?controlsLab=1`
- Bắt đầu bằng V1 trong chế độ QA: `https://<host>/?controlsLab=1&pad=1`
- Đổi V1/V2 khi đang chơi: Menu (tạm dừng) → Cài đặt → nút "🎮 Điều khiển". Thêm `&debug` để xem RTT/correction.

## 13. Rollback

- Tắt thử nghiệm: bỏ `controlsLab` khỏi URL (không cần deploy lại).
- Gỡ code: revert commit của nhánh này (hoặc bỏ nhánh). Sửa `connected()` là một dòng độc lập, revert riêng được.

## 14. Đề xuất

Giữ V2 ở QA. **Chưa** chuyển mặc định cho tới khi có playtest máy thật (Android Chrome + iOS Safari, ngang) theo `qa/checklist.md` ca 02, 04, 07, 08, 10 và có số liệu so sánh V1/V2 (tỉ lệ nhảy thành công, số lần rơi, thời gian qua màn). Nếu V2 thắng rõ ở ca 02 và 07, chuyển mặc định chỉ cần đổi điều kiện `slideLab` + giữ `?pad=1` làm đường lui.

> Ghi chú (19/12/2026): lượt đối chứng `replay.test.js` trên HEAD sạch (`9d18099`) đang chạy khi bàn giao, chưa có kết quả. Cần chạy lại `node --test tests/replay.test.js` để kết luận lỗi treo có sẵn từ trước hay không.
