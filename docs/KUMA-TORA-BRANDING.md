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
| Đường dẫn ngoài danh sách 404 (`/brand/`, `icon-64.png`, `brand/ui/online.svg`, `/public/brand/…`, `../` thường và mã hoá `%2e%2e`) | Pass |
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
- Bản deploy trên Render.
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
- `README.md` và tài liệu cũ vẫn gọi "Two Paws" (không phải giao diện người chơi).
- Ảnh logo nặng 146 KB, tải mỗi lần vào menu với `no-cache` (máy chủ trả lại toàn bộ, không có ETag), giống các file khác.

## Regression

Lệnh: `npm test` (Node test 40 file + `python tests/integration.py`), chạy trên Windows, localhost, ngày 21/12/2026.

| Bộ | Kết quả |
|---|---|
| Node test | **Pass 1578 / 1578** (167 suite, 0 fail, 0 skip, ~28 phút) |
| Integration | **Pass 34 / 34**, gồm "static files served with correct types" (đã thêm webp, ico, png, manifest) và "only whitelisted files are served" (đã thêm `/brand/`, `icon-64.png`, `brand/ui/online.svg`, `/public/brand/…`, `/brand/icons/../../server.js`) |

Test mới trong PR này: mở rộng hai ca có sẵn của `tests/integration.py` như trên. Không sửa test nào khác.
