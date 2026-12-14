# Dự đoán mặc định & Gợi ý v2 — báo cáo (15/12/2026)

Hai việc trong một đợt. Vẫn SSE + POST, server vẫn authoritative. Không đổi art style, physics, đáp án puzzle, kích thước khung chơi. Không làm World 4.

> **Đọc trước:** mọi kiểm thử dưới đây chạy trên **PC** (Node, và Chrome nhúng trong app với giả lập cỡ màn hình / cảm ứng). **Chưa thử trên điện thoại thật, chưa thử hai thiết bị trên mạng thật.** Các mục đó ghi **Not Tested**.

## Task 1 · Bật dự đoán v2 mặc định

### Thay đổi
- `public/app.js`: `predictOn = QS.get('predict') !== '0'`. URL thường dùng dự đoán v2, cả PC lẫn điện thoại, khi chơi Online. `?predict=0` tắt (về nội suy); `?predict=1` và nút `predict` trong `?debug` giữ nguyên.
- **Fallback:** `applyNetView` bọc `pview.frame()` trong `try/catch` và kiểm vị trí nhân vật của mình là số hữu hạn. Lỗi → `predictOn = false` tới khi tải lại trang, vẽ ngay bằng nội suy (snapshot server ghi đè trạng thái đoán hỏng), `console.warn`, overlay `?debug` ghi "dự đoán lỗi, đã tắt: …".
- **Sửa lỗi tìm thấy khi rà Retry:** server bỏ frame input mang `rev` cũ (sau Retry / Restart / qua màn) nhưng **không tăng `ack`** nếu hàng đợi còn trống. Client đã lọc `unacked` theo `rev`, nhưng hàng của predictor thì chưa, nên một cú nhảy bấm ngay trước Retry có thể bị replay vào màn mới (tới khi frame kế được xác nhận). Thêm `predictor.drop(rev)` (`public/netsync.js`), gọi khi thấy `rev` mới.

### Kiểm thử Task 1

| hạng mục | kết quả | ghi chú |
|---|---|---|
| `npm test` (Node + integration), gồm regression scoring, puzzle, checkpoint, Retry, Reconnect của Tutorial + World 1–3 | **Pass** 1013/1013 + 34/34 | test sẵn có chạy engine + server thật; không phụ thuộc cờ `predict` của client |
| Test mới: `drop(rev)` bỏ frame đời cũ, cú nhảy cũ không vào lịch replay | **Pass** | `tests/netsync.test.js` |
| URL thường → `predictOn = true`; `?predict=0` → `false`; overlay `?debug` hiện "predict ON" | **Pass** | Chrome nhúng |
| Online 2 tab (`?netsim=100,20,1`), W1-01: bấm nhảy rồi **Reset** / **Retry** ngay → Gấu không bật lên ở màn mới (y giữ 312 suốt 1,2 s), hàng dự đoán còn 0 frame | **Pass** | |
| Fallback: cố ý cho `pview.frame` ném lỗi → tự về nội suy, overlay "NỘI SUY", nhân vật vẫn đi (99 px / 0,7 s) | **Pass** | |
| Reconnect (tải lại trang khi đang trong phòng), cả tab dự đoán bật và tab `?predict=0` | **Pass** | tự nối lại, đi được, vị trí khớp server |
| Mỗi màn của 23 màn chơi Online bằng tay trong trình duyệt với dự đoán bật | **Not Tested** | chỉ chơi tay W1-01, W2-01; 23 màn được phủ bằng test tự động phía server |
| Băng trơn, thang máy, bệ nổi với dự đoán v2 | **Not Tested** | như báo cáo Smoothness v2 |
| Điện thoại thật, hai thiết bị thật, mạng di động thật | **Not Tested** | |

### Hiệu năng sau khi bật mặc định (Chrome trên PC, i5-9400F)
Online 2 tab, `?netsim=100,20,1`, W2-01 (màn có replay nặng nhất theo `docs/SMOOTHNESS-V2.md`), giữ đi + nhảy mỗi ~0,7 s, 4 giây mỗi lần đo:

| | dự đoán bật | dự đoán tắt |
|---|---|---|
| FPS trung bình | 60,1 | 60,1 |
| frame time p95 / max | 18,0 / 18,6 ms | 18,2 / 22,7 ms |
| replay mỗi lần reconcile (tb / max) | 0,83 / 2,24 ms (20 tick) | — |
| `draw()` | 0,46 ms | — |

W1-01: replay tb 0,13 ms, max 0,78 ms. Trên điện thoại tầm trung có thể chậm hơn vài lần (ước lượng, **chưa đo**). Nếu replay vượt 4 ms, dự đoán v2 đã tự giãn nhịp reconcile (tối đa 100 ms). **FPS / frame time trên điện thoại thật: Not Tested.**

## Task 2 · Gợi ý v2

### Vấn đề (Before)
`game.js` luôn đẩy `levelHint()` vào `#statusMsg`; `app.js` hiện nó 8 giây, nằm trên dải đất cuối khung chơi. Trên điện thoại ngang, hộp này che chân nhân vật, mặt đất và mép vực (`docs/evidence/hint-v2/before-w1-01-landscape-844x390.jpg`).

### Thay đổi
- **Không tự hiện nữa.** `setStatus` nhận ra câu gợi ý (gợi ý màn / khu, cách chơi mini game) và không đưa vào `#statusMsg`. Thông báo ngắn (checkpoint, lỗi mạng…) vẫn hiện như cũ.
- **Nút 💡 Gợi ý** trên HUD (cạnh "Chơi lại"), nằm ngoài canvas. Sáng nhẹ (4 nhịp) khi vào màn hoặc khu mới; `prefers-reduced-motion` thì chỉ đổi màu nền.
- **Chỉ hiện khi bấm**; bấm lại hoặc **Esc** để đóng (Esc lúc gợi ý mở không mở menu Tạm dừng). **Không tạm dừng** game ở mọi chế độ.
  - Ngang / desktop: nội dung thế chỗ tên màn trong thanh HUD; `contain:size` nên HUD không cao thêm, canvas giữ nguyên kích thước.
  - Dọc: ô nằm ngay dưới HUD, trong khoảng trống phía trên khung chơi; chiều cao tự giới hạn theo khoảng trống thật (màn hình thấp thì cuộn trong ô), không đè canvas.
- **Theo vai:** đầu câu có biểu tượng vai đang điều khiển (🐻 / 🐯; đổi khi bấm "Đổi nhân vật"). Nội dung câu gợi ý giữ nguyên như `levels.js` (không viết lại 131 câu).
- **Điện thoại:** đổi tên phím sang nút cảm ứng: "S (nút ⬇)", "(S/⬇)", "(S)" → "nút ⬇"; "Dash (S hoặc ⬇)" → "Dash (nút ⚡)"; "giữ D + nhấn W" (T05) → "giữ nút → và nhấn ↑". Gợi ý trong menu Tạm dừng dùng cùng quy tắc.
- Một hệ thống cho mọi màn (Tutorial, World 1–3, Lab) vì đi qua `setStatus` / `levelHint()` dùng chung. Không đổi `engine.js`, `levels.js`.

### Kiểm thử Task 2 (Chrome nhúng, giả lập cỡ màn hình; chế độ cảm ứng bật bằng `setTouchMode(true)`)

| hạng mục | kết quả | ghi chú |
|---|---|---|
| Không còn hộp tự hiện trên khung chơi (W1-01, ngang 844×390) | **Pass** | `after-w1-01-landscape-844x390-glow.jpg` |
| Canvas trước / sau khi mở gợi ý: 844×390 → 567×278 / 567×278; 1280×800 → 1264×618 / 1264×618; 375×812 → 574×281 / 574×281 | **Pass** | không giảm vùng chơi |
| Toàn bộ 131 câu gợi ý của 23 màn + 3 câu mini game + câu T05, ngang 844×390: vừa trong HUD | **Pass** 131/132 vừa 2 dòng; 1 câu mini game (200 ký tự) dư 15 px → cuộn trong ô | |
| Dọc 375×812: không câu nào đè canvas (cách ≥ 61 px), không câu nào phải cuộn | **Pass** | `after-w1-01-portrait-375x812-open.jpg` |
| Dọc 320×568: không đè canvas (cách ≥ 5 px) | **Pass** | 101/131 câu dài hơn 2 dòng → phải cuộn trong ô (xem Known issues) |
| Mobile: không còn chữ S / W / D trong câu gợi ý | **Pass** (131/131) | |
| Mở gợi ý không tạm dừng: Gấu vẫn đi 92 px / 0,5 s (Solo), 130 px / 0,7 s (Online) khi ô đang mở | **Pass** | |
| Esc đóng gợi ý, không mở menu Tạm dừng | **Pass** | |
| Desktop 1280×800, W2-01 | **Pass** | `after-w2-01-desktop-1280x800-open.jpg` |
| Bấm nút trên màn cảm ứng thật, cảm giác "sáng nhẹ" trên điện thoại thật | **Not Tested** | |

### Before / After
- Before: `docs/evidence/hint-v2/before-w1-01-landscape-844x390.jpg`
- After: `after-w1-01-landscape-844x390-glow.jpg` (nút sáng, chưa mở), `after-w1-01-landscape-844x390-open.jpg`, `after-w1-01-portrait-375x812-open.jpg`, `after-w1-01-portrait-320x568-open.jpg`, `after-w2-01-desktop-1280x800-open.jpg`

### Known issues
- Dọc 320×568 (iPhone SE đời đầu): khoảng trống trên khung chơi chỉ ~50 px, nên ô gợi ý hiện 2 dòng và phải cuộn với câu dài.
- Câu gợi ý vẫn viết cho cả hai nhân vật; chỉ thêm biểu tượng vai và đổi tên nút. Viết lại theo từng vai là việc nội dung riêng.
- Màn hình đọc: ô gợi ý có `role="status"`, nên trình đọc màn hình đọc khi mở; khi đóng thì không.

## Regression
- `npm test` trên bản cuối: **Pass 1013/1013 Node + 34/34 integration** (chạy hai lần: trước và sau các sửa UI cuối). Gồm lời giải tự động đủ 23 màn (Tutorial + World 1–3) ở cả ba engine, scoring, puzzle (biến thể chơi lại), checkpoint, Retry, Reconnect, Online.
- Chơi tay toàn bộ 23 màn trong trình duyệt: **Not Tested** (chỉ W1-01, W2-01 và rà chữ gợi ý của cả 23 màn).
