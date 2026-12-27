# Kuma & Tora: Intro điện ảnh trên di động (V4)

Nhánh `feature/mobile-cinematic-intro-v4`, tách từ `main` (`b1a9bdb`). Chưa merge, chưa deploy.

Bản mẫu đã duyệt: `Kuma-Tora-Mobile-V4.html` và `.mp4` (chủ dự án giữ, không nằm trong repo).

## Luồng

Mở trang trên di động → intro 5 giây, rồi nghỉ tại chỗ → chạm (bất kỳ lúc nào, bất kỳ đâu) → xin toàn màn hình và bật âm thanh ngay trong cú chạm → hoạt cảnh thoát 690 ms → xét hướng máy như cũ → hướng dẫn xoay 3 giây nếu cần → menu, link mời hoặc phòng đang chơi.

Máy tính không chạy intro và không tải thêm ảnh.

## Commit

| Commit | Nội dung |
|---|---|
| `97b4773` | Hàm vẽ độc lập: `introArt`, `fireAt` |
| `746e8f7` | Intro: timeline, bố cục, nối với toàn màn hình và hướng máy |
| `9ca8435` | Test và công cụ kiểm tra |
| kế tiếp | Tan mượt khi giao diện đã xoay CSS |
| commit cuối | Tài liệu, ảnh và video |

## Cách làm

| File | Việc |
|---|---|
| `public/mobile-intro.js` (mới) | Timeline, máy quay, vòng đời: `INITIALIZING → PLAYING → IDLE → EXITING → DESTROYED` |
| `public/mobile-intro.css` (mới) | Bố cục màn khởi động dọc / ngang, chuyển từ `orientation.css` sang và chỉnh theo V4 |
| `public/art-v5.js` | `window.introArt`: vẽ nền, đom đóm, lá, lửa và nhân vật bằng đúng hàm vẽ của game |
| `public/game.js` | Tách `fireAt()` khỏi `drawCampfire()` để vẽ lửa mà không cần màn đang chơi |
| `public/orientation.js` | Gọi intro, chờ hoạt cảnh thoát, chuyển màn |
| `public/app.js` | Không vẽ menu / trận đấu khi màn khởi động đang che; mạng vẫn chạy |
| `public/index.html`, `server.js` | Khẩu hiệu, chú thích, hai file mới |

- **Tách khỏi gameplay.** Bản mẫu ghi đè `bear`, `tiger`, `riding` và đặt biến tạm trên `window` ở mỗi khung. Bản này không làm vậy: tư thế nhân vật được tính riêng từ thời gian (`frame(t)`), rồi đưa vào hàm vẽ. Kiểm tra tự động so state gameplay trước và sau 4 giây intro: giống hệt.
- **Nền vẽ một lần.** Mỗi khung chỉ chép nền, vẽ lửa, đom đóm, lá và hai nhân vật. Bản mẫu vẽ lại toàn bộ cảnh.
- **Chuyển màn.** Màn kế tiếp được dựng đúng chiều ở phía sau rồi màn khởi động mới tan đi, nên không có khung nào lộ menu dọc. Khi tan, màn khởi động nằm ngoài `<body>` để không bị xoay theo CSS landscape, và vẫn chặn chạm đúp xuyên xuống nút phía sau.
- **Dự phòng.** Thiếu script vẽ, `?art=legacy`, lỗi canvas, hoặc tải quá 5 giây: hiện màn tĩnh cùng bố cục, có nút ngay.
- **Giảm chuyển động** (hệ điều hành hoặc Cài đặt): một khung cuối đứng yên, nút có ngay, chạm là vào ngay.

## Khác bản mẫu V4

| Điểm khác | Lý do |
|---|---|
| Khi Tora đáp, Kuma lún dần trong khoảng 55 ms rồi nảy; bản mẫu lún tối đa ngay trong một khung | Brief yêu cầu không giật khi chuyển từ nhảy sang cưỡi. Độ lún tối đa và nhịp nảy tương đương |
| Máy ngang: Kuma vào từ ngoài mép trái; Tora hiện dần từ mảng tối bên phải | Ở bản mẫu, hai nhân vật đã đứng sẵn trong khung khi máy nằm ngang |
| Máy rất dài nằm ngang (844×390, 915×412…): cảnh phóng thêm tới khoảng 8% | Bản mẫu hở một dải tối ở mép trái |
| Máy ngang: nút và chú thích có khoảng cách | Bản mẫu để nút sát chú thích |
| Bóng dưới chân nhỏ dần khi nhảy | Bản mẫu làm bóng biến mất đột ngột |
| Nền luôn là rừng World 1 | Bản mẫu vẽ nền theo tiến độ người chơi; chữ khẩu hiệu màu đậm sẽ khó đọc trên nền hang tối |
| Hoạt cảnh thoát: nhảy mừng gọn trong 390 ms đầu, tan trong 300 ms sau | Để dừng vòng vẽ intro trước khi menu bắt đầu vẽ. Tổng thời gian vẫn 690 ms |
| Không có logic ép máy tính thành khung điện thoại, không ẩn nút Online | Hai thứ đó chỉ phục vụ xem thử |

## Kết quả kiểm tra

Tất cả chạy trên **Chromium giả lập**. Chưa có gì được thử trên điện thoại thật.

| Hạng mục | Kết quả |
|---|---|
| Bộ test Node (toàn bộ file của `npm test`, chia tiến trình song song) | 1704/1706 ở lượt chính. 2 test Online theo thời gian thực trượt khi máy đang chạy nhiều việc cùng lúc (`online-minigame`: ván Coin Rush hết giờ; `online-puzzles`: rớt mạng giữa lúc nhập mã); chạy riêng lại hai file, 2 lượt đều Pass |
| `tests/integration.py` | Pass 38/38 |
| `tools/mobile-intro-e2e.js`: 27 kiểm tra của intro | Pass |
| `tools/mobile-e2e.js`: joystick, nút Classic, bàn phím số, cài đặt, Online, chơi cùng thiết bị, máy tính | Pass 12/12 |
| So từng điểm ảnh với `main`: mọi màn, lửa trại, tư thế cưỡi, menu, sảnh, avatar (Chromium, đồng hồ đứng yên) | 77/77 khung giống hệt |

Đối chiếu với danh sách trong brief:

| Case | Kết quả | Cách kiểm |
|---|---|---|
| 1–2 Mở trên di động / máy tính | Pass | e2e |
| 3–7 Chạm lúc bắt đầu, Kuma chạy, Tora nhảy, logo hiện, đã nghỉ | Pass | e2e |
| 8–9 Chạm đúp, chạm liên tục | Pass | e2e: một lần xin toàn màn hình, không chạm xuyên |
| 10–12 Toàn màn hình thành công / không hỗ trợ / bị từ chối (thêm: API treo) | Pass | e2e |
| 13–14 Xoay máy khi đang diễn / đang thoát | Pass | e2e |
| 15 Nền → trước | Pass một phần | Chromium ẩn không đưa tab xuống nền thật được. Thay bằng cách chặn vòng vẽ 1,5 giây: timeline đứng yên, không nhảy cóc |
| 16–18 Link mời, nối lại phòng, tải lại | Pass | e2e |
| 19 Giảm chuyển động | Pass | e2e, cả hai cách bật |
| 20 Lỗi tải asset (thêm: mạng rất chậm) | Pass | e2e |
| 21–22 Về menu, chơi lại màn | Pass | e2e |
| 23 Mất mạng rồi nối lại | Pass | `network-recovery`, `session-recovery` |
| 24 Vòng vẽ dừng sau khi vào game | Pass | Đếm số lần vẽ sau mỗi lần vào |

Bố cục: 12 cỡ trong brief, thêm 390×600 và 600×390 (thanh trình duyệt đang hiện), 393×852 với vùng an toàn kiểu Dynamic Island (dọc và ngang). Không cắt, không đè, không méo, không có thanh cuộn.

## Hiệu năng

Chromium ẩn, 390×844, DPR 2. Số đo trên máy tính, chỉ dùng để so sánh tương đối.

| | CPU bình thường | CPU chậm 4 lần |
|---|---|---|
| Khung hình trung bình / p95 | 16,6 / 16,8 ms | 20–27 / 33–50 ms (hai lần đo) |
| Thời gian vẽ JS mỗi khung (p95) | 0,3 ms | 2–2,3 ms |
| Canvas | 780×1688 | 608×1316 (tự giảm) |

- Khung hình chậm hơn trung bình 26 ms thì hạ xuống khoảng 30 hình / giây và giảm số điểm ảnh. Sau 8 giây ở màn chờ cũng hạ xuống khoảng 30 để đỡ tốn pin.
- Menu và trận đấu không vẽ khi intro đang che. Intro dừng vẽ trước khi menu bắt đầu.
- Hết intro: hủy vòng vẽ, hẹn giờ, listener, và trả bộ nhớ cả ba canvas.

## Evidence

Trong `docs/evidence/mobile-intro-v4/`:

- `compare-v4-390x844.jpg`: hàng trên là bản mẫu V4, hàng dưới là game, cùng mốc thời gian.
- `t0.0s` … `t7.0s`: ảnh theo mốc, dọc và ngang.
- `layout-*`, `safe-area-*`, `desktop-1366x768.jpg`.
- `intro-real-390x844.webm`, `intro-real-844x390.webm`: quay từ game thật, chạy đúng tốc độ, chạm ở giây thứ 7. Toàn màn hình trong video là giả lập, vì toàn màn hình thật của Chromium ẩn làm đổi cỡ cửa sổ quay.

Chạy lại: `NODE_PATH=<node_modules có playwright-core> node tools/mobile-intro-e2e.js [thư mục]`.

## Vấn đề đã biết

- **Đã sửa: logo ở màn hướng dẫn xoay bị kéo cao.** Có sẵn trên `main`; `#rotBadge` thiếu `height:auto`. Chủ dự án duyệt sửa ngày 2026-12-27. Đo trên Chromium giả lập ở 7 cỡ màn dọc: tỉ lệ đúng 2:1, nội dung không tràn. Vì logo thấp lại, các phần còn lại của màn dồn vào giữa hơn; hoạt cảnh và thời lượng 3 giây không đổi.
- Mạng chậm: trong lúc tải, người chơi thấy màn xanh đậm, tối đa 5 giây, rồi hiện màn tĩnh có nút. Chạm trong lúc chờ vẫn được nhận.
- Đang nối lại phòng: nhạc của trận bật ngay khi chạm, sớm hơn hình khoảng nửa giây.

## Cần thử trên máy thật (Not Tested)

- [ ] Android Chrome, máy tầm trung: mở dọc, xem hết intro. Có mượt không, Tora đáp có đúng đầu Kuma không.
- [ ] Android Chrome: chạm ở giây thứ 1, 3 và 6. Toàn màn hình và âm thanh bật ngay, không nháy.
- [ ] Android bật khóa xoay: hướng dẫn xoay 3 giây rồi giao diện nằm ngang.
- [ ] Android tắt khóa xoay: màn khởi động tan mượt trong lúc máy tự chuyển ngang.
- [ ] iPhone Safari (có tai thỏ hoặc Dynamic Island), dọc và ngang: logo, nút không bị che; không có dòng "Mở ở chế độ toàn màn hình".
- [ ] iPhone: thanh địa chỉ hiện và ẩn, nút không bị che.
- [ ] Chuyển sang ứng dụng khác khi đang diễn rồi quay lại: diễn tiếp, không nhảy cóc.
- [ ] Mở link mời từ Zalo / Messenger: intro rồi vào sảnh với mã điền sẵn.
- [ ] Tải lại khi đang chơi Online: intro rồi vào lại đúng phòng.
- [ ] Bật Giảm chuyển động của hệ điều hành: hình đứng yên, nút có ngay.
- [ ] Để màn chờ 5 phút: máy không nóng.

## Prompt review độc lập

```
Review độc lập nhánh feature/mobile-cinematic-intro-v4 của https://github.com/ChoiKanghee/two-paws so với main (b1a9bdb).
Mục tiêu: thay màn khởi động tĩnh trên di động bằng intro điện ảnh 5 giây theo bản mẫu Kuma-Tora-Mobile-V4.html đã duyệt. Đọc docs/MOBILE-CINEMATIC-INTRO-V4.md trước, nhưng tự kiểm lại từng khẳng định trong đó.
Tập trung vào:
1. public/mobile-intro.js: vòng đời, dọn tài nguyên, lỗi giữa chừng, tab nền, máy yếu.
2. public/orientation.js: start() / enterApp(). Fullscreen và âm thanh có được gọi ngay trong cú chạm không; có đường nào kẹt màn khởi động, xin toàn màn hình hai lần, chạm xuyên hoặc lộ menu dọc không.
3. public/art-v5.js (introArt, heroFx = 2), public/game.js (fireAt): có đổi hình gameplay hoặc ghi vào state gameplay không.
4. public/app.js: ngừng vẽ khi màn khởi động che có ảnh hưởng nối lại phòng, link mời, Online không.
5. public/mobile-intro.css: iPhone Safari (container units, :has, safe area), màn thấp, máy tính bảng.
6. So docs/evidence/mobile-intro-v4/ với bản mẫu: vị trí, quỹ đạo nhảy, thứ tự và thời điểm.
Mỗi phát hiện ghi: file:dòng, mức độ (Critical / Major / Minor), cách tái hiện, đề xuất sửa. Phân biệt rõ điều đã chạy thử với điều suy luận từ mã. Kết luận: có nên merge không.
```
