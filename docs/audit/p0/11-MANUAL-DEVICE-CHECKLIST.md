# 11 · Checklist nghiệm thu thủ công

Audit không có điện thoại thật, loa, 4G hay người chơi thật. Mọi mục dưới đây là **Not Tested**. Ghi PASS chỉ khi đã làm trên máy thật.

Checklist cũ RD-01 đến RD-30 trong `docs/REAL-DEVICE-TEST.md` vẫn còn hiệu lực. Bảng này là phần nên làm trước; sáu mục quan trọng nhất: MD-01, MD-02, MD-06, MD-10, MD-14, MD-20.

| ID | Thiết bị | Việc làm | Kết quả mong đợi | Kết quả | Máy · hệ điều hành · trình duyệt |
|---|---|---|---|---|---|
| MD-01 | Android tầm trung | Mở link lần đầu khi cầm dọc | Màn mở đầu hiện, chạm một lần là vào, game nằm ngang | Not Tested | |
| MD-02 | iPhone (Safari) | Như MD-01 | Vào được dù không có toàn màn hình | Not Tested | |
| MD-03 | Cả hai | Từ chối hoặc thoát toàn màn hình giữa chừng | Vẫn chơi tiếp, không mất nút | Not Tested | |
| MD-04 | Cả hai | Xoay máy 10 lần liên tục trong màn | Không kẹt phím, khung không lệch | Not Tested | |
| MD-05 | iPhone có tai thỏ | Chơi ngang cả hai chiều | Nút không nằm dưới tai thỏ hay thanh Home | Not Tested | |
| MD-06 | Cả hai | Giữ joystick, bấm nhảy 30 lần | Đủ 30 lần nhảy, không dừng chạy | Not Tested | |
| MD-07 | Cả hai | Kéo ngón ra ngoài joystick rồi nhấc | Nhân vật dừng ngay | Not Tested | |
| MD-08 | Cả hai | Đổi Joystick sang Nút bấm giữa màn | Đổi được, còn nguyên sau khi tải lại | Not Tested | |
| MD-09 | Máy tính bảng | Hai người, cùng thiết bị, giữ 4 nút cùng lúc | Cả hai nhân vật phản hồi | Not Tested | |
| MD-10 | Android tầm trung | W4-04 và W4-05, mỗi màn 5 phút, mở ?debug=1 | Ghi FPS, p95, độ nóng máy | Not Tested | |
| MD-11 | Cả hai | Chơi 20 phút | Ghi % pin tụt | Not Tested | |
| MD-12 | Cả hai | Nghe loa ngoài và tai nghe ở cả 4 World | Nhạc, tiếng nền, hiệu ứng cân nhau, vòng lặp không vấp | Not Tested | |
| MD-13 | iPhone | Gạt im lặng, nhận cuộc gọi giữa màn | Tiếng trở lại sau cuộc gọi | Not Tested | |
| MD-14 | Hai máy, 4G thật | Chơi T01 tới W1-01 | Ghi RTT; nhảy không mất, không giật lùi | Not Tested | |
| MD-15 | Hai máy | Chuyển Wi-Fi sang 4G giữa màn | Tự nối lại trong 15 giây | Not Tested | |
| MD-16 | Hai máy | Khóa màn hình 30 giây rồi mở | Nối lại, không có phím ma | Not Tested | |
| MD-17 | Cả hai | Mở link mời từ Zalo và Messenger | Vào đúng phòng | Not Tested | |
| MD-18 | PC có UniKey bật | Chơi bằng A W D trong 3 phút | Không mất phím | Not Tested | |
| MD-19 | PC bàn phím thường | Hai người giữ 4 phím + nhảy cùng lúc | Ghi tổ hợp nào bàn phím không nhận (ghosting) | Not Tested | |
| MD-20 | Hai người chưa từng chơi | Tutorial tới W1-02, không gợi ý miệng | Ghi thời gian, chỗ kẹt, số lần bấm 💡 | Not Tested | |
