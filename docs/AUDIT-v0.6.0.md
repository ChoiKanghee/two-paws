# Audit review v0.6.0 — đối chiếu với code hiện tại

> Ngày 2026-12-20, trên `main` sau PR #40 (5d2c323). Nguồn: `docs/REVIEW-v0.6.0-TODO.md` (review của ChatGPT viết theo website v0.5.1).
> Chỉ đọc code + tài liệu có sẵn, không chạy thử máy thật. Ký hiệu:
> **Có** = đã có trong code · **Một phần** = có nhưng thiếu ý review muốn · **Chưa** = chưa có · **Cần máy thật** = code có, chưa kiểm chứng được.
> Graphics V5 bật mặc định từ PR #44 (`?art=legacy` quay về bản cũ). `docs/REVIEW-v0.6.0-TODO.md` là ghi chú riêng của chủ dự án, không commit.
> **Đợt ổn định RC (sau PR #48):** xem `docs/RC-STABILIZATION-v0.6.0.md` — kiểm chứng finding Online, sửa và test theo từng PR.

## Tóm tắt

| Nhóm | Trạng thái | Ghi chú ngắn |
|---|---|---|
| P0 · Độ mượt Online | Có (code) · Cần máy thật | Dự đoán v2 bật mặc định, nội suy, snapshot delta, jump buffer / coyote. Chưa có số đo trên hai máy thật. |
| P0 · Cảm ứng | Có (code) · Cần máy thật | D-pad V1 mặc định; V2 rê ngang sau `?controlsLab=1`; thả nút khi ẩn tab / xoay màn hình. Chưa thử điện thoại thật. |
| P1 · Canvas nét | Có | Bộ đệm theo DPR (có trần theo mức Đồ họa), ResizeObserver, xoay màn hình, toàn màn hình. |
| P1 · Nền nhiều lớp, bản sắc World | Có (V5) | Trời / xa / giữa / gameplay / tiền cảnh, parallax, cache nền tĩnh, trang trí cố định. |
| P1 · HUD gọn | Phần lớn có | HUD V5 gọn; tên màn hiện 3 s rồi chỉ còn mã màn; dòng phím mờ đi sau khi đã chơi (rê chuột để xem lại). |
| P1 · Lấp khoảng trống viewport | Có (desktop) · Cần máy thật | Viền trống quanh khung chơi tô bằng mép cảnh kéo dài + làm mờ. |
| P1 · Khởi động chậm (Render cold start) | Một phần | Sảnh Online có màn chờ đánh thức máy chủ + Thử lại. Còn: lần mở trang đầu tiên lúc máy chủ ngủ vẫn chờ trắng (cần host tĩnh). |
| P2 · Hoạt ảnh nhân vật | Có (V5) | Thở, chớp mắt, đuôi Hổ, chạy nảy, nén khi tiếp đất, ăn mừng, ngủ ở khu nghỉ, nghiêng người khi đẩy hộp. |
| P2 · Cảm giác chơi | Có (V5) | Bụi tiếp đất / dậm / Dash, tia nhảy kép, hồi sinh, hạt sáng khi nhặt đồ / tới điểm hẹn, rung nhẹ khi Gấu dậm (tắt được), tiếng bước chân nhỏ. |
| P2 · Tương tác co-op | Có (V5) | Hổ trên đầu Gấu (tim), ăn mừng, khu cắm trại, nhìn nhau khi đứng gần, cười khi gặp lại, tim nhỏ khi đứng cạnh lâu. |
| P2 · Sảnh Online | Phần lớn có | Copy mã, **copy link mời** (chỉ mã phòng, mở link → mã điền sẵn), lỗi rõ. Chưa: QR. |
| P2 · Kết nối | Có (code) · Cần máy thật | Trạng thái kết nối, tự nối lại, vào lại phòng khi tải lại tab; **timeout 15 s cho lệnh**, **báo "chưa nối lại được" sau 45 s**, tự mở lại luồng bị đóng hẳn. |
| 7.3 · Nhãn trong màn | Có (V5) | Phase 13: từ World 1 bỏ nhãn chữ, dấu màu nối cơ cấu; Tutorial giữ chữ. |
| 7.4 · Gợi ý | Phần lớn có | Gợi ý theo khu, ẩn sau nút 💡 (nút sáng khi sang khu mới), không đè khung chơi. |
| P3 · Ambient | Có (V5) | Đom đóm, bụi sáng, tuyết, mưa, giọt nước trong hang; tắt khi giảm chuyển động. |
| 9 · Hiệu năng | Có (desktop) · Cần máy thật | `draw()` V5 median ≤ 1 ms trên desktop; hạt dùng pool cố định; mức Đồ họa thấp giảm hạt. Chưa đo mobile. |
| 11 · Regression / playtest | Cần máy thật | 857 test node + 34 integration Pass; mục máy thật trong `docs/REAL-DEVICE-TEST.md` chưa có kết quả. |

## Chi tiết theo mục review

### P0 · Multiplayer smoothness (mục 9 "Smoothness")
- **Có:** dự đoán v2 bật mặc định (`?predict=0` để tắt), nội suy (`?interp=0`), snapshot delta, ack + reconciliation (`public/netsync.js`, `public/app.js`), overlay `?debug` (RTT, jitter, tuổi snapshot). Benchmark trong `docs/PREDICTION-BENCH.md`, `docs/NETWORK-BENCH.md`, `docs/SMOOTHNESS-V2.md`.
- **Cần máy thật:** review yêu cầu không kết luận mượt chỉ từ 2 tab cùng máy. Mục A–C của `docs/REAL-DEVICE-TEST.md` chưa có kết quả.
- **Việc đề xuất:** không đổi code mạng khi chưa có số đo máy thật. Chủ dự án chạy mục A–C, gửi số RTT / jitter / cảm giác → mới quyết định.

### P0 · Input responsiveness
- **Có:** giữ nút, nhiều ngón (theo `pointerId`), thả hết nút khi ẩn tab / xoay màn hình / mất kết nối; jump buffer + coyote trong engine. V2 D-pad rê ngang (QA, `?controlsLab=1`).
- **Cần máy thật:** đứng trên đầu, bệ di chuyển, băng, hồi sinh, chuyển màn trên điện thoại thật (`docs/MOBILE-CONTROLS-V2.md` ghi NOT TESTED máy thật).

### P1 · Canvas sharpness
- **Có:** `setRes` theo `devicePixelRatio` có trần (mức Đồ họa Tự động / Cao / Thấp), ResizeObserver, `orientationchange`, toàn màn hình (`docs/HIGH-DPI.md`). Zoom trình duyệt làm đổi DPR nên được tính theo.
- **Còn:** kiểm lại zoom 125–200 %, toàn màn hình và xoay trên máy thật (review ghi "chỉ cần kiểm lại").

### P1 · Environmental polish (mục 5.1, 5.2)
- **Có (V5):** nhiều lớp + parallax, gradient, bóng mềm, trang trí cố định theo màn (không ngẫu nhiên mỗi khung), không nhầm với bục có va chạm (đã kiểm từng phase, xem `docs/GRAPHICS-OVERHAUL-V5.md`). Mỗi World có bản sắc riêng.
- **Đã làm (2026-12-20, V5):** World 3: dấu chân trên nền tuyết (mờ dần trong 5 s), bụi tiếp đất màu trắng + bông tuyết bắn lên.
- **Chưa (review gợi ý thêm):** băng phản chiếu.

### Mục 5.3 · Vật tương tác rõ trạng thái
- **Có (V5):** cần gạt / nút / công tắc / cầu / cổng có trạng thái chưa bật / đã bật (màu, sáng), hộp có vân gỗ + bóng, điểm hẹn sáng khi lưu. Phase 13 thêm dấu màu nối cơ cấu ↔ thứ nó điều khiển.
- **Đã làm (2026-12-20, V5):** cổng chìm xuống khi mở (0,35 s), trồi lên khi đóng (0,2 s); chỉ hình, va chạm vẫn đổi tức thì theo engine; tắt khi tắt Chuyển động.

### P1 · HUD (mục 7.1)
- **Có:** HUD V5 gọn (nút Menu, tên World + vai, Gợi ý, Chơi lại), chấm trạng thái hai người khi Online, thông báo câu ngắn.
- **Đã làm (2026-12-20):** tên màn trên khung chơi hiện đủ "T01 / TÊN MÀN" 3 s khi vào màn, sau đó chỉ còn mã màn (`hudTitle()` trong `game.js`, dùng chung cho V5). Dòng phím dưới khung (desktop): 6 s sau lần bấm phím đầu thì mờ đi, rê chuột vào để xem lại; giữ chỗ nên khung chơi không nhảy cỡ; vào chơi lại thì hiện lại. Ảnh: `docs/evidence/hud/`.
- **Đã làm (2026-12-20, v0.6.0):** ô "Hồi sinh" chỉ hiện sau lần hồi sinh đầu tiên (`hudRight()` trong `game.js`, dùng chung V5 và hình cũ).
- **Chưa:** vài biểu tượng còn là emoji hệ thống.

### P1 · Viewport (mục 7.2)
- **Đã làm (2026-12-20):** canvas `#stageBg` sau khung chơi phủ vùng trống. Cứ 3 khung vẽ một lần ở 1/12 cỡ: giữa là cảnh thu nhỏ, trên / dưới kéo dài hàng mép trên / dưới, hai bên kéo dài cột mép trái / phải; CSS `blur(14px)` + hơi nhạt. Không đổi tọa độ, camera, va chạm; không che câu đố; không có viền thì không vẽ. Đã xem 1024×768, 1400×600, điện thoại dọc, V5 và `?art=legacy`. Vẽ tốn 0,0–0,1 ms (desktop). Ảnh: `docs/evidence/viewport/`.
- **Cần máy thật:** chi phí làm mờ (GPU) trên điện thoại.

### P1 · Startup / cold start (mục 10)
- **Hiện trạng:** `server.js` phục vụ cả file tĩnh lẫn API; Render gói miễn phí ngủ khi không dùng → mở trang lúc server ngủ thì trình duyệt chờ trắng cho tới khi server dậy. `api()` không có timeout; EventSource tự thử lại vô hạn ("Đang kết nối…").
- **Đề xuất (chỉ đề xuất, không tự deploy):**
  1. Đưa `public/` lên một host tĩnh miễn phí (ví dụ GitHub Pages / Cloudflare Pages) → Solo / Chơi cùng thiết bị mở ngay, không phụ thuộc server.
  2. Khi bấm Chơi Online: gọi `/healthz` để đánh thức server, hiện màn chờ kiểu Two Paws ("Đang gọi Hổ dậy…") có đếm thời gian; timeout + nút Thử lại.
  3. Thêm timeout cho `api()` và giới hạn thời gian "Đang kết nối…" trước khi báo lỗi rõ.
  Cần chủ dự án quyết định hosting (1) vì đổi cách deploy.
- **Đã làm (2026-12-20):** (3) timeout `api()` + giới hạn "Đang kết nối…" (PR #41). (2) Vào sảnh Online (bấm Chơi Online hoặc mở link mời) → hỏi `/healthz`; chậm quá 0,8 s hiện ô "🐻💤 Đang gọi máy chủ dậy… N s", khoá Tạo / Tham gia tới khi máy chủ trả lời; quá 90 s → "Máy chủ chưa trả lời" + Thử lại. Máy chủ vừa trả lời thì 60 s sau không hỏi lại. Ảnh: `docs/evidence/lobby/wake-*.jpg`.
- **Còn:** (1) — màn chờ chỉ giúp khi trang đã mở sẵn; mở trang lần đầu lúc máy chủ ngủ vẫn chờ trắng. Chưa thử trên Render thật.

### P2 · Hoạt ảnh nhân vật & tính cách (mục 6)
- **Có (V5):** thở, chớp mắt, đuôi Hổ đung đưa theo chuyển động, chạy nảy, chuẩn bị nhảy / rơi, nén khi tiếp đất (Gấu dậm nén mạnh hơn), hồi sinh (tia sáng), ăn mừng khi thắng, ngủ gật ở khu nghỉ, nhìn theo hướng đi. Không đổi hitbox, không thêm độ trễ input.
- **Đã làm (2026-12-20, V5):** nghiêng người ~7° về phía hộp khi đang đẩy (hộp sát người và đang chạy cùng chiều; hộp kẹt thì đứng thẳng lại), có giọt mồ hôi.
- **Đã làm (2026-12-20, V5):** tách xa (> 450 px hoặc lệch tầng > 220 px) hơn 3 s rồi lại gần (< 190 px): cả hai cười tít mắt 1,4 s.

### P2 · Game feel
- **Có (V5):** bụi tiếp đất, bụi dậm, bụi Dash, tia nhảy kép, bụi khi chết / tia khi hồi sinh. Âm thanh có trong `public/audio.js`.
- **Đã làm (2026-12-20, V5):** 20 hạt vàng khi nhặt đồ, chùm 22 hạt quanh cờ khi tới điểm hẹn (âm thanh đã có sẵn); rung dọc 3 px trong 0,22 s khi Gấu dậm, tắt khi tắt Chuyển động / máy bật giảm chuyển động. Ảnh: `docs/evidence/feel/`.
- **Đã làm (2026-12-20, v0.6.0):** tiếng bước chân rất nhỏ khi chạy trên đất (Gấu trầm, Hổ cao), khoảng một sải chân một tiếng, theo âm lượng hiệu ứng; có cả ở hình cũ (`audio.js`).

### P2 · Tương tác co-op
- **Có:** Hổ trên đầu Gấu + tim, ăn mừng chung, khu cắm trại sau khi thắng.
- **Đã làm (2026-12-20, V5):** đứng yên gần nhau (< 190 px) hơn 0,7 s thì quay mặt sang nhìn bạn.
- **Đã làm:** cười khi gặp lại (xem Hoạt ảnh nhân vật).
- **Đã làm (2026-12-20, V5):** đứng yên cạnh nhau hơn 4 s → một trái tim nhỏ bay lên, chờ 15 s mới hiện lại.

### P2 · Menu & sảnh Online (mục 8)
- **Có:** menu V5 nền theo tiến độ World; sảnh chọn World bắt đầu, vai rõ (🐻 tạo phòng / 🐯 tham gia), copy mã phòng, lỗi cụ thể từ server ("Không tìm thấy phòng.", "Phòng đã đủ 2 người.", "Phòng không tồn tại hoặc đã hết hạn.", "Thao tác quá nhanh…", "Server đang đầy."). Token chỉ nằm trong sessionStorage, không trong link.
- **Đã làm (2026-12-20, PR #41):** nút "Copy link mời" + nút Chia sẻ dùng link mời. Link chỉ chứa `?room=MÃ` (giữ `?art=` nếu đang thử), không chứa token. Mở link → sảnh, mã điền sẵn, người được mời tự bấm Tham gia; `?room` được xoá khỏi thanh địa chỉ. Tab đang có phòng thì nối lại phòng đó trước, thất bại mới mở link mời. Ảnh: `docs/evidence/lobby/`.
- **Chưa:** mã **QR** (cần tự vẽ QR không thêm dependency lớn, hoặc bỏ).
- **Đã làm (2026-12-23):** phòng chọn nhân vật: tạo / vào phòng xong cả hai ở lại phòng, mỗi người chọn Kuma hoặc Tora (chạm lại để bỏ chọn), chủ phòng bấm Bắt đầu. Máy chủ giữ lựa chọn (`/api/pick`, `/api/start`), không cho hai người giữ cùng nhân vật; chủ phòng nhận theo chỗ ngồi, không còn theo vai Gấu. Phòng tạo không kèm `pick` vẫn vào game ngay như cũ. Ảnh: `docs/evidence/lobby/waiting-*.jpg`. Test: `tests/lobby-pick.test.js`. Hai máy thật: Not Tested.

### Kết nối (mục 8 "Connection")
- **Có:** trạng thái đang kết nối / đã kết nối / mất kết nối / chờ nối lại; EventSource tự nối lại + `resume`; tải lại cùng tab vào lại đúng phòng, đúng vai; phòng đóng → hộp "Phòng đã đóng"; ẩn tab → thả nút.
- **Đã làm (2026-12-20, PR #41):** `api()` có timeout 15 s ("Máy chủ không trả lời. Kiểm tra mạng rồi thử lại."); mất luồng quá 45 s → banner "Chưa nối lại được · kiểm tra mạng (vẫn tự thử lại)"; luồng bị đóng hẳn (server trả lỗi khi đang dậy) → cứ 5 s hỏi `resume` rồi mở lại phòng; phòng không còn → hộp "Phòng đã đóng" như cũ.
- **Cần máy thật:** mục B của `docs/REAL-DEVICE-TEST.md` (tắt Wi-Fi, khoá màn hình, chuyển app).

### 7.4 · Gợi ý
- **Đã làm (2026-12-23):** gợi ý hai nấc: bấm 💡 lần đầu ra câu nhẹ (`L.nudges` trong `levels.js`), lần hai ra cách làm (`L.hints`), lần ba đóng; chạm vào ô gợi ý hoặc Esc để đóng sớm mà không lộ cách làm. Menu tạm dừng cũng chỉ hiện nấc đã mở. Khu nghỉ, mini game và Lab giữ một nấc. Test: `tests/polish.test.js`.
- **Có:** gợi ý theo từng khu (`L.hints`), ẩn sau nút 💡 và chỉ hiện khi bấm, nút sáng khi sang khu mới, đổi tên phím sang nút cảm ứng trên điện thoại, ô gợi ý không đè khung chơi ở màn dọc.
- **Cần máy thật:** ô gợi ý không che nút cảm ứng ở mọi cỡ màn.

### 9 · Performance budget
- **Có:** cache nền tĩnh, pool hạt cố định (không tạo object mỗi khung cho hạt), mức Đồ họa Thấp giảm hạt / trang trí, tắt chuyển động khi bật giảm chuyển động. Số đo desktop trong `docs/GRAPHICS-OVERHAUL-V5.md`.
- **Chưa đo:** FPS trên điện thoại thật; rò bộ nhớ khi chơi lại / đổi màn nhiều lần.

## Đề xuất thứ tự làm

| # | Việc | Loại | Cần ai |
|---|---|---|---|
| 1 | Chạy `docs/REAL-DEVICE-TEST.md` mục A–D (2 máy, mạng thật, điện thoại) | Kiểm chứng P0 | Chủ dự án |
| 2 | ~~Sảnh: link mời (chỉ mã phòng) + timeout / "không thể khôi phục" cho kết nối~~ — đã merge (PR #41) | Code, nhỏ | Claude |
| 3 | ~~Cold start: màn chờ đánh thức server khi bấm Online + timeout `api()`~~ — đã làm | Code, nhỏ | Claude |
| 4 | ~~Viewport: lấp viền trống bằng nền màn~~ — đã làm | Code (vẽ) | Claude |
| 5 | ~~HUD: tên màn tự thu gọn sau ~3 s; dòng phím tự ẩn sau khi đã di chuyển~~ — đã làm | Code (UI) | Claude, duyệt preview |
| 6 | ~~Game feel + co-op: hạt khi nhặt đồ, nhìn nhau khi gần, tư thế đẩy hộp, rung màn nhẹ (tắt được)~~ — đã làm | Code (vẽ) | Claude, duyệt preview |
| 7 | Tách file tĩnh sang host tĩnh miễn phí | Hạ tầng | Chủ dự án quyết định |
| 8 | QR mã phòng | Tùy chọn | Quyết định có làm không |

Ràng buộc giữ nguyên cho mọi việc: không đổi vật lý / va chạm / hình học màn, không đổi transport (SSE + POST), không dependency lớn, không tự deploy, test không chạy được ghi **NOT TESTED**.
