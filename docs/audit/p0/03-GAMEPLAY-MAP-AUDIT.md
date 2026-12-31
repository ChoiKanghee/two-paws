# 03 · Kiểm tra từng màn

Commit `4ae3e99` (v0.6.0). ID thật trong `public/levels.js` có **28 màn** (Tutorial có 8 màn T01–T08, không phải 5 như đề bài). 23 màn Lab nội bộ chỉ hiện với `?lab`, không tính ở đây.

## Cách kiểm

| Lớp | Cách làm | Kết quả |
|---|---|---|
| Hai người, engine thật | Chỉ dùng input hợp lệ (trái, phải, nhảy, kỹ năng). Không teleport, không sửa trạng thái | 28/28 thắng, 0 lần chết |
| Một người (mỗi lúc một nhân vật nhận phím) | Như trên | 28/28 thắng, 0 lần chết |
| Nhặt đủ vật phẩm và chơi mini game | World 2–4 | 15/15 màn, 100% vật phẩm |
| Chrome thật | Phát lại đúng chuỗi input trong client thật, chụp 3 ảnh mỗi màn | 28/28 thắng, 0 lỗi console |
| Bot bấm ngẫu nhiên | Khoảng 1.280 lượt, 7,8 giờ thời gian game, xuất phát từ đầu từng khu | Không NaN, không ra ngoài bản đồ, không kẹt vĩnh viễn |
| Phá rồi về checkpoint | Tới từng checkpoint, bot phá 25 giây, bấm "Về checkpoint", rồi giải tiếp | 151/151 checkpoint vẫn thắng được (World 2–4) |
| Biến thể câu đố | `replay.test.js`: mọi biến thể của World 1–4 | Xem mục bộ test ở 02 |

"Người thật" luôn là **Not Tested**. Cột ước tính là 2–3,5 lần thời gian bot, chỉ để hình dung, không phải số đo. Độ khó là nhận định chuyên môn.

## Bảng từng màn

| Map | Clearable | Softlock | Checkpoint (cờ / tổng điểm dừng) | Puzzle | Collectibles | Mini game | Camera | Difficulty | Completion Time | Cooperation (thời gian bấm của bot) | Status | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| T01 Cùng nhau đến bên lửa | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 1/1 mở đủ | Cần gạt + cổng | – | – | Theo kịp | 1/5 | Bot 6,0 s; người thật: Not Tested; ước 5–20 giây | Gấu 2,5 s · Hổ 2,4 s | PASS | sheet-T.jpg |
| T02 Cõng nhau qua sông | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 1/1 mở đủ | Cõng qua nước | – | – | Theo kịp | 1/5 | Bot 4,4 s; người thật: Not Tested; ước 5–20 giây | Gấu 3,6 s · Hổ 0,8 s | PASS | sheet-T.jpg |
| T03 Gấu khỏe quá | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 1/1 mở đủ | Đẩy hộp | – | – | Theo kịp | 1/5 | Bot 6,5 s; người thật: Not Tested; ước 5–20 giây | Gấu 2,9 s · Hổ 2,7 s | PASS | sheet-T.jpg |
| T04 Hổ đi trước nhé | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 1/1 mở đủ | Khe hẹp cho Hổ | – | – | Theo kịp | 1/5 | Bot 6,0 s; người thật: Not Tested; ước 5–20 giây | Gấu 2,4 s · Hổ 2,3 s | PASS | sheet-T.jpg |
| T05 Không bỏ ai lại phía sau | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 1/1 mở đủ | Đi cùng nhau | – | – | Theo kịp | 1/5 | Bot 6,0 s; người thật: Not Tested; ước 5–20 giây | Gấu 3,6 s · Hổ 1,1 s | PASS | sheet-T.jpg |
| T06 Gấu dậm một cái | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 1/1 mở đủ | Dậm mở sàn | – | – | Theo kịp | 1/5 | Bot 6,2 s; người thật: Not Tested; ước 5–20 giây | Gấu 2,4 s · Hổ 2,3 s | PASS | sheet-T.jpg |
| T07 Hổ nhảy thêm lần nữa | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 1/1 mở đủ | Nhảy kép | – | – | Theo kịp | 1/5 | Bot 6,7 s; người thật: Not Tested; ước 5–20 giây | Gấu 2,3 s · Hổ 2,3 s | PASS | sheet-T.jpg |
| T08 Hổ nhanh như chớp | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 1/1 mở đủ | Dash + cầu hẹn giờ | – | – | Theo kịp | 1/5 | Bot 6,3 s; người thật: Not Tested; ước 5–20 giây | Gấu 3,1 s · Hổ 2,6 s | PASS | sheet-T.jpg |
| W1-01 Hành trình xuyên rừng | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 6/13 mở đủ | Cầu, thang đối trọng | có 6 pha lê, test cũ nhặt đủ | – | Theo kịp | 2/5 | Bot 137,8 s; người thật: Not Tested; ước 5–8 phút | Gấu 64,5 s · Hổ 43,5 s | **PASS có lỗi P0-001** | sheet-W1.jpg |
| W1-02 Hổ đừng nhảy! | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 8/13 mở đủ | 2 mật mã, đường gai | có 5 pha lê, test cũ nhặt đủ | – | Theo kịp | 3/5 | Bot 151,3 s; người thật: Not Tested; ước 5–9 phút | Gấu 61,1 s · Hổ 49,7 s | **PASS có lỗi P0-001** | sheet-W1.jpg |
| W1-03 Gấu dậm nhẹ thôi! | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 8/13 mở đủ | 16 ô sàn mục, bập bênh | có 4 pha lê, test cũ nhặt đủ | – | Theo kịp | 3/5 | Bot 148,4 s; người thật: Not Tested; ước 5–9 phút | Gấu 60,9 s · Hổ 45,3 s | PASS | sheet-W1.jpg |
| W1-04 Đợi nhau một chút | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 8/13 mở đủ | Cổng hẹn giờ, 23 nút | có 3 pha lê, test cũ nhặt đủ | – | Theo kịp | 3/5 | Bot 145,2 s; người thật: Not Tested; ước 5–8 phút | Gấu 64,8 s · Hổ 47,1 s | **PASS có lỗi P0-001** | sheet-W1.jpg |
| W1-05 Không ai bị bỏ lại | Có: 2 người, 1 người, Chrome | Không thấy (bot ngẫu nhiên) | 9/14 mở đủ | 2 mật mã, tổng hợp | có 2 pha lê, test cũ nhặt đủ | – | Theo kịp | 3/5 | Bot 149,9 s; người thật: Not Tested; ước 5–9 phút | Gấu 69,5 s · Hổ 51,3 s | **PASS có lỗi P0-001** | sheet-W1.jpg |
| W2-01 Bí mật dưới lòng đất | Có: 2 người, 1 người, Chrome | Không thấy (9/9 checkpoint cứu được sau khi phá) | 9/15 mở đủ | Mật mã, cân, trí nhớ | 19/19 | Coin Rush | Theo kịp | 2/5 | Bot 182,1 s · 237,3 (đủ vật phẩm); người thật: Not Tested; ước 6–11 phút | Gấu 74,2 s · Hổ 63,4 s | PASS | sheet-W2.jpg |
| W2-02 Mật mã trong bóng tối | Có: 2 người, 1 người, Chrome | Không thấy (9/9 checkpoint cứu được sau khi phá) | 9/15 mở đủ | 10 câu đố | 36/36 | Trí nhớ | Theo kịp | 4/5 | Bot 214,8 s · 275,0 (đủ vật phẩm); người thật: Not Tested; ước 7–13 phút | Gấu 81,3 s · Hổ 74,3 s | **PASS có lỗi P0-001** | sheet-W2.jpg |
| W2-03 Ai nặng hơn? | Có: 2 người, 1 người, Chrome | Không thấy (9/9 checkpoint cứu được sau khi phá) | 9/15 mở đủ | Cân, đối trọng, bập bênh | 35/35 | Coin Rush | Theo kịp | 3/5 | Bot 195,4 s · 292,7 (đủ vật phẩm); người thật: Not Tested; ước 7–11 phút | Gấu 90,0 s · Hổ 58,8 s | **PASS có lỗi P0-001** | sheet-W2.jpg |
| W2-04 Hang động sụp đổ | Có: 2 người, 1 người, Chrome | Không thấy (10/10 checkpoint cứu được sau khi phá) | 10/16 mở đủ | 31 ô sàn sập, đá lăn | 37/37 | Sống sót | Theo kịp | 4/5 | Bot 269,1 s · 318,8 (đủ vật phẩm); người thật: Not Tested; ước 9–16 phút | Gấu 84,2 s · Hổ 63,2 s | PASS | sheet-W2.jpg |
| W2-05 Kho báu dưới lòng đất | Có: 2 người, 1 người, Chrome | Không thấy (10/10 checkpoint cứu được sau khi phá) | 10/17 mở đủ | Tổng hợp W2 | 41/41 | Coin Rush | Theo kịp | 4/5 | Bot 219,7 s · 300,3 (đủ vật phẩm); người thật: Not Tested; ước 7–13 phút | Gấu 90,8 s · Hổ 70,3 s | **PASS có lỗi P0-001** | sheet-W2.jpg |
| W3-01 Những bước chân trên tuyết | Có: 2 người, 1 người, Chrome | Không thấy (9/9 checkpoint cứu được sau khi phá) | 9/16 mở đủ | Băng vỡ, bóng tuyết | 20/20 | Ice Race | Theo kịp | 2/5 | Bot 154,3 s · 207,0 (đủ vật phẩm); người thật: Not Tested; ước 5–9 phút | Gấu 76,8 s · Hổ 63,5 s | PASS | sheet-W3.jpg |
| W3-02 Hang băng tinh thể | Có: 2 người, 1 người, Chrome | Không thấy (9/9 checkpoint cứu được sau khi phá) | 9/16 mở đủ | 18 gương, 12 tia | 18/18 | – | Theo kịp | 4/5 | Bot 170,2 s · 184,8 (đủ vật phẩm); người thật: Not Tested; ước 6–10 phút | Gấu 76,0 s · Hổ 65,6 s | **PASS có lỗi P0-001** | sheet-W3.jpg |
| W3-03 Hồ băng | Có: 2 người, 1 người, Chrome | Không thấy (10/10 checkpoint cứu được sau khi phá) | 10/17 mở đủ | Tảng băng trôi | 20/20 | Ice Floor | Theo kịp | 3/5 | Bot 172,9 s · 206,5 (đủ vật phẩm); người thật: Not Tested; ước 6–10 phút | Gấu 80,0 s · Hổ 67,5 s | **PASS có lỗi P0-001** | sheet-W3.jpg |
| W3-04 Đỉnh núi gió | Có: 2 người, 1 người, Chrome | Không thấy (10/10 checkpoint cứu được sau khi phá) | 10/17 mở đủ | 11 luồng gió, tuyết lở | 21/21 | Avalanche | Theo kịp | 3/5 | Bot 198,6 s · 226,9 (đủ vật phẩm); người thật: Not Tested; ước 7–12 phút | Gấu 90,0 s · Hổ 70,2 s | **PASS có lỗi P0-001** | sheet-W3.jpg |
| W3-05 Hành trình qua đỉnh tuyết | Có: 2 người, 1 người, Chrome | Không thấy (11/11 checkpoint cứu được sau khi phá) | 11/19 mở đủ | Tổng hợp W3 | 24/24 | Chọn 1 trong 2 | Theo kịp | 4/5 | Bot 199,0 s · 251,2 (đủ vật phẩm); người thật: Not Tested; ước 7–12 phút | Gấu 90,1 s · Hổ 71,8 s | **PASS có lỗi P0-001** | sheet-W3.jpg |
| W4-01 Lối mòn trong đầm | Có: 2 người, 1 người, Chrome | Không thấy (10/10 checkpoint cứu được sau khi phá) | 10/17 mở đủ | Bè, đường chìm | 36/36 | Raft Race | Theo kịp | 2/5 | Bot 200,8 s · 250,0 (đủ vật phẩm); người thật: Not Tested; ước 7–12 phút | Gấu 84,3 s · Hổ 70,9 s | **PASS có lỗi P0-001** | sheet-W4.jpg |
| W4-02 Bí mật của những chiếc van | Có: 2 người, 1 người, Chrome | Không thấy (10/10 checkpoint cứu được sau khi phá) | 10/17 mở đủ | 18 van, 12 bể | 34/34 | Lotus Rush | Theo kịp | 4/5 | Bot 230,2 s · 294,3 (đủ vật phẩm); người thật: Not Tested; ước 8–13 phút | Gấu 78,8 s · Hổ 69,9 s | **PASS có lỗi P0-001** | sheet-W4.jpg |
| W4-03 Chiếc bè trôi lạc | Có: 2 người, 1 người, Chrome | Không thấy (11/11 checkpoint cứu được sau khi phá) | 11/18 mở đủ | 7 bè, thùng hàng | 38/38 | Raft Race | Theo kịp | 4/5 | Bot 256,1 s · 315,7 (đủ vật phẩm); người thật: Not Tested; ước 9–15 phút | Gấu 81,5 s · Hổ 67,1 s | **PASS có lỗi P0-001** | sheet-W4.jpg |
| W4-04 Khi cơn mưa kéo đến | Có: 2 người, 1 người, Chrome | Không thấy (11/11 checkpoint cứu được sau khi phá) | 11/18 mở đủ | Nước dâng, 12 bể | 38/38 | Flood Survival | Theo kịp | 4/5 | Bot 216,6 s · 250,3 (đủ vật phẩm); người thật: Not Tested; ước 7–13 phút | Gấu 93,7 s · Hổ 70,4 s | **PASS có lỗi P0-001** | sheet-W4.jpg |
| W4-05 Con đập cổ của đầm lầy | Có: 2 người, 1 người, Chrome | Không thấy (13/13 checkpoint cứu được sau khi phá) | 13/20 mở đủ | Tổng hợp W4, tim đập | 43/43 | Chọn 1 trong 2 | Theo kịp | 5/5 | Bot 270,2 s · 325,4 (đủ vật phẩm); người thật: Not Tested; ước 9–16 phút | Gấu 98,3 s · Hổ 77,4 s | PASS | sheet-W4.jpg |

## Điều đúng với mọi màn

- **Không thể bỏ bạn lại.** Checkpoint và lửa trại đều cần cả hai, nên một người không tự qua màn được.
- **Không khu nào cần hai người bấm cùng lúc.** Lời giải World 1–4 có 0 giây hai người cùng bấm. Đây là hệ quả của việc màn nào cũng phải chơi được một mình; xem tác động lên phối hợp ở `09`.
- **Vật phẩm không mất, không nhân đôi** khi chết, Retry hoặc nối lại (`collectibles`, `online-items`, `replay`).
- **Không có tình huống nào buộc tải lại trang** trong các lượt chạy.

## Lỗi va chạm khi cõng (P0-001)

Đi xuyên vật thể là lỗi thật duy nhất tìm thấy ở nhóm này. Cột phải là quãng lớn nhất Hổ dời trong **một tick** (1/120 giây); đi bộ thật chỉ 2 px.

| Màn | Khu Hổ lún vào trần hoặc vách | Dời tối đa trong một tick |
|---|---|---|
| W1-01 | khu 7 | 279 px |
| W1-02 | khu 3, 7, 12 | 494 px |
| W1-04 | khu 11 | 405 px |
| W1-05 | khu 4, 13 | 342 px |
| W2-02 | khu 1, 9, 11 | 414 px |
| W2-03 | khu 7, 13 | 205 px |
| W2-05 | khu 1, 5 | 55 px |
| W3-02 | khu 11 | 416 px |
| W3-03 | khu 10 | chưa thấy dịch chuyển tức thời, chỉ lún hình |
| W3-04 | khu 13 | 431 px |
| W3-05 | khu 7, 14 | 50 px |
| W4-01 | khu 16 | chưa thấy dịch chuyển tức thời, chỉ lún hình |
| W4-02 | khu 9 | chưa thấy dịch chuyển tức thời, chỉ lún hình |
| W4-03 | khu 18 | chưa thấy dịch chuyển tức thời, chỉ lún hình |
| W4-04 | khu 13 | 127 px |

Ở W1-02, W1-04 và W1-05, Hổ sang thẳng bên kia đường gai, tức bỏ qua một phần câu đố. Màn vẫn cần cả hai tới checkpoint nên không thắng ngay được.

## Cảnh báo giả đã loại

- "Lơ lửng hơn 8 giây" ở W1-05 khu 10 và W4-02 khu 8: là nhiều cú nhảy riêng, do cách lấy mẫu.
- "Kẹt" ở T04: màn đã thắng từ trước.
