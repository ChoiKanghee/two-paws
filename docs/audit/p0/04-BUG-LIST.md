# 04 · Danh sách lỗi

Chỉ gồm lỗi đã tái hiện được trên commit `4ae3e99`. Đợt audit không sửa lỗi nào; **cả sáu lỗi P0-001 đến P0-006 đã sửa sau đó**.

| ID | Lỗi | Severity | Priority |
|---|---|---|---|
| P0-001 | Hổ được cõng lún trần rồi xuyên vách, vượt đường gai | Major | P1 |
| P0-002 | Hai tab: tab cũ xóa tiến trình của tab mới | Critical | P1 |
| P0-003 | Cài đặt không giữ phím Tab, bấm nhầm nút phía sau | Minor | P2 |
| P0-004 | Tệp mã lỗi tải: Menu chết, không báo | Minor | P2 |
| P0-005 | Bấm nút Menu quá sớm bị bỏ qua | Minor | P2 |
| P0-006 | Tải lại trang luôn tải lại cả 500 KB | Minor | P2 |

Blocker: 0 · Critical: 1 · Major: 1 · Minor: 4 · Cosmetic: 0. Mục chưa chứng minh được nằm ở **Potential Risks** cuối trang.

---
## [P0-001] Hổ đang được cõng lún vào trần, rồi dịch chuyển tức thời qua vách và đường gai

> **Đã sửa** ở nhánh `fix/p0-001-carry-ceiling` (chủ dự án duyệt phương án "trần chặn cả Hổ"). Test hồi quy: `tests/audit-p0.test.js`. Ảnh sau khi sửa: `evidence/fix-clip-1.jpg`. Phần dưới mô tả lỗi lúc audit; điểm số audit giữ nguyên.

- Environment: máy chủ local `node server.js`, bản y hệt `main`
- Build/Commit: v0.6.0 · `4ae3e99`
- Browser: Chrome 159
- Device: PC Windows 11 (i5-9400F, RTX 5060 Ti)
- Mode: Một mình, cùng thiết bị, Online (cùng một engine)
- World/Map: 15 màn của World 1–4, bảng ở `03`
- Severity: Major
- Priority: P1
- Reproducibility: Luôn xảy ra ở W1-02 khu 3; quét 14 khu thì 14 khu đều tái hiện

### Preconditions
Màn có trần thấp hơn chiều cao Gấu + Hổ.

### Steps to Reproduce
1. Vào W1-02, chơi tới "Khu 3 · Đường gai".
2. Cho Hổ nhảy lên đầu Gấu.
3. Gấu đi sang phải vào dưới khối vách.
4. Khi Hổ đã lún trong vách, Hổ bấm nhảy và mũi tên trái.

### Actual Result
Hổ chìm vào vách (0,3–8,2 giây tùy khu). Ở bước 4, Hổ văng 367–494 px sang bên **phải** vách trong 1/120 giây, vượt cả đường gai.

### Expected Result
Hổ bị trần cản: Gấu không đi vào được khi còn cõng Hổ, hoặc Hổ tự rời đầu Gấu.

### Evidence
`evidence/bug-clip-1.jpg` (lún), `evidence/bug-clip-2.jpg` (sang bên kia), test `tests/audit-p0.test.js`.

### Root Cause
`step()` đặt thẳng `tiger.x / tiger.y` theo Gấu khi `riding`, không xét va chạm của Hổ. Lúc rời đầu, `moveX()` thấy Hổ đang nằm trong khối nên đẩy ra **mép ngược với hướng bấm**, dù khối rộng hàng trăm px.

### Suggested Fix
Khi `riding`, xét cả ô của Hổ lúc di chuyển Gấu ngang và dọc (sàn rời đã có sẵn cách tính ô người ngồi trên). Nếu vướng: chặn Gấu, hoặc cho Hổ rời đầu ở vị trí trống gần nhất. Cách nào cũng đổi cảm giác chơi, nên **cần chủ dự án duyệt**.

### Regression Scope
Chạy lại toàn bộ 28 lời giải, `replay`, `physics-edge`, `engine-parity`, bot ngẫu nhiên. Vài lời giải có thể đang đi qua chỗ lún, cần kiểm lại.

### Related Source Files
`public/engine.js` (`step`, `moveX`)

---

## [P0-002] Mở hai tab: tab cũ xóa mất tiến trình của tab mới

> **Đã sửa** ở nhánh `fix/p0-002-two-tabs`: mỗi lần thắng, tab đọc lại bản đã lưu rồi mới cộng; tab khác lưu hoặc xóa thì tab này tự cập nhật. Không lấy giá trị lớn hơn như gợi ý bên dưới, để "Xóa tiến trình" vẫn xóa được. Ảnh sau khi sửa (hai tab Chrome thật): `evidence/fix-two-tabs.jpg`.
>
> Sửa cùng lúc một lỗi tìm thấy sau audit: khách vào phòng Online đang ở W1-05 khi mới mở tới W1-02, thắng màn đó thì World 2 mở, nhưng tải lại trang là khóa lại. Nay thắng màn cuối thì cả World được ghi là đã mở hết. Test hồi quy: `tests/audit-p0.test.js`.

- Environment: máy chủ local `node server.js`, bản y hệt `main`
- Build/Commit: v0.6.0 · `4ae3e99`
- Browser: Chrome 159
- Device: PC Windows 11 (i5-9400F, RTX 5060 Ti)
- Mode: Một mình, cùng thiết bị, Online
- World/Map: Mọi màn
- Severity: Critical (theo định nghĩa "mất dữ liệu"; tần suất thấp)
- Priority: P1
- Reproducibility: Luôn xảy ra

### Preconditions
Cùng trình duyệt, hai tab game mở từ trước.

### Steps to Reproduce
1. Mở tab A, để đó.
2. Mở tab B, thắng cả năm màn World 1. World 2 mở khóa.
3. Quay lại tab A, thắng T01.
4. Tải lại trang.

### Actual Result
Dữ liệu lưu thành `{"cleared":{},"tutorial":1,"adventure":0,…}`. World 1 mất dấu đã qua và **World 2 khóa lại**. Không có cách lấy lại.

### Expected Result
Tiến trình chỉ tăng, không bao giờ giảm vì tab khác.

### Evidence
`evidence/bug-two-tabs.jpg` (chạy bằng hai tab thật, thắng thật), `evidence/results/proof.json`, test `tests/audit-p0.test.js`.

### Root Cause
`progress` chỉ đọc một lần lúc tải trang. `savePersist()` ghi đè cả đối tượng trong bộ nhớ, và không nghe sự kiện `storage`.

### Suggested Fix
Trước khi ghi, đọc lại dữ liệu đã lưu và lấy giá trị lớn hơn cho từng nhóm. Thêm một listener `storage` để tab nền tự cập nhật. Khoảng 10 dòng, không đụng gameplay. "Xóa tiến trình" vẫn phải xóa được.

### Regression Scope
Nhóm lưu tiến trình, mở khóa World, nút Xóa tiến trình, dữ liệu bản cũ.

### Related Source Files
`public/app.js` (`loadProgress`, `savePersist`, `saveWin`)

---

## [P0-003] Hộp Cài đặt không giữ phím Tab: bàn phím bấm nhầm nút ở phía sau

> **Đã sửa** ở nhánh `fix/p0-003-005-menu`; test hồi quy: `tests/audit-p0.test.js`.

- Environment: máy chủ local `node server.js`, bản y hệt `main`
- Build/Commit: v0.6.0 · `4ae3e99`
- Browser: Chrome 159
- Device: PC Windows 11 (i5-9400F, RTX 5060 Ti)
- Mode: Mọi chế độ, máy có bàn phím
- World/Map: Menu và Tạm dừng
- Severity: Minor
- Priority: P2
- Reproducibility: Luôn xảy ra

### Preconditions
Dùng bàn phím, không dùng chuột.

### Steps to Reproduce
1. Vào một màn, bấm Esc, chọn "Cài đặt · âm lượng".
2. Bấm Tab.
3. Bấm Tab tới "Về Menu" (đang bị che) rồi Enter.

### Actual Result
Tab đầu tiên đã nhảy sang nút "Tiếp tục" của hộp Tạm dừng phía sau; chỉ chạm được đúng một thanh trượt. Enter thoát hẳn ra Menu trong khi Cài đặt vẫn mở. Mở từ Menu thì 14/40 lần Tab rơi ra ngoài.

### Expected Result
Tab đi vòng trong hộp Cài đặt.

### Evidence
`evidence/bug-focus.jpg`, kết quả từng phím ở `evidence/results/focus.txt`.

### Root Cause
Danh sách `MODALS` thiếu `settings`, nên mã giữ focus chọn hộp `pause` ở dưới. Bộ chọn phần tử cũng thiếu `select`.

### Suggested Fix
Thêm `settings` vào `MODALS`, đặt trước `pause`; thêm `select` vào bộ chọn. Hai chỗ sửa trong một dòng mỗi chỗ.

### Regression Scope
Tab trong mọi hộp thoại, Esc trả focus, phím Tab đổi nhân vật khi chơi một mình.

### Related Source Files
`public/app.js` (`MODALS`)

---

## [P0-004] Tệp mã chính tải lỗi: Menu vẫn hiện nhưng mọi nút đều chết, không báo gì

> **Đã sửa** ở nhánh `fix/p0-003-005-menu`; test hồi quy: `tests/audit-p0.test.js`. Khi trang nạp hết mà game chưa khởi động xong thì hiện "Tải chưa xong" kèm nút Tải lại (ảnh: `evidence/fix-load-failed.jpg`). Không dùng `onerror` trong HTML như gợi ý, vì CSP chặn mã viết trong HTML. Áp dụng cho mọi tệp mã mà thiếu nó thì không chơi được, gồm cả `audio.js` và `tutorial.js`. Thiếu `mobile-intro.js` thì game vẫn chơi được nên không báo.

- Environment: máy chủ local `node server.js`, bản y hệt `main`
- Build/Commit: v0.6.0 · `4ae3e99`
- Browser: Chrome 159
- Device: PC Windows 11 (i5-9400F, RTX 5060 Ti)
- Mode: Mọi chế độ
- World/Map: Menu
- Severity: Minor (hiếm, tải lại trang là hết)
- Priority: P2
- Reproducibility: Luôn xảy ra khi `app.js` hoặc `levels.js` tải lỗi

### Preconditions
Mạng rớt đúng lúc tải trang.

### Steps to Reproduce
1. Chặn `app.js` (hoặc `levels.js`).
2. Mở trang.
3. Bấm "Chơi một mình".

### Actual Result
Menu hiện đầy đủ, bấm nút nào cũng im lặng.

### Expected Result
Báo "Tải chưa xong" kèm nút Tải lại.

### Evidence
`evidence/fail-app_js.jpg`, `evidence/results/ui.json`. Các tệp khác lỗi (hình, âm thanh, CSS) thì vẫn chơi được.

### Root Cause
Nút là HTML tĩnh; chức năng gắn sau trong `app.js`. Không có `onerror` cho các thẻ script.

### Suggested Fix
Thêm `onerror` cho script thiết yếu, hiện một dòng báo và nút tải lại.

### Regression Scope
Khởi động, intro di động, CSP.

### Related Source Files
`public/index.html`

---

## [P0-005] Bấm nút Menu quá sớm thì bị bỏ qua

> **Đã sửa** ở nhánh `fix/p0-003-005-menu`; test hồi quy: `tests/audit-p0.test.js`. Nút Menu mờ cho tới khi game sẵn sàng.

- Environment: máy chủ local `node server.js`, bản y hệt `main`
- Build/Commit: v0.6.0 · `4ae3e99`
- Browser: Chrome 159
- Device: PC Windows 11 (i5-9400F, RTX 5060 Ti)
- Mode: Mọi chế độ
- World/Map: Menu
- Severity: Minor
- Priority: P2
- Reproducibility: Luôn xảy ra trong lúc mã chưa tải xong

### Preconditions
Mạng chậm.

### Steps to Reproduce
1. Mở trang bằng 4G yếu.
2. Bấm "Chơi một mình" ngay khi thấy Menu.

### Actual Result
Cú bấm mất, không có phản hồi. Khoảng chờ đo trên bản live: 0,5 giây với cáp, 2,5 giây với 4G yếu (giả lập 1,6 Mbit/s).

### Expected Result
Nút mờ đi cho tới khi sẵn sàng, hoặc nhớ cú bấm.

### Evidence
Đo bằng Chrome trên bản live, một lượt mỗi mức mạng.

### Root Cause
Như P0-004: nút hiện trước khi có chức năng.

### Suggested Fix
Để nút `disabled` trong HTML, `app.js` bật lên khi sẵn sàng.

### Regression Scope
Khởi động, điều hướng bàn phím, link mời.

### Related Source Files
`public/index.html`, `public/app.js`

---

## [P0-006] Mỗi lần tải lại trang phải tải lại toàn bộ mã (khoảng 500 KB)

> **Đã sửa** ở nhánh `fix/p0-006-etag`: máy chủ gửi `ETag` và trả 304 khi tệp chưa đổi. Đo bằng Chrome trên máy (chưa nén): tải lại giảm từ 1238 KB xuống 5 KB. ETag băm từ nội dung lúc trả, không tính một lần lúc khởi động như gợi ý bên dưới, để sửa tệp khi máy chủ đang chạy vẫn nhận bản mới. Test hồi quy: `tests/integration.py`.

- Environment: máy chủ local `node server.js`, bản y hệt `main`
- Build/Commit: v0.6.0 · `4ae3e99`
- Browser: Chrome 159
- Device: PC Windows 11 (i5-9400F, RTX 5060 Ti)
- Mode: Mọi chế độ
- World/Map: Mọi màn hình
- Severity: Minor (tốn dữ liệu, mở lại chậm)
- Priority: P2
- Reproducibility: Luôn xảy ra

### Preconditions
Đã mở game trước đó.

### Steps to Reproduce
1. Mở trang live, đợi tải xong.
2. Tải lại, xem tab Network.

### Actual Result
Lần đầu 510 KB, lần sau vẫn 500 KB. Không có phản hồi 304.

### Expected Result
Lần sau chỉ hỏi lại máy chủ và nhận 304.

### Evidence
Đo bằng Chrome trên bản live.

### Root Cause
`server.js` gửi `Cache-Control: no-cache` nhưng không gửi `ETag` hay `Last-Modified`, nên trình duyệt không có gì để hỏi lại.

### Suggested Fix
Tính `ETag` một lần lúc khởi động cho mỗi tệp và trả 304 khi khớp. Không cần thêm thư viện.

### Regression Scope
Phục vụ tệp tĩnh, âm thanh, cập nhật bản mới.

### Related Source Files
`server.js`

---

## Potential Risks (chưa đủ bằng chứng để gọi là lỗi)

| ID | Rủi ro | Vì sao chưa kết luận |
|---|---|---|
| R-01 | Một lỗi JavaScript trong lúc vẽ sẽ làm game đứng hẳn: `requestAnimationFrame(loop)` là dòng cuối của `loop()`, không có `try/catch` | Không có lượt chạy hợp lệ nào gây lỗi |
| R-02 | Mất sóng khi đang giữ phím: nhân vật đi tiếp khoảng 1,8 giây trên máy chủ (đo 360–430 px), có thể rơi xuống gai | Là ngưỡng thiết kế, không phải sai mã; tác động thật cần người chơi |
| R-03 | Giới hạn 5 phòng mỗi IP: trường học hoặc quán cà phê dùng chung mạng có thể hết lượt; phòng bỏ quên giữ chỗ 30 phút | Chưa đo với người dùng thật |
| R-04 | Render gói miễn phí, một máy, phòng nằm trong RAM: máy chủ ngủ hoặc khởi động lại là mất mọi phòng | Đúng theo cấu hình; chưa quan sát một lần mất phòng |
| R-05 | Token phiên nằm trong địa chỉ SSE nên có thể lọt vào log của proxy | Không kiểm tra được log của Render / Cloudflare |
| R-06 | Bộ gõ tiếng Việt: mã đọc `e.code` nên phần lớn an toàn, nhưng sự kiện có `code` rỗng sẽ bị bỏ qua | Chỉ giả lập, chưa thử UniKey thật |
| R-07 | Một lần khách vẫn thấy "đã nối" 1,5 giây sau khi chủ đóng tab | 0/18 lần lặp lại |
| R-08 | Sức chứa máy chủ: một phòng ở màn nặng (W4-05) tốn khoảng 184 µs mỗi tick, tức 2% một lõi i5 lúc máy đang bận. Trần 100 phòng cùng chơi màn nặng sẽ vượt một lõi, và gói miễn phí yếu hơn nhiều | Chỉ đo chi phí từng phòng ở local. Không thử tải theo yêu cầu đề bài |
| R-10 | Sổ hành trình `twoPawsJourney`: `worldData()` đọc thẳng `r.items.bear`, nên một mục sai cấu trúc có thể làm lỗi bảng tổng kết World | Đọc mã, chưa tái hiện; chỉ xảy ra khi dữ liệu bị hỏng |
| R-09 | Online trên điện thoại yếu: W2-01 còn 52 FPS khi CPU chậm 4 lần, 41 FPS khi chậm 6 lần (RTT 100 ms). Chơi một máy ở mức chậm 6 lần: 7/9 màn nặng dưới 55 FPS, thấp nhất W4-05 44 FPS | Đo giả lập, lúc máy còn chạy test khác; cần MD-10 |
