# World 2 mở rộng

Nhánh `feature/world2-expansion`, gốc `main` (432e163). Chỉ World 2 thay đổi cách chơi: dữ liệu màn của World 1, 3, 4 giống hệt `main` (đã so từng byte).

## 1. Trước và sau

| Màn | Khu | Checkpoint | Cửa chuyển khu | Dài (px) | Câu đố | Vật phẩm | Vật cản |
|---|---|---|---|---|---|---|---|
| W2-01 Bí mật dưới lòng đất | 7 → 16 | 4 → 9 | 2 → 6 | 6.060 → 13.710 | 3 → 3 | 15 → 19 | 6 → 6 |
| W2-02 Mật mã trong bóng tối | 7 → 16 | 4 → 9 | 2 → 6 | 6.060 → 13.710 | 3 → 10 | 17 → 36 | 1 → 3 |
| W2-03 Ai nặng hơn? | 7 → 16 | 5 → 9 | 1 → 6 | 6.060 → 13.710 | 2 → 2 | 16 → 35 | 5 → 15 |
| W2-04 Hang động sụp đổ | 7 → 17 | 5 → 10 | 1 → 6 | 6.060 → 14.560 | 1 → 1 | 16 → 37 | 16 → 50 |
| W2-05 Kho báu dưới lòng đất | 8 → 18 | 6 → 10 | 1 → 7 | 6.910 → 15.410 | 2 → 3 | 18 → 41 | 6 → 28 |
| **Tổng** | **36 → 83** | **24 → 47** | 7 → 31 | **31.150 → 71.100** | 11 → 19 | 82 → 168 | 34 → 102 |

Mọi id vật phẩm và câu đố cũ còn nguyên. Tiến trình đã lưu không đổi: số màn, id màn và khóa lưu trữ như cũ.

## 2. Từng màn

Khu đánh **đậm** là khu mới.

- **W2-01, theo bản V5 đã duyệt.** Đường vào mỏ, Bia đá cổ, Giếng nâng, Đường đá rơi, Hốc cân đá, Phòng nghỉ mỏ, Cửa vào hầm mỏ, **Vệt sáng trên vòm, Đường ray bỏ hoang, Vực ngọc xanh, Hai lớp đá, Kho pha lê trên cao, Máng quặng, Hầm đèn đôi, Cầu đá vọng âm, Bếp lửa cuối đường hầm**. Nút debug và nhảy khu của bản demo không đưa vào game.
- **W2-02, giao tiếp và ánh sáng.** Hai hành lang, Mật mã ghép đôi, Hốc pha lê ẩn, Cầu cân trọng lượng, Hành lang đá rơi, Bia ký ức, Suối ngầm, **Đèn soi bia, Hai phòng kín, Khúc ca pha lê, Bậc thang ánh sáng, Lối chông pha lê, Đèn cho nhau, Suối đèn ngầm, Ký ức trong tối, Đại sảnh ánh sáng**. Bia chỉ đọc được khi bạn mình giữ đèn.
- **W2-03, cân nặng (Gấu 3, Hổ 1, hộp 2).** Kho hộp đá, Cân đá cổ, Giếng đối trọng, Bập bênh trong mỏ, Cầu vận tải, Hòm kho báu, Buồng khóa đôi, **Cân đúng số, Thang chở hộp, Cầu thăng bằng, Cửa đá nặng bốn, Kho hai hộp, Phóng lên vách, Kho cân bí mật, Thang đối trọng sâu, Đại cân cổ**. Số cần luôn ghi trên công tắc (⚖ đang có / cần). Khu có hộp dễ kẹt có nút RESET HỘP.
- **W2-04, phản xạ.** Vòm hang nứt, Ba nhịp đá rơi, Cửa thoát hiểm, Sàn nâng khẩn cấp, Hốc thử thách đá, Nước tràn vào hang, Cầu vực sâu, **Hầm rung chuyển, Cầu rụng từng nhịp, Đường đá lăn, Hốc trú ẩn, Sàn mỏng, Chông và đá, Thang sập, Bức vách kép, Đường chạy thoát, Lối thoát cuối cùng**. Đá rơi có bóng, chông rung, đá lăn có ⚠ trước khi tới. Khu nghỉ xen giữa.
- **W2-05, năm phần.** Khám phá: Ngã ba mỏ, **Lối mật ba mảnh, Sàn mục trên cao**. Mật mã: Cổng ba bia, **Hai hành lang ánh sáng**, Bia ký ức cuối. Cơ khí: Cơ cấu mỏ cổ, Đường pha lê, **Thang cân khổng lồ, Búa đá**. Kho báu: Phòng kho báu, **Cửa kho báu ba lớp**, Cầu kho báu (rương lớn có hiệu ứng pháo sáng). Thoát hiểm: **Hang bắt đầu rung**, Hầm ngập, **Cầu sụp, Chạy đua với tảng đá, Lối ra ánh sáng** (tuyết bay vào, gợi World 3), rồi tới khu cắm trại.

## 3. Cơ chế thêm vào engine

Luật vật lý chung không đổi. Phần mới chỉ chạy khi dữ liệu màn khai báo, và chạy như nhau trên server lẫn trình duyệt.

| Khai báo | Tác dụng |
|---|---|
| bia `on` | Bia mật mã / đá XEM chỉ sáng khi tín hiệu đúng (bạn giữ đèn) |
| nút `load` | Công tắc ⚖ chỉ bật khi tổng nặng **đúng bằng** số ghi, cộng cả người ngồi trên đầu và người đứng trên hộp |
| avalanche `kind: 'boulder'`, `alert`, `hit` | Đá lăn: chung luật với tuyết lở của World 3, khác hình và câu báo |

Phần vẽ thêm: đèn mỏ đổi theo tín hiệu, bụi đá, tuyết ở cửa hang, đá lăn, pháo sáng kho báu. Chấm màu nối cơ cấu nằm trên nhãn thay vì đè chữ (mọi World).

Mã mới đều có biến thể (4 hoặc 8), do server chọn khi Online: lượt mới đổi, Retry và nối lại giữ nguyên. Ký hiệu khác nhau cả hình lẫn màu.

## 4. Kiểm thử

Quy ước: **Pass** = đã chạy và đạt. **Not Tested** = chưa chạy.

### Tự động

| Hạng mục | Kết quả |
|---|---|
| Đủ 46 file test của `npm test`, chạy tách nhóm song song: 1.866 test | **Pass** (24 lỗi replay W2-05 ở lượt đầu do file màn bị sửa khi test đang chạy; chạy lại trên mã đã commit: đạt) |
| `python tests/integration.py` | **Pass** |
| Mỗi màn: lời giải từ đầu tới lửa trại, Chơi cùng thiết bị và Chơi một mình, server và client so từng tick | **Pass** |
| Retry từ từng checkpoint rồi chơi tới thắng; không cộng lại điểm | **Pass**, 47/47 checkpoint |
| Mọi biến thể mã | **Pass** |
| Nhặt đủ vật phẩm; mini game tùy chọn vào, chơi, thoát | **Pass** |
| Chống lách: mỗi cổng mới thử một mình, nhảy + kỹ năng liên tục | **Pass** |
| Nối W1-05 → W2-01, W2-05 → W3-01 | **Pass** |

### Online, server thật (`tools/online-w2.js`)

Hai phiên HTTP/SSE gửi phím từng khung, chơi trọn màn ở tốc độ thật. Giữa chừng bấm Retry một lần, rồi người chơi Hổ ngắt kết nối và nối lại.

| Màn | Kết quả | Tin hai phiên khớp / lệch | Chết |
|---|---|---|---|
| W2-01 | **Pass** | 14.914 / 0 | 0 |
| W2-02 | **Pass** | 16.739 / 0 | 0 |
| W2-03 | **Pass** | 15.542 / 0 | 0 |
| W2-04 | **Pass** | 20.775 / 0 | 0 |
| W2-05 | **Pass**, công cụ phải Retry thêm 4 lần vì phát phím lệch nhịp | 23.321 / 0 | 0 |

Khi máy chạy thử bị quá tải 100% CPU, bản phát phím này lệch nhịp và chết nhiều lần. Mạng trễ cao: **Not Tested** cho cả màn (công cụ không tự chỉnh nhịp như người chơi).

### Trình duyệt (Chromium)

| Hạng mục | Kết quả |
|---|---|
| Phát lại phím của lời giải trong trang game, cả 5 màn: đủ vật phẩm, không chết, tới khu cắm trại, sang màn sau, không lỗi trang | **Pass** |
| Giả lập 667×375, 844×390, 915×412, 390×844 (xoay CSS): không tràn, nút không đè nhau, không lỗi trang | **Pass**, khu 1 và khu 5 của mỗi màn |
| 390×844 xoay thật bằng cảm biến, điện thoại thật | **Not Tested** |

### Hiệu năng

| Màn | Tin delta (byte), trước → sau | Một tick server (µs), trước → sau |
|---|---|---|
| W2-01 | 674 → 675 | 48 → 76 |
| W2-02 | 344 → 345 | 42 → 59 |
| W2-03 | 288 → 290 | 40 → 111 |
| W2-04 | 762 → 1.577 | 36 → 89 |
| W2-05 | 282 → 794 | 45 → 111 |

Mỗi tick có 8.333 µs. Nặng nhất là W2-04: khoảng 757 kbit/s mỗi người (trước 366). Vẽ một khung 0,6–1,1 ms trên PC thử. FPS và độ nóng điện thoại: **Not Tested**.

### Lỗi tìm ra và đã sửa trong lúc thử

- W2-05 khu 5: Hổ đi vòng dưới đất có thể nhảy lên cần gạt từ bên phải. Hành lang trên nay kéo dài tới cổng.
- W2-05 khu 13: Gấu nhảy đúng nhịp ở mép thì qua được vực mà không cần cầu. Hai vực nay rộng 240 px.
- 15 gợi ý dài quá hai dòng: đã rút gọn.
- Chấm màu đè chữ trên bệ ("GIỮ CẦU", "⚠ ĐÁ ĐỔ"): đã dời lên trên.

### Chưa kiểm thử

Người chơi thật (thời lượng, độ khó, chỗ dễ bí), điện thoại thật, mạng trễ cao trọn màn, hai trình duyệt thật chơi trọn màn cùng nhau.

## 5. Thời lượng

| Màn | Mục tiêu người chơi lần đầu | Đo với người thật |
|---|---|---|
| W2-01 | 10–12 phút | Not Tested |
| W2-02 | 12–15 phút | Not Tested |
| W2-03 | 12–15 phút | Not Tested |
| W2-04 | 13–16 phút | Not Tested |
| W2-05 | 15–18 phút | Not Tested |

Lời giải tự động không suy nghĩ, không đọc bia và không lạc đường. Thời gian của nó không cho biết thời lượng chơi thật.

## 6. Bằng chứng

`docs/evidence/world2-expansion/`: `w2-0x-khu.jpg` (toàn bộ khu của màn, vẽ bằng trình vẽ của game), `w2-0x-mobile.jpg` (bốn khung nhìn giả lập), `w2-0x-trai.jpg` (khu cắm trại sau khi chơi hết màn trong trình duyệt). Video cả năm màn nặng nên không đưa vào repo.

Công cụ (ba lệnh cuối cần `NODE_PATH` trỏ tới nơi có `playwright-core`):

```
node tools/try-w2.js W2-05 coop extras
node tools/online-w2.js W2-05
node tools/w2-shots.js W2-05 <thư mục>
node tools/w2-mobile.js <thư mục>
node tools/w2-video.js W2-05 <thư mục>
```
