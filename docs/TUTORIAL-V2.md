# Tutorial V2 và trải nghiệm lần đầu

Mục tiêu: người chưa từng chơi học được từng thao tác bằng cách làm, không phải đọc. Chỉ Tutorial thay đổi. Engine, vật lý, hitbox, dự đoán, World 1–4, Graphics V5 và Audio V2 giữ nguyên.

## 1. Tám màn

| Màn | Dạy gì | Cách làm trong màn | Khác mockup |
|---|---|---|---|
| T01 Những bước chân đầu tiên | Đi, nhảy, đổi nhân vật, điểm hẹn, cùng về | Bậc đá thấp, không hố / gai / nước | Không |
| T02 Cõng nhau qua sông | Hổ ngồi trên đầu Gấu | Sông rộng 330, Hổ không tự qua được | Không |
| T03 Gấu khỏe quá | Đẩy hộp lên nút | Hổ gạt cần mở chốt, Gấu đẩy hộp, cổng mở. Có gờ chặn để hộp không kẹt vào mép | Cần gạt dời ra x 620 để chạy quá đà không trượt qua |
| T04 Hổ đi trước nhé | Khe thấp, cần gạt | Chỉ Hổ chui vừa | Không |
| T05 Cú dậm của Kuma | Ground Slam | Phím hiện lần lượt: nhảy, rồi dậm khi đang bay | Không |
| T06 Tora bay lên nào | Double Jump | Khe thấp giữ Gấu ở lại nên không thể bật từ đầu Gấu | Thêm khe thấp (mockup có đường tắt này) |
| T07 Nhanh như chớp | Dash | Có đất để tập lướt trước, rồi nhảy + lướt qua vực, cầu hiện cho Gấu | Vực 320 và vách treo phía trên, chặn lối nhảy từ đầu Gấu |
| T08 Không bỏ ai lại phía sau | Tổng hợp | Đầu Gấu → bục → cần → cầu → điểm hẹn → gai → nút đôi → lửa trại. Ít nhắc | Không |

Đường tắt còn lại: ở T07 vẫn có thể qua vực không cần Dash nếu Gấu nhảy xuống vực và Hổ bật khỏi đầu Gấu đúng nhịp (60 / 7848 tổ hợp thử tự động). Người mới gần như không gặp, và làm được cũng không kẹt.

## 2. Gợi ý thông minh (`public/tutorial.js`)

Mỗi màn là một danh sách mục tiêu. Mục tiêu hiện tại là mục đầu tiên chưa đạt **theo trạng thái thật của engine**, nên làm hỏng (Hổ rơi khỏi đầu Gấu) thì lời nhắc tự quay về bước trước.

| Lúc nào | Hiện gì |
|---|---|
| Vào màn | Một câu ngắn |
| Lại gần vật cần dùng | Viền quanh vật + phím cần bấm |
| 8 giây không tiến triển | Mũi tên, đường nối công tắc với cửa / cầu |
| 15 giây, hoặc hụt 3 lần | Cách làm, đường đi và bóng mờ lấy từ bài mẫu |
| Hụt 5 lần | Mời Xem mẫu |
| Xong bước | Dấu ✓ nhỏ rồi tắt hẳn |

- "Tiến triển" là lại gần mục tiêu hơn mọi lần trước ít nhất 40 đơn vị. Đi qua đi lại không đặt lại đồng hồ.
- Đồng hồ không chạy khi tạm dừng, ẩn tab, màn mở đầu đang che, đang Xem mẫu, hay Online đang chờ bạn.
- Màn đã qua: không tự chỉ, chờ lâu gấp 2,5 lần. T08 cũng ít nhắc.
- Nút 💡 lúc nào cũng mở được cách làm; Esc đóng.

## 3. Hình hướng dẫn và Xem mẫu (`public/tutorial-ui.js`)

- Vẽ trong tọa độ game sau `draw()`. Không có vòng lặp hay hẹn giờ riêng. Theo cài đặt giảm chuyển động (đứng yên thay vì nhấp nhô, không có bóng mờ chạy).
- Mọi dấu hiệu đều có hình (mũi tên, nét đứt, chữ trên phím), không chỉ dựa vào màu.
- **Bài mẫu** là chuỗi phím chạy qua chính engine lúc vào màn, rồi trạng thái được trả lại nguyên vẹn. Không dịch chuyển, không ép thắng; nếu một ngày sửa màn làm bài mẫu không thắng được thì nút Xem mẫu tự biến mất, và test báo lỗi.
- **Solo / cùng thiết bị:** xem một thao tác hoặc cả màn. Ván thật được giữ và trả lại đúng từng giá trị, kể cả checkpoint. Phím bị chặn trong lúc chiếu. Dừng bằng "Tự chơi", Esc, tạm dừng, đổi nhân vật hay rời màn.
- **Online:** chỉ có bóng mờ của từng thao tác vẽ đè lên ván đang chạy. Không nạp trạng thái, không gửi phím, bạn kia vẫn chơi bình thường.

## 4. Theo từng chế độ

- Solo: phím A W D S / mũi tên, nhắc Tab (hoặc nút ⇄) khi đang cầm nhầm nhân vật.
- Cùng thiết bị: Gấu A W D S, Hổ mũi tên, không nhắc Tab.
- Online: mỗi người chỉ thấy việc của mình; người chờ có câu riêng.
- Di động: không nhắc tên phím. Sáng đúng joystick / nút mũi tên / nhảy / kỹ năng / đổi nhân vật. Hộp chữ xếp ngang để không che cần gạt.

## 5. Kết thúc T08

Thẻ hoàn thành, jingle cuối World (không phải jingle hết hành trình), ba nút: Bắt đầu World 1, Chơi lại Tutorial, Về Menu. Sang W1-01 giữ nguyên chế độ, không tải lại trang.

Online dùng lại cơ chế ready + epoch của khu cắm trại. Server từ chối `next` ở màn cuối Tutorial khi chưa đủ hai ready. Không thêm lệnh hay trường mới vào giao thức. Ở Online nút chơi lại chỉ chơi lại T08, vì phòng không có lệnh về màn đầu.

## 6. Giữ tiến trình

Thứ tự đổi: T05 cũ → T08; T06, T07, T08 cũ → T05, T06, T07. Bản lưu chưa có dấu `tv: 2` được đổi chỉ số khi đọc:

| Bản lưu cũ | Sau khi đổi |
|---|---|
| Xong cả 8 màn | Vẫn xong cả 8 |
| Mở tới T01–T04 | Giữ nguyên |
| Mở tới T05 cũ | T01–T05 và T08 mở |
| Mở tới T06–T08 cũ | Lùi một chỉ số; T08 mới được ghi là đã qua |

`t08` = 1 là T08 mở sớm, 2 là đã qua. "Đã xong Tutorial" chỉ đọc từ `cleared.tutorial`, không suy từ "đã mở màn cuối". World, điểm và cài đặt không bị đụng tới.

**Phụ thuộc:** lỗi hai tab ghi đè `localStorage` của nhau (P0-002 trong bản kiểm định P0.1) có từ trước, chưa sửa trên `main` và không sửa trong nhánh này. Nên xử lý riêng.

## 7. Kiểm thử

- `node --test tests/tutorial.test.js`: cấu trúc, gợi ý, Xem mẫu, tiến trình (32 test).
- `tests/levels.test.js`: lời giải 8 màn bằng input thật trên core và client.
- `NODE_PATH=<…> node tools/tutorial-e2e.js [thư mục ảnh]`: Chromium, phím thật, Solo / cùng thiết bị / Online hai trang từ T01 tới W1-01.
- Ảnh và video: `docs/evidence/tutorial-v2/`.

## 8. Kết quả (01/01/2027, Windows 11, Node 26.14)

| Hạng mục | Kết quả |
|---|---|
| Lời giải 8 màn (Online core, cùng thiết bị, Solo) | PASS, không ai hồi sinh |
| `tutorial.test.js` | PASS 32/32 |
| Các file test Node trừ `replay.test.js` | Lượt đầy đủ: 1655/1663. 2 file viết theo màn cũ (`checkpoints`, `polish`) đã cập nhật; 3 file Online theo nhịp thời gian (`net`, `online-puzzles`, `online-minigame`) hỏng khi máy chạy nhiều bộ test cùng lúc. Chạy lại cả 5 file: PASS |
| `replay.test.js` | 248 test (danh mục, chống lách, đáp án theo lượt, World 3–4): PASS. Hai nhóm dài của World (mọi biến thể, Retry mọi checkpoint) đang chạy khi viết dòng này, chưa có kết quả |
| `integration.py` | PASS |
| Chromium: T01 → W1-01 ở Solo, cùng thiết bị, Online hai trang | PASS |
| Bố cục di động, 16 cỡ màn (8 ngang, 8 dọc), giả lập | PASS: không tràn, không đè nút, không che nhân vật và cần gạt |
| Tốc độ giả lập 844×390, CPU chậm 4 lần | 57–61 FPS; phần hướng dẫn khoảng 1 ms mỗi khung |
| Điện thoại Android / iPhone thật | NOT TESTED |
| Người mới chơi thật, thời gian qua màn thật | NOT TESTED (bài mẫu tự động dài 5–8 giây mỗi màn, không dùng làm thời gian người chơi) |
| Online độ trễ cao, hai máy khác nhau | NOT TESTED riêng cho Tutorial |
| Nghe thử âm thanh bằng tai | NOT TESTED |

`engine.js`, `netsync.js`, `art-v5.js`, `audio.js`, `campsite.js`, `orientation.js`, `game-core.js` và dữ liệu World 1–4, Lab giống hệt `main`.

