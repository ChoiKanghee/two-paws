# 10 · Kiến trúc và nợ kỹ thuật

## Kiến trúc hiện tại

| Mặt | Đánh giá |
|---|---|
| Một nguồn luật chơi | **Tốt.** `public/engine.js` là bản duy nhất; máy chủ nạp cùng tệp qua `game-core.js`. `engine-parity` và `replay` chạy hai phía song song để giữ khớp. |
| Client / server | Rõ ràng: máy chủ quyết định, client dự đoán rồi sửa. Không thư viện ngoài. |
| Quản lý trạng thái | Biến toàn cục của engine, có `snapshot()` / `loadState()` đầy đủ. Đơn giản và đang chạy tốt, nhưng thêm biến mới mà quên đưa vào snapshot sẽ lệch Online. |
| Vòng đời, listener, hẹn giờ | Đăng ký một lần lúc tải, không tích lại. Stress 8/8 không rò rỉ (`07`). |
| Xử lý lỗi | Mạng: rất kỹ. Tải tệp và vòng vẽ: còn thiếu (P0-004, R-01). |
| Bộ nhớ | Bộ đệm âm thanh có trần. Heap tăng rất chậm rồi chững lại khi chạy 30 phút (`07`). |

## Phân loại phát hiện từ mã nguồn

| Loại | Nội dung |
|---|---|
| Confirmed Bug | P0-001 đến P0-006, xem `04` |
| Potential Risk | R-01 đến R-07, xem `04` |
| Technical Debt | Bảng dưới |
| UX Improvement, Feature Suggestion | Xem `09` |

## Nợ kỹ thuật

| ID | Nợ | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| D-01 | Bộ `replay.test.js` chạy rất lâu (khoảng 27 phút khi máy rảnh) | Ít người chịu chạy đủ trước khi merge | Tách thành lệnh riêng và chạy song song theo World; không bớt ca nào |
| D-02 | Test Online nhạy với tải CPU: `online-puzzles` hỏng một lần khi máy bận, chạy lại 6/6 đạt | Báo đỏ giả | Chờ theo tick của máy chủ thay vì theo mili giây |
| D-03 | `game.js` và `server.js` có nhiều dòng rất dài, nhiều lệnh một dòng | Khó đọc diff, khó gỡ lỗi | Định dạng lại trong một PR riêng, không trộn với thay đổi khác |
| D-04 | `app.js` hơn 2.000 dòng, gồm giao diện, mạng, điều khiển, tiến trình | Dễ sửa chỗ này hỏng chỗ kia | Tách phần tiến trình trước (nhỏ, đang có lỗi P0-002). Không cần framework |
| D-05 | Hai đường vẽ: V5 và `?art=legacy` | Mỗi cơ chế mới phải vẽ hai lần | Chủ dự án quyết định ngày bỏ bản cũ |
| D-06 | `levels.js` hơn 3.600 dòng, nặng nhất trong các tệp mã | World 5–8 sẽ làm lần tải đầu nặng gần gấp đôi | Tách theo World, tải khi cần. Làm trước World 5 |
| D-07 | Ảnh bằng chứng trong `docs/` khoảng 65 MB | Clone chậm dần | Từ nay chỉ giữ ảnh ghép đã nén |
| D-08 | Không có theo dõi lỗi phía người chơi | Lỗi thật chỉ biết khi có người kể | Đếm lỗi ẩn danh ở máy chủ; cần chủ dự án đồng ý về quyền riêng tư |

## Mở rộng World 5–8

Bộ khung cơ cấu (`obstacles`) và dữ liệu màn cho phép thêm World mà không sửa máy chủ. Hai việc nên làm trước: D-06, và sửa P0-001, vì màn mới sẽ lại có trần thấp.

## Rủi ro khi thêm hoạt ảnh và biểu cảm

- Hoạt ảnh suy ra từ trạng thái có sẵn chỉ nằm ở lớp vẽ (`art-v5.js`): rủi ro thấp, hai máy tự khớp.
- Biểu cảm do người chơi bấm (vẫy tay, emote) cần gửi qua mạng: phải thêm một lệnh ở máy chủ và một trường trong snapshot. Đây là **thay đổi giao thức**, đang bị cấm trong đợt này nên cần duyệt riêng.
- Trên điện thoại, chỗ đặt nút emote là vấn đề khó hơn phần mã: hai góc dưới đã đầy.
