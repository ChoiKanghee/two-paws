# 06 · Di động

**Kết luận: giả lập đạt hết, máy thật chưa thử.** Không được xem các kết quả dưới đây là bằng chứng cho điện thoại thật.

| Nhóm | Công cụ | Kết quả |
|---|---|---|
| Bố cục, joystick đa chạm, đổi kiểu điều khiển, Online một joystick + một nút bấm | `tools/mobile-e2e.js`, Chrome giả lập | 12/12 PASS |
| Màn mở đầu, xoay máy, toàn màn hình bị từ chối hoặc treo, vùng an toàn, giảm chuyển động | `tools/mobile-intro-e2e.js`, Chrome giả lập | Tất cả PASS |
| Menu, Cài đặt, Tạm dừng, trong màn ở 8 cỡ × 2 chiều | Script audit | 16/16, không tràn |
| Đổi Joystick ↔ Nút bấm 50 lần | Script audit | Không rò rỉ |
| Android, iPhone, máy tính bảng thật | | **Not Tested** |

## Các cỡ màn hình

667×375, 740×360, 844×390, 852×393, 896×414, 915×412, 932×430, 1024×768 và bản dọc tương ứng. Khi cầm dọc, game tự xoay bằng CSS; với các cỡ này script không đo được tràn tự động nên đã xem bằng ảnh.

## Điều khiển

| Ca | Giả lập |
|---|---|
| Vừa chạy vừa nhảy, nhiều ngón, thả từng ngón | PASS |
| Trượt ngón ra ngoài, `pointercancel`, mất pointer capture | PASS (test `joystick`, `controls-slide`, `stuck-key`) |
| Tạm dừng, đổi tab khi đang giữ joystick | PASS, không kẹt phím |
| Không cuộn hoặc phóng trang khi chơi | PASS |

## Nhận xét trải nghiệm

- Khung chơi lấp đầy màn hình, nút nổi hai góc dưới, hợp với hai ngón cái.
- Nút nhảy to và ở góc, nút kỹ năng nhỏ hơn nằm cạnh.
- Ở 667×375, thẻ tên màn và thẻ khu chiếm khoảng một phần ba bề ngang phía trên. Vẫn đọc được, không che đường đi.
- Cài đặt trên màn thấp phải cuộn, nút "Xong" luôn nhìn thấy.
- W2-01 khi chơi một mình: nút "Đổi nhân vật" nằm giữa mép dưới, đè lên hàng gai. Nên xem lại trên máy thật.

Danh sách nghiệm thu máy thật: `11-MANUAL-DEVICE-CHECKLIST.md`.
