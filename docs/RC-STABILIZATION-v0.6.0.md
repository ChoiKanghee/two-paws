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
| BUG-04 | High | Join / create không idempotent | — | PR 2 | — | Confirmed |
| BUG-05 | High | Nhiều đường resume song song | — | PR 2 | — | Confirmed |
| BUG-06 | High | Không có watchdog snapshot | — | PR 2 | — | Confirmed |
| BUG-07 | Medium | Enter bỏ qua trạng thái cold start | — | PR 3 | — | Confirmed |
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

## Còn lại

PR 2 (join idempotent, một đường khôi phục, watchdog snapshot), PR 3 (cold start + link mời), PR 4 (cổng, reset hiệu ứng, Chuyển động trong Cài đặt, bước chân), PR 5 (`replay.test.js`, regression, hiệu năng), checklist máy thật.
