# Two Paws — Gameplay Expansion v2: báo cáo theo milestone

Nguồn yêu cầu: `two-paws-gameplay-v2-handoff.md` (spec chính), `two-paws-gameplay-v2.html` (mockup UI/luật điểm, không phải engine), `two-paws-gameplay-v2-prompt.md`.
Nhánh làm việc: `gameplay-v2` (tách từ `w1-levels` @ `00b1e5d`, chứa `main` @ `b488e87` + báo cáo chơi W1 trong trình duyệt). Chưa commit/push gì của v2 trước khi nghiệm thu.

Quy ước báo cáo: **Pass** = đã chạy thật và đạt; **Fail** = đã chạy và không đạt; **Not Tested** = chưa chạy.

---

## M0 — Baseline (11/12/2026)

**Phiên bản / commit gốc:** `package.json` 0.5.1 · HEAD `00b1e5d` (= `main` `b488e87` + 1 commit tài liệu).

**Regression baseline — `npm test` (Node 18+, Windows 11):**

| Bộ test | Kết quả |
|---|---|
| Node `--test` (12 file: levels, engine-parity, checkpoints, skills, world1, world1-levels, obstacles, terrain, netsync, net, stability, online-labs) | **Pass** 285/285 test, 38 suite, 0 fail, ~32 s |
| `tests/integration.py` (server HTTP/SSE thật: đồng bộ, reset, retry, reconnect, bảo mật, rate limit) | **Pass** 34/34 |

**Kiểm tra mechanic có sẵn (đọc source, không sửa):**
- Engine một nguồn `public/engine.js`, server nạp qua `game-core.js` (`new Function`), client dùng trực tiếp. 120 Hz, không random, không `Date.now` trong luật → server và client ra cùng kết quả.
- Có sẵn đủ cho W2-01 mà không cần mechanic mới: hộp đẩy (`box`), nút giữ (`pads`, `who: bear|tiger|any|box`), cần gạt (`levers`), tường/cửa theo biểu thức (`walls.on`), sàn nứt + Ground Slam (`cracks`), công tắc dậm (`slamPads`), cầu giữ nút (`bridges`), checkpoint nhiều cờ + camera chia đoạn (`cp`, `cams`, `spawns`), 12 obstacle (mover ×4 chế độ, counter = thang máy đối trọng với trọng lượng Gấu 3 / Hổ 1, seesaw, fragile, spikes, rocks có cảnh báo, tgate, wind, flood), 6 terrain.
- Tiến trình: `localStorage.twoPawsProgress = {tutorial, adventure}` (chỉ số màn cao nhất đã mở trong nhóm). Online: server chỉ cho tạo phòng ở màn đầu một nhóm (`GROUP_STARTS`), người vào sau không bị khóa theo tiến trình.
- Snapshot Online chứa toàn bộ trạng thái engine; client Online chỉ `loadState` (không mô phỏng) trừ khi bật `?predict=1` (mặc định tắt).
- Chưa có: World (ngoài nhóm Tutorial/Adventure), vật phẩm, điểm, puzzle logic, mini game, màn kết quả.

**Ràng buộc giữ nguyên:** không đổi transport SSE + POST, không bật prediction mặc định, không đổi vật lý/kỹ năng/obstacle/terrain hiện có, không đổi ID/tiến trình/lời giải cũ.

---

## M1 — World schema + chọn World + tiến trình (11/12/2026)

**Đã làm**
- `public/levels.js`: `levels.worlds` = 8 World (số, nhóm màn, tên, vật phẩm, puzzle, mini game, bảng màu riêng). World 1 giữ nhóm `adventure` và gắn `world: 1` cho W1-01…05; World 2 dùng nhóm `w2` (mảng `world2` còn rỗng, W2-01 vào ở M5); World 3–8 chưa có màn.
- `public/game.js`: cảnh vẽ theo bảng màu World của màn (`worldOf`); World 1/Tutorial/Lab dùng đúng mã màu cũ (test khóa lại). `drawWorldArt` vẽ thẻ World bằng chính `animal()` (Gấu/Hổ không đổi tạo hình). Câu "Hoàn thành màn …" dùng cho mọi World.
- `public/app.js`:
  - Tiến trình theo nhóm (`tutorial`, `adventure`, `w2`…) + `cleared[nhóm]` khi thắng màn cuối. Đọc được cả định dạng cũ `{openLevel}` và `{tutorial, adventure}`.
  - World 2+ chỉ mở khi World trước đã `cleared`; World chưa có màn luôn là "Sắp ra mắt", không tự mở.
  - Hộp chọn màn: mục Tutorial như cũ + mục "Adventure · 8 World" (lưới thẻ Chơi được / 🔒 Đang khóa / Sắp ra mắt, mô tả World, danh sách màn).
  - HUD ghi "World n · k/5".
  - Online: nút "Adventure" đổi tên "World 1"; World 2+ có màn thì tự thêm nút. Không khóa theo tiến trình thiết bị (giữ luật cũ của server: chỉ tạo phòng ở màn đầu nhóm).
- `public/style.css`, `public/index.html`: lưới thẻ World co giãn (2 cột điện thoại dọc, 4 cột máy tính/điện thoại ngang), hộp chọn màn rộng tới 560 px.
- `tests/worlds.test.js` (5 test), thêm vào `npm test`.

**Checklist M1**

| Hạng mục | Kết quả |
|---|---|
| 8 World hiển thị đúng trạng thái (W1 chơi được, W2–W8 Sắp ra mắt vì chưa có màn) | **Pass** (trình duyệt, ảnh `docs/evidence/gameplay-v2/m1-picker-desktop.jpg`) |
| Tiến trình W1 cũ giữ nguyên (`{tutorial:1, adventure:0}` → Tutorial 2/8 · World 1 1/5); Tutorial độc lập | **Pass** (trình duyệt) |
| Thắng W1-05 ghi `cleared.adventure`; màn cuối hiện ✓ (sửa phát hiện "màn cuối không bao giờ có ✓" của báo cáo trước) | **Pass** (trình duyệt) |
| Không tự mở World chưa có nội dung | **Pass** (W2 vẫn "Sắp ra mắt" dù `cleared.adventure`) |
| Mở W2 sau khi qua W1-05 (khi W2 đã có màn) | **Not Tested**: W2 chưa có màn; kiểm tra ở M5 |
| Online: lựa chọn Tutorial / World 1, không khóa người vào sau | **Pass** (hiển thị); tạo phòng World 2 **Not Tested** (chưa có màn) |
| Màn W1 trông như cũ (bảng màu World 1 = mã màu cũ) | **Pass** (test + ảnh `m1-w1-01-unchanged.jpg`) |
| Điện thoại dọc 375×812 (2 cột, không tràn ngang), ngang 812×375 (4 cột) | **Pass** (giả lập khung trong trình duyệt; ảnh `m1-picker-mobile-portrait.jpg`) · thiết bị thật **Not Tested** |
| Regression `npm test` | **Pass** 290/290 Node + 34/34 integration |

**Known issues / rủi ro**
- Người chơi đã thắng W1-05 *trước* bản này không có cờ `cleared.adventure` (bản cũ không lưu). Họ phải thắng lại W1-05 một lần để mở World 2. Không thể suy ra từ dữ liệu cũ (chỉ lưu "màn cao nhất đã mở").
- Online vẫn chỉ tạo phòng ở màn đầu mỗi nhóm (như cũ); chọn màn giữa World trong Online chưa có (ngoài phạm vi spec).
- Regression risk thấp: engine/server không đổi ở M1; thay đổi nằm ở giao diện, tiến trình và màu cảnh (khóa bằng test).

---

## M2 — Vật phẩm + sổ điểm (ledger) + HUD điểm + snapshot + reset (11/12/2026)

**Đã làm**
- `public/engine.js` (một nguồn cho server và client):
  - `L.items = [{ id, kind, x, y, score?, who? }]`. Loại: `berry` 10, `coin` 20, `honey` 50, `crystal` 100, `chest` 200, `piece` 0. Đây là số đề xuất trong spec; từng vật phẩm ghi đè được bằng `score`.
  - `who`: `any` · `bear` · `tiger` · `both` (rương chung: cả hai cùng đứng sát mới mở, điểm vào quỹ đội).
  - Nhặt do engine quyết định trong `step()` (Online là server). Client chỉ gửi phím; trường lạ trong input (vd. tự khai điểm) bị server bỏ qua.
  - Cùng tick cả hai chạm: người có tâm gần vật phẩm hơn nhận; bằng nhau thì theo chỉ số vật phẩm (chẵn → Gấu, lẻ → Hổ). Không phụ thuộc tốc độ khung hình hay thứ tự gói tin; chỉ một người nhận.
  - Sổ `ledger`: `got`, `score {bear, tiger, team}`, `items`, `deaths` theo vai, và các ô cho M3–M4 (`solved`, `mini`, `wins`, `brain`, `ride`, `bonus`). Sổ **không** nằm trong checkpoint snapshot (`cpSnap`).
  - Hồi sinh, Retry Checkpoint, reconnect: giữ nguyên sổ; vật phẩm đã lấy không hiện lại.
  - Chơi lại cả màn / sang màn mới là lượt mới: sổ về 0.
  - **Sửa luật Retry khi chưa có checkpoint:** trước đây Retry lúc chưa có checkpoint giống hệt "Chơi lại màn" (sẽ xóa sổ). Giờ Retry vẫn đưa về đầu màn nhưng giữ sổ; chỉ "Chơi lại màn" mới xóa.
  - Tín hiệu mới `g<i>`: vật phẩm thứ i đã nhặt (mảnh ghép mở đường bí mật).
  - Thưởng đội tùy cấu hình `L.bonus = { cp?, win? }`, mỗi khóa trả một lần mỗi lượt.
  - Thời gian cõng (`ride`) ghi cho danh hiệu ở M4.
  - Snapshot chỉ mang sổ ở màn có hệ thống điểm; màn cũ gửi `ledger: null`, nên băng thông không đổi.
- `public/game.js`:
  - Vẽ 6 loại vật phẩm theo phong cách phẳng hiện có. Vật phẩm riêng vai có huy hiệu 🐻/🐯; rương có nhãn "GẤU + HỔ".
  - Chữ "+điểm" bay lên khi sổ có vật phẩm mới (chỉ là hình vẽ, suy ra từ sổ của server).
  - Dòng điểm trên HUD canvas: "🐻 · 🐯 · ♥ Đội", chỉ ở màn có điểm. Hai client vẽ từ cùng snapshot nên số giống nhau.
- **Gameplay Lab v2** (nhóm `vlab`, chỉ hiện với `?lab`, không lưu tiến trình, không nằm trong chuỗi Adventure — spec cho phép thử tính năng bằng Lab):
  - V01 "Lab vật phẩm" có đủ 6 loại vật phẩm và một đường bí mật (mảnh ghép → cầu → xu).
  - Thêm nút "Lab v2" trong phần tạo phòng Online khi mở `?lab`.
- Test mới:
  - `tests/collectibles.test.js` (13 test): server và client chạy song song, so snapshot từng tick.
  - `tests/online-items.test.js` (3 test): server thật, hai client SSE.
  - `tests/online-labs.test.js`: tự kiểm thêm V01 qua mạng (giờ 3 màn đầu nhóm: L01, R01, V01).

**Checklist M2**

| Hạng mục | Kết quả |
|---|---|
| Server quyết định nhặt đúng một lần; client không tự cấp điểm (input có `score: 9999` không đổi gì) | **Pass** (`online-items`, server thật) |
| Cùng tick không thưởng đôi; luật đồng thời ổn định (gần hơn thắng, hòa theo chỉ số) | **Pass** (`collectibles`) |
| Vật phẩm riêng vai: Gấu không lấy được 🐯, Hổ không lấy được 🐻 | **Pass** (test + trình duyệt cả 3 chế độ) |
| Rương chung cần cả hai thật sự đứng sát; điểm vào quỹ đội, không vào điểm cá nhân | **Pass** (test + Local, Solo, Online hai tab) |
| Hồi sinh / Retry Checkpoint / Retry chưa có cờ / reconnect: không nhân đôi, không hiện lại vật phẩm | **Pass** (test; Retry bằng nút thật ở Local; tải lại tab Online → sổ y hệt) |
| Gói input gửi lại / trùng seq không nhân đôi | **Pass** (`online-items`) |
| Chơi lại màn = lượt mới (sổ 0); sang màn mới về 0 | **Pass** (test + nút Chơi lại thật) |
| Điểm cá nhân và đội giống nhau trên hai client | **Pass** (hai tab cùng tick; test server thật) |
| Đường bí mật (mảnh ghép mở cầu) không bắt buộc, không khóa đường chính | **Pass** (Solo trong trình duyệt; test giữ qua Retry) |
| Băng thông: màn cũ không tăng byte | **Pass** (`ledger: null`, có test). Màn có điểm: sổ ≈ 300 B/snapshot (đo ở V01: snapshot 945 B, trung bình server 1084 B). |
| Đo FPS/RTT/jitter/độ trễ input trước–sau | **Not Tested** (dời sang M6 theo checklist) |
| Regression | **Pass** 310/310 Node + 34/34 integration |

**Cách chơi thử:** chơi bằng sự kiện bàn phím giả lập trong trình duyệt nhúng (đi qua `app.js` như người chơi). Ảnh: `docs/evidence/gameplay-v2/m2-*.jpg`. Phím vật lý / cảm ứng thật / hai thiết bị thật: **Not Tested**.

**Known issues / rủi ro**
- Luật Retry khi chưa có checkpoint đổi nhẹ: vị trí, cơ cấu và số hồi sinh vẫn như cũ, nhưng sổ được giữ. Ở màn cũ không có sổ nên không thấy khác biệt; test cũ vẫn Pass.
- Cân bằng điểm Gấu/Hổ là việc của thiết kế màn (M5). V01 chỉ để thử luật, chưa cân bằng.
- Snapshot ở màn có điểm nặng thêm ~300 B (≈ +18 KB/s mỗi client ở 60 Hz). Chưa đo tác động lên mạng yếu; sẽ đo ở M6.
- Thứ tự nhóm trong `levels` đổi (thêm `vlab` cuối mảng): bộ fuzz `stability.test.js` ghép cặp Lab theo chỉ số nên vài cặp thay đổi. Vẫn Pass; không ảnh hưởng màn chơi.
