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
- Tùy chọn trong bảng: **Hiệu ứng đèn** (tắt = bóng tắt màu, không quầng sáng) và **Chuyển động** (tắt = cảnh đứng yên hoàn toàn). Lưu ở `localStorage.twoPawsCamp`. Mặc định "Chuyển động" theo `prefers-reduced-motion`.

## 2. Bảng 8 World × 2 biến thể (đã làm)

| World | Cuối màn 1–4 | Cuối World | Hành động nghỉ (đơn giản hóa bằng transform) | Hạt |
|---|---|---|---|---|
| W1 | Lửa, 2 cây, khúc gỗ | + lều tam giác, dây 13 đèn vàng, giỏ quả rừng (nếu có nhặt) | Hai bạn nghiêng nhẹ về phía lửa | Lá rơi |
| W2 | Vòm hang, 2 cụm pha lê, đèn lồng | + 3 cụm pha lê, đèn lồng thứ 2, hộp pha lê; không lều | Hổ ngước nhìn, nhấp nhô chậm | Nước nhỏ giọt |
| W3 | Lửa giữa tuyết, chăn, 2 cốc cacao | + lều phủ tuyết, đèn vàng trong lều | Quấn chăn; hơi nóng bốc từ cốc | Tuyết rơi |
| W4 | Bến gỗ trên nước, bếp đá | + mái lá, đèn dầu, hoa súng; không lều | Hổ lắc nước mỗi 4,5 s (giọt nước văng) | Đom đóm, gợn sóng |
| W5 | Lửa, bình nước | + mái vải du mục (lay nhẹ), thảm, rương | Gấu giơ bình uống theo nhịp 6 s | — (hoàng hôn tĩnh) |
| W6 | Đảo nổi, lửa trại | Đảo rộng hơn, 2 đệm nghỉ, sao nhỏ lơ lửng; không lều/dây đèn | Hai bạn bồng bềnh ngược pha | Mây trôi |
| W7 | Bếp đá trên bục an toàn, dung nham ở xa | + bếp đá lớn, than hồng (đỏ dịu lên xuống), giá que nướng | Gấu giơ que nướng vào lửa | Tàn lửa |
| W8 | Cây lớn, trăng, sao lấp lánh chậm | + dây đèn vàng, kỷ vật hành trình | Hổ tựa vào Gấu | Đom đóm |

Lều chỉ ở cuối W1, W3; dây đèn chỉ ở cuối W1, W8 (có test). Ảnh: `docs/evidence/campsite/w{1..8}-{rest,final}.png` (chụp từ `?camp`, cùng renderer với game).

## 3. Bảng kết quả
- Hiện: điểm Gấu, điểm Hổ (thẻ riêng), thời gian, điểm đội, số lần hồi sinh, danh hiệu, bảng chi tiết (gập được), tổng kết World ở màn 5.
- Màn không có vật phẩm/puzzle tính điểm (W1 hiện tại) hiện "—" và ghi rõ lý do, không bịa 0 điểm. Online màn không tính điểm: server không gửi sổ điểm → chỉ dùng `deathCount` cho danh hiệu "Cặp đôi hoàn hảo".
- Giỏ vật phẩm trong cảnh chỉ vẽ khi **thật sự** đã nhặt (màn 1–4: số vật phẩm màn đó; cuối World: tổng các màn đã lưu trên thiết bị), tối đa 6 biểu tượng. Không inventory, không cộng điểm.
- **Ẩn bảng điểm**: thu bảng còn một thanh (ready + nút), khung chơi to ra; không xóa kết quả, không đổi ready.
- **Tổng kết World** (màn 5): lượt thắng gần nhất của từng màn trên thiết bị này (`localStorage.twoPawsJourney`, mỗi màn một bản ghi, ghi đè nên reconnect/retry/mở lại bảng không cộng trùng). Màn chưa có số liệu được liệt kê; thời gian tổng ghi rõ "chỉ x/5 màn có số liệu".
- Không tự chuyển màn. Nghỉ bao lâu cũng được.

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

**Màn cuối World:** World kế có màn → "Tiếp tục World N+1 →" (cần ready như thường). World kế chưa có màn → "World N+1 sắp ra mắt", nút "Về chọn màn" (Online: "Về Menu", rời phòng). World 8 → "Kết thúc hành trình".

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
