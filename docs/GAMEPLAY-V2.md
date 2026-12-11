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

---

## M3 — Puzzle System: P01 Mật mã, P02 Cân trọng lượng, P03 Ghi nhớ (11/12/2026)

**Đã làm**
- `public/engine.js`, phần "Puzzle System" (một nguồn cho server và client). Cấu hình `L.puzzles = [{ id, type, reward?, done?, … }]`; tín hiệu mới `z<i>` (puzzle i đã giải) dùng cho cửa/cầu như các tín hiệu cũ, ví dụ cửa `walls: [{ …, on: '!z0' }]`.
  - **P01 `code`** (mật mã ▲ ● ■):
    - Bảng mã `clue` chỉ sáng khi vai được giao (`who`) đứng trên bệ đọc. Đây là "tín hiệu đơn giản" trong game: không cần nói chuyện ngoài game, không giả định bí mật tuyệt đối.
    - Người kia bước lên các nút ký hiệu `pads` theo thứ tự `seq`. Chỉ vai trong `input` được nhập; server kiểm tra quyền bằng vai và vị trí thật của nhân vật trên nút.
  - **P02 `scale`** (cân): tải thật trên hai bệ (Gấu 3, Hổ 1, hộp 2; đứng trên hộp đặt trên bệ cũng tính; Gấu cõng Hổ = 4). Hai bên cùng bằng `need` (3) liên tục 0,5 giây thì giải. Không đổi khối lượng vật lý toàn cục, không dùng click/teleport.
  - **P03 `memory`** (ghi nhớ ☀ ◆ ☾ ✿):
    - Bước lên đá "XEM" thì chuỗi 4 ký hiệu hiện 4 giây rồi ẩn. Xem lại bao nhiêu lần cũng được, không phạt.
    - Hai người có thể chia nhau nhập nửa chuỗi; Solo nhập tuần tự.
  - **Nhập:** bước vào nút mới tính, đứng yên không nhập lặp. Đủ độ dài mới so sánh: sai thì xóa input, báo "Sai thứ tự", thử lại (không chết, không trừ điểm). Hai người bước vào nút trong cùng tick: Gấu được xét trước, nên kết quả cố định.
  - **Latch:** đã giải thì mở đến hết lượt chơi; bước lại nút không đổi gì.
  - **Thưởng:** thưởng đội `reward` (mặc định 100) và "Bộ não của team" (`ledger.brain`: số lần nhập đúng của từng vai; với cân là người đang góp tải lúc giải) chỉ ghi ở lần giải đầu của lượt (`ledger.solved`).
  - **Retry / checkpoint:** trạng thái puzzle nằm trong checkpoint snapshot như cần gạt.
    - Giải trước checkpoint: Retry giữ cửa mở.
    - Giải sau checkpoint: Retry trả về chưa giải. Giải lại vẫn mở cửa nhưng không thưởng, không cộng "Bộ não" lần hai.
    - Input dở dang luôn bị xóa khi Retry.
    - Chơi lại màn = lượt mới.
  - **Snapshot:** có thêm `pz` (≈ 90 B) chỉ ở màn có puzzle; màn cũ không có khóa `pz`.
- `public/game.js`: vẽ bảng mã (tối, có "?" khi chưa ai đọc; sáng khi đọc), nút ký hiệu có biển, bảng ô nhập (nhấp nháy đỏ khi sai, xanh "✓ ĐÃ MỞ"), đá XEM có thanh thời gian, cân có đòn cân nghiêng theo tải, số "x / 3" mỗi bên, vòng tiến độ giữ cân. Ký hiệu vẽ bằng hình phẳng, không dùng font emoji. Không thêm nút HUD; chơi bằng di chuyển nên bàn phím và cảm ứng dùng điều khiển sẵn có.
- `public/levels.js`: thêm V02 "Lab mật mã", V03 "Lab cân đá", V04 "Lab ghi nhớ" vào nhóm Lab v2 (chỉ hiện với `?lab`, không lưu tiến trình, không lẫn vào Adventure).
- Test mới:
  - `tests/puzzles.test.js` (18 test): server và client chạy song song, so snapshot từng tick.
  - `tests/online-puzzles.test.js` (3 test): server thật, hai client SSE: qua V01 → V02, giải mật mã bằng phím qua mạng, nối lại, Retry.

**Checklist M3**

| Hạng mục | Kết quả |
|---|---|
| P01: giải bằng input thật; sai thì xóa input, báo sai, không chết, cửa vẫn đóng; thử lại được | **Pass** (test + trình duyệt Local) |
| P01: chỉ vai được giao nhập (Gấu bước qua nút không tính); bảng mã chỉ sáng khi Gấu đứng đọc | **Pass** (test + server thật) |
| P02: tải thật — Gấu 3 \| Hổ 1 + hộp 2 giữ 0,5 s thì mở; rời sớm không mở; Hổ đứng trên hộp vẫn tính; Gấu cõng Hổ = 4 không thay được | **Pass** (test) · Local trong trình duyệt **Pass** |
| P02: sau khi giải cả hai rời bệ đi qua cửa tới lửa trại (không bỏ lại ai) | **Pass** (test + trình duyệt) |
| P03: chuỗi hiện rồi ẩn; xem lại được, không phạt; chia đôi chuỗi hai người; Solo tuần tự | **Pass** (test; Solo trong trình duyệt) |
| Latch; thưởng đội một lần; "Bộ não" không tính trùng sau Retry / nối lại | **Pass** (test + server thật) |
| Retry: input dở xóa; giải trước cờ giữ mở; giải sau cờ giải lại không thưởng lần hai; Chơi lại màn = lượt mới | **Pass** (test; Online: Retry qua mạng) |
| Cả 3 chế độ: Local (V02, V03), Solo (V04), Online hai tab (V02) | **Pass** — giải bằng phím giả lập qua `app.js` |
| Online: hai client thấy cùng `pz`/sổ điểm; tab Hổ thấy bảng mã sáng khi Gấu (tab kia) đọc | **Pass** (trình duyệt hai tab + test server thật) |
| V02–V04 có lời giải tự động từ đầu tới lửa trại, 0 lần chết | **Pass** (`puzzles.test.js`) |
| Mobile dọc 375 px: không tràn ngang | **Pass**. Ký hiệu nhỏ vì cả canvas thu nhỏ (như mọi màn hiện có). |
| Cảm ứng thật / bàn phím vật lý / hai thiết bị thật | **Not Tested** |
| Regression | **Pass** 334/334 Node + 34/34 integration |

Ảnh: `docs/evidence/gameplay-v2/m3-*.jpg`.

**Known issues / rủi ro**
- Nút mật mã/ghi nhớ nằm liền nhau: đi bộ qua sẽ nhập ký hiệu đi qua, nên muốn bỏ qua một nút phải nhảy qua (Hổ dễ, Gấu khó hơn). Đây là chủ ý để puzzle cần suy nghĩ, nhưng cần playtest người thật ở W2-01 (M5) xem có khó chịu không. Gợi ý trong màn đã ghi "nhảy qua nút".
- Gấu không nhảy qua được hộp 50 px khi hộp chắn lối, nhưng đẩy được hộp qua cửa sau khi mở. Ở V03 không kẹt; khi đặt cân vào W2-01 phải kiểm tra lại đường thoát.
- Online, bảng mã hiện giống nhau trên hai máy (không giấu theo vai). Spec cho phép ("không giả định bí mật tuyệt đối"); cơ chế "Gấu phải đứng đọc" tạo phân vai.
- Trong lần thử Online, `/api/diag` ghi `loopMaxMs` 119 ms (M2: 90 ms). Đây là đỉnh vòng lặp server khi máy đang chạy song song trình duyệt và test; trung bình 15,6 ms như cũ. Chưa đủ căn cứ cho là hồi quy; sẽ đo có kiểm soát ở M6.
- Snapshot màn có puzzle nặng thêm ≈ 90 B.

---

## M4 — Mini game Coin Rush + kết quả & xếp hạng bên lửa trại (12/12/2026)

**Đã làm**
- `public/engine.js`, phần "Mini Game: Coin Rush" (một nguồn cho server và client).
  - **Cấu hình:** `L.mini = { id, x, w, arena, time, coin, spawn, exit, coins }`.
    - Đấu trường là một khung 960 px riêng nằm ngoài đường chính (`arena`): có nền riêng, camera chuyển sang khi vào ván, ngoài lúc đó không tới được.
    - Xu `[x, y, t, who]` hiện ở giây `t` của ván; dùng chung luật nhặt với vật phẩm (`who`, cùng tick người gần hơn nhận).
  - **Luồng:**
    - `idle` → `ready`: cả hai cùng đứng ở biển COIN RUSH 1 giây.
    - `count`: vào đấu trường, đếm ngược 3 giây, đứng yên.
    - `run`: chạy `time` giây (30).
    - `end`: tổng kết 3 giây, rồi về lại chỗ vào.
    - Mỗi ván có số `round`.
  - **Đồng hồ:** là dt của tick engine (ở Online là server). Server không chạy tick khi thiếu người, nên đồng hồ ván dừng theo; nối lại thì chơi tiếp đúng giờ, không đặt lại.
  - **Chốt kết quả một lần:** `ledger.mini` + `ledger.score` (10 điểm/xu), `ledger.wins` (hơn xu thì thắng, bằng nhau là hòa, không ai được tính thắng). `ledger.minis[id]` đánh dấu đã chơi, nên mỗi lượt chơi chỉ một ván được tính và không farm qua Retry.
  - **Hủy không thưởng và được chơi lại** khi:
    - cả hai đứng ô THOÁT 1 giây;
    - Retry (về cờ);
    - mất kết nối quá 5 giây (`server.js` gọi `cancelMini()`).

    Sau khi về chỗ vào, phải bước ra rồi cùng vào lại mới bắt đầu.
  - **Không bắt buộc:** không vào vẫn về lửa trại bình thường. Chơi lại màn = lượt mới, được chơi lại.
  - **Solo** (`setSolo(true)`, chỉ client đặt): thử thách cá nhân; vẫn có điểm xu nhưng không tính thắng/thua.
  - **Snapshot:** có thêm `mn` (≈ 90 B) chỉ ở màn có mini game; màn cũ không có khóa `mn`.
- `server.js`: hủy ván khi mất kết nối quá 5 giây (`MINI_DROP_MS`), tăng `rev`, xóa hàng input. Ngoài ra không đổi transport hay nhịp tick/snapshot.
- `public/game.js`:
  - biển COIN RUSH ("✓ Đã chơi ván này" + số xu) và vòng chờ vào;
  - đấu trường: bục, xu 🐻/🐯/chung, ô THOÁT có vòng giữ;
  - bảng giờ/xu trên cùng, số đếm ngược lớn, băng tổng kết ("🐻 Gấu thắng Coin Rush!" / "Hòa!" / "Thử thách một mình").
- `public/index.html` + `app.js` + `style.css`: **màn kết quả** cho màn có điểm (vật phẩm / puzzle / mini game / thưởng đội).
  - Giữ cảnh lửa trại (thẻ đặt bên trái, lửa trại vẫn thấy bên phải) và câu "Cùng nghỉ một chút nào!".
  - Hai cột Gấu/Hổ: điểm cá nhân, vật phẩm, điểm vật phẩm, điểm mini game, số thắng, hồi sinh.
  - Điểm đội hiện riêng, ghi rõ không cộng vào xếp hạng.
  - Dòng xếp hạng: dẫn điểm / "Đồng hạng" / Solo "không xếp hạng đối kháng".
  - Nút Đi tiếp / Chơi lại màn / Về Menu.
  - Màn cũ (Tutorial, World 1) giữ nguyên hộp thắng cũ.
- **Danh hiệu** (spec cho là tùy chọn; chỉ dùng số liệu có thật trong sổ): Vua săn kho báu (điểm vật phẩm thật cao nhất, bằng nhau thì cả hai), Xe ôm tận tâm (cõng ≥ 3 giây), Bộ não của team, Chiến thần hồi sinh (≥ 3 lần), Cặp đôi hoàn hảo (cả hai 0 lần hồi sinh). **Chưa làm** "Nam châm hút chông" vì engine chưa ghi nguyên nhân chết theo quan hệ nhân quả; không suy đoán.
- **Lab:** V05 "Lab Coin Rush" đặt trong nhóm riêng `mlab` ("Mini game", chỉ hiện với `?lab`) để tạo phòng Online thẳng vào màn này.
- **Test mới:**
  - `tests/minigame.test.js` (14 test): server và client chạy song song, so snapshot từng tick.
  - `tests/online-minigame.test.js` (4 test): server thật, hai client SSE.
  - `tests/online-labs.test.js`: thêm V05 vào các màn đầu nhóm.

**Checklist M4**

| Hạng mục | Kết quả |
|---|---|
| Luồng idle → ready → count → run → end → return; một người không mở được; rời vùng khi ready thì thôi | **Pass** (test + trình duyệt) |
| Đếm ngược đứng yên; đồng hồ theo tick; hết giờ chốt kết quả đúng một lần | **Pass** (test) |
| Xu 🐻 chỉ Gấu, 🐯 chỉ Hổ, xu chung đúng một người nhận; xu hiện theo giây | **Pass** (test) |
| Hòa: không ai thắng; thắng/thua không chặn Adventure; không vào vẫn về lửa trại | **Pass** (test) |
| Không reward hai lần: chơi xong không vào lại; Retry sau khi chốt không cộng lại | **Pass** (test + server thật) |
| Hủy (THOÁT / Retry / mất kết nối) không thưởng, về chỗ an toàn, chơi lại được | **Pass** (test; mất kết nối > 5 s qua server thật) |
| Rớt mạng ngắn: đồng hồ dừng, nối lại đúng phase và giờ, không đặt lại | **Pass** (server thật) |
| Solo không giả cạnh tranh | **Pass** (test + trình duyệt) |
| Màn kết quả: số liệu đúng sổ; giống nhau trên hai client; tải lại tab không tính lại; đồng hạng | **Pass** (hai tab Online; Solo; Local). Hiển thị "Đồng hạng" chỉ kiểm qua logic, **chưa có ảnh**. |
| Mobile dọc 375 px: thẻ kết quả vừa màn hình, không tràn | **Pass** |
| Màn cũ không đổi (hộp thắng cũ, snapshot không có `mn`) | **Pass** |
| Regression | **Pass** 356/356 Node + 34/34 integration |
| Cảm ứng thật / hai thiết bị thật / mạng chập chờn thật | **Not Tested** |

Ảnh: `docs/evidence/gameplay-v2/m4-*.jpg`. Riêng `m4-results-local.jpg` chụp trước khi sửa lỗi hai nút "Về Menu" trùng nhau ở màn cuối nhóm; `m4-results-solo.jpg` là sau khi sửa.

**Known issues / rủi ro**
- Cân bằng Coin Rush mới ở mức thiết kế. Hổ nhanh hơn (240 so với 185 px/s), nên xu chung được đặt gần chỗ Gấu xuất phát hơn. Bục giữa cần nhảy kép nên đấu trường giả định màn có kỹ năng `dj`. Cần playtest người thật ở W2-01.
- Trong ván, ai cũng có thể bỏ đi bằng Retry (hủy cho cả hai). Có thể bị dùng để "chạy làng" khi sắp thua, nhưng hủy thì cả hai đều không được gì. Spec ưu tiên hủy không thưởng.
- Màn kết quả che phần trái màn chơi; lửa trại vẫn thấy bên phải trên desktop, trên điện thoại dọc thì thẻ che gần hết. Spec không đòi chi tiết bố cục, cần bạn duyệt.
- Rút kinh nghiệm: trong lúc thử, sau khi thoát ván hai nhân vật bị đặt ngay trong vùng vào và tự vào lại ván. Đã sửa (phải bước ra rồi vào lại) và có test.
- Snapshot màn có mini game nặng thêm ≈ 90 B. Chưa đo trên mạng yếu (M6).

---

## M5 — W2-01 "Bí mật dưới lòng đất" (vertical slice) (12/12/2026)

**Đã làm**
- `public/levels.js`: màn **W2-01** (nhóm `w2`, World 2), 3 checkpoint, 4 khu liền mạch, dùng lại obstacle/terrain có sẵn cộng 3 loại puzzle, vật phẩm và Coin Rush. Không thêm cơ chế mới.

  | Khu | Nội dung | Ai làm gì |
  |---|---|---|
  | A · 0–960 | Dốc vào hang (terrain); Gấu đẩy hộp sát gờ đá rồi đứng lên hộp để trèo gờ; Hổ lên bục gạt cần mở cổng → CP1 | Gấu: hộp · Hổ: cần gạt |
  | B · 850–1810 | **Mật mã hai khu**: Gấu đứng đá ĐỌC MÃ ở phòng trái (bảng chỉ sáng khi Gấu đứng); Hổ chui khe thấp 60 px sang phòng phải bước nút ○ ■ ▲. Đúng mã → vách giữa mở luôn (latch). **Đường phụ**: Hổ nhặt mảnh ghép trên cao → hiện bậc đá → Gấu lên gờ, cả hai cùng mở **rương chung** → CP2 | Gấu đọc · Hổ nhập |
  | C · 1700–2660 | Đá rơi có bóng báo trước, trú dưới mái đá → **cân**: Gấu 3 một bên, Hổ 1 + tảng đá 2 bên kia → mở khóa **thang đối trọng**: Gấu đứng bệ trái, Hổ trong giếng được nâng lên gạt cần → giếng mở cho Gấu. **Coin Rush tùy chọn** ở khu an toàn trước cờ → CP3 | cả hai |
  | D · 2550–3510 | **Ghi nhớ** 4 ký hiệu mở cửa đá → Hổ nhảy kép lên tầng trên gạt cần hiện bậc đá → Gấu lên, **dậm vỡ sàn nứt** → cả hai xuống hầm, đi dưới vách treo về lửa trại | Hổ mở đường · Gấu phá sàn |

  - Pha lê riêng: Gấu 4 viên, Hổ 4 viên (100 điểm/viên). Pha lê Gấu nằm trên đường chính; 2 viên của Hổ nằm trên cao, phải chủ động nhảy lấy ("đường cao cho Hổ").
  - Tổng khi đi hết: **Gấu 400 = Hổ 400**, điểm đội 500 (3 puzzle × 100 + rương 200). Chỉ đi đường chính: Gấu 400 / Hổ 200 / đội 300.
  - Đấu trường Coin Rush đặt sau đích (x 3700), ngoài mọi khung nhìn của đường chính.
- `public/engine.js`: thêm `base` cho bệ cân (tải cố định của tảng đá đặt sẵn, một dòng ở `pzLoad`). Lý do: engine chỉ hỗ trợ **một hộp mỗi màn** mà hộp đã dùng ở khu A.
- `public/game.js`:
  - vẽ tảng đá có số trên bệ cân; nhãn "🐻 3 · 🐯 1 · ĐÁ 2";
  - nhặt mảnh ghép hiện "Đường bí mật!" thay cho "+0".
- **Mở World 2:** sau khi qua W1-05 (luật M1). Online tạo phòng thẳng ở W2-01, vì đây là màn đầu nhóm.
- **Chuỗi `next()` của engine:** giờ đi W1-05 → W2-01. Trước đây quay về T01. Giao diện không đổi: ở màn cuối nhóm, app vẫn đưa về Menu.
- **Test mới:**
  - `tests/helpers/w2-solution.js`: lời giải bằng input thật, coop và solo, có tùy chọn đường phụ và Coin Rush.
  - `tests/world2.test.js`: 29 test.
  - `tests/online-world2.test.js`: 3 test với server thật.
- **Test sửa:**
  - `levels.test.js`: chuỗi next sau W1-05 → W2-01.
  - `terrain.test.js`: W2-01 cũng dùng terrain.

**Checklist M5**

| Hạng mục | Kết quả |
|---|---|
| 3 checkpoint, đường phụ, puzzle xen platforming, Coin Rush tùy chọn, lửa trại | **Pass** (test cấu trúc + chạy thật) |
| Lời giải bằng input thật tới lửa trại, server và client khớp từng tick: coop, solo; đường chính và đường phụ | **Pass** (4 test) |
| Retry ngay sau từng checkpoint (coop + solo × 3) vẫn thắng; sổ điểm không đổi qua Retry, thưởng đội không cộng lại | **Pass** (6 test) |
| Không lách được câu đố bắt buộc | **Pass**. Các trường hợp đã kiểm (đều bằng test):<br>• Hổ một mình / Gấu một mình 60 s nhảy, Dash, dậm liên tục: không thắng.<br>• Khu A: Gấu không qua cổng.<br>• Khu B: Gấu không qua vách khi chưa giải mã.<br>• Khu C: Hổ trong giếng không chạm cần gạt bằng 216 tổ hợp nhảy/nhảy kép/Dash, kể cả khi cân đã giải; thang khóa khi cân chưa giải; cân không giải khi đổi chỗ hoặc đứng chung.<br>• Khu D: Gấu không lên tầng trên khi chưa có bậc; Hổ không xuống hầm khi sàn chưa vỡ. |
| Không vòng chết (đứng yên ở đầu màn và mỗi chỗ hồi sinh); trú dưới mái đá 15 s không chết | **Pass** |
| Coin Rush trong màn: vào, thoát bằng ô THOÁT (không thưởng, về chỗ vào), vào lại chơi hết giờ, chốt một lần, đi tiếp tới lửa trại | **Pass** (test). Chưa vào ván trong trình duyệt ở W2-01; giao diện ván đã thử ở V05 (M4). |
| Trình duyệt, Chơi cùng thiết bị | **Pass**. Chạy hết màn, cả đường phụ, bằng lời giải đưa input qua API engine của trang (không qua bàn phím). Kết thúc ở màn kết quả "Đồng hạng · mỗi bạn 400 điểm". Đã chụp từng khu. |
| Trình duyệt, Online hai tab | Khu A + B **Pass**, chơi bằng phím thật: đẩy hộp, leo gờ, gạt cần, cờ 1; mật mã nhập sai tự xóa rồi nhập đúng; hai tab cùng sổ điểm. Khu C, D **Not Tested** bằng tay Online (có parity engine + test server thật khu A). |
| Online qua server thật (test) | **Pass**: tạo phòng ở W2-01; khu A bằng input gửi qua mạng; hai client cùng trạng thái ở cùng tick; Retry giữ sổ điểm. |
| Chế độ Chơi một mình | **Pass** ở test (Driver solo). **Not Tested** trong trình duyệt. |
| Mobile dọc/ngang cho W2-01 | **Not Tested** |
| **Người thật chơi tay tới lửa trại, ghi thời lượng và mức vui/khó** | **Not Tested**. Mình không thay playtest bằng lời giải tự động. Lời giải tự động mất 46 s (đường chính) / 54 s (cả đường phụ) / 59 s (solo) thời gian game, khi đã biết hết đáp án. |
| Regression | Xem số liệu `npm test` ở cuối mục này |

Ảnh: `docs/evidence/gameplay-v2/m5-*.jpg|png`. Hai ảnh `m5-b-code-clue-lit.png` và `m5-c-overview.png` chụp trước hai chỉnh sửa dưới đây; các ảnh còn lại là bản sau sửa.

**Đã sửa trong lúc thử**
- Mảnh ghép đè lên bảng "NHẬP MẬT MÃ": chuyển sang trái, phía trên khe vách.
- Nhãn "CẦN GẠT" trong giếng bị cắt ở mép trên: hạ cần xuống y 34, thang nâng cao 290. Test chống lách vẫn Pass.
- Biển Coin Rush đè lên vách giếng: dời vùng vào sang phải.
- Hổ đứng trên tầng trên, phía trên lửa trại, đã tính là "về đích". Sửa: thêm vách treo, đặt lửa trại sau vách; chỉ tới được qua hầm.
- Lỗ hổng có thể lách: Hổ nhảy kép trong giếng chạm được cần gạt mà không cần thang. Đã sửa và có test lưới tổ hợp.

**Known issues / quyết định cần bạn duyệt**
- **Cân dùng tảng đá cố định** thay cho "Hổ + hộp" như spec, vì engine chỉ có một hộp mỗi màn và hộp đã dùng ở khu A. Muốn đúng spec thì phải cho engine hỗ trợ nhiều hộp: thay đổi lớn, ảnh hưởng mọi màn có hộp. Mình chưa làm.
- **Thời lượng có thể ngắn hơn mục tiêu 5–10 phút.** Lời giải biết đáp án chỉ mất chưa tới 1 phút. Người chơi lần đầu sẽ lâu hơn nhiều (đọc gợi ý, thử sai mật mã/ghi nhớ, canh đá), nhưng chưa đo. Nếu playtest ngắn, có thể thêm một đoạn ở khu D hoặc kéo dài mật mã.
- **Nút ghi nhớ nằm trên đường đi:** đi ngang qua là nhập (sai thì tự xóa, không phạt). Lời giải là đi đúng thứ tự hoặc nhảy qua nút, hoặc chia nhau mỗi người một nửa chuỗi. Có thể gây khó chịu, cần playtest.
- **Mật mã:** Hổ vẫn nhập được nếu đã biết mã mà Gấu không đứng đọc. Spec cho phép, không giả định bí mật tuyệt đối.
- **Đá rơi:** làn giữa luôn rơi lên mái, nên luôn có chỗ trú; thực chất chỉ 2 làn nguy hiểm, độ khó nhẹ.
- **Coin Rush chỉ vào được trước cờ 3.** Sau cờ, vùng vào nằm ngoài khung nhìn; mép biển vẫn thấy một phần ở rìa trái khu D.
- **Người lưu tiến trình trước M1** (chưa có cờ "đã qua World 1") phải thắng lại W1-05 mới mở World 2. Đây là luật M1 đã có, không đổi ở M5.

**Regression risk**
- Engine chỉ đổi `pzLoad` (thêm `q.base || 0`). Bệ cân không có `base` vẫn tính như cũ: test V03 Pass.
- Chỉ số các màn Lab dịch lên 1 vì W2-01 chen vào trước. Mọi test và server đều tìm màn theo `id` hoặc theo màn đầu nhóm, không theo số cứng.
- Chuỗi `next()` của engine đổi sau W1-05 (xem trên). Giao diện không đi qua đường này ở màn cuối nhóm.

**Số liệu regression M5:** `npm test` **Pass**: 388/388 test Node (thêm 32: `world2` 29 + `online-world2` 3) + 34/34 integration, exit 0. Gồm cả T01–T08, W1-01…05, Obstacle/Terrain/Gameplay Lab, engine parity, Online.

## M6 — Integration, regression, nghiệm thu (12/12/2026)

**Đã làm**
- **Sửa nhỏ băng thông** (`public/engine.js`, một dòng). Màn cũ không còn gửi khóa `"ledger":null` trong snapshot. Trước đó mỗi snapshot màn cũ dài hơn bản trước v2 đúng 14 byte. Giờ snapshot màn cũ **giống hệt từng byte** bản `00b1e5d`. Test `collectibles` đổi từ "ledger bằng null" sang "không có khóa ledger". Client đã xử lý được trường hợp thiếu khóa này từ M2 (`game.js` dùng sổ rỗng).
- **Công cụ đo mới** `tools/v2-bench.js`. Đo kích thước tin nhắn SSE và thời gian server xử lý một tick (step 120 Hz + snapshot 60 Hz, đúng nhịp `server.js`). Chạy so với bản trước v2:
  - lệnh: `node tools/v2-bench.js --base <thư mục git archive 00b1e5d>`;
  - kết quả lưu ở `docs/evidence/gameplay-v2/m6-bench.md`.
- **Bảng kết quả bên lửa trại** (`public/style.css`): thẻ đưa vào giữa màn hình. Bản M4 đặt thẻ sát trái để chừa chỗ thấy lửa trại, nhưng nhìn như bị lệch (bạn báo khi thử V05). Nền phía sau vẫn mờ nhẹ, lửa trại vẫn thấy ở bên phải.
- Không thêm màn, art hay framework. Không đổi transport, không bật prediction.

**Benchmark: engine/server (máy này, Node v26, Windows; trung vị 5 lần, 60 s game mỗi màn)**

| Màn | Snapshot trước v2 (byte TB / max) | Snapshot v2 | µs/tick trước v2 | µs/tick v2 |
|---|---|---|---|---|
| T01 | 768 / 827 | 768 / 827 | 3.2 | 2.7 |
| W1-03 | 1426 / 1600 | 1426 / 1600 | 14.6 | 13.5 |
| W1-05 | 972 / 1054 | 972 / 1054 | 6.8 | 7.1 |
| L03 | 1021 / 1111 | 1021 / 1111 | 5.1 | 5.8 |
| L06 | 904 / 972 | 904 / 972 | 5.3 | 5.1 |
| V01 / V02 / V05 (Lab v2) | — | 1183 / 1151 / 1190 | — | 7.1 / 6.5 / 6.7 |
| **W2-01** | — | **1743 / 1851** | — | **20.9** |

- Màn cũ: byte không đổi. Thời gian tick lệch ±1 µs, nằm trong nhiễu đo.
- W2-01 là màn nặng nhất: khoảng 21 µs/tick, tức **0,25 % ngân sách 8333 µs** của một tick 120 Hz. Snapshot khoảng 1,7 KB, nhân 60/s là khoảng 105 KB/s cho mỗi client.
- Đây là số đo engine trên một máy, không phải đo mạng.

**Benchmark: mạng mô phỏng (`tools/net-bench.js`, thời gian ảo)**
- Chạy lại trên code M6. Cả 147 dòng bảng **trùng khớp** với `docs/NETWORK-BENCH.md` đã lưu (độ trễ input, tuổi hình ảnh, nội suy, dự đoán).
- Nghĩa là nội suy và authoritative state không bị v2 làm xấu đi trong các kịch bản đã có (T01, L03, L05, T06, T08).
- Đây là mô phỏng, không phải mạng thật.

**Benchmark: trình duyệt, Online hai tab cùng máy, W2-01** (`?debug`, phòng tạo ở World 2; tab Hổ không có tiến trình nhưng vẫn vào được)

| Số đo (tab Gấu, sau khoảng 15 s hai bên cùng chạy nhảy) | Giá trị |
|---|---|
| FPS | 60 (min 60) |
| RTT POST | 4 ms (min 3, max 7–8), jitter 1 ms |
| input → ack | 16–17 ms |
| Snapshot nhận | 59,8–60,3 /s. Khoảng cách lớn nhất giữa hai snapshot 29–31 ms; starve 0 |
| Trễ nội suy | 38 ms; hàng đợi p95 15 ms |
| POST lỗi | 0 / 139 (lần đo sau: 0 / 228) |
| Server | 119,9 tick/s; khoảng 1700 B/snapshot (khớp benchmark engine) |
| Loop lag server | TB 15,2–15,5 ms, max 121,8 ms |

- Loop lag trung bình khoảng 15 ms **không do W2-01**. Server rỗng (0 phòng, đo riêng 20 s) cũng là TB 15,6 ms, max 54,9 ms. Đây là độ phân giải timer `setInterval(8)` trên Windows. Server vẫn bù đủ 120 tick/s nhờ vòng `acc`.
- Max 121,8 ms là một lần giật. Mình chưa xác định được nguyên nhân (có thể lúc tạo phòng hoặc tải trang). Cần đo lại trên máy chủ thật.
- Ô "snap /s" phía server ghi 29–42, thấp hơn 60. Đây là số trung bình từ lúc server khởi động, gồm cả lúc chưa có phòng; client đo được 60/s.
- Ảnh: `m6-online-debug-w2-01.jpg`.
- Lưu ý: hai tab cùng máy qua localhost nên RTT gần 0. Số này **không** đại diện cho Wi-Fi/4G.

**Trình duyệt: các phần M5 còn thiếu**
- **Chơi một mình, W2-01 (desktop):** **Pass** cho khu A. Phím giả lập đi qua `app.js`: Gấu đẩy hộp tới 600, leo hộp rồi lên gờ; Tab đổi sang Hổ gạt cần; Tab đổi lại, hai bạn tới cờ 1. 0 lần chết. Khu B–D Solo trong trình duyệt **Not Tested** (đã có test Driver solo chạy hết màn).
- **Mobile dọc 375×812 (giả lập):** **Pass**.
  - Không tràn ngang (scrollWidth = 375).
  - Có đủ nút cảm ứng ← ↑ → ⬇ và "Đổi nhân vật → Hổ", có gợi ý xoay ngang.
  - Bấm giữ nút "Gấu sang phải" bằng pointer event cảm ứng 0,7 s: Gấu đi 129 px; thả ra thì không còn phím giữ.
  - Ảnh: `m6-mobile-portrait-w2-01-solo.jpg`.
- **Mobile ngang 812×375 (giả lập):** **Pass**. Không tràn ngang hay dọc, canvas và hàng nút đều vừa màn. Ảnh: `m6-mobile-landscape-w2-01-solo.jpg`.
- Online khu C, D bằng tay; Coin Rush trong W2-01 trên trình duyệt: vẫn **Not Tested**. Đã có test parity và Driver chạy hết.

**Checklist nghiệm thu §9**

| Hạng mục | Kết quả |
|---|---|
| T01–T08, W1-01…05, Obstacle/Terrain Lab regression | **Pass** (`npm test`, xem cuối mục) |
| Engine parity server/client (mọi màn có lời giải, gồm V01–V05, W2-01) | **Pass** |
| Online HTTP/SSE hai client: tranh nhặt vật phẩm, puzzle, ván mini, Retry, chơi lại, nối lại, input cũ (stale) | **Pass** bằng test server thật (`online-items`, `online-puzzles`, `online-minigame`, `online-world2`, `integration.py`). Trình duyệt hai tab: vật phẩm, rương, mật mã, Coin Rush V05, W2-01 khu A–B **Pass** (M2–M5). |
| PC trình duyệt: Local, Solo, Online | **Pass** (M2–M6, bằng phím giả lập qua `app.js`) |
| Mobile dọc / ngang | **Pass** trên khung giả lập (M1, M3, M6). **Thiết bị thật Not Tested** |
| Multi-touch cùng thiết bị (hai người bấm cùng lúc trên một màn hình cảm ứng) | **Not Tested**. Chỉ thử một ngón bằng pointer event giả lập |
| Hai thiết bị thật | **Not Tested** (không có thiết bị) |
| Đo FPS, RTT, jitter, input delay; không làm xấu nội suy / authoritative state | **Pass** trong phạm vi đã đo: bench engine trước/sau, mô phỏng mạng trùng khớp, hai tab localhost. Mạng thật, thiết bị thật **Not Tested** |
| Người thật chơi tay W2-01 tới lửa trại, ghi thời lượng, mức vui/khó | **Not Tested**. Cần bạn hoặc người chơi thật. Lời giải tự động mất 46 s / 54 s / 59 s thời gian game |
| Báo cáo: file đổi, commit, Pass/Fail/Not Tested, ảnh, blocker, rủi ro | **Pass** (tài liệu này) |

**Commit của đợt Gameplay v2** (nhánh `gameplay-v2`, chưa push):
- `f7f24ac` M0–M2
- `88a5f57` M3
- `9cde872` M4
- `9b0e381` M5
- M6: chờ bạn duyệt commit.

**File đổi ở M6:**
- `public/engine.js` (1 dòng)
- `tests/collectibles.test.js` (1 dòng)
- `tools/v2-bench.js` (mới)
- `docs/GAMEPLAY-V2.md`
- `docs/evidence/gameplay-v2/m6-*` (bench .md + 3 ảnh)

**Blocker trước khi phát hành**
1. Playtest người thật cho W2-01: thời lượng và độ vui/khó. Có thể W2-01 ngắn hơn mục tiêu 5–10 phút.
2. Hai thiết bị thật trên mạng thật (Wi-Fi/4G) và multi-touch thật.
3. Bạn duyệt quyết định **cân dùng tảng đá cố định** (engine chỉ một hộp mỗi màn), xem M5.

**Regression risk**
- Thay đổi `ledger` ở M6 là bỏ một khóa vốn luôn là `null`; client đọc qua `|| sổ rỗng`. Rủi ro thấp, đã có test.
- Rủi ro lớn nhất của cả đợt là các luật engine mới (vật phẩm, puzzle, mini game, Retry khi chưa có cờ, chuỗi `next()`). Tất cả đã có test parity. Riêng luật "Retry chưa có cờ giữ sổ" (M2) đổi hành vi so với trước v2.
- Snapshot màn W2-01 khoảng 1,7 KB, gấp khoảng 2 lần T01. Trên mạng yếu, băng thông tăng tương ứng. Chưa đo trên mạng thật.

**Số liệu regression M6:** `npm test` **Pass**: 388/388 test Node + 34/34 integration, exit 0 (chạy sau thay đổi `ledger`).
