# World 1 mở rộng & camera liên tục (V6)

Nhánh `feature/world1-expansion-v6`, từ `main` c056cc7. Kết quả kiểm tra: [WORLD1-EXPANSION-TEST-REPORT.md](WORLD1-EXPANSION-TEST-REPORT.md).
Mockup HTML không nằm trong repo; chỉ dữ liệu màn và các quy tắc cần thiết được chuyển vào game.

## 1. Trước và sau

| Màn | Trước (px · khu · checkpoint) | Sau (px · khu · checkpoint · biển chuyển khu) | Pha lê |
|---|---|---|---|
| W1-01 Hành trình xuyên rừng (tên cũ: Tin nhau nào!) | 3.405 · 4 · 3 | 12.530 · 14 · 6 · 7 | 6 |
| W1-02 Hổ đừng nhảy! | 3.510 · 4 · 3 | 12.370 · 14 · 8 · 5 | 5 |
| W1-03 Gấu dậm nhẹ thôi! | 3.510 · 4 · 3 | 12.370 · 14 · 8 · 5 | 4 |
| W1-04 Đợi nhau một chút | 3.510 · 4 · 3 | 12.370 · 14 · 8 · 5 | 3 |
| W1-05 Không ai bị bỏ lại | 4.360 · 5 · 4 | 13.220 · 15 · 9 · 5 | 2 |
| **Tổng** | 18.295 · 21 · 16 | **62.860 · 71 · 39 · 27** | 20 |

W1-01 làm lại toàn bộ. W1-02…05 giữ nguyên các khu cũ và nối thêm 10 khu.

## 2. Danh sách khu

- **W1-01:** Bờ suối · Vách đá · Cầu dây · Rừng gai · Suối cạn · Thân cây đổ · Hang bí mật · Thang đối trọng · Tán cây · Cầu gãy · Ngã ba · Thác nước · Đường về nhà · Lửa trại
- **W1-02:** Khe rễ cây · Bè kéo tay · Đường gai · Chốt hành lý · Đường rễ cong · Hốc gỗ · Gai dưới mái · Bến lá · Cửa so le · Đường vòng · Mật mã lá · Hai bờ rêu · Rễ cây cuối · Trại đom đóm
- **W1-03:** Ván nứt · Cú phóng · Nước dâng · Bến bè · Bậc đá rung · Cầu ván mục · Giếng đá · Vách bậc thang · Hai nhịp dậm · Bè đá · Lối pha lê · Ván và chốt · Tháp đá · Bếp lửa đá
- **W1-04:** Khe đầu tiên · Thang nâng · Hai cầu · Gờ đá · Sân hẹn · Bến giữa · Trạm chờ · Hai tầng lá · Bờ im lặng · Cầu tiếp sức · Vệt nắng · Đường chim · Nhịp cuối · Điểm hẹn
- **W1-05:** Bến cạn · Cầu niềm tin · Hai vạt gai · Trần thấp · Mật mã · Bờ bên kia · Vòm rừng · Ván qua vực · Đỉnh đối trọng · Bản đồ sao · Đảo nhỏ · Lối trên mây · Cửa dưới thác · Đường về · Cùng nhau về nhà

Vị trí x của trạm (giữa hai khu; cả hai bạn cùng đứng thì mở khu kế):

| Màn | Checkpoint (lưu) | Biển chuyển khu (không lưu) |
|---|---|---|
| W1-01 | 1815 3595 5375 7155 8935 10715 | 925 2705 4485 6265 8045 9825 11605 |
| W1-02, 03, 04 | 895 1745 2595 3435 5215 6995 8775 10555 | 4325 6105 7885 9665 11445 |
| W1-05 | 895 1745 2595 3445 4285 6065 7845 9625 11405 | 5175 6955 8735 10515 12295 |

## 3. Cơ chế

Không thêm loại vật cản mới. Khu mới ghép từ cơ chế có sẵn: cần gạt, nút giữ, công tắc dậm, cầu, cõng qua nước / gai, bè tự chạy, thang đối trọng, ván mục, gai theo nhịp, cửa hẹn giờ, mật mã Gấu đọc · Hổ nhập. Màn được dựng bằng `w1Rooms` trong `public/levels.js` (mỗi khu 890 px).

## 4. Camera

- Cờ `follow` (chỉ World 1). Camera (`updateCam`, `public/game.js`) bám điểm giữa hai nhân vật, cuộn cả hai chiều, trượt mượt, dừng ở hai đầu màn. Khi hai bạn đứng xa nhau, camera giữ cả hai trong khung.
- Camera chỉ để vẽ. Giới hạn đi lại vẫn do `viewWin()` của engine quyết định theo khu.
- Camera nhìn được quá ranh giới khu, nên ranh giới có vạch chấm sáng. Chạm vào thì hiện "Đợi bạn ở biển chỉ đường nhé!" hoặc "Lối cũ đã khép, mình đi tiếp nào!".
- Engine (chỉ khi `follow`): vừa qua trạm thì không bị giật lên mép khu mới; khi bạn mình còn đứng sau đầu khu thì mép phải lùi tương ứng để hai người luôn vừa một khung hình.
- Màn ngoài World 1 giữ camera chia đoạn như cũ.

## 5. Cổng

Cổng công tắc và cửa hẹn giờ dùng chung một kiểu: kéo lên trong 0,3 giây, cắt ở mép trên khung, không xuyên đất. Khi đóng, hình hiện đủ ngay để khớp va chạm (quy tắc cũ, tránh cảnh hình còn hở mà đã chặn). Chuyển động = Giảm thì mở tức thì. Va chạm không đổi. Áp dụng cho mọi World.

## 6. Điểm chung

Người chơi chỉ thấy `⭐ N` = Gấu + Hổ + đội trên HUD, màn kết quả, khu cắm trại, chi tiết màn và tổng kết World. Bỏ xếp hạng, tô người dẫn điểm và cột điểm riêng. Sổ điểm của engine giữ nguyên cấu trúc, nên Retry / nối lại không cộng lặp và dữ liệu đã lưu vẫn đọc được. Thống kê không phải điểm (vật phẩm, hồi sinh…) vẫn theo từng nhân vật.

## 7. Tiến trình cũ

Khóa `twoPawsProgress` và cách đánh số màn không đổi, không reset. Ai đã mở World 2+ vẫn mở. Số màn không đổi (5).

## 8. Khác mockup và lý do

| Khác biệt | Lý do |
|---|---|
| Thêm 3 gốc cây ở W1-02 khu 11 và W1-05 khu 10 | Nút mật mã của mockup ở độ cao 340 mà không có chỗ đứng: không thể nhập mã, không thể hoàn thành |
| Dời bảng nhập mã ở hai khu đó sang phải 252 px | Bảng nhập che ký hiệu thứ ba của bảng mã |
| Nút mở lại sau mọi cửa hẹn giờ (cả khu cũ) | Một bạn qua, cửa đóng thì bạn còn lại chỉ thoát được bằng Retry |
| Hai giới hạn đi lại ở §4 | Tránh giật vị trí khi qua trạm và tránh nhân vật ra ngoài khung |
| Gộp đất liền nhau; khớp mép lớp nền theo điểm ảnh | Camera cuộn liên tục làm lộ vệt dọc ở chỗ nối |
| Không có ô chọn map, mở khóa tất cả | Chỉ dành cho mockup |

## 9. File thay đổi

`public/levels.js` (dữ liệu), `public/engine.js` (`moveX`), `public/game.js` (camera, ranh giới, HUD, hang và thác), `public/art-v5.js` (cổng, HUD, lớp nền), `public/app.js` + `index.html` + `style.css` (điểm chung), test và tài liệu. `server.js`, transport, prediction và Mobile Controls không đổi.

## 10. Đề xuất để sau (chưa làm)

- Hai mật mã mới có đáp án cố định như mockup; có thể thêm biến thể ngẫu nhiên như các mật mã cũ.
- Thông báo trong màn vẫn ghi "+N điểm đội"; câu thắng / thua mini game ở World 2–4 giữ nguyên.
- Thời lượng 33–49 phút cần người chơi thật xác nhận.
