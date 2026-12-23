# World 1 mở rộng (V6): báo cáo kiểm tra

Ngày 2026-12-23. Nhánh `feature/world1-expansion-v6`. Thiết kế và khác biệt so với mockup: [WORLD1-EXPANSION-V6.md](WORLD1-EXPANSION-V6.md).
Máy đo: Windows 11, i5-9400F (6 nhân), Node 26.14, trình duyệt Chromium trong app Claude.

**PASS** = đã chạy và đạt. **NOT TESTED** = chưa chạy. Bot thắng không có nghĩa là người chơi thấy vui hoặc vừa sức.

## 1. Test tự động

| Nhóm | Kết quả |
|---|---|
| Toàn bộ test Node (`tests/*.test.js`, chạy song song theo nhóm) | **PASS**, 0 lỗi, khoảng 1.655 lượt test |
| `python tests/integration.py` | **PASS** 38/38 |

Lần chạy đầu có 15 test Retry của `replay.test.js` lỗi "chưa tới checkpoint": móc của test chỉ gắn vào `until`, còn lời giải khu mới chạy theo từng tick. Đã sửa móc trong test rồi chạy lại các test W1-02, 03, 05: đạt 25/25.

Test cũ phải sửa vì hình học màn đổi: `world1.test.js` (viết lại), `world1-levels.test.js`, `collectibles.test.js`, `replay.test.js`, `integration.py`, lời giải trong `tests/helpers`.

## 2. Chơi trọn bằng input thật

Bot chỉ bấm phím từ đầu màn tới lửa trại, không đặt vị trí, checkpoint hay trạng thái.

| Màn | Hai người | Một mình | Số lần chết | Thời gian bot |
|---|---|---|---|---|
| W1-01 | PASS | PASS | 0 | 138 s |
| W1-02 | PASS | PASS | 0 | 151 s |
| W1-03 | PASS | PASS | 0 | 148 s |
| W1-04 | PASS | PASS | 0 | 145 s |
| W1-05 | PASS | PASS | 0 | 150 s |

Bot đi đường tối ưu. **Mục tiêu 33–49 phút cho người chơi lần đầu: NOT TESTED.**

| Cũng bằng input thật | Kết quả |
|---|---|
| Nhặt đủ 20 pha lê, giải đủ puzzle, điểm đúng, không cộng lặp | PASS |
| Retry ngay sau từng checkpoint (39) rồi vẫn thắng, giữ điểm và trạng thái cổng | PASS |
| Qua 66 trạm không giật vị trí, trạm mở đúng thứ tự | PASS |

## 3. Test có đặt trạng thái (thử từng tình huống)

| Tình huống | Kết quả |
|---|---|
| Hồi sinh ở mọi trạm: trên đất, ngoài gai và nước; đứng yên 6 giây không chết | PASS |
| Một người không mở được trạm kế (12 giây nhảy và dùng kỹ năng ở từng khu) | PASS |
| Chết sau trạm bất kỳ thì về đúng trạm đó, bạn đồng hành không bị kéo theo | PASS |
| Đi ngược lại dừng ở đầu khu, không rơi, không kẹt | PASS |
| Cửa hẹn giờ đóng giữa hai người: mở lại được, cả hai chiều | PASS |

## 4. Camera

| Kiểm tra | Kết quả |
|---|---|
| Chơi trọn 5 màn: không ra ngoài map, không khuất nhân vật, mỗi khung dịch dưới 14 px | PASS |
| Cuộn trước khi tới trạm, đứng yên khi hai bạn đứng yên, cuộn trái được | PASS |
| Màn ngoài World 1 giữ camera cũ | PASS |
| Vị trí mà client vẽ (dự đoán + nội suy), mạng mô phỏng RTT 0 / 50 / 100 / 200 ms, 60 giây đầu W1-01, 02, 04: đổi chiều đột ngột 0, khung khuất nhân vật 0, bước lớn nhất 4 px | PASS (mô phỏng) |

## 5. Online

W1-01 chơi trọn qua `server.js` thật, hai kết nối SSE + POST. Bot chỉ thấy trạng thái đã trễ; độ trễ do script giả lập, trên cùng một máy:

| Độ trễ (RTT ± jitter) | Kết quả | Số lần chết |
|---|---|---|
| 0 | PASS | 0 |
| 50 ± 5 ms | PASS | 0 |
| 100 ± 5 ms | PASS | 0 |
| 200 ± 10 ms | PASS | 1 |
| 50 ± 10 ms, cứ 25 s ngắt một người 2 s (9 lần) | PASS | 1 |
| 100 ± 20 ms và 200 ± 40 ms | **Bot không qua được** | nhiều lần, chủ yếu ở khu 3–4 |

Bot phải sửa vài lần mới qua được. Phần lớn lượt hỏng là do bot bật nhảy sát mép gai: vùng bật nhảy an toàn của Gấu rộng khoảng 38 px (0,2 giây). Với jitter lớn, bot bấm mù và không có dự đoán như client thật, nên kết quả này **chưa cho biết người chơi có qua được không**. Cần người chơi thử (mục 8).

Ngắt kết nối rơi vào thời điểm bất kỳ trong màn. Nối lại đúng lúc đang đứng trên bè: **NOT TESTED** riêng.

Hai client nhận cùng trạng thái ở cùng tick trong mọi lần chạy trên (0 khác biệt). Trong trình duyệt: tạo phòng World 1, chọn nhân vật, bắt đầu và đi với độ trễ giả lập 100 ms chạy được.

- W1-02…05 qua server thật từ đầu tới cuối: **NOT TESTED** (engine server và client đã so khớp từng tick ở cả 5 màn: PASS).
- Hai thiết bị thật, mạng thật: **NOT TESTED**.

## 6. Trình duyệt

| Kiểm tra | Kết quả |
|---|---|
| 1366×768 cả 5 màn; 1920×1080 W1-05 | PASS |
| 844×390 (W1-01), 667×375 (W1-01, W1-03), 915×412 (W1-04) | PASS (giả lập) |
| Nút cảm ứng ở 667×375; cầm dọc 375×812 tự xoay ngang, nút đi phải nhận đúng | PASS (giả lập) |
| Cổng công tắc và cửa hẹn giờ kéo lên khoảng 0,3 s, không xuyên đất | PASS |
| Gợi ý ở ranh giới khu; HUD ⭐; khu cắm trại; tổng World (50 + 270 = 320) | PASS |
| `?art=legacy` ở W1-01 | PASS |
| W2-01, W3-01, W4-01, Tutorial mở được | PASS |
| Lỗi console sau các lần sửa | 0 |
| Chuyển động = Giảm, xem bằng mắt | NOT TESTED (chỉ có test tự động sẵn có) |
| Âm thanh nghe thật; điện thoại thật | NOT TESTED |

Lỗi tìm thấy và đã sửa khi kiểm tra: nền menu báo lỗi vì vẽ cảnh hang khi không có dữ liệu khu; vệt dọc ở chỗ nối khu và lớp nền; bảng nhập mã che bảng mã; khung hình không chứa đủ hai người khi một bạn còn đứng sau trạm.

Ảnh: `docs/evidence/world1-expansion/`. Ảnh từng màn được chụp bằng cách đặt nhân vật vào khu, không phải chơi tới đó; vì vậy vài ảnh có dòng "Hồi sinh".

## 7. Hiệu năng

CPU của `draw()` ở canvas 1904×932, camera quét hết màn 240 khung, đo khi máy đang chạy test nền:

| Màn | Trung vị (ms) | p95 (ms) |
|---|---|---|
| T01 | 0,40 | 0,80 |
| W1-01 | 0,80 | 1,50 |
| W1-02 | 0,70 | 1,20 |
| W1-03 | 0,70 | 1,10 |
| W1-04 | 0,60 | 1,00 |
| W1-05 | 0,80 | 1,20 |
| W2-01 / W4-05 | 0,90 | 1,50 |

- Khung đầu tiên của mỗi cảnh mất 88–476 ms để dựng lớp nền đệm; World 2 và 4 cũng vậy.
- Bộ nhớ JS: 7,8 MB ban đầu, 8,4 MB sau 100 lần đổi màn + chơi lại, 8,6 MB sau thêm 200 lần. Không thấy tăng liên tục.
- FPS thật: **NOT TESTED** (cửa sổ bị che nên trình duyệt nén khung hình).

Snapshot (`tools/perf-audit.js`), byte mỗi tin, trước → sau:

| Màn | Bản đầy đủ | Delta (client đang dùng) |
|---|---|---|
| W1-01 | 968 → 1.595 | 288 → 486 |
| W1-02 | 1.544 → 2.074 | 294 → 490 |
| W1-03 | 1.923 → 2.627 | 575 → 750 |
| W1-04 | 1.212 → 2.280 | 311 → 666 |
| W1-05 | 1.398 → 2.187 | 303 → 490 |

Nặng nhất là W1-03, khoảng 360 kbit/s mỗi người. Dự đoán lại 12 tick mất 0,55–0,91 ms trên PC này; điện thoại chưa đo.

## 8. Cần người chơi thử

1. Hai người chơi lần đầu, chơi hết 5 màn: thời lượng, chỗ bí, chỗ chán.
2. Hai điện thoại thật qua mạng thật: camera, độ trễ cao và chập chờn ở khu gai (W1-01 khu 4), bè tự chạy, mất mạng giữa puzzle.
3. FPS và độ nóng máy trên điện thoại tầm trung.
4. Nhịp của cửa hẹn giờ, gai theo nhịp, bè với người chơi (không phải bot).
5. Tài khoản đã có tiến trình World 2+ mở bản mới: các World đã mở vẫn còn.
