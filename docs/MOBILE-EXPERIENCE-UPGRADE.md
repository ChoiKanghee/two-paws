# Kuma & Tora: Nâng cấp trải nghiệm di động

Nhánh `feature/mobile-experience-upgrade`, tách từ `main` (`801cf76`). Chưa merge, chưa deploy.

## Commit

| Commit | Nội dung |
|---|---|
| `37e2976` | Phase 1: mã phòng 6 chữ số, bàn phím số riêng |
| `bb24f72` | Phase 2: màn khởi động, toàn màn hình |
| `f0816b4` | Phase 3: joystick, cài đặt Điều khiển (kèm công cụ `tools/mobile-e2e.js`) |
| commit cuối | Tài liệu, ảnh bằng chứng |

## Tóm tắt từng phase

### Phase 1: Vào phòng

- Máy chủ tạo mã 6 chữ số ngẫu nhiên (`crypto.randomInt`), luôn là chuỗi nên giữ số 0 ở đầu. Trùng phòng đang mở thì rút lại, tối đa 50 lần, rồi trả lỗi 503.
- Mã sai dạng trả 400, mã không tồn tại trả 404. Mã phòng không thay token phiên: mọi lệnh trong phòng vẫn cần token như trước.
- Trên di động, chạm ô mã mở bàn phím số của game: 6 ô, 0–9, xóa, dán, Tham gia, Quay lại. Bàn phím hệ thống không mở. Không tự vào phòng khi đủ 6 số; đang gửi thì khóa nút; lỗi thì giữ nguyên mã.
- Dán chỉ nhận đúng 6 chữ số (bỏ khoảng trắng hai đầu). Trình duyệt từ chối clipboard thì có thông báo để nhập tay.
- Link mời, sao chép và chia sẻ dùng lại như cũ. Máy tính vẫn gõ bằng bàn phím thật.

### Phase 2: Khởi động và toàn màn hình

- Màn "Chạm để bắt đầu" hiện một lần mỗi lần tải trang trên di động, không có nút Bỏ qua. Cú chạm bật âm thanh, xin toàn màn hình và xin khóa ngang.
- Máy không hỗ trợ (iPhone) hoặc từ chối: vào game bình thường, không báo lỗi.
- Hướng dẫn xoay 3 giây giữ như bản đã duyệt và chỉ hiện sau màn khởi động.
- Thoát toàn màn hình thì hiện gợi ý "Trở lại toàn màn hình", đóng được. Đã đóng thì không hiện lại cho tới lần tải trang sau.

### Phase 3: Điều khiển

- Joystick nổi bên trái (mặc định trên di động), nút nhảy lớn và nút kỹ năng bên phải. Joystick chỉ có trái, đứng yên, phải; kéo dọc không gây nhảy hay dùng kỹ năng.
- Thông số nằm trong `STICK` (`public/app.js`): bắt đầu ở 10 px, nhả ở 6 px, núm chạy 34 px, kéo quá 60 px thì tâm trôi theo ngón.
- Cài đặt › Điều khiển (chỉ có trên di động): Joystick / Nút bấm. Đổi có hiệu lực ngay trong màn, lưu trong `localStorage` khóa `twopaws.controls.v1`.
- **Chơi cùng thiết bị vẫn dùng nút Classic**: tám nút của hai người đã kín bề ngang, không đủ chỗ cho hai joystick. Phần cài đặt có ghi rõ.

## Quyết định kỹ thuật

- **Joystick đi chung đường phím với nút cũ** (`down()` / `up()`), nên engine, dự đoán, khung input và giao thức trong trận không đổi.
- **Giới hạn đoán mã:** không gian mã nhỏ hơn mã chữ cũ khoảng 1.000 lần. Mỗi IP được đoán sai 20 lần/phút, đếm chung giữa `join` và các lệnh có phiên sai. Quá mức thì `join` trả 429 cả khi mã đúng. Phiên hợp lệ không bị chặn.
- **Tương thích phiên cũ:** phòng nằm trong RAM nên deploy nào cũng xóa phòng. Phiên hoặc link mã chữ cũ nhận thông báo "đã đóng hoặc hết hạn". Tab mở từ trước khi deploy cần tải lại.
- **Mất khóa ngang khi thoát toàn màn hình:** giao diện tự xoay bằng CSS ngay, không lặp lại phần hướng dẫn.
- Không thêm thư viện, không thêm tệp công khai, không đổi engine, màn chơi, hình ảnh, điểm hay checkpoint.

## Tệp thay đổi

- Máy chủ: `server.js`
- Giao diện: `public/app.js`, `public/index.html`, `public/style.css`, `public/orientation.js`, `public/orientation.css`
- Test mới: `tests/room-code.test.js`, `tests/joystick.test.js`
- Test cập nhật: `tests/orientation.test.js`, `tests/pending-entry.test.js`, `tests/session-recovery.test.js`, `tests/controls-slide.test.js`, `tests/integration.py`, `package.json`
- Công cụ: `tools/mobile-e2e.js`
- Tài liệu: tệp này, `README.md`, `CHANGELOG.md`, `docs/evidence/mobile-experience/`

## Kết quả kiểm tra

Windows 11, Node 26.14, ngày 26/12/2026.

### Test tự động

Chạy trên mã của `f0816b4`, đủ mọi tệp trong `npm test`, chia thành 13 phần (tối đa 5 phần cùng lúc) thay vì một lệnh `npm test`.

| Phần | Đạt | Lỗi |
|---|---|---|
| Online, phòng, mạng, khôi phục phiên | 194 | 0 |
| `tests/replay.test.js` (11 phần, không trùng nhau) | 655 | 0 |
| Các tệp còn lại (engine, màn chơi, joystick, xoay màn hình…) | 877 | 0 |
| **Tổng test Node** | **1.726** | **0** |
| `tests/integration.py` (máy chủ thật, hai client) | 38 | 0 |

Không có test nào bị bỏ qua. Test mới trong đợt này: 7 cho mã phòng, 18 cho joystick, 7 cho màn khởi động và toàn màn hình.

### Giả lập trên trình duyệt (không phải điện thoại thật)

`tools/mobile-e2e.js`, Chrome giả lập di động: **10/10 kịch bản PASS**.

- Màn khởi động, thoát và trở lại toàn màn hình, máy không có API toàn màn hình.
- Bàn phím số: nhập, xóa, dán, mã sai, không mở bàn phím hệ thống, nằm trọn màn hình ở mọi cỡ.
- Đa chạm qua sự kiện chạm của trình duyệt, ở màn ngang và màn xoay bằng CSS. Không kẹt phím khi tạm dừng, đổi nhân vật, mất focus, về menu, xoay máy.
- Đổi kiểu điều khiển trong màn và sau khi tải lại.
- Bố cục ở 12 cỡ trong yêu cầu, thêm 667×320, 568×320, 1024×768.
- Online hai người (một Joystick, một Classic), mất mạng rồi nối lại, tải lại trang.
- Máy tính 1366×768: không có màn khởi động, joystick hay bàn phím số.

### Thiết bị thật: Not Tested

Chưa chạy trên Android hay iPhone nào. Giả lập không chứng minh được: tai thỏ, thanh địa chỉ thật, Safari/WebKit, hộp xin quyền clipboard, độ trễ và cảm giác chạm.

## Ảnh bằng chứng

Trong `docs/evidence/mobile-experience/`, đều chụp từ giả lập.

| Ảnh | Nội dung |
|---|---|
| 01–04 | Màn khởi động, hướng dẫn xoay, menu |
| 05 | Gợi ý trở lại toàn màn hình |
| 06–07 | Trường hợp iPhone không có API toàn màn hình |
| 08–10 | Bàn phím số, mã sai, màn xoay bằng CSS |
| 11–12 | Joystick trong màn |
| 13–14 | Cài đặt Điều khiển, nút Classic |
| 15 | Chơi cùng thiết bị giữ Classic |
| 16 | Màn hình nhỏ: 360×800, 667×320, 667×375 |
| 17–18 | Mời vào phòng: chủ phòng, khách |
| 19–20 | Online với Joystick và Classic |
| 21 | Máy tính |

## Vấn đề đã biết

- iPhone: Safari không cho trang web mở toàn màn hình, nên thanh địa chỉ có thể còn hiện.
- Tải lại trang thì màn khởi động hiện lại, vì trình duyệt đã bỏ quyền âm thanh và toàn màn hình.
- Nhiều người chung một IP dùng chung hạn mức 20 lần đoán sai/phút.
- Phòng tự hết hạn sau 30 phút như cũ; cơ chế này không đổi và không được kiểm tra riêng trong đợt này.

## Chạy tại máy

```powershell
git checkout feature/mobile-experience-upgrade
```
```powershell
npm start
```

Mở `http://localhost:3000`. Điện thoại cùng Wi-Fi mở `http://<IPv4 của máy tính>:3000`. Qua `http://` trong mạng LAN, trình duyệt chặn đọc clipboard, nên nút Dán chỉ kiểm tra được qua HTTPS.

Chạy test: `npm test`. Giả lập cần `playwright-core` và Chrome cài sẵn: `node tools/mobile-e2e.js docs/evidence/mobile-experience`.

## Danh sách kiểm tra trên máy thật

Ghi máy, phiên bản hệ điều hành, trình duyệt, Pass / Fail cho từng mục. Cần ít nhất một Android (Chrome) và một iPhone (Safari).

1. Mở game khi cầm dọc và khi cầm ngang: màn khởi động đúng, chạm một lần là vào.
2. Android: vào toàn màn hình, khóa ngang, có tiếng. iPhone: vào game không lỗi, có tiếng.
3. Vuốt thoát toàn màn hình khi đang chơi: có gợi ý, bấm nút thì trở lại; đóng thì không hiện lại.
4. Ô mã phòng: bàn phím hệ thống không bật lên, kể cả khi cầm dọc.
5. Dán mã từ tin nhắn; từ chối quyền clipboard; dán chữ không phải mã.
6. Mã bắt đầu bằng 0; mã sai; phòng đầy; bấm Tham gia liên tục.
7. Mở link mời từ Messenger hoặc Zalo.
8. Joystick: chạy trái, phải, đổi hướng nhanh, kéo ra khỏi vùng, kéo lên và xuống.
9. Giữ hướng rồi nhảy liên tục, dùng Slam, nhảy kép và Dash bằng ngón kia.
10. Đang giữ joystick thì có cuộc gọi, kéo thanh thông báo, chuyển ứng dụng, xoay máy: nhân vật không tự chạy.
11. Đổi Joystick / Nút bấm giữa màn; tải lại trang vẫn giữ lựa chọn.
12. Chơi cùng thiết bị: đủ tám nút, hai người bấm cùng lúc.
13. Online hai điện thoại: chơi hết một màn, tắt Wi-Fi 10 giây rồi bật lại.
14. Máy có tai thỏ hoặc thanh điều hướng cử chỉ: không nút nào bị che, kéo joystick không kích hoạt cử chỉ quay lại.

## Prompt cho người review độc lập

```text
Bạn là người review độc lập nhánh feature/mobile-experience-upgrade của Kuma & Tora (so với main). Đừng tin báo cáo; hãy tự kiểm chứng.
Đọc docs/MOBILE-EXPERIENCE-UPGRADE.md, rồi đọc git diff main...HEAD.
Kiểm tra:
1. server.js: mã 6 chữ số, giữ số 0, giới hạn thử lại, giới hạn đoán sai; mã phòng không thay được token; phiên hợp lệ không bị chặn oan.
2. public/app.js: joystick đa chạm, kẹt phím khi blur / pause / đổi nhân vật / xoay / mất mạng; bàn phím số không gửi trùng.
3. public/orientation.js: toàn màn hình và âm thanh gọi trong cú chạm; trường hợp không hỗ trợ; bốn trạng thái xoay cũ còn đúng.
4. Phạm vi: engine.js, levels.js, vật lý, điểm, checkpoint, giao thức trong trận, điều khiển máy tính không đổi.
5. Chạy npm test và tools/mobile-e2e.js. Tách rõ test tự động, giả lập và thiết bị thật.
Báo lỗi theo mức nghiêm trọng, kèm tệp:dòng và cách tái hiện. Không sửa mã, không merge, không deploy.
```
