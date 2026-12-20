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

## H. RC v0.6.0 Round 2 — ca bổ sung RD-16 … RD-30

Bổ sung cho mục G (RD-01 … RD-15 giữ nguyên) sau `docs/RC-STABILIZATION-ROUND-2-v0.6.0.md`. Chi tiết sửa đổi xem tài liệu đó. Không chụp token / rid. `?debug=1` có dòng "kết nối" (trạng thái SSE, tuổi luồng, chờ snapshot, khôi phục, chiều gửi) — chụp dòng đó làm bằng chứng.

### Mức bằng chứng (ghi rõ ở cột Notes)

| Mức | Ý nghĩa | Có tính là PASS cho máy thật? |
|---|---|---|
| A · Automated local test | `npm test` / node test với đồng hồ, mạng, luồng giả | Không |
| B · Browser simulation | Trình duyệt máy bàn + máy chủ local, giả lập lỗi bằng JS / `?netsim` | Không |
| C · Mobile viewport simulation | Chrome DevTools thu nhỏ màn hình | **Không** |
| D · Real physical device | Điện thoại / máy tính bảng thật | Có (phần giao diện, cảm ứng, vòng đời app) |
| E · Real mobile network | 4G / 5G thật, đổi Wi-Fi ↔ 4G thật | Có (phần mạng) |
| F · Render deployment | https://two-paws.onrender.com/ (cold start, proxy thật) | Có (phần triển khai) |

### Ma trận thiết bị (mỗi cặp chạy ít nhất các ca P1)

| # | Máy 1 | Máy 2 | Ghi chú |
|---|---|---|---|
| M1 | PC Chrome | Android Chrome | |
| M2 | PC Chrome | iPhone Safari | |
| M3 | Android Chrome | iPhone Safari | |
| M4 | Android Chrome | Android Chrome | |
| M5 | PC Chrome | Zalo / Messenger in-app browser | mở bằng link mời |
| M6 | Hai thiết bị bất kỳ | — | hai mạng khác nhau (ví dụ Wi-Fi nhà + 4G) |

### Các ca

Cột trống điền khi chạy. Status mặc định: **NOT TESTED / REQUIRES REAL DEVICE**. Cột "Tự động tương đương" chỉ để tham khảo, **không** thay kết quả máy thật.

| ID | Priority | Scenario | Preconditions | Steps | Expected Result | Actual Result | Device / OS | Browser | Network | Status | Evidence | Notes (tự động tương đương) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| RD-16 | P1 | SSE CONNECTING quá 10 s nhưng API vẫn hoạt động | Hai máy đang chơi; mạng làm luồng treo (proxy / Wi-Fi công cộng chặn stream) | Chơi tới khi `?debug` báo "SSE CONNECTING" > 8 s | ≤ ~10 s: luồng được thay, chơi tiếp; không quá 1 luồng; không hỏi resume dồn | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | A: `network-recovery.test.js` RC-01; B: `rc01-browser-timeline.txt` |
| RD-17 | P1 | Reload sau khi máy chủ cấp chỗ join nhưng mất phản hồi | PC tạo phòng | Điện thoại nhập mã, bấm Tham gia rồi bật chế độ máy bay ngay; tải lại trang; tắt chế độ máy bay | Tự vào lại đúng phòng làm Hổ; không báo "Phòng đã đủ" | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | A: `pending-entry.test.js` (máy chủ thật) |
| RD-18 | P1 | Reload sau khi máy chủ tạo phòng nhưng mất phản hồi | Điện thoại ở sảnh | Bấm Tạo phòng rồi bật chế độ máy bay ngay; tải lại; tắt chế độ máy bay | Nhận lại đúng phòng vừa tạo; không có phòng thừa | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | A + B: `rc02-create-reload-recovered.jpg` |
| RD-19 | P1 | Chuyển Wi-Fi ↔ 4G liên tục 5 lần | Hai máy đang chơi | Đổi mạng 5 lần, mỗi lần cách ~20 s | Mỗi lần tự nối lại ≤ 15 s; không kẹt phím; không tải lại trang | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-20 | P1 | SSE hoạt động nhưng POST input thất bại | Hai máy đang chơi; mạng chặn chiều gửi (khó tạo — có thể dùng Wi-Fi rất yếu) | Giữ di chuyển + nhảy liên tục khi chiều gửi hỏng; rồi mạng tốt lại | > 3 s: banner "thao tác của bạn chưa gửi được"; mạng về: không nhảy / chạy "ma" | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | A: RC-06; B: `rc06-upstream-banner.jpg` |
| RD-21 | P1 | Gấu rời phòng khi Hổ đang mất mạng | Hai máy đang chơi | Hổ bật chế độ máy bay; Gấu bấm Đóng phòng; Hổ tắt chế độ máy bay | Hổ nhận "Phòng đã đóng", về Menu; không thử lại mãi | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | A: 404 → roomClosed |
| RD-22 | P1 | Máy chủ khởi động lại khi hai người đang chơi | Bản Render; hai máy đang chơi | Redeploy / restart dịch vụ | Cả hai nhận "Phòng đã đóng" (phòng mất cùng máy chủ); tạo phòng mới được | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-23 | P1 | Khoá điện thoại khi đang giữ di chuyển và nhảy | Hai máy đang chơi | Giữ nút phải + nhảy, khoá màn hình 30 s, mở lại | Nhân vật không chạy tiếp sau khi mở; không nhảy "ma" | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-24 | P1 | Mất kết nối trong mini game dưới và trên 5 giây | Hai máy trong mini game | Một máy mất mạng 3 s; lần sau 8 s | < 5 s: ván tiếp tục; > 5 s: ván huỷ theo luật, về đường chính; không treo | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-25 | P1 | W3-01 cầu thu khi Gấu cõng Hổ, Online hai máy | Hai máy, W3-01 khu "Quả cầu tuyết" | Gấu cõng Hổ đứng trên cầu gỗ (tâm trên rãnh); người khác xoay nút sang RÃNH HỞ (hoặc Hổ nhảy xuống xoay) | Cầu nhấp nháy rồi mất; Gấu (và Hổ trên đầu) rơi xuống rãnh; hai máy thấy giống nhau | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | A: `physics-edge.test.js` ca 3 + parity |
| RD-26 | P2 | Duplicate Tab khi đang chơi | Máy đang chơi trong trình duyệt | Nhân bản tab; đợi 30 s; ở tab cũ bấm "Chơi ở tab này" | Tab mới chơi ổn định; tab cũ báo "Phòng đang mở ở tab khác"; bấm thì đổi chiều; không đá nhau | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | B: `rc05-duplicate-tab-after.jpg` |
| RD-27 | P2 | Mất mạng ở khu nghỉ khi một người đã Ready | Thắng màn, khu nghỉ; Gấu đã Ready | Hổ mất mạng 10 s rồi có lại; bấm Ready | Trạng thái Ready của Gấu giữ đúng; sang màn khi cả hai Ready | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-28 | P2 | Xoay màn hình khi đang giữ nút cảm ứng | Điện thoại, nút cảm ứng | Giữ nút phải, xoay ngang ↔ dọc | Không kẹt phím sau khi xoay; nút đúng chỗ | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
| RD-29 | P2 | Online liên tục 30–45 phút trên điện thoại | Hai máy | Chơi liên tục | Không giật dần, không rò bộ nhớ (thấy rõ), pin / nhiệt chấp nhận được; ghi FPS + RTT từ `?debug` | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | B: soak 2 phút ở Round 1 |
| RD-30 | P2 | Chơi lại 10 lần xen kẽ mất mạng | Hai máy, một màn | Bấm Chơi lại 10 lần; xen giữa tắt / bật mạng | Mỗi lần màn reset đúng ở cả hai máy; không còn hiệu ứng / input cũ | — | — | — | — | NOT TESTED / REQUIRES REAL DEVICE | — | — |
