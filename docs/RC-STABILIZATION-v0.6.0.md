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
| Gate | Medium | Hình cổng trễ hơn va chạm khi đóng | — | PR 4 | — | Confirmed |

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

## Còn lại

PR 4 (cổng, reset hiệu ứng, Chuyển động trong Cài đặt, bước chân), PR 5 (`replay.test.js`, regression, hiệu năng), checklist máy thật.
