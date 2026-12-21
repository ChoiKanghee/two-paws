# Kuma & Tora · Mobile Landscape Experience

Nhánh `feature/mobile-landscape-experience`, tách từ `main` @ `66b4630` (đã gồm PR #61 branding). Version giữ 0.6.0.

Mockup tham chiếu: `Kuma-Tora-Landscape.html` (bản cuối trong `Kuma-Tora-Landscape-Final.zip`, trùng từng byte với file HTML gửi kèm). Production không nhúng mockup, không dùng iframe, không chép JS của mockup.

## 1. Phương án kỹ thuật

### Trạng thái (`public/orientation.js`)

| Trạng thái | Khi nào | Làm gì |
|---|---|---|
| `desktop` | không phải cảm ứng thô (`pointer: coarse`) và UA không phải điện thoại / máy tính bảng | thoát ngay: không listener, không hẹn giờ, không dựng DOM, không tải hình |
| `portrait-intro` | điện thoại mở dọc (hoặc đang ở Menu / Sảnh mà quay về dọc) | hiện hướng dẫn xoay, đếm 3 giây |
| `native-landscape` | viewport rộng hơn cao | không xoay gì, dùng nguyên viewport |
| `rotated-landscape` | hết 3 giây / bấm Chơi ngay mà máy vẫn dọc, hoặc đang chơi mà quay về dọc | xoay `<body>` 90° bằng CSS |

Chuyển trạng thái là một hàm thuần `nextState(state, ev, portrait, inGame)` (test được không cần DOM):

- Xoay thật giữa hướng dẫn → `native-landscape` ngay, hủy đếm ngược.
- Đang chơi (màn `#screen-game` đang mở, gồm cả Pause, Lửa trại, Kết quả) mà quay về dọc → `rotated-landscape` ngay, không che bằng hướng dẫn.
- Ở Menu / Sảnh / Hướng dẫn mà quay về dọc → hiện lại hướng dẫn (như mockup).
- Link mời / khôi phục phiên vào thẳng màn chơi trong lúc hướng dẫn đang chạy → bỏ qua phần còn lại (nhịp 120 ms kiểm `#screen-game`), không trì hoãn phiên.

### CSS landscape

- Chỉ một phần tử xoay: `<body>` (`html.kt-rot body{position:fixed;width:<cao>;height:<rộng>;transform:translateX(<rộng>) rotate(90deg)}`, gốc trên trái). Xoay theo chiều kim đồng hồ, khớp mũi tên hướng dẫn (máy quay ngược chiều kim đồng hồ → nội dung phải quay thuận để đứng thẳng). Mọi `.screen`/`.overlay` `position:fixed` tự bám theo body đã xoay. Không xoay từng component, không tạo thêm game.
- **CSS transform không đổi kết quả `@media` và `vw`/`vh`.** Thay vì nhân đôi từng breakpoint, khi vào `rotated-landscape` orientation.js duyệt CSSOM của `style.css` và `art-v5.css`:
  - mỗi `@media` được tính lại theo kích thước **logic** (rộng = chiều cao máy, cao = chiều rộng máy) và đặt `mediaText` thành `all` / `not all`; tính năng không phụ thuộc hướng (`prefers-reduced-motion`…) vẫn hỏi trình duyệt;
  - mọi giá trị `vw` ↔ `vh` (kể cả `dvh`/`svw`…) đổi chỗ.
  - Khi rời CSS landscape, trả lại nguyên văn (đã kiểm: sau 10 vòng xoay, toàn bộ `cssText` trùng từng ký tự với lúc tải).
  - `orientation.css` (đánh dấu `data-kt`) không bị đụng; file này chỉ dùng class, không dùng `@media` theo hướng hay `vw`/`vh`.
- Container query (`cqw`) đã đúng sẵn vì đo theo kích thước layout thật.
- Safe area: `--st/--sr/--sb/--sl` được ánh xạ lại khi xoay (mép trên logic = mép phải máy…).
- JS: `portraitZoom()` (phóng khung khi cầm dọc) không bật khi đang CSS landscape.
- Canvas: `setRes()` dùng `clientWidth` (kích thước layout, không đổi bởi transform) × DPR, có trần như cũ → không tăng độ phân giải. Kiểm: 390×844 CSS landscape và 844×390 ngang thật cho cùng khung 569×279.

### Hướng dẫn xoay

- Markup trong `<template id="rotTpl">` (`index.html`): SVG điện thoại, mũi tên, panorama lấy nguyên từ mockup; chỉ đổi id sang tiền tố `rot`, ảnh base64 thay bằng file. Desktop không bao giờ clone template nên không tải hình.
- CSS (`orientation.css`): tỉ lệ `cqw/cqh`, keyframes `0%,16% → 53%,100%`, easing `cubic-bezier(.46,0,.22,1)`, thanh tiến độ tuyến tính 3 s, 24 đom đóm — giữ nguyên mockup.
- Asset: `brand/kuma-tora.webp` (logo có sẵn), mới `brand/kuma-tora-duo.png` (Kuma cõng Tora trong màn hình điện thoại, 224×224) và `brand/rotate-bg.png` (nền V5 1920×940) — tách nguyên từ data URI của mockup, không chỉnh sửa. Nền chỉ tải khi hướng dẫn hiện.
- Nút: "Chơi toàn màn hình" nếu trình duyệt có `requestFullscreen`, ngược lại "Chơi ngay" (iPhone Safari).
- Giảm chuyển động: Cài đặt › Chuyển động = Giảm, hoặc Theo máy + hệ điều hành giảm chuyển động → hình tĩnh ở tư thế nằm ngang, không đom đóm, chữ vẫn đếm 3 giây.
- Khi hướng dẫn hiện, các phần tử còn lại của trang được `inert` (không nhận focus/chạm), bỏ khi ẩn.

### Fullscreen / Screen Orientation API

Chỉ khi người chơi bấm nút: `requestFullscreen()` (hoặc `webkitRequestFullscreen`), được thì thử `screen.orientation.lock('landscape')`. Mọi lỗi được bắt trong cùng hàm async → không có unhandled rejection; thất bại thì CSS landscape vẫn chạy. Không gọi lại tự động. Khóa thành công → viewport thành ngang → tự sang `native-landscape`.

### Bàn phím ảo, thanh địa chỉ

- Hướng máy chỉ được tính lại khi chiều rộng viewport đổi, hoặc khi không có ô nhập đang focus. Bàn phím / thanh địa chỉ chỉ đổi chiều cao → không bị coi là xoay máy, không đếm lại hướng dẫn.
- Trong CSS landscape, khi có ô nhập đang focus, chiều rộng logic = `min(innerHeight, visualViewport.height)` để ô mã phòng và nút Tham gia nằm trong phần còn thấy (iOS không thu `innerHeight` khi mở bàn phím).

### Tab nền

Ẩn tab → xóa hẹn giờ đếm ngược. Hiện lại → kiểm hướng thật trước; nếu vẫn dọc ở hướng dẫn thì đếm lại 3 giây từ đầu. Hẹn giờ luôn được xóa trước khi đặt mới → không bao giờ có hai bộ đếm.

## 2. Tọa độ cảm ứng

- **Nút cảm ứng mặc định (V1)**: mỗi nút tự nhận `pointerdown` của chính nó; trình duyệt hit-test đúng phần tử đã xoay → không cần đổi, và không áp chuyển đổi lần hai. Đã kiểm `elementFromPoint` tại tâm màn hình của 7 nút trong màn chơi: đúng cả 7.
- **Chỗ đọc tọa độ thô** dùng hàm chung của orientation.js:
  - `ktPoint(e)` → `{x, y}` theo trục logic của game (CSS landscape: `x = clientY`, `y = rộngMáy − clientX`);
  - `ktRect(el)` → khung phần tử theo trục logic.
  - Áp vào: D-pad rê ngang V2 (`?controlsLab=1`: chọn trái / phải, kiểm ngón có nằm trong cặp ← → không), `paintStageBg()` (lấp viền khung chơi), `fitHint()` (chiều cao ô gợi ý). `slideDirection()` không đổi, chỉ nhận x logic.
  - Không xoay → hai hàm trả nguyên giá trị trình duyệt (desktop, ngang thật).
- **Đổi hướng** (mọi lần chuyển trạng thái) gọi `releaseAll()` của app.js: thả phím, ngón V1/V2, nút sáng; Online gửi frame thả phím. Không có nhảy / kỹ năng ma vì `releaseAll` không phát sự kiện nhảy.

## 3. File thay đổi

| File | Thay đổi |
|---|---|
| `public/orientation.js` (mới) | state machine, CSS landscape + viết lại CSSOM, hướng dẫn, fullscreen, `ktPoint` / `ktRect` |
| `public/orientation.css` (mới) | CSS landscape (body xoay, safe area), CSS hướng dẫn theo mockup |
| `public/brand/kuma-tora-duo.png`, `public/brand/rotate-bg.png` (mới) | asset tách từ mockup |
| `public/index.html` | `<link orientation.css data-kt>`, `<template id="rotTpl">`, `<script orientation.js>` trước các script khác |
| `public/app.js` | 4 chỗ: V2 rê ngang, `paintStageBg`, `fitHint` dùng `ktPoint`/`ktRect`; `portraitZoom` tắt khi `kt-rot` |
| `server.js` | `FILES` thêm 4 đường dẫn (2 file mã, 2 ảnh); `TYPES`, CSP giữ nguyên |
| `tests/orientation.test.js` (mới) | 19 test |
| `tests/controls-slide.test.js` | cấp `ktPoint/ktRect` thật, thêm ca CSS landscape |
| `package.json` | thêm `tests/orientation.test.js` vào `npm test` |

Không đổi: `engine.js`, `levels.js`, `game.js`, `netsync.js`, `game-core.js`, physics, hitbox, level, Graphics V5, Pure Mochi, logo / icon, protocol, auth, storage key, version, viewport meta (không chặn zoom).

## 4. Kết quả OR-01 → OR-30

Ký hiệu: **U** = unit test (Node, DOM giả, đồng hồ giả) · **S** = mô phỏng trình duyệt (Chromium nhúng trong Claude desktop, localhost) · **M** = mô phỏng viewport di động của trình duyệt đó (UA Android + 5 điểm chạm, chỉ có khi rộng < 768 px) · **D** = thiết bị thật · **N** = mạng di động thật.
Chưa có D và N cho bất kỳ case nào.

| Case | Kết quả | Đã chạy | Ghi chú |
|---|---|---|---|
| OR-01 Dọc → hướng dẫn 3 giây | PASS | U, M | 390×844: ảnh 0 s, giữa xoay, nằm ngang, sau 3 s |
| OR-02 Xoay thật trước 3 giây | PASS | U, M | nhật ký: hướng dẫn → ngang thật sau 40 ms; 3,5 s sau không có chuyển trạng thái thừa |
| OR-03 Không xoay → CSS landscape | PASS | U, M | 320×568, 360×640, 360×740, 375×812, 390×844, 430×932: body phủ khít, không cuộn, logo và hộp menu trong màn |
| OR-04 Mở khi đã ngang | PASS | U, M | 568×320, 640×360, 667×375, 740×360: vào thẳng, không dựng hướng dẫn |
| OR-05 Bấm Chơi ngay trước countdown | PASS | U, M | click thật → CSS landscape ngay, không mở nhầm gì phía sau |
| OR-06 Fullscreen được hỗ trợ | NOT TESTED (thật) | U (giả lập) | trình duyệt nhúng từ chối fullscreen; cần máy Android |
| OR-07 Fullscreen bị từ chối | PASS | U, M | không có unhandled rejection, giữ CSS landscape |
| OR-08 Khóa hướng thất bại | PASS (U) | U | thiết bị: REQUIRES REAL DEVICE |
| OR-09 CSS → ngang thật | PASS | U, M | đang chơi: bỏ xoay, cùng màn, Gấu giữ nguyên vị trí, không tải lại |
| OR-10 Ngang thật → dọc khi chơi | PASS | U, M | xoay CSS ngay, không hướng dẫn, canvas cùng kích thước |
| OR-11 Xoay liên tục 10 lần | PASS | U (20 vòng), M (10 vòng) | CSS trả về trùng từng ký tự, không kẹt phím, không thêm listener, 0 hẹn giờ |
| OR-12 Xoay khi giữ phím di chuyển | PASS | M | phím, ngón V2, nút sáng đều được thả; nhân vật không trôi |
| OR-13 Xoay khi multi-touch | PASS (mô phỏng) | M | pointer event tổng hợp 3 ngón (Gấu rê, Hổ chạy + nhảy); cảm ứng thật: REQUIRES REAL DEVICE |
| OR-14 Nền giữa countdown | PASS (U) | U | dừng đếm, quay lại đếm từ đầu theo hướng thật; trình duyệt: NOT TESTED |
| OR-15 Nền 60 s khi chơi | NOT TESTED | — | orientation.js không đụng đường này; cần thiết bị |
| OR-16 Online 2 tab, một bên xoay | PASS | M + S | 6 lần xoay: 1 kết nối SSE suốt phiên, 0 create/join/leave/resume, cả hai vẫn trong màn |
| OR-17 Mất mạng + xoay | NOT TESTED | — | REQUIRES REAL DEVICE / mạng thật |
| OR-18 Tải lại khi trong phòng | PASS | M + S | khôi phục vào màn chơi sau 0,7 s, hướng dẫn tự bỏ qua, bên kia không bị đẩy |
| OR-19 Link mời ở dọc | PASS | U, M + S | mã điền sẵn dưới hướng dẫn, sau 3 s bấm Tham gia vào phòng được |
| OR-20 Nhập mã với bàn phím ảo | PASS (mô phỏng) | U, M | thu chiều cao 844 → 420: ô mã + Tham gia nằm trong phần còn thấy; 844 → 300 không đổi trạng thái nhưng thẻ phải cuộn; bàn phím thật: REQUIRES REAL DEVICE |
| OR-21 Solo sau CSS rotate | PASS | M | hit-test 7 nút; → / ← làm Gấu đi phải / trái đúng hướng |
| OR-22 Local Co-op hai bộ điều khiển | PASS | M | hai pad đúng phía, chạy đồng thời |
| OR-23 Chơi lại, checkpoint, chuyển màn | PARTIAL | M | chuyển màn từ lửa trại PASS (click thật); Chơi lại / checkpoint NOT TESTED |
| OR-24 Campfire, World Complete | PARTIAL | M | Campfire PASS; World Complete NOT TESTED |
| OR-25 Giảm chuyển động | PASS | U, M | Cài đặt › Chuyển động = Giảm: 0 animation, hình tĩnh, vẫn 3 s; tùy chọn hệ điều hành: NOT TESTED |
| OR-26 Desktop không ảnh hưởng | PASS | U, S | so layout + style tính toán từng phần tử với `origin/main` ở 1366×768, 1440×900, 1920×1080, 1024×768, 768×1024 (Menu và màn chơi): trùng |
| OR-27 Thanh địa chỉ đổi chiều cao | PASS (U) | U | không đếm lại, không vòng lặp; trình duyệt thật: NOT TESTED |
| OR-28 Notch / safe area | NOT TESTED | — | chỉ review ánh xạ biến; REQUIRES REAL DEVICE |
| OR-29 Dọc, tắt Auto Rotate | NOT TESTED (thật) | M (tương đương) | thiết kế: máy không đổi viewport → CSS landscape; REQUIRES REAL DEVICE |
| OR-30 Chạy 10 phút, xoay nhiều lần | NOT TESTED | — | chỉ có xoay nhanh (OR-11) |

## 5. Regression

`npm test` toàn bộ: **PASS**. Chi tiết ở mục 9.

Test mới (`tests/orientation.test.js`, 19 test): state machine, ánh xạ tọa độ, đổi `vw`/`vh`, tính `@media` theo kích thước logic, desktop không đổi, đúng 3 s, xoay giữa hướng dẫn, Chơi ngay + fullscreen bị từ chối (không unhandled rejection), CSS trả nguyên văn, chơi → dọc, Menu → dọc, link mời / khôi phục phiên, thanh địa chỉ, bàn phím, tab nền, xoay 20 vòng, giảm chuyển động.
`tests/controls-slide.test.js`: thêm ca rê ngang khi CSS landscape; đã kiểm ngược — bỏ `ktPoint` (dùng lại `clientX`) thì ca này fail.

## 6. Evidence (`docs/evidence/mobile-landscape/`)

Tất cả là **M** (viewport di động mô phỏng) hoặc **S**, localhost. Không có token, rid, mật khẩu; mã phòng trong ảnh là phòng thử đã hết hạn.

| File | Nội dung |
|---|---|
| `01-intro-0s-390x844.jpg` | hướng dẫn tại 0 s |
| `02-intro-dang-xoay-390x844.jpg` | điện thoại đang xoay |
| `03-intro-nam-ngang-390x844.jpg` | điện thoại nằm ngang |
| `04-sau-3s-menu-css-landscape-390x844.jpg` | sau 3 s: Menu CSS landscape |
| `05-menu-native-landscape-844x390.jpg` | Menu ngang thật |
| `06-gameplay-solo-css-landscape-390x844.jpg` | gameplay CSS landscape |
| `07-gameplay-solo-native-landscape-844x390.jpg` | gameplay ngang thật (cùng phiên, sau khi xoay) |
| `08-online-lobby-css-landscape-390x844.jpg` | Sảnh Online |
| `09-local-coop-css-landscape-390x844.jpg` | Local Co-op (`?controlsLab=1`, V2 rê ngang) |
| `10-ban-phim-mo-phong-390x420.jpg`, `10b-ban-phim-cuc-doan-390x300.jpg` | bàn phím mô phỏng bằng thu chiều cao viewport |
| `11-desktop-regression-1366x768.jpg` | desktop |
| `12-online-gameplay-css-landscape-390x844.jpg` | Online đang chơi, CSS landscape |
| `13-campfire-css-landscape-390x844.jpg` | Lửa trại |
| `14-pause-css-landscape-390x844.jpg` | Tạm dừng |
| `15-reduced-motion-390x844.jpg` | Chuyển động = Giảm: hình tĩnh ở tư thế ngang, không đom đóm |

Video: không quay được trong môi trường này (01 → 04 là các khung của cùng một lần chạy).

## 7. Giới hạn đã biết

- **iOS Safari (iPhone)**: không có Fullscreen API cho trang → nút ghi "Chơi ngay", luôn dùng CSS landscape khi tắt xoay. `screen.orientation.lock` không có. Khi CSS landscape, bàn phím hệ điều hành vẫn hiện theo chiều dọc của máy (nằm dọc theo cạnh trái màn hình logic); Safari có thể cuộn visual viewport khi focus ô nhập — chưa kiểm.
- **Android Chrome / Samsung Internet**: fullscreen + khóa ngang chỉ khi người chơi bấm nút; khi thoát fullscreen, khóa bị bỏ và máy về hướng theo cảm biến / Auto Rotate.
- **Zalo / Messenger in-app**: thường không cho fullscreen; dự kiến dùng CSS landscape. Chưa kiểm.
- Bàn phím chiếm hơn ~65 % chiều dọc (ví dụ 844 → 300) thì thẻ Sảnh phải cuộn để thấy nút Tham gia.
- Cuộn bằng ngón tay trong màn đã xoay (Chọn màn, Hướng dẫn) dựa vào trình duyệt quy đổi cử chỉ theo transform — chưa kiểm trên máy thật.
- Media query dạng range (`(width <= 700px)`) chưa được hiểu khi xoay (CSS hiện tại không dùng; có ghi chú `shortcut:` trong mã).
- Nền hướng dẫn `rotate-bg.png` 336 KB giữ nguyên asset đã duyệt; chỉ tải khi điện thoại mở dọc.
- Cài đặt "Phóng to khung chơi khi cầm điện thoại dọc" gần như không còn tác dụng trên điện thoại (màn chơi không còn ở dọc); giữ nguyên, chưa gỡ.
- Máy tính bảng cảm ứng (iPad, tablet Android) được coi là di động: dọc thì có hướng dẫn và xoay CSS. Chưa kiểm trên máy thật.

## 8. Cần kiểm trên máy thật

1. iPhone Safari, tắt khóa xoay và bật khóa xoay: OR-01, 03, 09, 10, 20 (bàn phím thật), 28 (notch), 29.
2. Android Chrome + Samsung Internet: OR-06 (fullscreen + khóa ngang thật), 08, 29 (tắt Auto Rotate), 13 (multi-touch thật khi xoay), 20.
3. Zalo / Messenger in-app: OR-01, 03, 05.
4. Hai máy thật, mạng di động thật: OR-16, 17, 18.
5. Cuộn danh sách Chọn màn và Hướng dẫn khi CSS landscape.
6. OR-15 (nền 60 s), OR-30 (10 phút), OR-23 / OR-24 (Chơi lại, checkpoint, World Complete).

## 9. Kết quả `npm test`

Chạy ngày 2026-12-21 trên Windows 11, Node v26.14.0, Python 3.12.10, với mã của nhánh này (chưa commit, cùng nội dung với commit).

| Phần | Kết quả |
|---|---|
| `node --test` (42 file, gồm `orientation.test.js` và `controls-slide.test.js`) | **1598 / 1598 pass**, 0 fail (~27 phút, phần lớn là `replay.test.js`) |
| `python tests/integration.py` (máy chủ thật, HTTP) | **38 / 38 PASS**: whitelist file, CSP không `unsafe-inline`, trang không chặn zoom, asset thương hiệu, Online create / join / sync / disconnect / rejoin, rate limit |
| Mã thoát | 0 |

## 10. GO / NO-GO

- **GO để review và kiểm trên máy thật** (merge vào `main` sau khi qua mục 8).
- **NO-GO deploy production** cho tới khi chạy ít nhất: iPhone Safari (OR-01, 03, 10, 20, 28) và Android Chrome (OR-06, 08, 13, 29) trên máy thật. Mô phỏng Chromium không kiểm được bàn phím thật, fullscreen / khóa hướng thật, notch, cử chỉ cuộn trong giao diện đã xoay.
- Desktop: không đổi (OR-26 so layout với `main`).
