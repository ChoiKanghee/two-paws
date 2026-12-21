# Two Paws → Kuma & Tora · Rebranding

## Tóm tắt

Đổi nhận diện người chơi thấy từ "Two Paws" sang **Kuma & Tora** (tagline "Cùng nhau về nhà"; Kuma là Gấu, Tora là Hổ) theo gói `Kuma-Tora-Claude.zip` đã duyệt. Dùng đúng logo `kuma-tora.webp` và icon trong gói, không vẽ lại, không đổi màu.

Không đổi: gameplay, physics, level, animation, sprite Pure Mochi, cảnh V5 động, engine.js, levels.js, SSE + POST, prediction, recovery, auth, rid, token, storage key (`twoPawsProgress`, `twoPawsRoom`, `twopaws.*`…), mã vai `bear`/`tiger`, version 0.6.0, tên repo, URL Render.

Commit nền: `1524994` (main, sau PR #58). Nhánh: `feature/kuma-tora-branding`.

## Thay đổi

| Vị trí | Trước | Sau |
|---|---|---|
| Tab trình duyệt | `Two Paws — Mochi Adventure v0.6.0` | `Kuma & Tora — Cùng nhau về nhà v0.6.0` |
| `theme-color` | `#f7f3e9` | `#24614e` |
| Favicon / app icon | không có (`/favicon.ico` 404) | `/favicon.ico` (16/32/48), PNG 16/32, `apple-touch-icon` 180, manifest 192/512 |
| Logo menu (`h1`) | chữ "Two Paws." | ảnh `kuma-tora.webp`, `alt="Kuma & Tora"`, giữ tỉ lệ 2:1 |
| Tagline | hiện hai lần (dưới logo + đầu hộp menu) | hiện **một lần**: V5 ở đầu hộp menu (cả PC, mobile ngang, mobile dọc); legacy dưới logo |
| Icon menu | emoji 🌐 🧸 🤝 ? ⚙ ⛶ | SVG `online, solo, local, help, settings, fullscreen` của gói, inline, nét `currentColor` (trắng trên nút xanh, `#24614e` trên nền sáng) |
| Sảnh Online | `Tạo phòng · 🐻 Gấu`, `tham gia · 🐯 Hổ`, thẻ `Gấu` / `Hổ` | `Kuma (Gấu)`, `Tora (Hổ)`; lời mời "vào làm 🐯 Tora (Hổ)" |
| Hướng dẫn | — | dòng mở đầu giới thiệu Kuma (Gấu) và Tora (Hổ) |
| Chia sẻ (Web Share) | `Two Paws` | `Kuma & Tora` (link vẫn chỉ `?room=MÃ`) |

Phần còn lại vẫn gọi Gấu / Hổ như cũ (HUD, nút cảm ứng, bảng điểm) để không đổi bố cục gameplay. Chú thích trong mã nguồn, tên biến (`TwoPawsNet`…) và log máy chủ giữ nguyên vì người chơi không thấy.

### Bố cục logo (V5)

- PC và mobile ngang: logo trái trên, `width: min(46vw, 79vh, 735px)`; hộp menu kem bên phải như cũ.
- Dọc: logo giữa trên, `width: min(82vw, 41vh, 560px)`; hộp nút ở dưới.
- Màn hẹp (≤ 380 px dọc): hàng Hướng dẫn / Cài đặt / Toàn màn hình được xuống dòng thay vì tràn khỏi hộp (SVG rộng hơn emoji).
- Canvas V5 vẫn vẽ động theo tiến trình World (ảnh 1366 có tiến độ W2 cho thấy cảnh hoàng hôn).

### Máy chủ (`server.js`)

Giữ cơ chế danh sách trắng `FILES` + `Object.hasOwn`, CSP, header an toàn, `Cache-Control: no-cache`. Thêm đúng 8 đường dẫn:

`/brand/kuma-tora.webp`, `/favicon.ico` (→ `brand/icons/favicon.ico`), `/brand/icons/icon-{16,32,180,192,512}.png`, `/manifest.webmanifest`.

`TYPES` thêm `.webp image/webp`, `.png image/png`, `.ico image/x-icon`, `.webmanifest application/manifest+json`. Không thêm SVG vì icon menu được inline. CSP không cần đổi (`img-src 'self'`, manifest theo `default-src 'self'`).

Manifest tối thiểu: `display: "browser"` (không đổi cách mở game), icon không gắn `maskable`, không có service worker.

## Asset đã dùng (copy từ gói, giống từng byte)

- `public/brand/kuma-tora.webp` (1774 × 887)
- `public/brand/icons/favicon.ico` (16, 32, 48), `icon-16.png`, `icon-32.png`, `icon-180.png`, `icon-192.png`, `icon-512.png`
- 6 SVG `brand/ui/{online,solo,local,help,settings,fullscreen}.svg`: inline trong `index.html`, chỉ đổi `stroke="#24614e"` → `stroke="currentColor"` như README của gói cho phép. Không copy file SVG.

Không copy: 18 SVG còn lại, icon 48/64/96/128/256/1024, HTML tham khảo, ảnh `menu-background-logo.png`.

## Kiểm thử

### Tự động

Xem mục "Regression" cuối file.

### Trình duyệt (Chrome qua DevTools, mô phỏng viewport — **không phải máy thật**)

| Ca | Kết quả |
|---|---|
| Asset trả 200 + Content-Type đúng (webp, ico, png, manifest), byte webp khớp file | Pass |
| Đường dẫn ngoài danh sách 404 (`/brand/`, `icon-64.png`, `brand/ui/online.svg`, `/public/brand/…`, `../` hoặc `%2e%2e` dẫn tới file ngoài danh sách). Lưu ý: `../` dẫn tới file **trong** danh sách thì trả 200, xem BR-02 | Pass |
| Console không lỗi, không vi phạm CSP sau reload (menu) | Pass |
| Menu V5 1440×900, 1366×768 (có tiến độ), 844×390, 667×375, 390×844, 360×740: logo không méo (tỉ lệ 2.000), không chồng hộp menu, không tràn, không cuộn | Pass |
| Menu `?art=legacy` 1366×768 (có tiến độ), 667×375, 360×740 | Pass |
| Tiến độ cũ (`twoPawsProgress`) đọc đúng ("Tutorial 8/8 · World 1 5/5" ở legacy; canvas V5 theo World 2) | Pass |
| Accessibility: `h1` = "Kuma & Tora", tagline đọc một lần, nút menu có tên "Hướng dẫn" / "Cài đặt" / "Toàn màn hình" (SVG `aria-hidden`) | Pass |
| Hướng dẫn mở / quay lại; Cài đặt mở / Xong | Pass |
| Solo: chọn màn, vào Tutorial 1/8, có nút Đổi nhân vật; Tạm dừng → Về Menu | Pass |
| Cùng thiết bị: vào Tutorial 1/8, hai cụm nút | Pass |
| Online: tạo phòng (Kuma), Copy link / Chia sẻ (giả lập `navigator.share`, clipboard) → `?room=MÃ`, tiêu đề "Kuma & Tora" | Pass |
| Online: context thứ hai mở link mời → mã điền sẵn, lời mời "Tora (Hổ)" → Tham gia → cả hai vào game, vai bear / tiger | Pass |
| Reload tab Tora giữa game → phục hồi đúng phòng, đúng vai, không lỗi console | Pass |
| Chủ phòng rời → Tora nhận "Phòng đã đóng", OK → về menu | Pass |
| Thẻ phòng ở 667×375: nhãn "Kuma (Gấu)" / "Tora (Hổ)" không tràn | Pass |

### Chưa thử (Not Tested)

- Máy thật iOS / Android (favicon, apple-touch-icon trên màn hình chính, safe area thật, Web Share thật).
- Trình duyệt khác Chrome (Safari, Firefox).
- Bản deploy trên Render: chỉ kiểm bằng HTTP sau khi merge PR #59 (title, `/favicon.ico`, logo, manifest trả 200, đúng Content-Type, logo giống từng byte). Chưa mở bằng trình duyệt.
- Hai thiết bị thật trên mạng thật.

## Ảnh (`docs/evidence/kuma-tora/`)

- Trước: `before-menu-pc-1440x900.png`, `before-menu-mobile-landscape-844x390.png`, `before-menu-mobile-portrait-390x844.png`, `before-menu-legacy-1366x768.png`
- Sau, menu: `after-menu-pc-1440x900.png`, `after-menu-pc-1366x768-progress.png`, `after-menu-mobile-landscape-844x390.png`, `after-menu-mobile-landscape-667x375.png`, `after-menu-mobile-portrait-390x844.png`, `after-menu-mobile-portrait-360x740.png`
- Sau, legacy: `after-menu-legacy-1366x768-progress.png`, `after-menu-legacy-mobile-landscape-667x375.png`, `after-menu-legacy-portrait-360x740.png`
- Sau, sảnh / hướng dẫn / gameplay: `after-lobby-pc-1440x900.png`, `after-lobby-invite-mobile-portrait-390x844.png`, `after-howto-pc-1440x900.png`, `after-gameplay-online-pc-1440x900.png`, `after-gameplay-local-mobile-landscape-844x390.png`

Ảnh chụp không chứa token hay rid (ảnh sảnh chỉ có mã phòng của phòng thử đã đóng).

## Tồn tại

- Thẻ phòng chờ ở 667×375 cao 353 px trong màn 375 px, khung sảnh phải cuộn. Có từ trước (đo lại với nhãn cũ "Gấu" / "Hổ" vẫn 353 px), không do PR này.
- Khi phòng đã đóng và hộp "Phòng đã đóng" đang mở, client người còn lại vẫn gọi `/api/resume` (nhận 404) cho tới khi bấm OK. PR này không sửa mã mạng; chưa đối chiếu trên main.
- Nút nhỏ ở menu khi mobile ngang cao 36 px (luật `.btn.small` có từ trước), dưới mức 44 px.
- ~~`README.md` và tài liệu cũ vẫn gọi "Two Paws"~~: đã sửa ở PR #60 (giữ tên cũ ở storage key, biến môi trường, tên dịch vụ Render).
- Ảnh logo nặng 146 KB, tải mỗi lần vào menu với `no-cache` (máy chủ trả lại toàn bộ, không có ETag), giống các file khác.

## Regression

Lệnh: `npm test` (Node test 40 file + `python tests/integration.py`), chạy trên Windows, localhost, ngày 21/12/2026.

| Bộ | Kết quả |
|---|---|
| Node test | **Pass 1578 / 1578** (167 suite, 0 fail, 0 skip, ~28 phút) |
| Integration | **Pass 34 / 34**, gồm "static files served with correct types" (đã thêm webp, ico, png, manifest) và "only whitelisted files are served" (đã thêm `/brand/`, `icon-64.png`, `brand/ui/online.svg`, `/public/brand/…`, `/brand/icons/../../server.js`) |

Test mới trong PR này: mở rộng hai ca có sẵn của `tests/integration.py` như trên. Không sửa test nào khác.

---

# Final Branding Polish (sau review 4aadcff, 8.8/10 Conditional GO)

Nhánh `feature/kuma-tora-branding`, nối tiếp main `11be09b`. Chỉ sửa CSS (`public/art-v5.css`, `public/style.css`), test (`tests/integration.py`) và tài liệu này. Không đổi `server.js`, logo, icon, gameplay, mạng, storage key, version.

## BR-01 [Medium]: màn dọc / màn thấp

**Tái hiện trước khi sửa** (Chrome DevTools mô phỏng, `measure-menu.js` đo khung chữ nhật):

- 320×568 dọc: hộp menu bắt đầu ở y = 200, mặt đất (nơi Kuma, Tora, lửa trại đứng) ở y = 241 → hộp che Kuma và lửa trại.
- 360×640 dọc: hộp ở y = 272, mặt đất y = 272 → chạm sát, che chân nhân vật.
- 568×320 ngang: hộp tràn cả trên lẫn dưới (−1 … 321), 3 nút tiện ích xuống 3 hàng.

**Cách sửa** (chỉ giảm khoảng cách và nội dung phụ, bố cục PC giữ nguyên):

- Dọc, cao ≤ 720 px: hộp gọn hơn (`gap` 6 px, `padding` 10/12 px), nút chọn cao 46 px, ẩn dòng phụ (`small`, ví dụ "Hai người · Hai thiết bị").
- Dọc, cao ≤ 600 px: ẩn thêm dòng tagline trong hộp (logo vẫn hiện), nút chọn 44 px.
- Ngang, cao ≤ 460 px: icon nhỏ lại, nút tiện ích gọn (`padding` 4/8 px, chữ 13 px, không xuống dòng giữa chữ).
- Ngang, cao ≤ 340 px: ẩn dòng tagline trong hộp.
- Lưới an toàn: ở màn thấp, hộp có `max-height` theo chiều cao màn hình (trừ safe area). Nếu chữ phóng to vẫn không vừa, hộp tự cuộn bên trong, không nút nào ra ngoài màn.
- Legacy (`?art=legacy`), dọc ≤ 640 px: logo và khung cảnh nhỏ theo chiều cao (`min(200px,27vh)`, `min(220px,30vh)`). Trước đó, ở 320×568 menu legacy phải cuộn 38 px.

**Sau khi sửa** (mô phỏng Chrome, không phải máy thật):

| Viewport | Hộp menu (y) | Mặt đất (y) | Không che nhân vật | Logo không chạm hộp / Tora | Tràn / nút mất | Cuộn | Kết quả |
|---|---|---|---|---|---|---|---|
| 320×568 dọc | 279–540 | 241 | ✔ | ✔ | 0 | không | Pass |
| 360×640 dọc | 330–612 | 272 | ✔ | ✔ | 0 | không | Pass |
| 360×740 dọc | 360–712 | 315 | ✔ | ✔ | 0 | không | Pass |
| 390×844 dọc | từ 464 | 359 | ✔ | ✔ | 0 | không | Pass |
| 568×320 ngang | 34–286 | (hộp nằm bên phải, nhân vật bên trái) | ✔ | ✔ | 0 | không | Pass |
| 667×375 ngang | 51–324 | như trên | ✔ | ✔ | 0 | không | Pass |
| 844×390 ngang | 58–332 | như trên | ✔ | ✔ | 0 | không | Pass |
| 1366×768 PC | 188–580 | — | ✔ | ✔ | 0 | không | Pass (tọa độ y như trước khi sửa) |
| Legacy 320×568 dọc | — | — | — | — | 0 | không (trước: 38 px) | Pass |
| Legacy 360×640 dọc, 568×320 ngang | — | — | — | — | 0 | không | Pass |

**Safe area và cỡ chữ 125%: chỉ là mô phỏng.** Script `sim.js` gán biến `--st/--sb/--sl/--sr` và nhân `font-size` của mọi phần tử trong menu với 1,25. Đây không phải safe area thật của iOS, cũng không phải cài đặt cỡ chữ thật của Android. Trong console có một lỗi CSP do chính script mô phỏng chèn thẻ `<style>`. Đó là CSP chặn đúng, không phải lỗi của game.

| Ca mô phỏng | Kết quả |
|---|---|
| 390×844, tai thỏ (trên 47, dưới 34) + chữ 125% | Pass: hộp 396–782, không che nhân vật, version cách hộp 5 px |
| 844×390, tai thỏ ngang (trái/phải 47, dưới 21) + chữ 125% | Pass: không tràn, 0 nút mất |
| 320×568, (trên 20) + chữ 125% | Pass sau khi sửa thêm (ẩn tagline ≤ 600 px). Trước đó hộp ở y = 217, che Kuma |
| 568×320, chữ 125% | Pass có điều kiện: hộp 6–314, nằm trong màn, **phải cuộn trong hộp 26 px** để thấy nút cuối; nút cuối cuộn tới được. Trước khi thêm lưới an toàn, hộp tràn −19…339 và mất một nút |

## BR-02 [Medium]: whitelist static asset

**Hành vi thật (không đổi mã máy chủ):** `server.js` lấy `new URL(req.url, …).pathname`. Bước này chuẩn hóa `..`, `%2e%2e`, `./` và `\` theo chuẩn WHATWG. Sau đó máy chủ tra **đúng chuỗi** trong `FILES` bằng `Object.hasOwn`. Hệ quả:

- Đường dẫn chuẩn hóa ra một file **có trong** `FILES` thì trả 200 và đúng file đó. Ví dụ `/brand/../style.css`, `/brand/%2e%2e/style.css`, `/brand/./kuma-tora.webp`, `/brand\kuma-tora.webp`. Đây là cùng một tài nguyên công khai, không lộ thêm gì. Hành vi này có từ trước PR #59.
- Mọi thứ khác trả 404 JSON có `nosniff`. Máy chủ không bao giờ ghép đường dẫn của người dùng vào hệ thống file: tên file trên đĩa chỉ lấy từ giá trị trong `FILES`.

Phần review gọi "đọc ngoài whitelist" là đã đáp ứng sẵn. PR này chỉ khóa hành vi đó bằng test. Báo cáo PR #59 trước đây ghi "`../` thường và mã hóa `%2e%2e` trả 404" là chưa chính xác; dòng đó đã được sửa ở bảng phía trên.

Test mới (`tests/integration.py`, ca *paths are normalized then matched exactly against FILES*) gửi đường dẫn thô qua `http.client`, không để client tự chuẩn hóa:

- 200 (đúng byte của file trong danh sách): `/brand/../style.css`, `/brand/%2e%2e/style.css`, `/brand/icons/../../style.css`, `/brand/./kuma-tora.webp`, `/brand\kuma-tora.webp`, `?v=1`.
- 404: `/../server.js`, `/brand/../../server.js`, `/brand/icons/../../server.js`, `/brand/icons/%2e%2e/%2e%2e/server.js`, `/%2e%2e/package.json`, `/brand/../../package.json`, `/server.js`, `/game-core.js`, `/package.json`, `/.git/config`, `/public/index.html`, `/public/brand/kuma-tora.webp`, `/brand/`, `/brand`, `/brand/icons/`, `icon-64.png`, `brand/ui/online.svg`, `/brand%2fkuma-tora.webp` (gạch chéo mã hóa), `/BRAND/…` (hoa thường), `//brand/…`, `/favicon.ico/`, `/favicon.ico%00`, `/favicon.ico;x`, `/__proto__`, `/constructor`, `/hasOwnProperty`, `/toString`.

## BR-03 [Low]: version sát hộp menu

- Trước: ở 320×568, 360×640 và 568×320, chữ `v0.6.0` nằm đè lên góc dưới hộp menu.
- Dọc: hộp lùi lên `28px + safe area`, version ở `6px + safe area` → khoảng cách 8 px ở 320×568, 360×640, 360×740, 390×844.
- Ngang thấp (≤ 460 px): version chuyển sang góc trái dưới, cách hộp ≥ 255 px.
- PC giữ góc phải dưới, cách hộp 166 px ở 1366×768.

## BR-05 [Low]: test asset nhận diện

Ca mới trong `tests/integration.py`:

1. *brand assets: status, type, cache, security headers, bytes, sizes, logo 2:1*. Kiểm cả 8 asset (webp, favicon.ico, icon-16/32/180/192/512, manifest):
   - Header trả về: 200, Content-Type đúng, `Cache-Control: no-cache`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, không có CSP.
   - Nội dung: byte giống file trong `public/`.
   - Kích thước: PNG đọc từ IHDR khớp tên file; ICO có 3 ảnh 16/32/48; WebP đọc từ VP8X là 1774×887, tỉ lệ 2:1.
2. *manifest: name, icons served at the declared size, not maskable*. Kiểm:
   - Tên "Kuma & Tora", `start_url` "/", `theme_color` đúng.
   - Mỗi icon trong manifest tải được, là PNG, đúng kích thước khai báo, không có `maskable`.
3. *page + manifest reference exactly the 8 brand assets and all are served*. Các `href`/`src` trong `index.html` gộp với icon của manifest phải đúng bằng 8 asset, và tất cả đều trả 200.

## Ảnh (thêm)

- Trước khi sửa (chỉ có số đo, không lưu ảnh): 320×568 hộp che Kuma; 568×320 hộp tràn.
- Sau, V5: `polish-menu-portrait-320x568.png`, `polish-menu-portrait-360x640.png`, `polish-menu-portrait-360x740.png`, `polish-menu-landscape-568x320.png`, `polish-menu-landscape-667x375.png`, `polish-menu-pc-1366x768.png`
- Sau, legacy: `polish-menu-legacy-320x568.png`
- Mô phỏng safe area / chữ 125%: `polish-sim-safearea-font125-390x844.png`, `polish-sim-safearea-font125-844x390.png`, `polish-sim-font125-320x568.png`, `polish-sim-font125-568x320.png`

## Chưa thử (Not Tested) trong đợt này

- **Máy thật**: chưa chạy trên máy thật nào. Chưa thử safe area thật trên iPhone, cỡ chữ hệ thống thật trên Android/iOS, iPhone SE thật (320×568).
- Safari, Firefox.
- Bản deploy trên Render (chưa merge).

## Regression (đợt này)

| Bộ | Kết quả |
|---|---|
| `python tests/integration.py` | **Pass 38 / 38** (34 cũ + 4 mới: BR-05 ×3, BR-02 ×1) |
| Node test liên quan CSS/HTML/máy chủ (`net`, `pending-entry`, `polish`, `visual-consistency`, `warp`) | **Pass 50 / 50** |
| `npm test` đầy đủ (Windows, localhost, 21/12/2026) | **Pass**: Node 1578 / 1578 (167 suite, 0 fail, 0 skip, ~29 phút) + integration 38 / 38, exit 0 |
