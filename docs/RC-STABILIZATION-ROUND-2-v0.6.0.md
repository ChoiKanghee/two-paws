# RC v0.6.0 — Stabilization Round 2

## Tóm tắt

Kiểm chứng 8 finding của review độc lập trên `cbcbf35`: cả 8 đúng, RC-06 đúng một phần (không có "chạy ma" vô hạn vì máy chủ tự thả phím sau 1,8 s; phát lại nhảy cũ thì có). Đã sửa cả 8 trong 3 PR code + 1 PR tài liệu. Không đổi giao thức SSE + POST, không đổi máy chủ, không đổi xác thực, không thêm thư viện, không tăng version. Luật đứng mép 1 px giữ nguyên. Máy thật / mạng thật / Render: **chưa thử** (RD-01 … RD-30).

Baseline: `cbcbf35` (main sau PR #49–#54). HEAD lúc bắt đầu = `cbcbf35` (không có commit mới hơn, không finding nào đã được sửa trước). Commit cuối: nhánh `feature/rc-real-device-validation` (xem mục Final regression).
Các nhánh nối tiếp nhau (stacked): `feature/rc-network-recovery-v2` → `feature/rc-pending-entry-recovery` → `feature/rc-physics-edge-cases` → `feature/rc-real-device-validation`. Merge theo đúng thứ tự.
Bằng chứng: `docs/evidence/rc-round-2/`. Không có token / rid trong bằng chứng.

## Phase 0 — Kiểm chứng finding

| ID | Sev | Vị trí (cbcbf35) | Nguyên nhân gốc | Tái hiện | Mong đợi | Thực tế (trước sửa) | Bằng chứng | Kết luận |
|---|---|---|---|---|---|---|---|---|
| RC-01 | High | `app.js` watchdog (~1317), `recover()` (~1307) | Watchdog chỉ xét `readyState === 1`; `recover()` chỉ mở lại khi `readyState === 2` → luồng kẹt CONNECTING không bao giờ bị thay | Đồng hồ giả, luồng CONNECTING 60 s | Thay luồng sau ~8 s | Ngay từ đầu: 0 resume, 0 luồng mới. Sau `lost()`: 6 resume, 0 luồng mới (khớp số reviewer) | `rc01-rc04-connecting-before-after.txt` | Confirmed |
| RC-02 | High | `app.js` `enter()` (~1452), `server.js` create/join | `entering` (rid) chỉ ở bộ nhớ JS; tải lại trang mất rid → join lại bằng rid mới → 409 (slot đã cấp); create lại → phòng thừa | Đọc code + `online-rid.test.js` (rid khác → 409) | Tải lại vẫn lấy lại đúng chỗ | Mất chỗ / báo "phòng đã đủ" / phòng mồ côi 10 phút | code | Confirmed |
| RC-03 | Medium | `engine.js` `dropOff()` | Chỉ so chân với mặt sàn (±1,5 px), không xét nhân vật có đang được đỡ | Setup của reviewer trên W3-01 | Không dịch nhân vật đang bay | x 3800 → 3830, chân 400 → 399, vy −60 (đang bay lên mà bị kéo ngang 30 px) | `rc03-airborne-before.txt` | Confirmed |
| RC-04 | Medium | `app.js` `stream.onopen` (~1368) | onopen đặt lại `lastSnapAt` → mở / lỗi lặp lại mà không có snapshot thì watchdog không bao giờ đạt 8 s | Đồng hồ giả, mở / lỗi mỗi 5 s, 60 s | Bị coi là treo, thay luồng | 6 resume, 0 luồng mới, kẹt mãi | `rc01-rc04-connecting-before-after.txt` | Confirmed |
| RC-05 | Medium | `server.js` `/api/events` (đóng luồng cũ khi cùng slot mở luồng mới) + Duplicate Tab sao chép sessionStorage | Hai tab cùng token: mỗi lần một tab tự nối lại thì đá tab kia | Trình duyệt, 2 tab cùng phiên Hổ, 30 s | Một tab giữ phiên, tab kia dừng | Tab 2: 5 open / 5 error; tab 1: 6 open / 7 error — đá nhau mỗi ~5 s | `rc05-duplicate-tab-before.txt` | Confirmed |
| RC-06 | Medium | `app.js` `postFrames()` | POST lỗi chỉ tăng `postFail`; không theo dõi chiều gửi. Mạng lên lại → gửi tới 32 frame cũ (gồm nhảy / kỹ năng) → máy chủ áp lại | Đọc code + harness | Báo khi mất chiều gửi; không phát lại input cũ | Không báo gì; frame cũ (kể cả nhảy) được gửi lại. Máy chủ tự thả phím sau 1,8 s không có input nên không chạy mãi | code + `network-recovery.test.js` | Confirmed (một phần: không có "chạy ma" vô hạn nhờ máy chủ thả phím 1,8 s; phát lại nhảy cũ thì có) |
| RC-07 | Low | `tests/ledge-drop.test.js` ca cuối | Ca "server = client" chỉ kiểm tra source có `dropOff` và có hàm `snapshot` | Đọc test | So sánh hành vi | Không so sánh gì | code | Confirmed |
| RC-08 | Low | `app.js` `command()` | Lỗi của lệnh gửi ở phòng A gọi `setStatus` cả khi đã sang phòng B | Harness: trễ phản hồi, đổi phòng | Bỏ qua | Ghi đè trạng thái phòng B | `network-recovery.test.js` | Confirmed |

8 / 8 đúng; RC-06 đúng một phần (xem cột Kết luận).

## PR 1 — Network recovery hardening (`feature/rc-network-recovery-v2`)

Chỉ sửa `public/app.js` (client). Không đổi giao thức, máy chủ, engine.

- **RC-01:** watchdog xét mọi luồng chưa đóng (CONNECTING hoặc OPEN) ở foreground. Không có snapshot hợp lệ > 8 s → đóng luồng, đi `lost()` → `recover()`; chính watchdog cắt thì hỏi `resume` ngay (`rec.next = 0`) rồi mở luồng mới. `openRoom()` đặt lại `lastSnapAt` nên tối đa 1 luồng mới / 8 s — không bão kết nối. Resume lỗi vẫn giãn 2 → 5 → 10 → 15 s như cũ. Vẫn một EventSource (`openRoom` đóng luồng cũ trước khi mở).
- **RC-04:** bỏ `onopen` đặt lại đồng hồ. `lastSnapAt` chỉ tiến khi: nhận snapshot hợp lệ (đã ghép delta, có `game`), mở luồng mới, quay lại tab. JSON hỏng bị bỏ và đếm `badSnap` (debug), không tính là đã nhận.
- **RC-06:** theo dõi chiều gửi: `upSince` = lúc bắt đầu chờ mà chưa POST input nào thành công. > 3 s (đang chơi, tab đang mở) → banner "Mạng yếu · thao tác của bạn chưa gửi được…". Một POST lỗi không báo; sảnh / chờ người / tab nền không báo; `connected(false)` xoá trạng thái. Không đóng SSE đang khoẻ, không tăng tần suất POST. Chống input ma: frame chưa xác nhận quá 1,5 s thì thôi gửi lại (luôn giữ frame mới nhất = phím đang giữ); nhảy / kỹ năng quá 0,8 s thì bỏ cờ (dự đoán cũng bỏ theo vì cùng object).
- **RC-08:** `command()` chỉ báo lỗi nếu vẫn cùng phòng (`online === info`) và cùng đời (`requestGeneration`). Đã rà các callback khác: `postFrames` (theo `requestGeneration`), `recover` (theo `info` + `rec.busy`), `enter` (theo `lobbyGen`), `resumeSaved` (theo `recovering`) — đã có guard.
- **Debug (`?debug`):** thêm một dòng "kết nối": trạng thái SSE, tuổi luồng, thời gian chờ snapshot, đang khôi phục / số lần, resume đang chạy, chiều gửi, số snapshot hỏng. Không hiện token / rid. Không chạy gì khi tắt debug.

| Ca | Cách chạy | Kết quả |
|---|---|---|
| RC-01 / RC-04 trước / sau (60 s, đồng hồ giả) | `measure` trên app.js cũ và mới | Trước: 0/0, 6/0, 6/0 (resume / luồng mới). Sau: 8/6, 9/6, 9/6 — Pass |
| `tests/network-recovery.test.js` (17 ca: CONNECTING đầu / sau lỗi / 404 / tab nền / rời phòng / đổi phòng / mạng về trước 8 s / chập chờn 2 phút không quá 1 luồng + 1 resume; onopen; snapshot hỏng; mất chiều gửi; ACK chậm; sảnh / tab nền không báo; lệnh cũ) | node | Pass 17/17 |
| `tests/session-recovery.test.js` (sửa harness thêm biến chiều gửi) | node | Pass 33/33 |
| Trình duyệt: 2 luồng kẹt CONNECTING liên tiếp | 2 tab local | Mỗi luồng bị thay sau ~9 s, luồng thật mở lúc 18 s, chơi tiếp — Pass. `rc01-browser-timeline.txt` |
| Trình duyệt: POST input lỗi 10 s, giữ phím phải + nhảy mỗi giây | tab Hổ | Banner ở giây thứ 4, SSE vẫn OPEN; mạng về: POST đầu mang 5 frame, không frame nhảy nào; banner tắt — Pass. Ảnh `rc06-upstream-banner.jpg` |
| Mạng di động / máy thật | | Not tested (RD-16, RD-20) |

Ghi chú: khi chiều gửi có lại, frame giữ phím trong 1,5 s cuối vẫn được áp (thử: Hổ nhích 8 px) — đó là phím người chơi thật sự giữ trong 1,5 s đó.

## PR 2 — Pending join / create recovery + Duplicate Tab (`feature/rc-pending-entry-recovery`, nối tiếp PR 1)

Chỉ sửa `public/app.js`. Máy chủ, xác thực, giao thức giữ nguyên.

- **RC-02:** lần tạo / vào phòng chưa xong lưu trong `sessionStorage['twoPawsEnter']` **trước** khi gửi lần đầu: `{v:1, kind, body:{code} | {start}, rid, at: Date.now()}`. Không lưu token; không dùng localStorage / URL / log.
  - Kiểm tra dạng chặt (`validPending`): sai dạng / hỏng / thừa trường → xoá, không đoán.
  - Hạn 9 phút (máy chủ nhớ rid 10 phút). Hết hạn → bỏ, **không** tự tạo / vào phòng mới.
  - Mở trang: phiên đã xác nhận (`twoPawsRoom`) được ưu tiên, lần chờ bị bỏ. Không có phiên mà còn lần chờ → vào sảnh, đánh thức máy chủ, gửi lại đúng loại + mã / màn bắt đầu + rid (`enter(kind, resume)`).
  - Có link mời phòng khác → hỏi "Tiếp tục … / Vào phòng B". Chọn B → gửi lại lần cũ (cùng rid) để nhận chỗ rồi rời ngay, không để phòng / chỗ mồ côi.
  - Thành công: `openRoom` lưu phòng trước, rồi mới xoá lần chờ (tải lại giữa chừng vẫn còn một trong hai). Lỗi không tạm thời (404 / 409 …) → xoá. Lỗi tạm thời → giữ. Huỷ (← Menu) → xoá. Xoá theo rid nên phản hồi cũ không xoá lần mới.
  - sessionStorage bị chặn → vẫn chơi được, chỉ không nhớ qua tải lại (như trước).
- **RC-05:** tab vừa mở luồng gửi "claim" `{t, id tab, code, role}` qua `BroadcastChannel('two-paws-tabs')` (không token / rid). Tab khác cùng phòng + vai ngắt hẳn (không báo rời phòng, giữ phiên) và hỏi "Chơi ở tab này / Về Menu". Chọn "Chơi ở tab này" → nối lại → tab kia nhường. Chỉ phối hợp tab trên cùng trình duyệt, không dùng để xác thực.
  - Giới hạn: hai trình duyệt / hai máy khác nhau không thể có chung token (token chỉ nằm trong sessionStorage của tab), nên chỉ cần xử lý trong một trình duyệt. Trình duyệt không có BroadcastChannel (rất cũ): như trước sửa.

| Ca | Cách chạy | Kết quả |
|---|---|---|
| `tests/pending-entry.test.js` (19 ca): lưu trước khi gửi, không token; mất phản hồi rồi tải lại cùng rid; tải lại nhiều lần; 409 / 404 xoá; 7 dạng hỏng; phản hồi cũ; huỷ; sessionStorage bị chặn; hết hạn (join / create); máy chủ chưa trả lời; link mời phòng khác / cùng phòng; phiên đã xác nhận được ưu tiên; **máy chủ thật**: join mất phản hồi → tải lại → đúng chỗ Hổ, người chỉ có mã (có / không rid) → 409; create mất phản hồi → tải lại → đúng phòng, không phòng thừa; RC-05: claim không mang token, nhường đúng phòng + vai, bỏ qua khác vai / khác phòng / chính mình | node | Pass 19/19 |
| Trình duyệt: tạo phòng mất 3 phản hồi → tải lại | local | Nhận lại đúng phòng, số phòng không tăng thêm — Pass. Ảnh `rc02-create-reload-recovered.jpg` |
| Trình duyệt: Duplicate Tab (bản sao sessionStorage) 30 s | local, 2 tab | Trước: đá nhau mỗi ~5 s. Sau: tab mới ổn định, tab cũ hỏi; "Chơi ở tab này" đổi chiều đúng — Pass. Ảnh `rc05-duplicate-tab-after.jpg`, ghi chép `rc02-rc05-browser.txt` |
| Máy chủ khởi động lại khi đang chờ | suy luận từ code | rid mất cùng máy chủ: join → 404 "Phòng đã đóng" (phòng cũng mất); create → tạo phòng mới (đúng, phòng cũ không còn). Chưa chạy thực tế — Not tested |
| Máy thật / in-app browser Zalo / Messenger | | Not tested (RD-17, RD-18, RD-26) |

## PR 3 — Physics edge cases + engine parity (`feature/rc-physics-edge-cases`, nối tiếp PR 2)

- **RC-03** (`public/engine.js`, `dropOff`): chỉ áp cho người đang **đứng** (`grounded`).
  - Thứ tự đã rà: ván mục vỡ chạy trong `obUpdate` **trước** physics (grounded của tick trước); sàn nứt vỡ trong `slamImpact`, gọi ngay sau khi physics đặt `grounded = true`; cầu thu chạy **sau** physics của tick. Nên người đứng yên luôn có `grounded = true`, còn người đang nhảy / rơi / dash thì không.
  - Thêm: nếu Gấu đang cõng Hổ, kiểm tra cả chỗ Hổ sẽ tới (trên đầu Gấu ở vị trí mới). Đụng tường / cổng / hộp thì không dời.
  - Luật đứng mép 1 px lúc bình thường, nhảy, coyote, dash, Ground Slam: không đổi.
- **RC-07:** `tests/physics-edge.test.js` có parity hành vi thật: engine server (`game-core`) và client (vm, như trình duyệt) chạy song song cùng màn, seed, input, bước 1/120 s. So **toàn bộ snapshot từng tick**, khớp tuyệt đối, không dung sai — vì cùng một file engine nên phải giống từng bit. Snapshot gồm x, y, vy, grounded, riding, cầu, ván mục (`ob`), sàn nứt, số lần chết, checkpoint …

| Ca | Kết quả |
|---|---|
| Setup reviewer (Gấu đang bay lên, cầu thu) | Trước: x 3800 → 3830. Sau: x giữ 3800 (`rc03-airborne-before.txt` / `-after.txt`) — Pass |
| 18 tình huống (`tests/physics-edge.test.js`). Màn thật: 1–6, 8, 9. Fixture dựng riêng (ghi rõ trong tên ca): 7, 10–18 | Pass 18/18 |
| Chạy 18 tình huống trên engine cũ | 4 ca Fail đúng chỗ lỗi (4 nhảy lên, 5 rơi sát mặt cầu, 6 dash sát mặt cầu, 16 cõng Hổ dưới trần thấp); 14 ca còn lại Pass như cũ |
| Parity: 2 kịch bản fixture (cầu thu → rơi → chết → hồi sinh; nhảy đúng lúc cầu thu) + 5 màn thật × 3.000 tick input ngẫu nhiên có seed (W3-01, W1-03, W2-04, W3-03, W4-02) | Pass 7/7, 0 tick lệch |
| `tests/ledge-drop.test.js` | Pass 8/8 |
| `replay.test.js` (sau khi đổi engine) | xem mục Final regression |

Chưa sửa (ngoài phạm vi, ghi nhận): Ground Slam làm vỡ ván mục (`obSlam`) không gọi `dropOff`. Người dậm có tâm trên ván mà mép còn trên nền vẫn đứng nhờ 1 px như trước Round 1. Chưa thấy màn nào cần điều này; đổi thì phải hỏi chủ dự án.

## PR 4 — Checklist máy thật (`feature/rc-real-device-validation`, nối tiếp PR 3)

`docs/REAL-DEVICE-TEST.md` mục H: RD-16 … RD-30 (P1 / P2), ma trận 6 cặp thiết bị, bảng mức bằng chứng A–F. Tất cả NOT TESTED / REQUIRES REAL DEVICE. RD-01 … RD-15 giữ nguyên.

## Final regression (bản cuối `20087d1`, code giống PR 3)

| # | Bộ | Kết quả |
|---|---|---|
| 1 | Toàn bộ node test (trừ replay), chạy một mình | Pass — 977/977, 0 skipped (baseline 908 + 8 ledge-drop; thêm 17 network-recovery, 22 pending-entry, 25 physics-edge …) |
| 2 | `tests/ledge-drop.test.js` | Pass 8/8 (nằm trong #1) |
| 3 | Regression mới RC-01 … RC-08 | Pass (network-recovery 17, pending-entry 22, physics-edge 25 — nằm trong #1) |
| 4 | `replay.test.js` (sau khi đổi engine, bản PR 3) | Pass — 601/601, 1.480 s |
| 5 | Integration | Pass — 34/34 |
| 6 | Trình duyệt local hai tab Online | Pass (các ca ở PR 1, PR 2) |
| 7 | Dự đoán ON / OFF (đi phải / trái 0,8 s, Hổ) | Pass — server x +196 / −192 (OFF), +194 / −192 (ON); không còn input chờ, không báo chiều gửi |
| 8 | Graphics V5 mặc định + `?art=legacy` | Pass — V5 (`class="v5"`) ở tab Gấu; tải lại tab Hổ với `?art=legacy`: vào lại phòng, vẽ legacy, 0 lỗi console |
| 9 | Giả lập phục hồi mạng | Pass — RC-01 (2 luồng kẹt → chơi lại ở 18 s), RC-06 (banner ở giây 4, không phát lại nhảy) |
| 10 | Giả lập gửi lại join / create | Pass — RC-02 (tải lại → đúng phòng, không phòng thừa) |
| 11 | Nền / quay lại tab | Unit test Pass (tab nền không tính; quay lại có 8 s mới). Trình duyệt: Not tested — khung trình duyệt dùng để thử không tạo trạng thái tab nền thật (không có `visibilitychange`) |
| 12 | Online liên tục (tab Hổ, input ngẫu nhiên 0,4 s / lần, 178 s) | Pass — 0 lần thay luồng, 0 lần banner, 0 / 775 POST lỗi, heap 4,0–7,6 MB không tăng dần. FPS thấp (4) vì khung trình duyệt bị che, không phải số đo hiệu năng |

Ghi chú: một lần chạy toàn bộ trên bản PR 2 (song song với replay) có 1 ca Fail: `online-world3` "Hổ không nhận snapshot cùng tick". Ca này chỉ chờ 200 ms để client thứ hai nhận cùng tick; nó dùng client SSE thô nói chuyện với `server.js` (không chạy `app.js`), và PR 2 không đổi `server.js` / engine. Chạy riêng 3 lần trên bản cuối: Pass 3/3; chạy toàn bộ một mình (#1): Pass. Kết luận: nhạy với tải máy, không phải lỗi mới. Có thể nới thời gian chờ ở một PR riêng nếu muốn.

## Rủi ro còn lại

1. Chưa thử máy thật, mạng di động thật, Render thật (RD-01 … RD-30).
2. Token vẫn nằm trong URL SSE (`/api/events?…`) — có thể vào log của proxy. Sửa phải đổi giao thức (ngoài phạm vi).
3. RC-05 chỉ phối hợp trong một trình duyệt (BroadcastChannel). Hai trình duyệt khác nhau không thể có chung token, nên không cần. Trình duyệt quá cũ không có BroadcastChannel: như trước.
4. RC-06: phím giữ trong 1,5 s cuối trước khi chiều gửi có lại vẫn được áp (thử: Hổ nhích 8 px). Nhảy / kỹ năng quá 0,8 s bị bỏ — trên mạng rất chậm (> 0,8 s) mà gói đầu bị mất thì cú nhảy đó mất thay vì đến trễ.
5. RC-01: luồng kẹt mãi (proxy xấu) → thay luồng + 1 resume mỗi ~8–9 s. Không bão, nhưng có tải đều.
6. Ground Slam làm vỡ ván mục không gọi `dropOff` (xem PR 3). Đứng mép 1 px lúc bình thường giữ nguyên theo quyết định.
7. `online-world2/3/4` có assertion chờ 200 ms, nhạy khi máy bận.
8. Tutorial / Lab chưa có cảnh V5 (từ Round 1).

## Trạng thái checklist máy thật

RD-01 … RD-30: **0 / 30 đã chạy** — tất cả NOT TESTED / REQUIRES REAL DEVICE. Các ca có "tự động tương đương" ghi ở cột Notes, không thay kết quả máy thật.

## Khuyến nghị

- Real-device testing: **GO**.
- Public release v0.6.0 Stable: **NO-GO** cho tới khi chạy ít nhất các ca P1 (RD-16 … RD-25 + RD-01 … RD-11) trên M1 + M2 (PC + Android, PC + iPhone) và không có FAIL nghiêm trọng.
