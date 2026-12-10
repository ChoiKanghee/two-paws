# Thử trên hai thiết bị thật

Đây là các mục Claude không chạy được (cần thiết bị và mạng thật). Ghi kết quả vào `docs/MILESTONE-REPORT.md` theo quy ước: chỉ **Pass** khi đã chạy thật, còn lại **Not Tested**. Mỗi mục nên ghi lại: thiết bị, hệ điều hành, trình duyệt, loại mạng, và ảnh chụp màn hình overlay `?debug`.

## Chuẩn bị
1. Trên PC: `npm start` (hoặc `start.bat`). Nếu Windows Firewall hỏi, cho Node.js qua ở mạng **Private**.
2. Chạy `ipconfig`, lấy địa chỉ IPv4 của card Wi-Fi/LAN (ví dụ `192.168.1.10`).
3. Thêm `?debug` vào URL ở cả hai máy để xem RTT, jitter, tuổi snapshot và hàng đợi.

## A. Cùng Wi-Fi: PC ↔ điện thoại
1. PC mở `http://localhost:3000/?debug`, điện thoại mở `http://<IPv4>:3000/?debug`.
2. PC: Chơi Online → Tutorial → Tạo phòng. Điện thoại: nhập mã → Tham gia.
3. Chơi T01 đến hết, rồi T02 (cõng qua sông). Cần kiểm:
   - Hai bên thấy cùng vị trí. Cõng nhau không bị rơi hay giật mạnh.
   - Nhảy không bị mất khi bấm nhanh.
   - RTT và jitter trên overlay (ghi lại số).
4. Về cờ: mở cờ ở T01, đi ra xa, bấm ⚑ ở **điện thoại** → cả hai về cờ. Chơi lại: bấm từ **PC** → cả hai về đầu màn. Sau mỗi lần, thử đi và nhảy ngay: không có cú nhảy "ma" nào.
5. Thử một màn có kỹ năng (W1-01, chọn Adventure khi tạo phòng): Hổ Dash và nhảy kép bằng nút ⚡ / ↑ trên điện thoại.

## B. Mất mạng rồi nối lại
1. Đang chơi, tắt Wi-Fi trên điện thoại khoảng 5 giây. PC phải hiện bảng tạm dừng với trạng thái từng người.
2. Bật lại Wi-Fi. Nếu game không tự nối lại, tải lại trang trên **cùng tab**: phải vào lại đúng phòng, đúng vai.
3. Thử thêm: khoá màn hình điện thoại 10 giây rồi mở lại; chuyển sang app khác rồi quay lại.
4. Gấu rời phòng (Tạm dừng → "Rời phòng · về Menu") trong lúc Hổ đang chơi: Hổ phải thấy hộp "Phòng đã đóng".

## C. Khác mạng (Internet)
Cần server có thể truy cập từ Internet: deploy theo `docs/DEPLOY.md` (Render, đặt `TRUST_PROXY`), hoặc dùng một tunnel bạn tin cậy. Một máy dùng Wi-Fi, máy kia dùng 4G/5G. Lặp lại mục A và B, ghi RTT, jitter và cảm nhận độ trễ. Prediction vẫn để **tắt**; nếu muốn so sánh, thử thêm `?predict=1` trên cả hai máy và ghi lại khác biệt.

## D. Cảm ứng trên điện thoại (một máy là đủ)
1. Xoay dọc rồi xoay ngang. Thanh nút không được đè lên khung chơi, không bị tai thỏ hay thanh home che.
2. Chơi cùng thiết bị (8 nút): hai người, mỗi người một bên. Giữ → và nhấn nhảy cùng lúc. Hai nhân vật đi cùng lúc được.
3. Chơi một mình: nút "Đổi nhân vật".
4. Nút "Toàn màn hình" (Android Chrome; iOS Safari có thể không hỗ trợ).
5. Thả tay khỏi nút khi đang trượt ngón ra ngoài nút: nhân vật phải dừng, không bị kẹt.
6. Ghi lại các nút có khó bấm không, nhất là ở máy nhỏ (nút nhỏ nhất ở 320 px là khoảng 30 px).

## E. Bàn phím vật lý (PC)
1. Solo: giữ → lâu rồi nhấn ↑, nhấn Tab trong lúc đang giữ phím (nhân vật cũ phải dừng).
2. Chơi cùng thiết bị: hai người cùng giữ phím (A/D và ←/→) và cùng nhảy.
3. Mở Tạm dừng bằng Esc, rồi dùng Tab và Enter để Về cờ / Chơi lại. Focus phải nằm sẵn ở "Tiếp tục", và ở "Hủy" trong hộp xác nhận; Tab không được lọt ra ngoài hộp.
