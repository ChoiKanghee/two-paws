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

## F. Graphics V5 mặc định (trước khi merge `feature/art-v5-default`)
Mở link thường (không có `?art=`) trên **điện thoại thật** (một máy Android tầm trung, một iPhone nếu có). Bật `?debug=1` để xem thời gian vẽ.
1. Trang chủ: cảnh V5 hiện ngay, không nháy giao diện cũ khi tải. Xoay dọc / ngang: hộp menu không che nhân vật, không tràn.
2. Chơi một màn mỗi World (W1-01, W2-01, W3-04, W4-01) khoảng 1 phút: không giật, máy không nóng bất thường. Ghi "vẽ … ms (p95 …)" trên khung debug.
3. Cài đặt → Đồ họa **Thấp**: vẫn đẹp, nhẹ hơn. Nếu máy yếu bị giật ở mức Tự động, ghi lại tên máy.
4. Thắng một màn World → khu cắm trại: chuyển mượt, chữ bảng kết quả đọc được.
5. Mini game (một biển vào bất kỳ): đọc được luật, không lẫn với nền.
6. Online hai máy (PC + điện thoại): hai bên đều thấy V5; tạo phòng, mở link mời, chơi T01.
7. Mở `?art=legacy`: về hình cũ hoàn toàn (trang chủ, sảnh, trong màn).
8. Pin: chơi liên tục 10 phút, ghi % pin tụt (so với `?art=legacy` nếu có thời gian).
Ghi kết quả từng mục là **Pass** hoặc **Not Tested**, kèm tên máy + trình duyệt.

## G. RC v0.6.0 — ma trận thử trên máy thật (15 ca)

Các thay đổi của đợt ổn định RC v0.6.0 (`docs/RC-STABILIZATION-v0.6.0.md`, PR 1–4) đã thử bằng unit test và trình duyệt máy bàn (giả lập mạng / kích thước), **chưa** thử trên điện thoại và mạng thật. Giả lập DevTools không tính là Pass cho mục này. Không chụp token (cột `token` trong `sessionStorage`, URL `/api/events?…`) vào ảnh / tài liệu.

Điền khi chạy: **Actual** (thấy gì), **Status** (PASS / FAIL / NOT TESTED), **Evidence** (tên ảnh / video trong `docs/evidence/rc-stabilization/`), **Device** (máy · hệ điều hành · trình duyệt · mạng).

| ID | Preconditions | Steps | Expected | Actual | Status | Evidence | Device |
|---|---|---|---|---|---|---|---|
| RD-01 | Hai máy trong một phòng, đang chơi | Điện thoại tải lại trang (cùng tab) | Vào lại đúng phòng, đúng vai; không mất phòng | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-02 | Như RD-01 | Tắt Wi-Fi điện thoại 10 s rồi bật lại | Banner mất kết nối; tự nối lại không cần tải trang; không còn phím bị giữ | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-03 | Như RD-01, điện thoại có 4G | Đang chơi, tắt Wi-Fi để chuyển sang 4G (và ngược lại) | Tự nối lại trong ≤ 15 s; chỉ một luồng kết nối; chơi tiếp được | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-04 | Như RD-01 | Khoá màn hình điện thoại 30 s rồi mở | Không báo mạng yếu nhầm lúc khoá; mở lại thì hồi phục ngay | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-05 | Như RD-01 | Chuyển sang app khác 60 s rồi quay lại | Như RD-04; không có cú nhảy / chạy "ma" | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-06 | Như RD-01, sóng yếu thật (xa router / thang máy) | Chơi 2 phút ở chỗ sóng yếu | > 3 s không có dữ liệu: banner "Mạng yếu"; > 8 s: tự nối lại; không kẹt | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-07 | PC đã tạo phòng | Điện thoại nhập mã, bấm Tham gia rồi bật chế độ máy bay ngay, 3 s sau tắt | Vào được phòng làm Hổ (gửi lại an toàn), không báo "Phòng đã đủ" | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-08 | Bản deploy trên Render đã ngủ (≥ 15 phút không ai chơi) | Mở trang → Chơi Online; thử Enter trong ô mã khi còn chờ; bấm ← Menu giữa chừng | Hộp "Đang gọi máy chủ dậy…" đếm giây; nút và Enter không gửi gì khi chưa sẵn sàng; ← Menu huỷ chờ | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-09 | Phòng đã tạo | Gửi link mời qua Zalo / Messenger, mở trên điện thoại (trình duyệt trong app) | Link chỉ có `?room=MÃ`; mở thẳng sảnh, điền sẵn mã | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-10 | Điện thoại đang trong phòng A (chưa rời) | Mở link mời phòng B trong cùng tab | Hỏi "Bạn muốn vào phòng nào?"; Tiếp tục A / Vào B đều đúng | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-11 | Phòng đã đủ hai người | Máy thứ ba nhập mã | "Phòng đã đủ hai người. Hãy xin mã phòng mới." | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-12 | W1-01, Online hai máy | Gấu dậm công tắc mở / đóng cổng nhiều lần; bật Cài đặt › Chuyển động = Giảm rồi thử lại | Cổng đóng là hiện đủ ngay (không thấy hở mà bị chặn); mở trượt ~0,3 s; Giảm = tức thì | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-13 | Điện thoại bật "Giảm chuyển động" của hệ điều hành | Mở trang, Sảnh, một màn; rồi đổi Cài đặt › Chuyển động = Đầy đủ | Theo máy: tĩnh; Đầy đủ: có hiệu ứng; lưu sau khi tải lại | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-14 | Android tầm trung, `?debug=1` | Ở Sảnh 5 phút (lửa trại động); chơi một màn có viền nền mờ (xoay dọc) 5 phút | Không giật, máy không nóng bất thường; ghi "vẽ … ms (p95 …)" và % pin tụt | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-15 | Loa / tai nghe thật | Gấu cõng Hổ đi; đứng yên trên bệ chạy; chạy trên đất | Chỉ Gấu kêu bước khi cõng; đứng yên trên bệ không kêu; chạy có tiếng đều | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
