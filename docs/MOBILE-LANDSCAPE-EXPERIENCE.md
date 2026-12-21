# Kuma & Tora · Mobile Landscape Experience

Nhánh `feature/mobile-landscape-experience`, tách từ `main` @ `66b4630` (đã gồm PR #61 branding), đã merge qua PR #62. Version giữ 0.6.0.
Đợt ổn định sau review độc lập: nhánh `fix/mobile-landscape-stabilization` (từ `main` @ `4220a81`) — xem **mục 11**; các mục 1–10 đã được cập nhật theo mã mới.

Mockup tham chiếu: `Kuma-Tora-Landscape.html` (bản cuối trong `Kuma-Tora-Landscape-Final.zip`, trùng từng byte với file HTML gửi kèm). Production không nhúng mockup, không dùng iframe, không chép JS của mockup.

## 1. Phương án kỹ thuật

### Trạng thái (`public/orientation.js`)

| Trạng thái | Khi nào | Làm gì |
|---|---|---|
| `desktop` | UA không phải điện thoại / máy tính bảng (Android, iPhone, iPad, iPod, Mobile), không phải iPadOS (UA Mac + `maxTouchPoints > 1`), và không phải `pointer: coarse` ngoài Windows / ChromeOS (màn cảm ứng Windows, laptop lai giữ desktop) | thoát ngay: không listener, không hẹn giờ, không dựng DOM, không tải hình |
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
  - mọi giá trị `vw` ↔ `vh` (kể cả `dvh`/`svw`/`lvh`…) đổi chỗ; bỏ qua chuỗi `"…"`/`'…'` và `url(…)`.
  - Khi rời CSS landscape: `@media` nhận lại `mediaText` gốc; rule có `vw`/`vh` được đổi ngược trên nội dung hiện tại (phép đổi là nghịch đảo của chính nó) nên giữ mọi declaration, `!important` và không ghi đè thay đổi khác. `--kt-pw/lw/lh/ox/oy` được xóa. Đã kiểm trên CSSOM thật (Chromium): sau 20 vòng xoay `style.css` (334 rule) và `art-v5.css` (47 rule) trùng từng ký tự với bản parse sạch.
  - Duyệt đệ quy mọi rule nhóm (`@supports`, `@layer`, `@container`, `@media` lồng nhau, CSS nesting). `@container` không cần đổi (đo kích thước layout, không bị transform ảnh hưởng). `@import` không được theo vào (CSS game không dùng).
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

- Hướng máy = so chiều rộng với **chiều cao lớn nhất đã thấy ở chiều rộng hiện tại** (đặt lại khi chiều rộng đổi). Bàn phím / thanh địa chỉ chỉ đổi chiều cao — kể cả lúc viewport chưa ổn định ngay sau blur (390×300 → 390×320 → 390×844) — nên không bao giờ bị coi là xoay máy. Xoay thật luôn đổi chiều rộng nên vẫn nhận ra, kể cả khi đang nhập; kích thước tạm giữa chừng (390×390) được sửa ở sự kiện resize kế tiếp.
- Trong CSS landscape, khi có ô nhập đang focus (và `visualViewport.scale` ≈ 1, tức không phóng to bằng hai ngón), body bám đúng visual viewport: chiều rộng logic = `min(innerHeight, visualViewport.height)`, dời thêm `visualViewport.offsetLeft/offsetTop` (`--kt-ox/--kt-oy` trong `transform`). Cơ sở: theo đặc tả Visual Viewport, `offsetTop/Left` là khoảng cách visual viewport → layout viewport, còn `position:fixed` bám layout viewport; nên bù đúng một lần (khóa so sánh gồm cả offset → sự kiện `resize` + `scroll` lặp lại không cộng dồn). Đóng bàn phím / blur → offset về 0, chiều rộng logic về `innerHeight`. `visualViewport.width` = `innerWidth` ở scale 1 nên không dùng. **Chưa kiểm trên iPhone thật.**

### Tab nền

Ẩn tab → xóa hẹn giờ đếm ngược; mọi `resize` / `orientationchange` trong lúc ẩn bị bỏ qua (không đổi trạng thái, không đếm ngược trong nền). Hiện lại → kiểm hướng thật trước; nếu vẫn dọc ở hướng dẫn thì đếm lại 3 giây từ đầu. Hẹn giờ luôn được xóa trước khi đặt mới → không bao giờ có hai bộ đếm. Nhịp kiểm đầu tiên chạy **sau** khi đặt hẹn giờ, nên nếu đã ở màn chơi (khôi phục phiên) thì cả interval lẫn timeout được dọn ngay. `orientationchange` (cả orientation.js lẫn app.js) gộp về một hẹn giờ 250 ms khi xoay liên tục.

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
| `tests/orientation.test.js` (mới) | 19 test (đợt Stabilization: 29) |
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
- Media query khi xoay hiểu: `width`/`height`/`aspect-ratio` dạng `min-`/`max-`/bằng, dạng range (`(width <= 700px)`, `(400px < width < 900px)`, `(aspect-ratio > 2)`), `orientation`, `not`, `only`, danh sách bằng dấu phẩy, `@media` lồng nhau. **Chưa hiểu** (rơi về `matchMedia` vật lý): từ khóa `or`, `not (…)` lồng bên trong điều kiện, đơn vị khác `px`/`em`, `@import … media`. CSS hiện tại không dùng các dạng này (ghi chú `shortcut:` trong mã).
- Cửa sổ chỉ kéo đổi chiều cao (tablet chia màn hình tự do) không đổi hướng cho tới khi chiều rộng đổi.
- Nền hướng dẫn `rotate-bg.png` 336 KB giữ nguyên asset đã duyệt; chỉ tải khi điện thoại mở dọc.
- Cài đặt "Phóng to khung chơi khi cầm điện thoại dọc" gần như không còn tác dụng trên điện thoại (màn chơi không còn ở dọc); giữ nguyên, chưa gỡ.
- Máy tính bảng cảm ứng (iPad, tablet Android) được coi là di động: dọc thì có hướng dẫn và xoay CSS. Windows / ChromeOS cảm ứng (kể cả tablet Windows) giữ desktop. Chưa kiểm trên máy thật.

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

## 11. Stabilization (sau review độc lập PR #62)

Nhánh `fix/mobile-landscape-stabilization` từ `main` @ `4220a81`. Không đổi engine, vật lý, level, protocol, giao diện, animation hướng dẫn; không thêm dependency.
File: `public/orientation.js`, `public/orientation.css` (một dòng `transform`), `public/app.js` (một dòng `orientationchange`), `tests/orientation.test.js` (+10 test), tài liệu này.

### Từng finding

| # | Finding | Review lại | Sửa | Trạng thái |
|---|---|---|---|---|
| 1 | Interval leak khi khôi phục game | **Đúng.** `restart()` gọi `tick()` trước khi đặt hẹn giờ; `tick()` → `check('skip')` → `enter()` → `stopClock()` (chưa có gì để xóa), rồi `restart()` mới đặt interval 120 ms + timeout 3 s → interval chạy mãi. Tái hiện: nền → khôi phục vào màn chơi → hiện lại: còn 2 hẹn giờ (`before-OR-31-33.txt`). | `tick()` chạy sau khi đặt hẹn giờ → `enter()` dọn cả hai. Thêm: `enter()` gọi `setRot()` trước `showIntro()` để một `enter` lồng (hướng dẫn tự bỏ qua) không bị lệnh ngoài gỡ xoay. | **FIXED** (U) |
| 2 | Đóng bàn phím làm hiện lại intro | **Đúng**, tái hiện đúng 5 bước: `rotated → native → portrait-intro`. Nguyên nhân: sau blur, `editing()` = false nên 390×320 bị coi là ngang. | Hướng = chiều cao lớn nhất ở chiều rộng hiện tại (bỏ phụ thuộc focus). | **FIXED** (U + M) |
| 3 | visualViewport iOS | **Đúng một phần**: height đã xử lý; offset và sự kiện `scroll` chưa. Input 20 px nên iOS không tự phóng khi focus. | Bù `offsetTop/Left` khi đang nhập và scale ≈ 1; nghe `visualViewport` `resize` + `scroll`; khóa gồm offset (không cộng dồn); đóng bàn phím về 0. | **PARTIAL** — U PASS; iPhone thật NOT TESTED |
| 4 | Countdown khi tab hidden | **Đúng**: resize lúc ẩn → `portrait-intro` → đếm ngược trong nền. | `check()` bỏ qua khi `document.hidden`; `visibilitychange` kiểm hướng trước. | **FIXED** (U) |
| 5 | Timeout khi xoay liên tục | **Đúng** nhưng vô hại (mỗi callback idempotent); 50 sự kiện = 50 hẹn giờ. | Gộp về một hẹn giờ ở orientation.js và app.js; `releaseAll()` vẫn gọi ngay mỗi sự kiện. | **FIXED** (U; app.js: review mã) |
| 6 | CSSOM restore | **Một phần**: nguyên văn đã trả đúng (kiểm lại trên CSSOM thật), `!important` giữ; nhưng restore ghi đè bằng bản cũ và không xóa `--kt-*`. | Đổi ngược trên nội dung hiện tại; xóa `--kt-*`. | **FIXED** (U + S: CSSOM thật) |
| 7 | Desktop cảm ứng | **Đúng**: `pointer: coarse` một mình bật chế độ di động (tablet Windows, màn cảm ứng không chuột). | Xem bảng trạng thái mục 1. | **FIXED** (U); thiết bị Windows cảm ứng thật NOT TESTED |
| 8 | Scroll / safe area | Kiểm M: Hướng dẫn (766 > 390), Cài đặt (516 > 390), Chọn màn (485 > 390) đều `overflow-y:auto`, cuộn tới cuối được; không nút nào ngoài khung logic 844×390; gameplay 7 nút trong khung; body `position:fixed` 844×390. | Không cần sửa mã. | **PARTIAL** — cuộn bằng ngón tay thật, notch / home indicator, Results, World Complete: NOT TESTED |
| 9 | Media query parser | CSS game không dùng range / aspect-ratio / `@import`. Thêm range + aspect-ratio vì rẻ (≈ 6 dòng) và OR-40 yêu cầu; phần chưa hỗ trợ ghi ở mục 7. | | **FIXED** (U + S) |
| 10 | vw/vh trong URL / string | **Đúng**: `url("/1vw.png")` bị đổi thành `1vh.png`. | Bỏ qua chuỗi và `url()`. | **FIXED** (U + S) |

### OR-31 → OR-40

| Case | Kết quả | Đã chạy | Ghi chú |
|---|---|---|---|
| OR-31 Nền → khôi phục game → hiện lại, timer = 0 | PASS | U | trước sửa: 2 hẹn giờ; cả khi phiên Online khôi phục trước khi orientation.js chạy. Trình duyệt: NOT TESTED |
| OR-32 Blur trước khi viewport phục hồi | PASS | U, M | U: đúng chuỗi 390×300 → blur → 390×320 → 390×844. M: 390×300 (focus ô mã) → blur → 390×844 giữ `rotated-landscape`; bước 390×320 không phát sự kiện resize trong mô phỏng |
| OR-33 visualViewport.height đổi, innerHeight giữ | PASS | U | đã đúng trước sửa |
| OR-34 visualViewport offset + scroll | PASS (U) | U | iPhone thật: NOT TESTED |
| OR-35 Xoay trong nền | PASS | U | gồm mở link ở tab nền |
| OR-36 50 lần orientationchange | PASS | U | 1 hẹn giờ thay vì 50 |
| OR-37 CSSOM thật sau 20 vòng xoay | PASS | U, S | Chromium: `style.css` + `art-v5.css` + rule thử (`!important`, `url()`, chuỗi, `@supports › @media › @media`, `@layer`, `@container › @media (width <= 700px)`) trùng từng ký tự; `transform` = `matrix(0,1,-1,0,390,0)` (không offset thừa); `style` của `<html>` rỗng sau khi bỏ xoay |
| OR-38 Giữ hai nút rồi xoay khi Online | PARTIAL | U, M (Solo) | M Solo: giữ → và ↑ (2 pointer cảm ứng), xoay ngang ↔ dọc: `.held` 2 → 0, cùng màn chơi, không hướng dẫn. Online 2 tab: NOT TESTED đợt này (đợt trước OR-16 PASS, orientation.js không đụng mạng) |
| OR-39 Desktop Windows cảm ứng | PASS (U) | U, S | U: Windows / ChromeOS + `pointer: coarse` → desktop; iPadOS, Android "trang desktop" → di động. S: desktop 1024×768 `desktop`, không class, không style. Thiết bị thật NOT TESTED |
| OR-40 Nested rules + range syntax | PASS | U, S | |

### Evidence trước / sau (lỗi Major)

`docs/evidence/mobile-landscape-stabilization/`:
- `before-OR-31-33.txt` — mã `main` @ `4220a81`: OR-31 FAIL (`actual: 2, expected: 0` hẹn giờ), OR-32 FAIL (`[rotated-landscape, native-landscape, portrait-intro]`), OR-33 PASS.
- `after-OR-31-33.txt` — mã nhánh này: cả ba PASS.

### Regression bắt buộc

| Yêu cầu | Kết quả |
|---|---|
| Dọc → hướng dẫn đúng 3 giây; xoay thật trước 3 giây vào ngay; hết 3 giây xoay CSS | PASS (U: OR-01/02/03 giữ nguyên; M: hướng dẫn hiện rồi `rotated-landscape` sau 3,3 s) |
| Đang chơi không hiện lại hướng dẫn khi xoay; không reset level | PASS (U OR-09/10/11, M: cùng màn chơi sau 2 lần xoay) |
| Không EventSource mới, không create/join/resume/leave do xoay | Không đổi mã mạng; orientation.js không gọi mạng. Kiểm Online lại: NOT TESTED đợt này |
| Không kẹt input / nhảy ma / mất multi-touch | PASS (U OR-38, M Solo 2 pointer); cảm ứng thật NOT TESTED |
| Desktop giữ nguyên | PASS (U OR-26/39, S 1024×768) |
| Animation hướng dẫn | không đổi (`orientation.css` chỉ đổi dòng `transform` của body) |

### `npm test` đợt này

Chạy 2026-12-21/22 trên Windows 11, Node v26.14.0, Python 3.12.10, với mã nhánh này: `node --test` (42 file) **1608 / 1608 pass**, 0 fail (~26 phút); `python tests/integration.py` **38 / 38 PASS**; mã thoát 0.

### Còn cần kiểm trên điện thoại thật

1. **iPhone Safari**: nhập mã phòng trong CSS landscape — bàn phím mở / đóng, Safari tự cuộn (offset), ô mã + nút Tham gia luôn thấy, không lệch đôi (OR-20, OR-32, OR-34); notch / home indicator (OR-28).
2. **Android Chrome**: bàn phím mở / đóng / nút Back ẩn bàn phím khi ô còn focus (OR-32, OR-33); fullscreen + khóa ngang (OR-06, OR-08).
3. Cuộn bằng ngón tay khi CSS landscape: Hướng dẫn, Cài đặt, Chọn màn (mô phỏng chỉ kiểm được wheel / `scrollTop`).
4. Nền → khôi phục phiên Online → quay lại (OR-31 trên máy thật).
5. Windows tablet / laptop cảm ứng: giữ layout desktop (OR-39).
6. Results, World Complete khi CSS landscape.
7. Các mục còn lại của mục 8.

### GO / NO-GO

- **GO để review và merge vào `main`**: 3 lỗi Major (1, 2 tái hiện + sửa; 3 sửa phần có cơ sở), 7 Minor đã xử lý hoặc ghi rõ; unit + CSSOM thật + mô phỏng PASS.
- **NO-GO deploy production** cho tới khi kiểm iPhone Safari (mục 1 ở trên) và Android Chrome (mục 2): phần bù `visualViewport.offset` chỉ có cơ sở đặc tả + unit test, chưa chạy trên Safari thật.

