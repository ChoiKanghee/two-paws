# Campsite System v2 (khu nghỉ cuối màn / cuối World)

Tài liệu yêu cầu: `two-paws-campsite-prompt.md` (gói `two-paws-campsite-claude.zip`). Mockup tham chiếu: **`two-paws-campsite-v2.1.html`** (thay cho v2): đèn sáng/dịu từ từ, không chớp, thumbnail chọn World không chạy animation, có tùy chọn tắt chuyển động.

Phạm vi đợt này: renderer + 16 biến thể, bảng kết quả mới, Ready System, tích hợp **World 1 và World 2**. World 3–8 **chỉ có theme** (xem ở `?camp`), không tạo màn, không mở khóa World nào.

## 1. Kiến trúc

| Phần | File | Ghi chú |
|---|---|---|
| Theme registry + renderer dùng chung | `public/campsite.js` (mới) | `CAMP_THEMES[1..8]` = dữ liệu (bảng màu, kiểu nền, đạo cụ, hạt, tư thế nghỉ, thông điệp). `CAMP_PROPS` = helper đạo cụ dùng chung. Một hàm vẽ duy nhất `drawCampScene(ctx, {n, final, t, lights, loot})`. Không có 16 renderer riêng. |
| Chuyển cảnh trong game | `public/game.js` (`draw()`, `drawCampView()`, `campFinal()`) | Màn có `L.world` + đã thắng → nội suy độ trong suốt 0,8 s sang khu nghỉ, sau đó chỉ vẽ khu nghỉ. Tutorial / Lab giữ lửa trại và thẻ cũ. |
| Bảng kết quả + Ready (client) | `public/app.js` (khối "Campsite v2"), `index.html` (`#camp`), `style.css` | Bảng nằm **dưới** khung chơi (dọc) hoặc **cạnh** (ngang ≥ 600 px); không đè cảnh. |
| Ready (Online) | `server.js` (`campNew`, `campInfo`, `POST /api/ready`, `next`) | Ready lưu theo phòng + epoch. |
| Đồng hồ màn | Local/Solo: `app.js` đếm tick mô phỏng khi chưa thắng. Online: `server.js` đếm tick từ đầu màn tới lúc thắng. | Không đụng `engine.js`. |

**Không đổi:** `engine.js`, `levels.js`, `netsync.js`, physics, collision, checkpoint, scoring, điều kiện thắng, vị trí đích, kỹ năng, transport SSE + POST, prediction (vẫn tắt).

Cảnh nghỉ là **view riêng** dựng từ state đã thắng (đúng ý prompt "cảnh nghỉ có thể là view riêng"): đạo cụ không nằm trong màn chơi nên không có collision và không đè hình học màn.

### Biến thể
- `rest` = cuối màn 1–4; `final` = màn cuối nhóm **và** nhóm có ≥ 5 màn (`campFinal()`). World chưa đủ 5 màn không bị coi là "hoàn thành World".
- World không có theme (Tutorial, Lab) → `campTheme()` trả cảnh W1 (fallback API). Trong game Tutorial / Lab vẫn dùng lửa trại cũ ("Tutorial giữ nguyên").

### Hiệu năng
- Lớp tĩnh (trời, đồi, đất, phần tĩnh của đạo cụ) vẽ **một lần** vào canvas phụ (`OffscreenCanvas` nếu có), mỗi khung hình chỉ chép lại rồi vẽ phần sống (đèn, lửa, hạt, nhân vật).
- Hạt tính thẳng từ thời gian (không cấp phát mảng mỗi khung), tối đa 16 hạt mỗi cảnh. `Path2D` được cache.
- Sau khi chuyển cảnh xong, khung hình chỉ vẽ khu nghỉ (không vẽ màn chơi phía sau). `requestAnimationFrame` tự dừng khi tab ẩn.
- Gói SSE chỉ thêm khóa `camp` khi màn **đã thắng** → khi đang chơi không tăng byte nào.

### Ánh sáng
- `campLum(i, t)`: mỗi bóng một chu kỳ 2,8–4 s và pha riêng, độ sáng biến thiên hình sin trong [0, 1]; màu bóng và quầng sáng nội suy theo giá trị đó. Không tắt hẳn, không chớp, không đổi độ sáng toàn màn hình (đo: độ sáng trung bình cảnh W8 cuối World 96,46 / 96,40 ở hai thời điểm).
- Đã bỏ vòng sáng lan rộng lúc thắng (`drawCampfire`) cho màn World để không có hiệu ứng flash. Tutorial giữ như cũ.
- **End Screen v3:** đã bỏ hai nút "Hiệu ứng đèn" / "Chuyển động" khỏi màn kết quả. Đèn, lửa, hạt luôn bật ở mức dịu; chuyển động theo `prefers-reduced-motion` của thiết bị (đổi cài đặt lúc đang mở trang cũng theo ngay). Khóa cũ `localStorage.twoPawsCamp` không còn được đọc (không xóa). Trang nội bộ `?camp` vẫn có nút bật/tắt để review.

## 2. Bảng 8 World × 2 biến thể (đã làm)

| World | Cuối màn 1–4 | Cuối World | Hành động nghỉ (đơn giản hóa bằng transform) | Hạt |
|---|---|---|---|---|
| W1 | Lửa, 2 cây, khúc gỗ | + lều tam giác, dây 13 đèn vàng, giỏ quả rừng (nếu có nhặt) | Hai bạn nghiêng nhẹ về phía lửa | Lá rơi |
| W2 | Trong hang (v3.1): trần + nhũ đá, vòm đá ôm khu nghỉ, vách nhiều lớp, cột đá, khe sáng, pha lê trên vách; 2 cụm pha lê, đèn lồng | + 3 cụm pha lê, đèn lồng thứ 2, hộp pha lê, dây cờ mừng hoàn thành World; không lều | Hổ ngước nhìn, nhấp nhô chậm | Nước nhỏ giọt |
| W3 | Lửa giữa tuyết, chăn, 2 cốc cacao | + lều phủ tuyết, đèn vàng trong lều | Quấn chăn; hơi nóng bốc từ cốc | Tuyết rơi |
| W4 | Bến gỗ trên nước, bếp đá | + mái lá, đèn dầu, hoa súng; không lều | Hổ lắc nước mỗi 4,5 s (giọt nước văng) | Đom đóm, gợn sóng |
| W5 | Lửa, bình nước | + mái vải du mục (lay nhẹ), thảm, rương | Gấu giơ bình uống theo nhịp 6 s | — (hoàng hôn tĩnh) |
| W6 | Đảo nổi, lửa trại | Đảo rộng hơn, 2 đệm nghỉ, sao nhỏ lơ lửng; không lều/dây đèn | Hai bạn bồng bềnh ngược pha | Mây trôi |
| W7 | Bếp đá trên bục an toàn, dung nham ở xa | + bếp đá lớn, than hồng (đỏ dịu lên xuống), giá que nướng | Gấu giơ que nướng vào lửa | Tàn lửa |
| W8 | Cây lớn, trăng, sao lấp lánh chậm | + dây đèn vàng, kỷ vật hành trình | Hổ tựa vào Gấu | Đom đóm |

Lều chỉ ở cuối W1, W3; dây đèn chỉ ở cuối W1, W8 (có test). Từ v3.1 cuối World W2–W7 có thêm **dây cờ đuôi nheo** (tĩnh, đặt tránh mặt trời/trăng); W1/W8 đã có dây đèn.

**Camera khu nghỉ (v3.1):** chỉ phần vẽ: Gấu, Hổ, lửa trại (và que nướng, bình nước, giọt nước, trái tim) phóng **×1,45 ở cuối màn 1–4** (gần, ấm cúng) và **×1,3 ở cuối World** (lùi ra để thấy đồ trang trí); chỗ ngồi giãn theo cùng tỉ lệ quanh lửa. Không đổi kích thước/hitbox/state engine (test `campsite.test.js` kiểm state trước/sau khi vẽ). Cuối World có thêm quầng ấm rộng quanh lửa (tĩnh, không nhấp nháy). Ảnh: `docs/evidence/campsite/w{1..8}-{rest,final}.png` (chụp từ `?camp`, cùng renderer với game).

## 3. Màn kết quả — End Screen v3 (thay bảng v2)
Bám mockup `two-paws-end-screen-v3.html`. Một bố cục thống nhất: **cảnh nghỉ ở trên là trọng tâm**, kết quả ngắn bên dưới, CTA ở giữa. Không còn panel dài bên phải, không có bảng chi tiết mặc định.

| Giao diện | Nội dung |
|---|---|
| **1. Cuối màn 1–4** | "Màn chơi hoàn thành" · **Cùng nghỉ một chút nào!** · `W?-0x · tên màn`. Thẻ Gấu, thẻ Hổ (avatar vẽ bằng chính `animal()`), Thời gian · Điểm đội · Hồi sinh, một dòng danh hiệu. CTA **Đi tiếp →** / **↻ Chơi lại màn**. Nút phụ có icon (v3.1): Chi tiết màn · Ngắm cảnh · Về chọn màn (Online: Rời phòng). |
| **2. Cuối World (màn 5)** | "Hành trình hoàn thành" · **Hoàn thành World N!** · câu riêng của theme. Tổng điểm Gấu / Hổ cả World, tổng thời gian (chỉ khi đủ số liệu), điểm đội, "x/5 màn". CTA chính theo World kế: **Sang World N+1 →** / **Về chọn màn** (Online: **Về Menu**) khi World kế chưa mở / **Kết thúc hành trình** (W8). Nút phụ **↻ Chơi lại màn 5** (chỉ màn 5, không reset cả World). Nút phụ có icon: Tổng kết World · Ngắm cảnh. |
| **3. Chi tiết / Tổng kết World** | Giao diện riêng, chỉ mở khi bấm. Đầu trang + **← Quay lại** (Esc cũng quay lại). Ảnh thu nhỏ của chính khu nghỉ đang vẽ (chép từ canvas, không chạy renderer thứ hai), thẻ điểm + thống kê, bảng nhẹ "Thành tích Gấu & Hổ", danh sách "Hành trình 5 màn" (trạng thái số liệu + thời gian từng màn). CTA **Về khu nghỉ** / **Về chọn màn** (Online: Rời phòng). |

- **HUD:** khi đang ở khu nghỉ ẩn nút "↻ Chơi lại" trên thanh trên (đã có ở CTA). "Chơi lại màn" ở CTA luôn hỏi xác nhận (hộp dùng chung).
- **Ngắm cảnh:** ẩn phần kết quả ngắn, cảnh to ra (desktop tới 1400 px), giữ Ready + CTA + nút "Hiện kết quả". Không reset cảnh, điểm, giờ, Ready. Mỗi lần vào khu nghỉ của màn mới thì mở lại kết quả.
- **Kích thước cảnh:** `fit()` tính cho cảnh to nhất mà phần kết quả + CTA vẫn nằm trong màn hình; màn quá thấp thì giữ cảnh ≥ 40% chiều cao và cho cuộn (footer trong luồng, không sticky đè lên điểm). Phần kết quả rộng bằng cảnh (tối thiểu 660 px). Còn dư chỗ (điện thoại dọc) thì cả khối căn giữa theo chiều dọc.
- **Điện thoại ngang thấp (≤ 520 px):** bố cục gọn riêng: cảnh bên trái, cột kết quả bên phải. Từ v3.1 **không còn thanh cuộn** trong cột: ẩn nhãn nhỏ, câu phụ, nhãn dưới điểm, ghi chú dài (xem ở "Chi tiết màn"); danh hiệu tối đa 2 dòng; 3 nút phụ cùng một hàng.
- **Điện thoại dọc rất thấp (≤ 620 px, ví dụ 320×568):** rút gọn tương tự để Ready + 2 CTA + nút phụ nằm trọn trong màn hình; bỏ gợi ý phím trên nút Ready khi quá hẹp.
- **Avatar thống nhất (v3.1):** thẻ điểm và nút Ready dùng cùng avatar vẽ thật (`drawAvatar`) ở mọi kích thước (chỉ nhỏ lại, không ẩn). Dòng danh hiệu đổi emoji nhân vật thành tên ("Gấu: …", "Hổ: …", "Gấu & Hổ: …") để vẫn rõ danh hiệu thuộc về ai.
- **Số liệu thật, không bịa:**
  - Màn 1–4: sổ điểm `ledger` của engine (Online: bản server gửi), `deathCount`, thời gian màn (Solo/Local đếm tick mô phỏng; Online server đếm).
  - Màn không có vật phẩm/puzzle tính điểm (W1 hiện tại) hiện "—" + "Không tính điểm", không giả 0 điểm. Online màn không tính điểm: server không gửi sổ điểm → chỉ dùng `deathCount`.
  - Tổng kết World: lượt thắng gần nhất của từng màn **trên thiết bị này** (`localStorage.twoPawsJourney`, ghi đè theo màn). "x/5 màn" đếm màn **có số liệu**, không suy ra từ việc thắng màn 5 hay từ tiến trình mở khóa. Thiếu màn → ghi "Tổng chỉ gồm x/5 màn có số liệu trên thiết bị này"; thời gian tổng "—" khi thiếu.
  - **Danh hiệu cả World chỉ khi đủ số liệu cả 5 màn.** "Dẫn điểm / Đồng hạng cả World" chỉ ở Co-op và khi có điểm.
  - **Solo không xếp hạng đối kháng:** chỉ giữ danh hiệu chung "Cặp đôi hoàn hảo", bảng chi tiết không tô ai hơn, ghi "Solo · chỉ thống kê, không công bố người thắng".
- Giỏ vật phẩm trong cảnh chỉ vẽ khi **thật sự** đã nhặt (màn 1–4: số vật phẩm màn đó; cuối World: tổng các màn đã lưu), tối đa 6 biểu tượng.
- Trên cảnh có nhãn `mã màn · tên` (trái trên) và tên khu nghỉ (phải dưới), vẽ trong canvas.
- Không tự chuyển màn. Nghỉ bao lâu cũng được.
- Tutorial / Lab giữ thẻ cũ (`#winBtns`, `#results`).

## 4. Ready System
| Chế độ | Xác nhận | Phím |
|---|---|---|
| Solo | Một lần: bấm "Đi tiếp" | Enter / phím cách |
| Local Co-op | Gấu và Hổ mỗi người bấm "Sẵn sàng" (hủy được), rồi "Đi tiếp" | Gấu **S**, Hổ **↓**, Enter = Đi tiếp |
| Online | Mỗi máy chỉ có nút ready của **vai mình**; vai kia chỉ hiện trạng thái | S hoặc ↓ = ready của mình, Enter = Đi tiếp |

Không thêm nút nào vào lúc đang chơi; nút cảm ứng di chuyển ẩn khi ở khu nghỉ (sau khi thắng engine không nhận input nữa).

**Server (Online):**
- `r.camp = {e, bear, tiger}`; `e` (epoch) tăng ở mỗi `next` / `reset` / `retry` (retry khi đã thắng bị bỏ qua).
- `POST /api/ready {code, token, on, epoch}`: chỉ đổi ready của vai có token đó. Sai kiểu → 400; epoch cũ → 409 `{stale:true}`; chưa thắng → 409.
- `POST /api/next {…, epoch}`: epoch khác hiện tại → 200 `{stale:true}` và **không làm gì** (gửi trùng / song song / đến muộn chỉ chuyển một lần). Màn World: cần `epoch` và cả hai ready, kiểm tra lại ngay lúc nhận lệnh. Màn không thuộc World: luật cũ (không cần ready), epoch tùy chọn.
- Mất luồng SSE hoặc rời phòng → ready của người đó = false. Nối lại → nhận đúng trạng thái từ gói SSE kế tiếp.
- Gói SSE khi đã thắng có `camp: {e, bear, tiger, ms}` (`ms` = thời gian màn theo tick server).

**Màn cuối World:** World kế có màn → "Sang World N+1 →" (cần ready như thường). World kế chưa có màn → "World N+1 chưa mở trong bản hiện tại.", nút "Về chọn màn" (Online: "Về Menu", rời phòng); không cần Ready nên ẩn hai nút Ready. World 8 → "Kết thúc hành trình".

**Bàn phím ở khu nghỉ:** Enter (Solo thêm phím cách) = Đi tiếp, chỉ khi focus ở "Đi tiếp" hoặc không ở nút nào; đang focus nút khác (Chơi lại, Ngắm cảnh, link…) thì Enter/phím cách bấm đúng nút đó. Ở giao diện chi tiết, Enter không đi tiếp; Esc quay lại khu nghỉ.

## 5. Kiểm thử (12/12/2026)

### Tự động
- `npm test` trước khi sửa: **499/499 Node Pass + 34/34 integration Pass**.
- `npm test` sau khi sửa: **514/514 Node Pass** (499 cũ + 15 mới) **+ 34/34 integration Pass**.
- Mới: `tests/campsite.test.js` (7): đủ 8 × 2 biến thể, mọi đạo cụ dùng helper chung, lều/dây đèn đúng World, fallback W1, độ sáng đèn trong [0,1] và không đổi gắt, vẽ 192 tổ hợp không lỗi và **không đổi state engine**, giới hạn hạt.
- Mới: `tests/online-camp.test.js` (8, server thật + 2 client SSE, màn dựng riêng `tests/fixtures/camp-levels.js` nạp qua biến môi trường `TWO_PAWS_TEST_LEVELS` chỉ dùng cho test): ready theo vai, hủy ready, dữ liệu sai/token sai/epoch cũ, mất kết nối hủy ready và nối lại đúng trạng thái, 3 lệnh `next` song song → chuyển đúng một màn, ready cũ không áp sang màn mới, reset xóa ready, retry khi đã thắng không đổi gì, Tutorial giữ luật cũ.

### Thủ công trong trình duyệt nhúng (localhost)
| Mục | Kết quả |
|---|---|
| 16 cảnh qua `?camp` | Pass (ảnh trong `docs/evidence/campsite/`) |
| Local: S / ↓ ready, hủy, Enter khi chưa đủ không đi, đủ thì sang đúng 1 màn, ready + đồng hồ reset | Pass |
| Solo W2-01: nhặt 2 vật phẩm thật → điểm 100/100, giỏ 2 pha lê trong cảnh, một lần bấm đi tiếp | Pass |
| Solo W2-05: tổng kết World, "World 3 sắp ra mắt", "Về chọn màn" mở hộp chọn màn | Pass |
| Online 2 tab (server phụ với màn thắng ngay): mỗi tab chỉ bấm được ready của mình, bên kia thấy trạng thái, Enter chuyển 1 màn, màn mới ready trống | Pass |
| Online: tab Hổ đóng luồng → ready Hổ bị hủy, "Đi tiếp" khóa, banner; tải lại tab Gấu → khôi phục đúng epoch/ready | Pass |
| Tutorial T01 vẫn dùng thẻ cũ + `#winBtns` | Pass |
| 390×844, 320×568 dọc; 844×390 ngang: không tràn ngang, mọi nút ≥ 44 px; ẩn bảng điểm làm khung chơi to ra (ngang 541 → 625 px) | Pass |
| Tắt chuyển động: hai khung hình giống hệt (0 px khác) | Pass |
| Chi phí vẽ khu nghỉ (CPU, máy dev): 0,05–0,21 ms/khung tùy cảnh | Đo được (1 lần khựng 4,97 ms khi đo lần đầu, đo lại 0,16–0,21 ms) |

### Not Tested
- Chơi thật hết một màn World 1/2 bằng tay tới khu nghỉ (đã dùng dịch chuyển nhân vật tới đích trong trình duyệt; engine vẫn tự xét thắng).
- Online thật với màn W1/W2 thật trên hai thiết bị, mạng thật; FPS trên điện thoại thật (trình duyệt nhúng bị giới hạn khung hình khi pane ẩn, số FPS ở đó không dùng được).
- `prefers-reduced-motion` của hệ điều hành (chỉ kiểm nút tắt chuyển động; mặc định đọc media query theo mã).
- Bàn phím thật / cảm ứng thật cho nút ready (đã thử bằng phím giả lập và click).

## 6. Known issues
- Khi tắt chuyển động, mắt Gấu/Hổ vẫn chớp (do `animal()` dùng đồng hồ riêng; `animal()` là phần đã chốt nên không sửa).
- Tổng kết World dựa trên lượt thắng gần nhất **trên thiết bị này**, không theo "cùng một cặp / cùng lượt chơi". Online: thời gian của màn không tính điểm (W1) không được lưu vào hành trình (server không gửi sổ điểm cho màn đó), nên tổng thời gian World 1 có thể thiếu.
- W1 hiện chưa có vật phẩm → cảnh cuối World 1 không có giỏ quả rừng (đúng quy tắc "không nhặt thì không hiện").
- Hành động nghỉ là bản đơn giản hóa bằng transform (nghiêng, nhấp nhô, chăn, que nướng, bình nước); chưa có animation riêng cho tay/chân.
- Âm thanh: game chưa có audio, chỉ có hook `onCampAmbience(theme, final)` (mặc định không làm gì).

## 7. Regression risk
- **Server `next` đổi luật ở màn World**: client cũ (đang mở trang trước khi deploy) bấm "Đi tiếp" sẽ bị 409 ở màn World cho tới khi tải lại trang. Tutorial/Lab không ảnh hưởng.
- `broadcast()` giữ một lần `snapshot()` như cũ; gói chỉ to thêm khi đã thắng.
- `game-core.js` có thêm nhánh `TWO_PAWS_TEST_LEVELS` (không đặt biến này thì y như cũ).
- Bố cục `.play` đổi sang hàng ngang khi ở khu nghỉ (màn ngang): đã thử 3 cỡ màn hình, chưa thử Safari iOS (safe-area, thanh địa chỉ).

## 8. End Screen v3 — kiểm thử (12/12/2026)
Mockup: gói `two-paws-end-screen-v3-claude.zip` (HTML + 4 ảnh). Bộ chọn World/chế độ, tab 01/02/03 và nút giả lập Ready trong mockup **không** đưa vào game. Dữ liệu minh họa của mockup không dùng; mọi số trên ảnh dưới đây là số engine/server trả về.

### Tự động
- `npm test` sau khi sửa: **514/514 Node Pass + 34/34 integration Pass** (không thêm test mới: thay đổi chỉ ở giao diện client).

### Thủ công trong trình duyệt nhúng (localhost)
Cách đưa tới khu nghỉ: Solo/Local dịch chuyển Gấu/Hổ tới từng vật phẩm để engine tự nhặt và tính điểm, rồi đặt `won = true`. Online: server phụ (cổng 3100) nạp bản sao `levels.js` trong đó các màn W2 xuất phát ngay ở đích (cùng cách với `tests/online-camp.test.js`), 2 tab Gấu/Hổ.

| Mục | Kết quả |
|---|---|
| Desktop 1280×900: cuối màn W2-03, cuối World W2-05, tổng kết World — không cuộn, không tràn ngang | Pass (`01`, `02`, `03`) |
| Laptop 1366×768: cuối màn không cuộn, CTA trong màn hình, cảnh 763 px (Solo) / 639 px (Local, có hàng Ready) | Pass (`08`) |
| Mobile dọc 390×844: cuối World không cuộn, 2 CTA 178×50 px bằng nhau; tổng kết cuộn dọc, không tràn ngang | Pass (`04`, `05`) |
| Mobile dọc 320×568 (Solo): CTA 143×46 px, cùng hàng, nằm trong màn hình; chỉ link phụ cần cuộn 53 px | Pass (`06`) |
| Mobile ngang 844×390 (Local W2-03, W2-05): CTA + Ready luôn hiện; phần điểm cuộn trong cột (dư ~6 px ở Local) | Pass (`07`) |
| Ngắm cảnh: ẩn kết quả, cảnh 1056×517 (1366×768), Ready (Gấu đã sẵn sàng) giữ nguyên, "Hiện kết quả" mở lại | Pass (`09`) |
| Chi tiết → Quay lại (nút, Esc): về đúng khu nghỉ, focus về "Xem chi tiết", Ready giữ nguyên | Pass |
| HUD không còn "↻ Chơi lại" khi ở khu nghỉ; "Chơi lại màn" ở CTA mở hộp xác nhận, Hủy giữ nguyên | Pass |
| Local: 0/2 → Gấu sẵn sàng → mở/đóng chi tiết → vẫn 1/2 → Hổ → "Đi tiếp" bấm 2 lần chỉ sang 1 màn | Pass |
| Online 2 tab: mỗi tab chỉ bấm được ready vai mình, bên kia thấy "đã sẵn sàng ✓"; chi tiết/quay lại không mất ready; "Đi tiếp" + gọi API trùng chỉ sang 1 màn, màn mới ready trống | Pass |
| Online W2-05: "Về Menu", ẩn Ready, "World 3 chưa mở…"; "Chơi lại màn 5" hỏi xác nhận, server reset (epoch mới, ready trống); "Về Menu" rời phòng | Pass (`10`) |
| W1-04 / W1-05 (Local): "—" + "Không tính điểm", W1-05 nút "Sang World 2 →", ghi "Tổng chỉ gồm 2/5 màn có số liệu", không danh hiệu cả World | Pass |
| Solo: không có danh hiệu so Gấu–Hổ (kể cả đồng hạng), ghi "không xếp hạng đối kháng" | Pass |
| Bàn phím thật (phím Return của trình duyệt nhúng): focus "Chơi lại" + Enter → hộp xác nhận, không đi tiếp; Enter ở "Đi tiếp" → sang đúng 1 màn | Pass |
| Tutorial T03 vẫn dùng thẻ cũ + `#winBtns`, nút Chơi lại trên HUD còn; Lab V01 vẫn dùng bảng `#results` | Pass |

Ảnh: `docs/evidence/end-screen-v3/` (01–10). Ảnh chụp từ trình duyệt nhúng, đã thu nhỏ theo khung pane. Ảnh `10` chụp trước khi sửa: lúc đó còn hiện "Đồng hạng cả World" khi cả hai 0 điểm; bản hiện tại chỉ hiện dẫn điểm/đồng hạng khi có điểm (chưa chụp lại).

### Đối chiếu với mockup v3
- Giống: thứ tự cảnh → nhãn nhỏ → tiêu đề lớn → câu phụ → hàng thẻ Gấu/Hổ + 3 chỉ số → dòng thông điệp → vạch → trạng thái → 2 CTA bằng nhau ở giữa → hàng link; tổng kết: đầu trang + Quay lại, ảnh cảnh + thẻ điểm, 2 thẻ "Thành tích Gấu & Hổ" / "Hành trình 5 màn", 2 CTA.
- Khác có chủ ý: không có khung "Two Paws / World · x/5 / ♥ Cùng nhau" riêng (dùng HUD sẵn có: Menu + "World N · x/5"); avatar là `animal()` của game; nhãn "Hoàn thành" ở cuối World đếm màn **có số liệu**; Co-op có thêm hàng Ready; màn thấp/ngang có bố cục gọn riêng.

### Not Tested
- `prefers-reduced-motion` bật thật ở hệ điều hành (trình duyệt nhúng không giả lập được; mã đọc media query và nghe sự kiện `change`).
- Điện thoại / máy tính bảng thật, Safari iOS (safe-area, thanh địa chỉ), cảm ứng thật; chỉ dùng giả lập kích thước + UA di động của trình duyệt nhúng.
- Hai thiết bị thật trên mạng thật cho Online (chỉ 2 tab cùng máy, server phụ).
- Chơi tay trọn một màn tới khu nghỉ (đã dịch chuyển nhân vật; engine vẫn tự nhặt vật phẩm và tính điểm).
- World 8 "Kết thúc hành trình" và "Sang World N+1" từ World 2 (W3 chưa có màn, task này không làm World 3).

### Known issues (v3)
- ~~Laptop 1366×768 có hàng Ready: hàng link phụ có thể cần cuộn nhẹ.~~ v3.1 đo lại: không cuộn.
- ~~Ngang 844×390 Local: phần điểm dư ~6 px nên có thanh cuộn nhỏ trong cột kết quả.~~ Đã sửa ở v3.1 (không còn thanh cuộn).
- Ảnh thu nhỏ ở giao diện tổng kết chép từ canvas mỗi khung hình (cảnh vẫn vẽ ẩn phía sau); chi phí nhỏ nhưng chưa đo trên điện thoại thật.
- "x/5 màn" và tổng World dựa trên dữ liệu **thiết bị này** và lượt thắng gần nhất, có thể trộn Solo/Co-op (mỗi màn ghi rõ "chơi một mình" trong danh sách). Tách theo phiên/chế độ là task riêng (không đổi schema trong task này).

## 9. End Screen v3.1 Polish — kiểm thử (13/12/2026)
Thay đổi: cảnh hang W2 (trần, nhũ đá, vòm đá, vách nhiều lớp theo phong cách `drawCaveBack` khi chơi), camera khu nghỉ ×1,45 / ×1,3, dây cờ cuối World, avatar thật ở nút Ready, nút phụ có icon thay link gạch chân, bố cục ngang không thanh cuộn, bố cục dọc rất thấp. Không đổi engine, levels, server, transport, Ready, điểm, checkpoint, tiến trình. Không đưa lại nút đèn / chuyển động.

### Tự động
- `npm test`: 514/514 Node + 34/34 integration — Pass. `campsite.test.js` 7/7 (16 cảnh vẽ không lỗi, không đổi state engine, giới hạn hạt, lều / dây đèn đúng World).

### Số liệu — kiểm bằng **input thật**, không dịch chuyển
Ghi input từng tick của lời giải W2 có sẵn trong test (`tests/helpers/w2-solutions.js`: đi cả đường phụ + mini game), phát lại trên **engine của trang** (Local, `step(1/120)` và đếm giờ y như vòng lặp chính), rồi đi qua 5 màn bằng chính nút Ready ×2 → "Đi tiếp". So với cùng input chạy trên engine server (`game-core`):

| Màn | Thời gian (engine server) | UI | Điểm Gấu / Hổ / đội | Puzzle giải | Kết quả |
|---|---|---|---|---|---|
| W2-01 | 141 700 ms | 02:22 | 620 / 600 / 700 | 3 | Pass |
| W2-02 | 136 108 ms | 02:16 (136 208 ms: +12 tick chờ thật trước khi phát lại) | 850 / 850 / 500 | 3 | Pass |
| W2-03 | 138 558 ms | 02:19 | 720 / 700 / 600 | 2 | Pass |
| W2-04 | 156 592 ms | 02:37 | 715 / 715 / 500 | 1 | Pass |
| W2-05 | 146 375 ms | 02:26 | 820 / 800 / 900 | 2 | Pass |
| **Cả World** | tổng 719 600 ms | **12:00** | **3725 / 3665 / 3200** | **11** | Pass |

- Bảng tổng kết: vật phẩm 36/37, mini game 125/65, thắng mini 4/0, góp puzzle 9/27, kho báu chung 9: khớp tổng từng màn — Pass.
- Danh hiệu: "Vua săn kho báu" đồng hạng khi (điểm − mini) bằng nhau (W2-01: 600 = 600) → "Gấu & Hổ"; "Bộ não của team" theo `brain`; "Xe ôm tận tâm" khi cõng ≥ 3; cả World: "Trọn vẹn 5 màn", "Cả World không hồi sinh lần nào", "Gấu dẫn điểm cả World" (3725 > 3665) — Pass.
- Solo W2-03 (cùng input, `setSolo`): điểm giống, thắng mini 0/0, chỉ "Cặp đôi hoàn hảo", ghi chú "không xếp hạng đối kháng", không Ready — Pass.

### Online (2 tab, server phụ cổng 3100 với file màn test: W2 xuất phát ngay ở đích → **dữ liệu giả lập**, điểm 0)
- Gấu tạo phòng W2, Hổ vào bằng mã; Ready từng bên; W2-01 → W2-05 bằng Ready + "Đi tiếp", mỗi lần đúng 1 màn (cả khi gửi thêm `next` trùng) — Pass.
- Hai client hiện **giống hệt**: `campNet.ms`, epoch, điểm, thời gian, danh hiệu, trạng thái, Ready (bên mình / bên kia) ở mọi màn — Pass.
- Màn 5: "Về Menu", ẩn Ready, "World 3 chưa mở…"; Gấu bấm "Về Menu" → Hổ nhận "Phòng đã đóng" — Pass.

### Bố cục (đo bằng `getBoundingClientRect`, không thanh cuộn = `scrollHeight − clientHeight = 0`)
| Kích thước | Kết quả | Ảnh |
|---|---|---|
| 1280×800 Local, màn 1–4 / cuối World / tổng kết | Pass | `end-screen-v3.1/01`, `02`, `03` |
| 1366×768 Local có Ready: cả trang không cuộn, nút phụ trong màn hình | Pass | — |
| 844×390 ngang Local có Ready: cột kết quả không cuộn | Pass | `04` |
| 667×375 ngang Local có Ready: không cuộn | Pass | — |
| 390×844 dọc Local | Pass | `05` |
| 320×568 dọc Local có Ready: Ready + 2 CTA + 3 nút phụ trong màn hình, không cuộn | Pass | `06` |
| Online Gấu desktop / Hổ ngang 844×390 (dữ liệu giả lập) | Pass | `07`, `08` |

Ảnh `01`–`06` dùng **số liệu thật** từ phát lại input (thời gian là thời gian mô phỏng của lượt phát lại). Ảnh `07`–`08` dùng **dữ liệu giả lập** (màn test xuất phát ở đích nên điểm 0, thời gian 00:00).

### Not Tested
- Điện thoại / máy tính bảng thật, Safari iOS, cảm ứng thật; `prefers-reduced-motion` thật.
- Online trên hai thiết bị thật; Online với điểm thật (server phụ dùng màn rút gọn).
- Người chơi tay trọn một màn (phát lại input của lời giải test là input thật nhưng không phải người bấm).

### Known issues (v3.1)
- 667×375 ngang: dòng danh hiệu có thể bị cắt còn 1 dòng (xem đủ ở "Chi tiết màn"); nút Ready xuống 2 dòng khi có gợi ý phím (máy cảm ứng không hiện gợi ý).
- Hai tab Online cùng máy dùng chung `localStorage` nên nhật ký World của hai bên là một; trên hai thiết bị thật mỗi máy tự lưu.
