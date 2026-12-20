# Two Paws v0.6.0 — Release Candidate Stabilization

> Bắt đầu 2026-12-20, baseline `main` 7766a76 (sau PR #48). Phiên bản giữ 0.6.0 (không tự nâng).
> Báo cáo cập nhật theo từng PR. Trạng thái: **Fixed** = đã sửa + có test · **Confirmed** = đã kiểm chứng trên code, chưa sửa · **Not tested** = chưa chạy được.

## Kiểm chứng finding trên HEAD (7766a76)

Đọc lại `public/app.js` (phần Online, dòng ~1172–1600), `server.js` trước khi sửa:

| ID | Kết luận | Bằng chứng trên code baseline |
|---|---|---|
| BUG-01 | **Đúng** | `api('resume', saved).then(openRoom).catch(() => { sessionStorage.removeItem('twoPawsRoom'); openInvite(); })`: mọi lỗi (kể cả mất mạng) đều xoá token. |
| BUG-02 | **Đúng** | `stream.onerror` → `api('resume').catch(e => { if (online && e.message.includes('không tồn tại')) roomClosed(); })`: chỉ kiểm tra `online` khác null, không kiểm tra cùng phòng. `enter()` không bị huỷ khi rời sảnh: phản hồi tạo phòng về muộn vẫn `openRoom`. |
| BUG-03 | **Đúng** | `clearTimeout` chạy ngay khi có headers, trước `r.json()`; JSON hỏng → `result = {}` và `r.ok` → trả `{}` như thành công; nhận diện phòng đóng bằng `e.message.includes(...)`. |
| BUG-04 | **Đúng** | `server.js` join: `r.tiger = slot()` ngay khi nhận; retry sau khi mất phản hồi → 409 "Phòng đã đủ 2 người". Create tương tự (phòng mồ côi, tính vào giới hạn 5 phòng/IP). |
| BUG-05 | **Đúng** | `stream.onerror` gọi `resume` mỗi lần EventSource báo lỗi (trình duyệt tự thử lại ~3 s/lần) + vòng 5 s khi luồng đóng hẳn: nhiều `resume` song song. |
| BUG-06 | **Đúng** | Không có watchdog theo snapshot; banner mất kết nối chỉ bật từ `onerror`. Máy chủ gửi snapshot 60 Hz khi đủ người, 10 Hz khi chưa đủ (vòng 100 ms) → luồng OPEN mà im lặng là bất thường. |
| BUG-07 | **Đúng** | Sau khi đánh thức máy chủ thất bại: `waking = 0`, nút khoá nhưng `joinCode` Enter vẫn gọi `enter('join')` (chỉ chặn `busy`/`waking`). |
| Link mời giữ `?art` | **Đúng** | `inviteUrl()` giữ `?art=` nếu đang thử. |
| Cổng đóng 0,2 s | **Đúng** | `art-v5.js` cổng trồi 0,2 s trong khi va chạm đã đóng. |
| `replay.test.js` treo | **Đúng** (đã biết) | Chưa điều tra nguyên nhân trước đợt này. |
| `docs/REVIEW-v0.6.0-TODO.md` không có ở baseline | **Giải thích** | Tệp ghi chú riêng của chủ dự án, cố ý không commit (quy ước của dự án). Nội dung review đã đối chiếu trong `docs/AUDIT-v0.6.0.md`. |

## Finding matrix

| ID | Priority | Root cause | Fix | PR | Test | Status |
|---|---|---|---|---|---|---|
| BUG-01 | High | Xoá phiên khi resume lỗi bất kể nguyên nhân | `resumeSaved()`: 200 → vào lại; 403/404 → xoá + báo (điền sẵn link mời phòng khác nếu có); mạng / timeout / 5xx / phản hồi hỏng → giữ token, thử lại 2 → 5 → 10 → 15 s; "← Menu" huỷ (= rời phòng cũ). Lỗi tạm thời không mở lời mời phòng khác | `feature/rc-session-recovery` | `tests/session-recovery.test.js` (6 ca resume) + trình duyệt | Fixed |
| BUG-02 | High | Callback async không gắn danh tính phòng / sảnh | `onerror`, vòng thử lại: chỉ đóng phòng khi `online === info` và lỗi 403/404. `enter()`: `lobbyGen` tăng khi rời sảnh; phản hồi muộn → gửi `leave`, không mở phòng | `feature/rc-session-recovery` | test + trình duyệt | Fixed |
| BUG-03 | High | Timeout không bao thân phản hồi; JSON hỏng = thành công | `api()`: timeout bao `fetch` + `text()`; `ApiError{kind: http/network/timeout/invalid/abort, status}`; `sessionGone()` theo status; `roomFrom()` kiểm tra mã / vai / token trước khi mở phòng; bỏ mọi `message.includes` | `feature/rc-session-recovery` | 8 ca `api()` | Fixed |
| BUG-04 | High | Join / create cấp chỗ ngay, không nhận ra yêu cầu gửi lại | Option A: `rid` 128 bit mỗi lần bấm; server nhớ rid của chỗ Gấu / Hổ (10 phút), gửi lại cùng rid → cùng token; client tự gửi lại tối đa 2 lần khi lỗi tạm thời | `feature/rc-join-reconnect` | `tests/online-rid.test.js` (6 ca, server thật) + `enter()` (4 ca) + trình duyệt | Fixed |
| BUG-05 | High | `onerror` và vòng 5 s mỗi nơi tự gọi `resume` | Một đường `lost()` + `recover()`: một yêu cầu tại một thời điểm, giãn 2 → 5 → 10 → 15 s, huỷ khi rời phòng; một EventSource (đóng luồng cũ trước khi mở) | `feature/rc-join-reconnect` | 5 ca + trình duyệt | Fixed |
| BUG-06 | High | Phát hiện mất kết nối chỉ dựa vào `onerror` | Watchdog theo snapshot hợp lệ cuối: > 3 s banner "Mạng yếu", > 8 s cắt luồng + khôi phục; bỏ qua khi tab nền; `onopen` / quay lại tab đặt lại thời gian chờ | `feature/rc-join-reconnect` | 4 ca + trình duyệt | Fixed |
| BUG-07 | Medium | Enter bỏ qua trạng thái cold start | Một trạng thái chung `netAvail` (idle / checking / ready / failed) + `canEnter()` cho nút, Enter và mọi đường gọi; rời sảnh huỷ request đánh thức + hẹn giờ ngay | `feature/rc-coldstart-invite` | 6 ca + trình duyệt | Fixed |
| Invite | Low | Link mời mang `?art=` | `inviteUrl()` chỉ còn `?room=MÃ` | `feature/rc-coldstart-invite` | trình duyệt | Fixed |
| Replay | Medium | `replay.test.js` "treo" | Không treo: 601 ca mô phỏng đầy đủ mất ~27 phút; `node --test` chỉ in khi xong cả tệp; các lần trước bị cắt ở 900 s | `feature/rc-test-perf` | chạy đủ 601/601 | Explained (chưa tăng tốc) |
| LEDGE | High | Nhân vật đứng được khi chỉ 1 px chạm mép → cầu W3-01 tắt mà Gấu không rơi (chủ dự án phát hiện khi thử) | Chủ dự án chọn "chỉ khi sàn mất": `dropOff()` trong `engine.js` khi cầu thu / ván mục vỡ / sàn nứt vỡ → ai có tâm trên chỗ vừa mất thì dời vào khe để rơi | `feature/rc-ledge-drop` | `tests/ledge-drop.test.js` (8 ca) + trình duyệt | Fixed |
| Gate | Medium | Hình cổng trễ hơn va chạm khi đóng | Đóng = vẽ đủ ngay khung hình kế; mở = trượt 0,3 s; giảm chuyển động = tức thì | `feature/rc-visual-consistency` | `tests/visual-consistency.test.js` | Fixed |

## PR 1 — Khôi phục phiên + độ tin cậy API (`feature/rc-session-recovery`)

Thay đổi: chỉ `public/app.js` (client). Không đổi server, giao thức, engine.

- `api(path, data, {timeout, signal})`: lỗi có loại; `RESUME_TIMEOUT` 9 s cho hỏi nối lại phòng; lệnh khác giữ 15 s.
- Khôi phục khi tải lại trang (`resumeSaved` / `cancelRecover`): trạng thái "Đang khôi phục phòng …" trong sảnh, khoá tạo / vào phòng trong lúc khôi phục.
- Ràng buộc đã giữ: không tự retry create / join (chưa idempotent, để PR 2); token không vào URL / tài liệu.

### Kiểm tra PR 1

| Ca | Cách chạy | Kết quả |
|---|---|---|
| `api()`: 200, 403/404/429/500/503, JSON hỏng / rỗng / `null` / chuỗi, lỗi mạng, body treo, fetch treo, huỷ chủ động, `roomFrom` | `tests/session-recovery.test.js` (fetch giả, chạy chính mã trong `app.js`) | Pass |
| Resume: 200; mạng / 502 / JSON hỏng giữ token + lịch 2/5/10/15/15 s; mạng trở lại → vào lại; 403/404 xoá + điền mã mời; lỗi tạm thời không mở lời mời; huỷ → bỏ phản hồi muộn | như trên | Pass (16/16 ca của tệp) |
| Tải lại trang khi đang ở phòng (máy chủ thật, local) | Trình duyệt trong app | Pass: vào lại đúng phòng |
| Mất mạng lúc khôi phục (chặn `/api/resume` bằng fetch giả trong trang, gọi lại luồng khởi động) | Trình duyệt | Pass: token giữ, "tự thử lại sau 2 s" → "5 s", mở mạng → vào lại phòng. Ảnh: `docs/evidence/rc-stabilization/pr1-resume-offline.jpg` |
| Phòng không còn (404) | Trình duyệt | Pass: xoá phiên, "Phòng ZZZ222 đã đóng hoặc hết hạn." |
| Huỷ khôi phục bằng "← Menu" | Trình duyệt | Pass: về Menu, không thử lại nữa, xoá phiên |
| 404 của phòng A về muộn sau khi đã sang phòng B | Trình duyệt (trì hoãn phản hồi 1,5 s) | Pass: phòng B không bị đóng |
| Rời sảnh khi đang chờ tạo phòng | Trình duyệt (trì hoãn `create` 1,2 s) | Pass: ở Menu, gửi `leave` trả phòng |
| Unhandled promise rejection | Console | Pass: không có (chỉ 404 mạng của phòng giả trong test) |
| Mất mạng thật (tắt Wi-Fi / 4G) rồi tải lại | Máy thật | Not tested — mục B của `docs/REAL-DEVICE-TEST.md` |

## PR 2 — Join gửi lại an toàn + vòng đời nối lại (`feature/rc-join-reconnect`, nối tiếp PR 1)

### BUG-04: chọn Option A (idempotent bằng `rid`)

- Client: mỗi lần bấm Tạo / Tham gia sinh `rid` (16 byte `crypto.getRandomValues`), gửi trong thân POST. Lỗi tạm thời (mạng, timeout, 5xx, phản hồi hỏng) → tự gửi lại tối đa 2 lần (2 s, 5 s) với **cùng rid**; bấm lại cùng lựa chọn trong 5 phút cũng dùng lại rid. 4xx (409 phòng đủ, 404, 429) → không gửi lại.
- Server: `create` có rid đã biết (≤ 10 phút) và phòng còn, chỗ Gấu còn đúng rid → trả lại phòng đó (kiểm tra trước giới hạn tạo phòng nên gửi lại không bị tính thêm). `join` khi phòng đã có Hổ: rid khớp (so sánh hằng thời gian) → trả lại token Hổ; khác / không có → 409 như cũ.
- Vì sao không chọn Option B (giữ chỗ tạm cho Hổ chưa nối SSE): B vẫn trả 409 cho chính người vừa mất phản hồi trong thời gian giữ chỗ và phải đoán thời gian thu hồi; A sửa đúng gốc (nhận ra yêu cầu gửi lại) mà không đổi vòng đời chỗ.
- Trade-off: rid nằm trong thân POST (không vào URL / log truy cập); ai có rid lấy lại được token của lần bấm đó (rid ngang hàng bí mật với token, chỉ máy đó biết). Mã phòng thôi không lấy được token. Client cũ không gửi rid → hành vi cũ. Giới hạn tạo phòng / IP và rate limit giữ nguyên.
- Create thành công mà mất phản hồi: gửi lại cùng rid nhận lại đúng phòng (không tạo phòng mồ côi thứ hai).
- Chưa làm: lưu rid qua tải lại trang (tải lại giữa lúc đang chờ tạo / vào phòng → lần bấm mới, rid mới).

### BUG-05 / BUG-06

- `lost()` (đánh dấu mất kết nối, thả phím, xoá input chưa xác nhận) + `recover()` (một `resume` tại một thời điểm, giãn dần, bỏ phản hồi muộn của phòng khác, 403/404 → Phòng đã đóng) dùng chung cho `onerror`, luồng đóng hẳn, luồng treo, quay lại tab.
- Watchdog 1 s: snapshot hợp lệ cuối > 3 s → banner "Mạng yếu · đang chờ dữ liệu…"; > 8 s → đóng luồng, khôi phục, mở lại. Máy chủ gửi snapshot 60 Hz khi đủ người và 10 Hz khi chưa đủ (sảnh, chờ người, khu nghỉ đều có tin) nên các màn đó không báo nhầm. Tab nền không tính; `onopen` và quay lại tab đặt lại thời gian chờ.
- Ngưỡng: 3 s / 8 s / 45 s (giữ banner "chưa nối lại được"). Không có ngưỡng 15 s riêng: từ 8 s đã ở trạng thái "Mất kết nối · chờ nối lại…".
- Input cũ sau nối lại: `openRoom` đặt lại `sequence` / `netRev` / input chưa xác nhận như trước; máy chủ bỏ frame `rev` cũ (đã có).

### Kiểm tra PR 2

| Ca | Cách chạy | Kết quả |
|---|---|---|
| create cùng rid ×2 → 1 phòng, cùng token; không rid / rid sai dạng → như cũ | `tests/online-rid.test.js` (server thật) | Pass |
| join cùng rid ×2 → cùng token; rid khác / chỉ mã phòng → 409; token nhận lại dùng được `resume` | như trên | Pass |
| Hổ rời phòng → rid cũ không chiếm lại chỗ người mới | như trên | Pass |
| Gửi lại create không bị chặn bởi giới hạn 5 phòng / IP; phòng thứ 6 vẫn 429 | như trên | Pass |
| Mỗi chỗ một luồng SSE (mở luồng mới đóng luồng cũ) | như trên | Pass |
| `enter()`: mất phản hồi 2 lần → cùng rid 3 lần, mở phòng 1 lần; 409 không gửi lại; rời sảnh khi chờ | `tests/session-recovery.test.js` | Pass |
| `recover()`: 5 lần onerror → 1 yêu cầu; giãn 2/5/10/15 s; 404 đúng phòng → đóng; phản hồi muộn sau khi rời / đổi phòng → bỏ qua; luồng đóng + 200 → mở lại 1 lần; CONNECTING + 200 → không mở luồng thứ hai | như trên | Pass |
| Watchdog: 3 s / 8 s; mất kết nối mà luồng OPEN im lặng → vẫn mở lại; tab nền không tính; quay lại tab khi luồng đóng → khôi phục ngay | như trên | Pass (27/27 ca của tệp) |
| Hổ vào phòng, phản hồi join đầu tiên bị đánh rơi (máy chủ đã cấp chỗ) | Trình duyệt, 2 tab, máy chủ local | Pass: tự gửi lại cùng rid, vào làm Hổ, không 409 |
| Chặn snapshot trong khi luồng mở | Trình duyệt | Pass: ~4 s banner "Mạng yếu", ~9 s cắt luồng + mở đúng 1 luồng mới, phòng sẵn sàng lại. Ảnh: `pr2-weak-network-banner.jpg` |
| 5 lần `onerror` liên tiếp | Trình duyệt | Pass: 3 `resume` trong 9 s (0 / 2 / 7 s), không mở luồng dư, tự hồi phục |
| Giữ phím D lúc mất kết nối | Trình duyệt | Pass: sau khi nối lại phím đã thả, Gấu đứng yên |
| Mạng thật chập chờn, đổi Wi-Fi ↔ 4G, khoá màn hình | Máy thật | Not tested |

## Rủi ro ghi nhận thêm

- Tutorial (T01–T08) và Lab chưa có cảnh V5 (chỉ nhân vật V5): người chơi mới gặp Tutorial đầu tiên thấy hình khác phần còn lại. Ngoài phạm vi RC (không thêm đồ họa), để chủ dự án quyết định sau.

## PR 3 — Cold start + link mời (`feature/rc-coldstart-invite`, nối tiếp PR 2)

Thay đổi: `public/app.js`, `public/index.html` (hộp chọn phòng), `public/style.css` (1 dòng). Không đổi server, giao thức, engine.

- **Trạng thái chung (BUG-07):** `netAvail` = `idle` (chưa hỏi) / `checking` (đang đánh thức) / `ready` / `failed`. `canEnter()` chặn khi đang kiểm tra, máy chủ chưa trả lời, đang tạo / vào phòng, đang khôi phục hoặc đang chọn phòng; nút và Enter trong ô mã cùng qua `enter()` → cùng điều kiện. Nút khoá / mở theo `lobbyLock()` duy nhất. Tạo / vào / khôi phục phòng thành công cũng tính là máy chủ đã thức.
- **Đánh thức máy chủ:** mỗi lần hỏi `/healthz` ≤ 8 s, tổng ≤ 90 s (lần cuối bị cắt theo thời gian còn lại), rồi `failed` + "Thử lại". Rời sảnh → `stopWake()` huỷ request đang chờ + hẹn giờ ngay; kết quả cũ về muộn không đổi trạng thái lần mới.
- **Link mời:** chỉ `?room=MÃ` (không token, không `art` / cờ khác). Link sai dạng → mở sảnh, báo "Link mời không hợp lệ…", không điền mã, không tự vào phòng. Mã nhập sai dạng → báo, không gọi máy chủ.
- **Thông báo:** 404 khi vào phòng → "Phòng này đã đóng hoặc hết hạn."; 409 → "Phòng đã đủ hai người. Hãy xin mã phòng mới."; mạng / timeout / 5xx → "Chưa kết nối được máy chủ. Vui lòng thử lại."
- **Phòng cũ + link mời phòng khác:** hỏi "Bạn muốn vào phòng nào?" (Tiếp tục phòng cũ / Vào phòng mới). Tiếp tục → khôi phục như PR 1. Vào phòng mới → rời phòng cũ (`leave`), xoá phiên, mở lời mời. ← Menu khi chưa chọn → giữ phiên cũ (không xoá). Link mời trùng phòng đang có → khôi phục luôn, không hỏi.

### Rà soát bảo mật

| Mục | Hiện trạng | Kết luận |
|---|---|---|
| Lấy token bằng mã phòng | `join` khi đã đủ người → 409; `rid` (PR 2) không suy ra được từ mã phòng | Không lấy được |
| Token trong link mời | Link chỉ có `?room=` | Không có |
| Token trong URL `/api/events?code=&token=` (EventSource không gửi được header) | Máy chủ không ghi log request; `Referrer-Policy: no-referrer`, `Cache-Control: no-store`; token hết khi phòng hết hạn (30 phút) | **Rủi ro còn lại:** log truy cập của nền tảng / proxy (Render) có thể ghi cả query. Bỏ hẳn cần đổi giao thức (vé SSE dùng một lần qua POST) — không làm trong RC, ghi để quyết định sau |
| Token trong tài liệu / ảnh / test | Ảnh không có token; test dùng token giả | Không có |

### Kiểm tra PR 3

| Ca | Cách chạy | Kết quả |
|---|---|---|
| Đang kiểm tra / máy chủ chưa trả lời / đang chọn phòng → nút và Enter không gửi gì; sẵn sàng → vào được | `tests/session-recovery.test.js` | Pass |
| Mã sai dạng → không gọi máy chủ; 404 / 409 / mất mạng → thông báo mới | như trên | Pass |
| Đánh thức: trả lời ngay → ready, không hỏi lại trong 60 s; rời sảnh → huỷ request + hẹn giờ, kết quả cũ không đổi lần mới; không trả lời → ≤ 90 s, mỗi lần ≤ 8 s, rồi failed + Thử lại | như trên (đồng hồ giả) | Pass (33/33 ca của tệp) |
| `/healthz` treo: nút khoá, Enter không gửi `join`; ← Menu → request bị huỷ, hộp chờ ẩn, trạng thái về idle | Trình duyệt, máy chủ local | Pass |
| Link `?room=abc!1` → báo link không hợp lệ, ô mã trống | Trình duyệt | Pass |
| Link mời tạo ra khi đang ở `?art=legacy` → chỉ `/?room=MÃ` | Trình duyệt | Pass |
| Có phòng U6SKYS + mở link phòng khác → hộp chọn, nút tạo / vào khoá; Tiếp tục → vào lại U6SKYS; Vào phòng mới → `leave` phòng cũ, xoá phiên, điền mã mời; phòng mời không tồn tại → "Phòng này đã đóng hoặc hết hạn." | Trình duyệt | Pass. Ảnh: `pr3-invite-choice.jpg` |
| Cold start thật trên Render (máy chủ ngủ ~1 phút) | Production | Not tested (không deploy trong RC) |
| Mở link mời từ Zalo / Messenger trên điện thoại | Máy thật | Not tested |

## PR 4 — Đồng bộ hình ảnh với luật game (`feature/rc-visual-consistency`, nối tiếp PR 3)

Thay đổi: `public/art-v5.js`, `public/audio.js`, `public/app.js`, `public/index.html`, `public/style.css` (1 giá trị). Chỉ phần hình / tiếng / cài đặt: không đổi engine, va chạm, màn chơi, server.

- **Cổng:** trước đây khi đóng, va chạm chặn ngay nhưng hình trồi lên trong 0,2 s (có lúc thấy hở mà không qua được). Giờ đóng = hình đủ ngay; mở = chìm 0,3 s (lúc này va chạm đã mở, hình chỉ chậm hơn chứ không chặn nhầm); giảm chuyển động = tức thì.
- **Reset hiệu ứng:** `resetMotion` (được engine gọi khi chơi lại / sang màn ở Solo / Local, và client Online gọi khi đổi màn) giờ xoá luôn: thời gian đứng cạnh / chờ tim, rung, dấu chân, hạt đang bay, trạng thái cổng, vị trí hộp lần trước, mốc vật phẩm / checkpoint; biểu cảm nằm trong `p.motion` nên dựng lại cùng lúc. Online chơi lại **cùng màn** không có sự kiện riêng ở client → nhận ra qua dấu hiệu chỉ reset mới có: số vật phẩm đã nhặt giảm, checkpoint từ mở thành chưa mở, hoặc số lần chết giảm. Không reset theo từng snapshot (test 120 khung liên tiếp không reset).
  - Giới hạn: chơi lại ngay lúc chưa nhặt gì, chưa qua checkpoint, chưa chết → không có dấu hiệu, hiệu ứng cũ (vd dấu chân) tự tắt sau ≤ 5 s. Chấp nhận.
- **Cài đặt › Chuyển động:** Theo máy (mặc định, theo `prefers-reduced-motion`) / Đầy đủ / Giảm; lưu chung với tùy chọn hiển thị trên thiết bị. Áp cho hiệu ứng trong game, cổng, khu nghỉ, nhân vật ở Menu (Menu trước đây đọc thẳng hệ điều hành). Hoạt hình CSS của giao diện (nút, hộp chờ) vẫn theo hệ điều hành.
- **Sảnh / Hướng dẫn có lửa trại và đom đóm động (quyết định của chủ dự án, "cách 1"):** trước đây nền là ảnh tĩnh hoàn toàn. Giờ ảnh nền vẫn chụp một lần, nhưng không có lửa / đom đóm; một canvas trong suốt phía dưới nội dung vẽ lại riêng lửa + đom đóm ~30 hình / giây, đặt khớp ảnh nền (ngang: cover 28% 100%; dọc: cao 50% ở 26% 0), độ phân giải tối đa 1,5×. Chỉ chạy khi đang ở Sảnh / Hướng dẫn, tab đang mở, không giảm chuyển động; rời trang → gỡ canvas, dừng hẳn. Giảm chuyển động → ảnh tĩnh có sẵn lửa như cũ. Giới hạn: đổi Chuyển động trong lúc đang ở sảnh chỉ áp dụng ở lần mở sảnh sau.
- **Tiếng bước chân:** đã kiểm các trường hợp: màn mới / chơi lại / hồi sinh (đã có: đồng bộ, không phát), nhảy / rơi (đặt lại nhịp), dịch chuyển tức thời (bỏ qua). Sửa 2 lỗi tìm thấy: (1) Hổ ngồi trên đầu Gấu vẫn kêu bước khi Gấu đi (engine đặt `tiger.grounded = bear.grounded` lúc cõng); (2) đứng yên trên bệ đang chạy vẫn kêu bước — giờ trừ độ dời của bệ.

### Kiểm tra PR 4

| Ca | Cách chạy | Kết quả |
|---|---|---|
| Cổng đóng khi đang mở → khung kế tiếp vẽ đủ; mở xong trong 0,25–0,35 s; giảm chuyển động tức thì | `tests/visual-consistency.test.js` (chạy đúng đoạn mã cổng với stub) | Pass |
| `resetMotion` xoá tim / dấu chân / hạt / trạng thái cổng; Online chơi lại cùng màn (3 dấu hiệu) → reset; snapshot thường → không; vào màn không bắn hạt cho đồ đã có | như trên | Pass |
| Bước chân: đi bộ có tiếng; Hổ được cõng không kêu; đứng yên trên bệ chạy không kêu, tự đi trên bệ có | như trên (chạy đúng `watch()` của audio.js) | Pass |
| Cài đặt › Chuyển động: Theo máy / Đầy đủ / Giảm áp vào `campOpts.motion`, lưu `localStorage` | như trên + trình duyệt | Pass (10/10 ca của tệp) |
| Hộp Cài đặt ở bề ngang 375 px (nhãn không xuống dòng) | Trình duyệt (giả lập kích thước, không phải máy thật) | Pass. Ảnh: `pr4-settings-motion-375.jpg` |
| Nhìn cổng mở / đóng trong game | Trình duyệt | Not tested (tab nền không vẽ khung hình; không chiếm tab đang dùng) |
| Sảnh: lửa + đom đóm động, đúng vị trí trên ảnh nền (ngang 1234 × 889 và dọc 375 × 812), dưới thẻ sảnh | Trình duyệt | Pass. Ảnh: `pr4-lobby-live-fire.jpg`, `pr4-lobby-live-fire-375.jpg` (375 là giả lập kích thước, không phải máy thật) |
| Lửa thật sự đổi giữa các khung; rời sảnh → gỡ canvas, dừng vòng vẽ; vào lại → gắn lại; Hướng dẫn cũng có | Trình duyệt | Pass |
| Chuyển động = Giảm → không có lớp động, ảnh tĩnh vẫn có lửa | Trình duyệt | Pass |
| Chi phí vẽ lớp động / pin trên điện thoại yếu | Máy thật | Not tested (chưa đo) |
| Cảm nhận tiếng bước chân trên loa / tai nghe thật | Máy thật | Not tested |

## PR 5 — Test, hiệu năng, checklist máy thật (`feature/rc-test-perf`, nối tiếp PR 4)

Thay đổi: `package.json` (thêm 3 tệp test mới của RC vào `npm test`), tài liệu. Không đổi mã game.

### `replay.test.js` (không xoá, không skip, không tăng timeout)

- Gắn tệp preload chỉ để điều tra (ghi thời gian `describe` / `it`, không sửa tệp test): đăng ký 601 ca mất 84 ms → không treo lúc nạp.
- Chạy đủ (giới hạn ngoài 60 phút): **601/601 Pass, 1.618 s (~27 phút)**. Chậm nhất: "không vòng chết" W4-05 37,8 s, W4-03 32,7 s, W4-02 26,6 s, W4-01 26,4 s; "ô băng mọi biến thể" 22,3 s; ca giải đố W2 / W3 / W4 mỗi ca ~3–4 s.
- Nguyên nhân "treo": tệp mô phỏng đầy đủ mọi biến thể × mọi chế độ bằng engine server + client song song; `node --test` chỉ in kết quả khi xong cả tệp, nên trong 900 s (giới hạn các lần trước) không thấy gì. Không có vòng lặp vô hạn.
- Đề xuất (chưa làm, cần chủ dự án duyệt): tách tệp theo World (`replay-w1` … `replay-w4`, phần danh mục / seed riêng) để `node --test` chạy song song nhiều tiến trình — ước tính còn ~8–10 phút; nội dung từng ca giữ nguyên.

### Hiệu năng (máy bàn, Chrome trong app, 1234 × 889, DPR 1 — không phải điện thoại)

| Đo | Kết quả |
|---|---|
| Nền mờ quanh khung chơi (`#stageBg`, CSS `blur(14px)`), W1-01, Gấu chạy 5 s | Bật blur: trung bình 16,53 ms / khung, p95 17,3 ms; tắt blur: 16,67 ms, p95 17,1 ms → không khác biệt đo được (đều 60 hình / giây) |
| `paintStageBg()` (JS) | ~0,10 ms mỗi lần gọi (vẽ thật 1 / 3 khung, canvas 103 × 67) |
| Điện thoại tầm trung | Not tested — chi phí GPU của blur chỉ đo được trên máy thật (RD-14) |

Không đổi gì ở blur: chưa có số đo cho thấy nó gây chậm.

### Memory soak (máy bàn)

W3-01 Solo, 2 phút: Gấu chạy qua lại, nhảy ngẫu nhiên, chơi lại màn 10 lần. Heap JS 4,9–6,8 MB dao động theo chu kỳ dọn rác, không tăng dần; số node DOM giữ 424; dấu chân ≤ 5, hạt không dồn. Pass cho 2 phút trên máy bàn; soak dài (30 phút) và trên điện thoại: Not tested.

### Checklist máy thật

`docs/REAL-DEVICE-TEST.md` mục G: 15 ca RD-01 … RD-15 (khôi phục, mất mạng, Wi-Fi ↔ 4G, khoá màn hình, mạng yếu, gửi lại join, cold start Render, link mời qua Zalo / Messenger, phòng cũ + link mới, phòng đủ, cổng, Chuyển động, hiệu năng sảnh / blur, tiếng bước chân). Tất cả **NOT TESTED / REQUIRES REAL DEVICE**.

### Kiểm tra PR 5

| Ca | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay.test.js` | Pass — 908/908 (sau PR 4; PR 5 không đổi mã) |
| `node --test tests/replay.test.js` | Pass — 601/601 (1.618 s) |
| `python tests/integration.py` | Pass — 34/34 |

## LEDGE — Sàn mất dưới chân thì rơi (`feature/rc-ledge-drop`, nối tiếp PR 5)

Quyết định của chủ dự án (2026-12-20): chỉ đổi luật **lúc sàn biến mất**, không đổi luật đứng mép toàn game. Thay đổi luật chơi nên nằm trong `public/engine.js` (server và client dùng chung).

- Trước: engine đỡ nhân vật nếu thân chạm bất kỳ mặt nào, dù 1 px. Rãnh W3-01 rộng 70, Gấu rộng 62 → cầu gỗ thu mà Gấu vẫn đứng ở 28 / 30 vị trí thử (chỉ rơi khi lọt hẳn trong khe 8 px).
- Sau: `dropOff(q)` chạy đúng lúc sàn `q` mất (cầu hết nhấp nháy, ván mục vỡ, sàn nứt bị dậm vỡ). Nhân vật đang đứng trên `q` có **tâm** nằm trên `q`, dưới tâm không còn mặt khác → dời vào khe (nằm trong bề ngang của `q`) rồi rơi theo trọng lực bình thường. Không dời nếu khe hẹp hơn thân (đứng gác hai mép), nếu dời vào đụng tường / hộp, hoặc là Hổ đang được cõng (rơi cùng Gấu).
- Đứng ở mép lúc bình thường (không có sàn nào mất) giữ nguyên luật cũ.
- Ảnh hưởng: 20 màn có cầu / ván mục / sàn nứt. Đứng sai chỗ khi cầu băng qua hồ thu → rơi xuống nước (đúng luật, có 0,3 s nhấp nháy báo trước như cũ).
- Dời ngang tối đa ~nửa thân trong một khung hình (thấy như trượt khỏi mép).

| Ca | Cách chạy | Kết quả |
|---|---|---|
| Rãnh W3-01: 30 vị trí, bước 4 px — tâm trên rãnh → rơi (19 / 19), tâm trên đất → đứng (11 / 11) | engine client (Node) | Pass |
| Cầu còn: không dời; đứng mép rãnh trống (không có sàn mất): vẫn đứng; khe hẹp hơn thân: đứng; Hổ được cõng rơi cùng Gấu | `tests/ledge-drop.test.js` | Pass |
| Ván băng mục W3-01 (x 2750) vỡ, tâm trên ván, mép chạm nền → rơi xuống hồ | như trên | Pass (8 / 8) |
| Hổ bước lên nút xoay → cầu nhấp nháy rồi mất → Gấu rơi xuống đáy rãnh, nhặt bông tuyết dưới rãnh | Trình duyệt (Solo) | Pass. Ảnh: `ledge-w3-01-bear-falls.jpg` |
| Toàn bộ test node (trừ replay) | | Pass — 908/908 (+ 8 ca mới chạy riêng) |
| Integration | | Pass — 34/34 |
| `replay.test.js` (giải mọi biến thể bằng input thật, có luật mới) | | Pass — 601/601 (1.619 s) |
| Online hai máy thật | | Not tested |

Ghi chú: khối tối có bông tuyết trong ảnh của chủ dự án là vật phẩm bông tuyết của Gấu đặt dưới rãnh, không phải bục đỡ.

## Báo cáo cuối

### A. Tóm tắt

Kiểm chứng 7 finding Online + 3 finding khác trên code baseline: tất cả đúng. Đã sửa BUG-01 … BUG-07, link mời, cổng (PR 1–4), mỗi PR có test hồi quy và ảnh. `replay.test.js` không treo (chạy đủ 601/601 trong ~27 phút). Trong lúc thử, chủ dự án phát hiện thêm lỗi luật đứng ở mép (LEDGE) và chọn cách sửa "chỉ khi sàn mất": đã sửa trên nhánh riêng. Chưa thử trên điện thoại và mạng thật.

### B. Finding matrix

Xem bảng "Finding matrix" ở đầu tài liệu (BUG-01 … BUG-07, Invite, Gate, LEDGE: **Fixed**; Replay: **Explained**).

### C. Kết quả test

| Bộ | Kết quả |
|---|---|
| Node (trừ replay), cuối PR 4 | 908/908 Pass |
| `replay.test.js` | 601/601 Pass (1.618 s) |
| Integration | 34/34 Pass |
| Trình duyệt máy bàn (máy chủ local, 2 tab) | Pass các ca ghi ở từng PR |
| Máy thật / mạng thật / Render | Not tested (15 ca trong `REAL-DEVICE-TEST.md` mục G) |

### D. Trước / sau

| Tình huống | Trước | Sau |
|---|---|---|
| Tải lại trang lúc mạng chập chờn | Mất phiên, phải xin mã mới | Giữ phiên, tự thử lại 2 → 5 → 10 → 15 s |
| Mất phản hồi khi vào phòng | Bấm lại → "Phòng đã đủ 2 người" | Tự gửi lại cùng `rid` → vào được |
| Mạng mất mà luồng không báo lỗi | Đứng im, không báo gì | 3 s: "Mạng yếu"; 8 s: tự nối lại |
| Máy chủ đang thức dậy | Enter vẫn gửi `join` | Nút và Enter cùng bị khoá tới khi sẵn sàng |
| Link mời | Mang `?art=` | Chỉ `?room=MÃ` |
| Cổng đóng | Hình trồi 0,2 s sau khi đã chặn | Hiện đủ ngay |
| Sảnh | Ảnh tĩnh hoàn toàn | Lửa trại + đom đóm động (quyết định của chủ dự án) |

### E. Rủi ro còn lại

1. **LEDGE:** đã sửa theo lựa chọn "chỉ khi sàn mất". Còn lại: đứng mép lúc bình thường vẫn chỉ cần 1 px (giữ luật cũ theo quyết định); tường có điều kiện (`walls.on`) tắt khi có người đứng trên đỉnh chưa áp luật này (chưa thấy màn nào cần).
2. Token trong URL SSE có thể vào log truy cập của Render / proxy (xem PR 3).
3. Chưa thử máy thật: mạng di động, khoá màn hình, trình duyệt trong app Zalo / Messenger, pin / nhiệt khi có lửa trại động và nền mờ.
4. Online chơi lại cùng màn khi chưa nhặt gì / chưa qua checkpoint / chưa chết: hiệu ứng cũ tự tắt sau ≤ 5 s (PR 4).
5. Tutorial và Lab chưa có cảnh V5.
6. `replay.test.js` ~27 phút: dễ bị bỏ qua khi chạy hằng ngày (đề xuất tách tệp).

### F. Khuyến nghị phát hành

**READY FOR REAL-DEVICE TEST.** Chưa đủ để gọi là RELEASE CANDIDATE vì chưa có kết quả máy thật. Sau khi chạy RD-01 … RD-15 trên ít nhất một Android + một iPhone (thêm: đứng trên cầu khi cầu thu ở W3-01, Online hai máy), đánh giá lại.
