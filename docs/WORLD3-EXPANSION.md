# World 3 mở rộng

Nhánh `feature/world3-expansion`, gốc `main` (6e410c5). Tham chiếu: mockup `Kuma-Tora-World-3-V5.html` đã duyệt. Chỉ World 3 thay đổi cách chơi: dữ liệu 46 màn còn lại giống hệt `main` (đã so từng byte), `public/engine.js` không sửa dòng nào.

## 1. Trước và sau

| Màn | Khu | Checkpoint | Cửa chuyển khu | Đích (px) | Câu đố có thưởng | Vật phẩm | Vật cản |
|---|---|---|---|---|---|---|---|
| W3-01 Những bước chân trên tuyết | 8 → 17 | 5 → 9 | 2 → 7 | 6.770 → 14.420 | 1 → 1 | 15 → 20 | 12 → 16 |
| W3-02 Hang băng tinh thể | 8 → 17 | 5 → 9 | 2 → 7 | 6.770 → 14.420 | 4 → 13 | 15 → 18 | 16 → 38 |
| W3-03 Hồ băng | 8 → 18 | 5 → 10 | 2 → 7 | 6.770 → 15.270 | 0 → 1 | 15 → 20 | 14 → 23 |
| W3-04 Đỉnh núi gió | 9 → 18 | 6 → 10 | 2 → 7 | 7.620 → 15.270 | 1 → 3 | 17 → 21 | 13 → 24 |
| W3-05 Hành trình qua đỉnh tuyết | 10 → 20 | 7 → 11 | 2 → 8 | 8.470 → 16.970 | 3 → 8 | 19 → 24 | 19 → 36 |
| **Tổng** | **43 → 90** | **28 → 49** | 10 → 36 | **36.400 → 76.350** | 9 → 26 | 81 → 103 | 74 → 137 |

Khu mới nằm ngay trước lửa trại, sau mọi khu cũ. Vì thế mọi id vật phẩm, câu đố và số thứ tự vật cản cũ còn nguyên, tiến trình đã lưu dùng tiếp được.

## 2. Khu mới của từng màn

- **W3-01:** Hai con dốc, Đường hầm xanh, Bậc thềm tinh thể, Những mảnh hồ, Giữa hai bờ, Gờ sao phương Bắc, Dốc tiếp sức, Nhịp cầu cuối, Trượt về thung lũng.
- **W3-02:** Vệt sáng tím, Cầu quang phổ, Trụ pha lê, Đường hầm song song, Đôi sao ngược chiều, Mặt hồ pha lê, Rương trên tháp băng, Tấm gương đảo chiều, Trái tim hang băng.
- **W3-03:** Bờ hồ lấp lánh, Ba vết nứt, Hai bờ đổi vai, Khối băng mắc cạn, Đảo hải đăng, Dưới vòm băng, Đèn dẫn đường, Bến nổi, Kho báu dưới tuyết, Lối về bên hồ.
- **W3-04:** Cờ đầu gió, Hốc trú tuyết, Đèn trong mây, Sườn núi nứt, Cánh cửa lưng trời, Tiếng vọng sườn đông, Đường trượt ngược gió, Gác chuông bão tuyết, Đón bình minh.
- **W3-05:** Dốc vào biển mây, Mật mã trên đỉnh, Hồ treo, Thắp sao phương Bắc, Chắn gió cho nhau, Cú dậm phá núi, Hẻm băng đôi, Gió nâng cánh, Ba vì sao, Đường về dưới cực quang.

## 3. Cơ chế

Engine đã có sẵn đủ luật nên không thêm luật nào. Các khu mới ghép từ khối dùng chung trong `public/levels.js`:

| Khối | Cách chơi |
|---|---|
| Băng mỏng | Hổ đứng bao lâu cũng được; Gấu đứng khoảng 1,2 giây là vỡ, rồi băng tự hồi |
| Gương và tia sáng | Gương thấp cho Gấu, gương cao cho Hổ. Tia chạm pha lê thì mở cầu, bậc hoặc cổng, và giữ luôn |
| Khối tinh thể | Gấu đẩy làm bậc; mọi khu mới có khối đều có nút **GỌI KHỐI** đưa khối về chỗ cũ |
| Gió | Có cờ chỉ hướng. W3-05 khu 14: gió đẩy lùi Hổ, phải ngồi trên đầu Gấu mới qua được |
| Tuyết lở một lần | Báo trước 1,45 giây, phá vách băng rồi không lăn nữa, cả sau Chơi lại |

**Cực quang** (`public/art-v5.js`): chỉ ở W3-05 khu 18–20 và khu trại cuối World 3. Trời ngả xanh đêm, hai dải xanh ngọc và tím trôi chậm phía sau núi nên không che nhân vật, vật phẩm hay chướng ngại. Khi bật giảm chuyển động, dải sáng đứng yên.

## 4. Khác với mockup

| Chỗ | Mockup | Trong game | Lý do |
|---|---|---|---|
| Khu có khối tinh thể: W3-01 khu 10, W3-02 khu 10, W3-03 khu 11, W3-04 khu 16, W3-05 khu 15 | Không có nút đặt lại | Thêm GỌI KHỐI | Đẩy khối quá tay là kẹt |
| W3-01 khu 12 | Hồ 260 / 185 px, cổng cần một tín hiệu | Hồ 235 / 240 px, cổng cần cả cú dậm lẫn cần gạt | Gấu nhảy qua được hồ 185 px |
| W3-02 khu 10 | Gương ở x 440 | x 475 | Đè lên đèn treo |
| W3-03 khu 10, W3-05 khu 14 | Hồ trống | Thêm cửa băng ở mép bờ | Hổ nhảy kép + Dash qua được hồ, bỏ qua câu đố |
| W3-05 khu 12 | Khe đầu 213 px | 237 px | Gấu nhảy đúng nhịp là qua |
| W3-05 khu 14 | Gió theo nhịp | Gió liên tục, mạnh hơn | Để Gấu thật sự phải chắn gió cho Hổ |
| W3-04 khu 10 và 14 | Tuyết lở bắt đầu ở x 330 / 355 | x 400 / 420 | Chừa chỗ trú an toàn bên trái |
| Bông tuyết, rương | Vài cái trùng cần gạt, nút dậm | Dời sang bên | Nhìn rõ, không nhặt nhầm |
| Gợi ý | Một số câu dài hoặc chưa khớp cách giải | Rút gọn, viết lại | Vừa hai dòng, đúng khu |
| Nút debug, nhảy khu, "Khu mới" | Có | Không đưa vào game | Chỉ dùng để duyệt |

## 5. Kiểm thử

Quy ước: **PASS** = đã chạy và đạt. **FAIL** = đã chạy và không đạt. **NOT TESTED** = chưa chạy.

### Tự động

| Hạng mục | Kết quả |
|---|---|
| `npm test` trên `main` sạch, để đối chiếu | **PASS** 1.847/1.847, integration đạt |
| Toàn bộ file test trên nhánh, chạy tách nhóm song song | **PASS**: 1.688 tên test khác nhau (`main`: 1.573), đủ mọi bài của `main`; `tests/integration.py` đạt. Ba bài test mạng hết giờ một lần khi máy quá tải, chạy riêng đạt |
| Lời giải bằng phím thật từ đầu tới lửa trại, đủ 90 khu: Chơi cùng thiết bị và Chơi một mình, đường chính và đường phụ, server so với client từng tick | **PASS**, không ai chết |
| Nhặt đủ vật phẩm (20, 18, 20, 21, 24) | **PASS** |
| Chơi lại từ từng checkpoint (49/49) và từng cửa chuyển khu (36/36) rồi chơi tới thắng; không cộng lại điểm | **PASS** |
| Mỗi khu mới: từng nhân vật đi một mình, nhảy và dùng kỹ năng liên tục cùng ba chuỗi phím ngẫu nhiên, không vượt được chỗ cần bạn | **PASS** |
| GỌI KHỐI đưa khối về chỗ cũ; tuyết lở chỉ lăn một lần, cả sau Chơi lại | **PASS** |
| Mọi biến thể câu đố và mini game cũ | **PASS** |

Test cũ có một chỗ đổi: tổng điểm khi chỉ đi đường chính nay tính cả rương chung nằm ngay trên đường (vẫn so chính xác từng điểm). Không xóa, bỏ qua hay nới lỏng test nào.

### Online, server thật (`tools/online-w2.js`)

Hai phiên HTTP/SSE độc lập, tốc độ thật, chơi trọn màn cả đường phụ. Giữa chừng bấm Chơi lại, rồi Hổ mất kết nối và nối lại.

| Màn | Kết quả | Tin hai phiên khớp / lệch | Chết | Vật phẩm |
|---|---|---|---|---|
| W3-01 | **PASS** | 15.569 / 0 | 0 | 20/20 |
| W3-02 | **PASS** | 15.187 / 0 | 0 | 18/18 |
| W3-03 | **PASS** | 14.967 / 0 | 0 | 20/20 |
| W3-04 | **PASS**, khu 1 phải Chơi lại thêm một lần vì công cụ phát phím chưa qua trạm | 18.153 / 0 | 0 | 21/21 |
| W3-05 | **PASS** | 17.831 / 0 | 0 | 24/24 |

### Trình duyệt (Chromium)

| Hạng mục | Kết quả |
|---|---|
| Phát lại phím của lời giải trong trang game, cả 5 màn: đủ vật phẩm, không chết, tới khu cắm trại, không lỗi trang | **PASS** |
| Nối màn W3-01 → 02 → 03 → 04 → 05 → W4-01 | **PASS** |
| Giả lập 667×375, 740×360, 844×390, 852×393, 915×412, 390×844 và 430×932 (xoay CSS): không tràn, nút không đè nhau, không lỗi trang | **PASS** 70/70 cảnh (khu 1 và khu 13 mỗi màn) |
| Cảm ứng nhiều ngón, toàn màn hình, joystick, intro di động (`tools/mobile-e2e.js`, `tools/mobile-intro-e2e.js`) | **PASS** (bài joystick lỗi một lần khi máy quá tải, chạy riêng đạt) |

### Hiệu năng (PC thử i5-9400F, `tools/perf-audit.js`)

| Màn | Tin đầy đủ (byte) | Tin delta (byte) | Một tick server (µs) |
|---|---|---|---|
| W3-01 | 1.938 → 2.384 | 301 → 301 | 45 → 73 |
| W3-02 | 2.251 → 3.334 | 282 → 283 | 51 → 111 |
| W3-03 | 2.309 → 3.022 | 333 → 334 | 40 → 80 |
| W3-04 | 2.213 → 2.954 | 727 → 1.076 | 32 → 62 |
| W3-05 | 2.505 → 3.504 | 340 → 491 | 62 → 109 |

- Mỗi tick có 8.333 µs. Màn nặng nhất của game về dữ liệu vẫn là W2-04 (4.322 byte đầy đủ, 1.577 byte delta).
- Vẽ một khung trong giả lập di động: 0,9–1,3 ms (thời gian JavaScript trên PC).
- Cực quang: bản đầu tốn thêm khoảng 9 ms mỗi khung khi vẽ bằng CPU. Nay dải sáng chỉ vẽ lại 12 lần/giây vào ảnh nhỏ, còn khoảng 1 ms.
- Chơi lại 300 lần liên tiếp mỗi màn trong một phiên trình duyệt: bộ nhớ tăng nhiều nhất 0,8 MB mỗi màn, một lần Chơi lại tốn không quá 0,3 ms.
- FPS trên máy có GPU và trên điện thoại: **NOT TESTED** (trình duyệt thử vẽ bằng CPU).

### Lỗi tìm ra và đã sửa trong lúc thử

- Gấu nhảy qua được hồ 185 px và khe 213 px; Hổ nhảy kép + Dash qua được hồ 281 px và 390 px: các chỗ này bỏ qua được câu đố (mục 4).
- Đẩy khối tinh thể quá tay là kẹt: thêm GỌI KHỐI.
- W3-05 khu 14: gió trong mockup không đủ mạnh để cần Gấu chắn.
- Tuyết lở có thể lăn lại sau khi vách đã vỡ: nay dừng hẳn.

### Chưa kiểm thử (NOT TESTED)

Người chơi thật (thời lượng, độ khó, chỗ dễ bí), điện thoại thật (FPS, độ nóng, cảm ứng), mạng trễ cao trọn màn, hai trình duyệt thật chơi trọn màn cùng nhau.

Điểm nhỏ đã biết: ở vài cỡ điện thoại, ô điểm góc trái che một phần ổ khóa trang trí trên nguồn sáng W3-05 khu 13. Không ảnh hưởng cách chơi.

## 6. Thời lượng

Mục tiêu của brief là 73–89 phút cho cả World với người chơi lần đầu: **NOT TESTED**. Lời giải tự động không suy nghĩ và không lạc đường, nên thời gian của nó không nói lên thời lượng thật.

## 7. Bằng chứng

`docs/evidence/world3-expansion/`: `w3-0x-khu.jpg` (toàn bộ khu của màn; cực quang ở ba khu cuối của `w3-05-khu.jpg`), `w3-0x-mobile.jpg` (bảy khung nhìn giả lập), `w3-0x-trai.jpg` (khu cắm trại sau khi chơi hết màn trong trình duyệt). Video cả năm màn (khoảng 150 MB) không đưa vào repo.

Công cụ dùng chung với World 2 (ba lệnh cuối cần `NODE_PATH` trỏ tới nơi có `playwright-core`):

```
node tools/try-w2.js W3-05 coop extras
node tools/online-w2.js W3-05 extras
node tools/w2-shots.js W3-05 <thư mục>
node tools/w2-mobile.js <thư mục> 3
node tools/w2-video.js W3-05 <thư mục>
```
