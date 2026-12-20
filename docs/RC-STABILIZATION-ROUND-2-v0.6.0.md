# RC v0.6.0 — Stabilization Round 2

Baseline: `cbcbf35` (main sau PR #49–#54). HEAD lúc bắt đầu = `cbcbf35` (không có commit mới hơn, không finding nào đã được sửa trước).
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
