# World 4 mở rộng

Nhánh `feature/world4-expansion`, gốc `main` (2b2c571). Tham chiếu: mockup `Kuma-Tora-World-4-V5.html`. Chỉ World 4 thay đổi cách chơi: dữ liệu mọi màn còn lại giống hệt `main` (đã so từng byte). `public/engine.js` sửa 13 dòng (mục 3).

## 1. Trước và sau

| Màn | Khu | Checkpoint | Cửa chuyển khu | Đích (px) | Vật phẩm | Vật cản |
|---|---|---|---|---|---|---|
| W4-01 Lối mòn trong đầm | 8 → 18 | 5 → 10 | 2 → 7 | 6.770 → 15.270 | 15 → 36 | 13 → 20 |
| W4-02 Bí mật của những chiếc van | 8 → 18 | 5 → 10 | 2 → 7 | 6.770 → 15.270 | 14 → 34 | 22 → 51 |
| W4-03 Chiếc bè trôi lạc | 9 → 19 | 6 → 11 | 2 → 7 | 7.620 → 16.120 | 17 → 38 | 19 → 31 |
| W4-04 Khi cơn mưa kéo đến | 9 → 19 | 6 → 11 | 2 → 7 | 7.620 → 16.120 | 16 → 38 | 14 → 30 |
| W4-05 Con đập cổ của đầm lầy | 10 → 21 | 7 → 13 | 2 → 7 | 8.470 → 17.820 | 19 → 43 | 22 → 38 |
| **Tổng** | **44 → 95** | **29 → 55** | 10 → 35 | **37.250 → 80.600** | 81 → 189 | 90 → 170 |

Khu mới nằm ngay trước bến nghỉ / lửa trại, sau mọi khu cũ, nên id vật phẩm, câu đố và số thứ tự vật cản cũ còn nguyên, tiến trình đã lưu dùng tiếp được. Hoa sen chia đều cho Gấu và Hổ ở mọi màn.

## 2. Khu mới của từng màn

- **W4-01, giúp nhau làm quen với đầm:** Cầu sen hai đầu, Bến đò lá súng, Đường dưới rễ cây, Kiện hàng mắc cạn, Chuyến hàng đầu tiên, Tổ chim trên cao, Lạch nước ngầm, Đảo sen đơn độc, Cổng tre song sinh, Đom đóm gọi đường.
- **W4-02, mực nước và van:** Khóa nước hai tầng, Đường ống song song, Hồ điều áp, Van trên ngọn cây, Cửa xả liên động, Thùng gỗ bịt cống, Bơm nước bằng sức nặng, Dòng chảy sau van, Ba chốt của người gác rừng, Nhà máy giữa rừng.
- **W4-03, bè:** Cọc neo gãy, Thùng cứu hộ, Bãi bồi ven sông, Đổi lái giữa dòng, Cảng bỏ hoang, Nhịp cầu dây, Gọi bè qua ghềnh, Kho gỗ cuối sông, Âu tàu ngập nước, Đưa bạn về bờ.
- **W4-04, mưa lũ:** Vũng nước đầu mùa, Mái nhà tránh bão, Mưa tạt ngang dòng, Hai bờ cùng xả, Trôi qua rừng mưa, Hầm thoát hiểm, Trạm bơm khẩn cấp, Cứu hàng trong lũ, Cửa đê cuối cùng, Sau cơn mưa (khu nghỉ, mưa ngớt).
- **W4-05, con đập, năm chặng:** Bến tiếp tế, Hai van chân đập, Buồng áp suất, Ống dẫn bí mật, Vượt hồ chứa, Vọng gác trên đập, Trạm giữa dòng, Khóa liên hoàn, Chia dòng nước lũ, Trái tim con đập, Đêm hội hoa đăng (khu nghỉ).

## 3. Cơ chế và engine

Các khu ghép từ khối đã có. Bè, giếng nước, van xoay, dòng chảy, tia nước, bùn, thùng và sức nặng đều giữ luật cũ. `public/engine.js` chỉ sửa ba chỗ:

| Chỗ | Vì sao |
|---|---|
| Người đứng **trên thùng** ở bè đang chạy nay đi theo bè và được tính vào tải | Lỗi có sẵn: bè chạy thì người bị bỏ lại giữa hồ, còn tải tính thiếu |
| Báo "Nước sắp dâng" chỉ hiện khi có người ở gần (200 px) | Trước đây khu ở xa cũng báo |
| Chốt có thể kèm một câu báo khi xong (`done`) | Để "Trái tim con đập" báo thành công |

Câu đố đổi đáp án theo lượt có thêm 3 nhóm: mật mã đom đóm (4), hai van chân đập (4), mật hiệu vọng gác (4). Máy chủ chọn, hai người luôn thấy giống nhau.

## 4. Hình ảnh (`public/art-v5.js`)

- Lá sen rung và chìm, sóng và bọt quanh bè, nước bắn khi đáp xuống bè, dấu chân và bùn bắn khi đi trong bùn.
- Dòng nước vẽ đúng độ cao của nó. Trước đây dòng nào cũng bị vẽ sát mặt đất.
- **Trái tim con đập:** bốn cung sáng dần theo từng bước, xong thì trái tim đổi màu, tỏa vòng sáng và hạt sáng.
- **Đêm hội hoa đăng:** W4-05 khu 20–21 và khu trại cuối World 4. Trời đêm, đèn lồng, mặt hồ phản chiếu, hoa đăng trôi. Tất cả nằm phía sau nhân vật. Bật giảm chuyển động thì đứng yên.
- World 1–3 và cực quang World 3 không đổi.

## 5. Khác với mockup

| Chỗ | Đã đổi | Lý do |
|---|---|---|
| Mọi khu có thùng | Thêm GỌI THÙNG, gờ đá sau bệ | Đẩy quá tay là kẹt; Gấu đẩy thùng trôi qua bệ |
| W4-01 khu 12 | Khe tới bè rộng hơn | Hổ nhảy thẳng qua, bỏ được bè |
| W4-02 khu 14, 18 | Bờ bên kia cao hơn; hồ rộng hơn | Gấu nhảy từ nóc thùng qua được |
| W4-03 khu 15 | Luồng gió nâng lên | Đứng yên trên mỏm đá vẫn bị thổi rơi |
| W4-04 khu 14 | Cành cao hơn, dòng nước không kéo Gấu | Hổ làm một mình được; Gấu đứng yên cũng bị trôi |
| W4-04 khu 15 | Nước dâng nhanh hơn, báo trước 0,9 giây | Gấu lội kịp, không cần Hổ bơm |
| W4-05 khu 15 | Bậc đá cách xa hơn, bảng mã đặt dưới vọng gác | Bước nhầm hai bậc; bảng che mất |
| W4-05 khu 18 | Luồng nước 140 px, chỗ nghỉ 80 px | Gấu không có chỗ đứng giữa hai luồng |
| W4-05 khu 19 | Cần TIM ĐẬP dời sang trái, thêm trái tim hiện tiến độ | Bị ô tên khu che; thiếu phản hồi từng bước |
| Kệ cao | Hạ các kệ quá sát tầm nhảy | Chỉ người nhảy rất chuẩn mới tới |
| Nút debug, nhảy khu, "Khu mới" | Không đưa vào game | Chỉ dùng để duyệt |

## 6. Kiểm thử

Quy ước: **PASS** = đã chạy và đạt. **FAIL** = đã chạy và không đạt. **NOT TESTED** = chưa chạy.

### Tự động

| Hạng mục | Kết quả |
|---|---|
| Toàn bộ file test không mạng, chạy tách nhóm song song, đối chiếu tên từng bài với danh sách | **PASS** 1.585/1.585 tên bài. Lượt đầu có 2 bài gợi ý không đạt (câu dài 111 ký tự; hai khu nghỉ thiếu câu báo tùy chọn), đã sửa câu và chạy lại đạt |
| 10 file test online và `tests/integration.py` | **PASS** 43/43, integration đạt |
| `npm test` chạy một mạch trên nhánh này | **NOT TESTED** (đã chạy đủ các phần, tách nhóm) |
| Lời giải bằng phím thật từ đầu tới lửa trại, đủ 95 khu: Chơi cùng thiết bị và Chơi một mình, đường chính và đường phụ, server so với client từng tick | **PASS**, không ai chết |
| Nhặt đủ vật phẩm (36, 34, 38, 38, 43) | **PASS** |
| Chơi lại từ từng checkpoint (55/55) và từng cửa chuyển khu (35/35) rồi chơi tới thắng; không cộng lại điểm | **PASS** |
| Khu mới: nhân vật đi một mình, nhảy và dùng kỹ năng liên tục cùng các chuỗi phím ngẫu nhiên, không vượt được chỗ cần bạn | **PASS** |
| Mọi biến thể câu đố và mini game cũ | **PASS** |
| `tests/world4-edge.test.js` (mới): nối lại mỗi 3 giây và Chơi lại mỗi 4 giây suốt cả màn (kể cả lúc bè chạy, nước dâng, van xoay); nhảy lúc bè chạy / dừng / đổi chiều | **PASS** 14/14 |

Test cũ chỉ đổi con số mô tả World 4 (số nhóm random hóa, danh sách khóa). Không xóa, bỏ qua hay nới lỏng test nào.

### Online, server thật (`tools/online-w2.js`)

Hai phiên HTTP/SSE độc lập, tốc độ thật, chơi trọn màn cả đường phụ. Giữa chừng bấm Chơi lại, rồi Hổ mất kết nối và nối lại.

| Màn | Kết quả | Tin hai phiên khớp / lệch | Chết | Vật phẩm |
|---|---|---|---|---|
| W4-01 | **PASS** | 17.523 / 0 | 0 | 36/36 |
| W4-02 | **PASS** | 18.738 / 0 | 0 | 34/34 |
| W4-03 | **PASS** | 21.355 / 0 | 0 | 38/38 |
| W4-04 | **PASS** | 18.426 / 0 | 0 | 38/38 |
| W4-05 | **PASS** | 23.700 / 0 | 0 | 43/43 |

### Trình duyệt (Chromium)

| Hạng mục | Kết quả |
|---|---|
| Phát lại phím của lời giải trong trang game, cả 5 màn: đủ vật phẩm, không chết, tới khu cắm trại, không lỗi trang | **PASS** |
| Nối màn W3-05 → W4-01 → 02 → 03 → 04 → 05; sau W4-05 có nút Về chọn màn | **PASS** |
| Giả lập 667×375, 740×360, 844×390, 852×393, 915×412, 390×844 và 430×932 (xoay CSS): không tràn, nút không đè nhau, không lỗi trang | **PASS** 70/70 cảnh (khu 1 và khu 14 mỗi màn) |
| Cảm ứng nhiều ngón, toàn màn hình, joystick, intro di động (`tools/mobile-e2e.js`, `tools/mobile-intro-e2e.js`) | **PASS** |

### Hiệu năng (PC thử i5-9400F, `tools/perf-audit.js`, `main` → nhánh này)

| Màn | Tin đầy đủ (byte) | Tin delta (byte) | Một tick server (µs) |
|---|---|---|---|
| W4-01 | 2.000 → 3.102 | 268 → 269 | 40 → 93 |
| W4-02 | 2.439 → 4.355 | 295 → 298 | 47 → 111 |
| W4-03 | 2.551 → 4.539 | 587 → 838 | 48 → 134 |
| W4-04 | 2.147 → 3.234 | 383 → 737 | 58 → 102 |
| W4-05 | 2.518 → 4.028 | 269 → 673 | 74 → 164 |

- Mỗi tick có 8.333 µs. Tin đầy đủ của W4-03 nay lớn nhất game, nhưng chỉ gửi khi vào phòng, nối lại hoặc mạng nghẽn; bình thường gửi tin delta.
- Vẽ một khung trong giả lập di động: khoảng 1 ms (thời gian JavaScript trên PC).
- Vẽ bằng CPU ở 1366×768: các khu 16–22 ms; hai khu hoa đăng 19–20 ms, ngang các khu khác.
- Chơi lại 300 lần liên tiếp mỗi màn: bộ nhớ tăng nhiều nhất 0,42 MB.
- FPS trên máy có GPU và trên điện thoại: **NOT TESTED** (trình duyệt thử vẽ bằng CPU).

### Chưa kiểm thử (NOT TESTED)

Người chơi thật (thời lượng, độ khó, chỗ dễ bí), điện thoại thật (FPS, độ nóng, cảm ứng), mạng trễ cao hoặc hai máy trễ khác nhau trọn màn, hai trình duyệt thật chơi trọn màn cùng nhau.

Điểm nhỏ đã biết: ở W4-05 khu 19, ô tên màn che một đoạn tia nước trên cùng. Không ảnh hưởng cách chơi.

## 7. Thời lượng

Mục tiêu của brief là 81–98 phút cho cả World với người chơi lần đầu: **NOT TESTED**. Lời giải tự động không suy nghĩ và không lạc đường, nên thời gian của nó không nói lên thời lượng thật.

## 8. Bằng chứng

`docs/evidence/world4-expansion/`: `w4-0x-khu.jpg` (toàn bộ khu của màn; hoa đăng ở hai khu cuối của `w4-05-khu.jpg`), `w4-0x-mobile.jpg` (bảy khung nhìn giả lập), `w4-0x-trai.jpg` (khu cắm trại sau khi chơi hết màn trong trình duyệt), `hieu-ung.jpg` (lá sen, dòng nước, trái tim con đập, đêm hoa đăng). Video cả năm màn (khoảng 220 MB) không đưa vào repo.

```
node tools/try-w2.js W4-05 coop extras
node tools/online-w2.js W4-05 extras
node tools/w2-shots.js W4-05 <thư mục>
node tools/w2-mobile.js <thư mục> 4
node tools/w2-video.js W4-05 <thư mục> 560
```
