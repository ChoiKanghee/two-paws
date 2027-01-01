# Character Polish V2

Nhánh `feature/character-polish-v2`, tách từ `main` 91f7c3c (sau PR #87). Chưa gộp, chưa đưa lên production.

Chỉ là phần vẽ. `engine.js`, `levels.js`, `server.js`, `netsync.js`, `audio.js`, `app.js` không đổi dòng nào.

## Audit trước khi làm

| Mục | Trạng thái trên `main` | Việc đã làm |
|---|---|---|
| VIS-01 vòng tròn | Có, `drawMarker()` trong `game.js`. Tutorial ở Online / Cùng thiết bị cũng gọi | Bỏ cả hai chỗ |
| VIS-02/03 mũi tên | Chưa có | Làm mới |
| VIS-04 bóng | Có, chỉ khi đứng trên đất; nhảy lên là mất bóng | Cải tiến |
| VIS-05 nhún khi đổi vai | Chưa có | Làm mới |
| VIS-06 hạt tiếp đất | Có 4 hạt bụi cùng màu, World 3 thêm tuyết; phát cả khi bước thềm thấp và khi hồi sinh | Cải tiến |
| EM-01 tim | Có, sau 4 giây, trong phạm vi 190 px | Siết điều kiện, dùng lại `heart()` |
| EM-02 nhìn nhau | Có, sau 0,7 giây, không xét bạn kia có đang đi | Cải tiến |
| EM-03 chờ ở đích | Chưa có. Mặt lo của PR #87 dễ hiện đúng lúc này | Làm mới, tắt mặt lo "bạn ở xa" khi đang chờ |
| EM-04 nghỉ | Có ngủ gật sau 20 giây | Thêm các bước trước khi ngủ |
| EM-05 cụng trần | Chưa có | Làm mới |
| Xung đột | Phím và mũi tên của Tutorial vẽ đúng chỗ mũi tên mới | Mũi tên nhân vật tránh ra |

## Hành vi

**Mũi tên Solo** (`markSpot`, `drawMarker` trong `game.js`). Hiện 1,2 giây khi vào màn, đổi vai, hồi sinh, chơi lại; mờ trong 220 ms cuối. Không có timer: chỉ nhớ `p.motion` của lần trước, vì `resetMotion()` dựng lại đối tượng này và hai vai có hai đối tượng khác nhau. Vì vậy không bao giờ có hai mũi tên. Vị trí thử lần lượt trên đầu, bên trái, bên phải; đang cõng thì chỉ hai bên. Bỏ chỗ nằm ngoài khung, đè vật rắn, đè bạn kia hoặc đè hướng dẫn của Tutorial.

**Bóng** (`dropShadow`). Dùng đúng danh sách mặt đỡ của `physics()`. Càng cao càng nhỏ và nhạt. Dưới là vực thì không có bóng.

**Đổi vai.** Người vừa được chọn nhún 4,5 % trong 0,22 giây. Đang bay, lướt, dậm, được cõng, hồi sinh thì chỉ có mũi tên.

**Tiếp đất.** 3–6 hạt, sống 0,2–0,4 giây, nhiều hơn khi rơi nhanh. World 1 bụi và lá, World 2 bụi đá, World 3 tuyết, World 4 bùn / nước / đất ẩm theo chỗ đứng. Không có khi rơi dưới 120 px/giây, hồi sinh, bị snapshot kéo vị trí, hoặc Hổ đáp lên đầu Gấu. Cú dậm giữ nguyên hiệu ứng cũ.

**Tim.** Cả hai đứng yên 1,5 giây, hai hình vẽ cách nhau không quá 15 px, chân lệch dưới 12 px, không trên bè. Bay lên 26 px trong 1,3 giây. Lần sau phải tách ra rồi lại gần và cách ít nhất 12 giây. Hai bạn xuất phát sẵn cạnh nhau, nên lúc vừa vào màn phải có người cử động trước.

**Nhìn nhau.** Cả hai đứng yên gần nhau 1 giây. Một bạn đi là thôi ngay. `face` của engine không đổi.

**Chờ ở đích.** Đứng trong vùng đích, đã đủ checkpoint và điều kiện mở cửa, chỉ thiếu bạn: 1,5 giây nhìn về phía bạn và cười, 3 giây vẫy ba nhịp, mỗi 11,5 giây vẫy lại. Nhân vật không có tay, nên đây là một bàn chân trước ló ra cạnh thân.

**Nghỉ.** 3 giây nhìn quanh, 8 giây nghiêng người, 15 giây ngồi nếu đứng gần nhau, 20 giây ngủ gật như PR #87. Không áp dụng khi đứng trên bè / bệ, cạnh vật nguy hiểm, trong mini game hoặc đang chờ ở đích.

**Cụng trần.** Nhắm mắt và nén nhẹ 0,2 giây, 2 hạt sáng. Nhận ra bằng hai dấu hiệu cùng lúc: vận tốc đi lên bị cắt đột ngột, và đầu đang chạm đáy một vật rắn. Đỉnh cú nhảy không có dấu hiệu nào trong hai.

**Giảm chuyển động.** Mũi tên đứng yên, không mờ, vẫn đủ 1,2 giây. Tắt nhún, nghiêng, nhìn quanh và hạt tiếp đất. Tim và bàn chân vẫy đứng yên.

## Thứ tự ưu tiên

Chết / hồi sinh → thắng, khu trại → dậm, lướt, nhảy → cụng trần → cõng (cười) → lo khi bạn ngã → chờ ở đích → nhún đổi vai → nghỉ → tim → thở, chớp mắt.

Khác danh sách đề xuất một điểm: mặt lo vì **bạn ở xa** nhường cho chờ ở đích, nếu không nhân vật vừa tới đích sẽ nhăn mặt thay vì cười. Mặt lo vì **bạn ngã** vẫn đứng trên.

Mọi tư thế được tính lại từ đầu mỗi khung trong `pose()`, nên không có biến đổi nào cộng dồn.

## Khác với patch đính kèm

- Patch gọi `flashSoloMarker()` ở `app.js`. Bản này không cần sửa `app.js`.
- Trong patch, Tutorial ở Online / Cùng thiết bị vẫn gọi `drawMarker()`. Lời gọi đó sẽ bật `markerRole`, làm mũi tên hiện sai chế độ. Bản này bỏ lời gọi.
- Patch chỉ đổi bên theo mép trái và ngưỡng `y < 43`. Bản này xét thêm trần, bục, hộp, bạn kia và hướng dẫn của Tutorial.
- Patch áp được sạch (`git apply --check` Pass), nhưng được tích hợp thủ công vì các lý do trên. `check-marker.cjs` cắt mã theo tên hàm của patch nên không chạy được trên bản này; các trường hợp của nó nằm trong `tests/character-polish.test.js`.

## Kiểm tra

Ngày 2027-01-02, Windows 11, Node, Chromium (Playwright). Cỡ màn hình di động là giả lập, không phải máy thật.

| Việc | Kết quả |
|---|---|
| `tests/character-polish.test.js` (mới) | PASS 26/26 |
| Mọi tệp của `npm test` trừ `replay.test.js` (51 tệp) và `tests/integration.py` | PASS, chạy thành nhiều phần. Xem ghi chú 1 |
| `tests/replay.test.js` | PASS 707/707, chia 6 nhóm |
| `npm test` bằng đúng một lệnh | NOT TESTED |
| `check-marker.cjs` | PASS trên bản sao `main` đã áp patch; không chạy được trên nhánh này (lý do ở mục trên) |
| Di động giả lập, 8 cỡ × ngang / dọc | PASS |
| Giảm chuyển động, Đồ họa thấp | PASS |
| Solo: chết, hồi sinh, chơi lại, Xem mẫu, mở mọi màn | PASS |
| Online hai client, mạng thường, rớt mạng 2,5 giây rồi nối lại | PASS |
| Online RTT 250 ms, jitter 60, mất 2 % | PASS ở 9 lượt cuối. Xem ghi chú 2 |
| Android / iPhone thật | NOT TESTED |
| Người thật chơi thử | NOT TESTED |

1. Trong lần chạy song song đầu, hai ca của `online-puzzles.test.js` (V02) trượt, và bốn tệp World 2–4 bị giới hạn 590 giây cắt ngang. Chạy riêng: `online-puzzles` đạt 2/2 lần trên nhánh và 2/2 trên `main`; World 2–4 đều đạt. Nhiều khả năng do máy quá tải, chưa chứng minh được.
2. Các lượt trước đó có lần trượt. Một lần bot dừng cách bạn 86 px nên đúng là không có tim; bot đã được sửa. Một lần khác, khi cả 5 bài cùng chạy, không rõ nguyên nhân; sau đó 9 lượt liền (45 bài) không lặp lại.

### Hiệu năng

844×390, CPU chậm 4 lần, trung vị của ba lượt trên máy rảnh. Đơn vị ms, trừ fps.

| Màn | Vẽ cả khung, trước → sau | Vẽ hai nhân vật, trước → sau | fps, trước → sau |
|---|---|---|---|
| W1-01 | 5,38 → 4,87 | 0,50 → 0,56 | 59 → 60 |
| W2-01 | 6,36 → 6,64 | 0,54 → 0,48 | 57 → 58 |
| W4-01 | 6,52 → 6,92 | 0,51 → 0,50 | 59 → 59 |

p95 khung hình khoảng 16,8 ms ở cả hai bản. Bộ nhớ sau khi dọn: trước 31,4–31,6 MB; sau 31,6, 31,8 và một lượt 41,5 MB chưa rõ vì sao. Các chênh lệch thời gian nằm trong mức dao động giữa các lượt. Chưa đo chơi liên tục lâu.

### Bằng chứng

`docs/evidence/character-polish-v2/`: 17 ảnh ghép trước / sau và 6 video ngắn của bản mới. Chụp lại bằng `node tools/polish-shots.js <thư mục bản cũ> <thư mục ra>`.

## Giới hạn đã biết

- Online mỗi máy tự suy ra hiệu ứng, nên lệch nhau một chút theo độ trễ. Khi mạng trễ, có thể bỏ lỡ nét mặt cụng trần.
- Gấu đứng hoặc rơi sát mép bục thì bóng bị cắt ở mép: bóng chỉ nằm trên phần có mặt đỡ.
- `?art=legacy` có mũi tên và bóng mới, không có các tương tác.
- Vùng nguy hiểm được nhận ra khi vật nguy hiểm của engine đang hoạt động ở sát bên (40 px). Vật rơi theo chu kỳ trên 20 giây có thể không được nhận ra kịp.

## QA

`__artV5.pose(bear)`, `__artV5.heart()`, `__artV5.idle()`, `__artV5.mood(bear)`, `__artV5.live()`.
