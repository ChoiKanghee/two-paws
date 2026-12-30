# Âm thanh V2 · Cozy Edition

Nhánh `feature/cozy-audio-v2`, tách từ `main` 901f4a1. Chưa gộp vào `main`, chưa đưa lên production.

Phạm vi: chỉ phần nghe ở client, cộng 16 tệp MP3 được server phục vụ. Không đổi engine, luật chơi, màn, camera, hình, điều khiển, dự đoán hay giao thức SSE/POST.

## 1. Khảo sát trước khi làm

| Hạng mục | Trước V2 | V2 |
|---|---|---|
| Engine | `public/audio.js`, một AudioContext, mọi tiếng tổng hợp | Nâng cấp chính tệp đó, giữ tên hàm và khóa lưu cũ. Không có engine thứ hai |
| Nhạc | 4 giai điệu tổng hợp, chỉ có trong màn; mini game tăng nhịp | 7 bài MP3 theo cảnh. Giai điệu cũ là bản dự phòng khi không tải được |
| Jingle thắng | Một tiếng chung | Map / World / Final |
| Âm nền | Chỉ ở khu nghỉ | Rừng, nước, lửa, đêm, gió (MP3); hang, mưa (tổng hợp) |
| Tiếng giao diện | Chưa có | Có, nhóm âm lượng riêng |
| Cài đặt | Nhạc, Hiệu ứng | Thêm Tổng, Môi trường, Giao diện, Tắt tiếng, Mặc định |

Lỗi cũ được thay luôn: chết ở World 4 luôn kêu tiếng nước dù chạm gai; mini game sinh tồn kêu tiếng nhặt đồ mỗi giây.

Nguy cơ trùng đã xử lý: snapshot lặp lại, dự đoán chạy lại, nối lại, chơi lại, hợp âm về đích chồng jingle, nút bấm chồng tiếng mở hộp thoại.

## 2. Nhạc

| Cảnh | Bài | Dung lượng |
|---|---|---|
| Menu, Hướng dẫn | Little Morning | 926 KB |
| Sảnh Online | Lazy Afternoon | 889 KB |
| World 1 | A Sunny Beginning | 1.086 KB |
| World 2 | Somewhere Together | 1.086 KB |
| World 3 | Floating Clouds | 872 KB |
| World 4 | Almost Home | 1.074 KB |
| Kết thúc hành trình | Home Sweet Home (một lần) | 1.121 KB |

- Chuyển bài: mờ chéo 1,1 giây. Cùng một bài thì không phát lại từ đầu (chết, chơi lại, tạm dừng, mở Cài đặt, sang màn khác cùng World, Menu sang Hướng dẫn).
- Tạm dừng: nhạc còn 40%. Có jingle: còn 30% rồi trở lại.
- Mini game không đổi tốc độ hay cao độ của bài.
- Mạng chậm: bài cũ tắt sau 1,5 giây, bài mới vào khi tải xong.

## 3. Sự kiện → tiếng

Mọi SFX là Web Audio tổng hợp, trừ `Splash`.

| Nhóm | Sự kiện | Tiếng |
|---|---|---|
| Nhân vật | Bước (cỏ, gỗ, đá, tuyết, bùn), nhảy, nhảy đôi, tiếp đất nhẹ / nặng, Dash, Dậm, cụng trần, rơi lâu | Kuma trầm, Tora cao và gọn |
| Phối hợp | Tora lên / rời đầu Kuma; mỗi bạn giữ một nút; buông | `ride`, `unride`, `both`, `unboth` |
| Phối hợp | Bạn đầu tiên tới đích; cả hai | `goalB` hoặc `goalT`; hợp âm, rồi 0,85 giây sau là jingle |
| Tiến trình | Checkpoint, cửa chuyển khu, vật phẩm theo loại, giải đố, nhập, sai | `cp`, `pass`, `item` / `big` / `berry` / `flake` / `lotus` / `crystal`, `solve`, `key`, `wrong` |
| Hụt chân | Rơi nước; lý do khác; hồi sinh | `Splash.mp3`; `die`; `spawn` |
| Cơ cấu chung | Cần gạt, nút, cửa, bệ, cầu, hộp, cân, bập bênh, sập, quạt, đá lăn | `click`, `press`, `open`, `close`, `lift`, `stop`, `creak`, `collapse`, `push`, `scale`, `seesaw`, `launch`, `trapUp`, `trapDown`, `fan`, `roll`, `thud` |
| World 2 | Đá ghi nhớ, nước dâng / rút | `memo`, `waterUp`, `waterDown` |
| World 3 | Gương, tia sáng, núm xoay, băng nứt / vỡ, tuyết lở | `mirror`, `beam`, `dial`, `iceCrack`, `iceBreak`, `rumble`, `avalanche` |
| World 4 | Van, cửa cống, dòng chảy, bè, lá sen, bùn | `valve`, `sluice`, `flow`, `raft`, `mud` |
| Mini game | Đếm ngược, bắt đầu, 5 giây cuối, bị loại, hết giờ | `count`, `go`, `hurry`, `out`, `end` |
| Giao diện | Rê chuột, bấm, quay lại, mở / đóng, gạt, chọn nhân vật, tạo phòng, bạn vào / ra, sẵn sàng, lỗi, mất / có lại kết nối, chọn màn, màn khóa | nhóm `ui…` |

- Tiếng `key` cao dần theo số lần nhập, đá ghi nhớ luôn cùng một câu: âm thanh không lộ đáp án.
- Joystick và nút điều khiển nhân vật không có tiếng bấm.
- Cơ cấu ở xa thì nhỏ dần rồi im; cơ cấu tự chạy theo chu kỳ kêu nhỏ hơn.

**Âm nền** tối đa hai lớp cùng lúc. World 1 rừng, World 2 hang, World 3 gió, World 4 rừng / đêm / mưa theo màn. Nước chỉ nghe gần chỗ có nước thật (hồ đóng băng World 3 không tính). Lửa chỉ nghe khi tới gần lửa trại.

## 4. Chưa gắn

| Tiếng | Lý do |
|---|---|
| `Final.mp3`, Home Sweet Home | Đã nối, nhưng game chưa có kết thúc: mã nguồn chỉ coi World 8 là hết hành trình. W4-05 dùng jingle World |
| Gai tự thụt / trồi theo chu kỳ, sàn giả lộ ra | Cố ý im: lặp quá dày, hoặc sẽ lộ bẫy |
| Âm nền World 5–8 | Chưa có màn |
| Hang, mưa, ếch, giọt nước | Gói âm thanh không có tệp, dùng tiếng tổng hợp |

## 5. Online

- Chuyện của màn (cửa, đố, vật phẩm, chết, checkpoint, thắng) lấy từ snapshot máy chủ đã xác nhận. Riêng cửa tính trên trạng thái đang vẽ và phải giữ nguyên 0,12 giây mới kêu.
- Bước, nhảy, tiếp đất lấy từ hình đang vẽ để có tiếng ngay khi bấm.
- Mất kết nối, nối lại, đổi màn, chơi lại: chỉ lấy mốc mới, không phát bù.
- Không gửi thêm gì lên mạng.

## 6. Cài đặt

Mặc định: Tổng 100, Nhạc 35, Hiệu ứng 65, Môi trường 25, Giao diện 45, không tắt tiếng. Lưu ở `twopaws.audio.v1` (khóa cũ). Người chơi đã từng chỉnh thì giữ mức nhạc và hiệu ứng cũ.

Màn hình thấp: hộp Cài đặt cuộn, nút Xong luôn dính ở đáy.

## 7. Hiệu năng

Đo trong Chrome trên máy phát triển, chơi cùng thiết bị, giữ phím chạy nhảy liên tục 5 giây mỗi màn.

| | Bản cũ | V2 |
|---|---|---|
| FPS (W1-05, W2-05, W3-05, W4-05) | 59,6 – 60 | 59,8 – 60 |
| Khung chậm nhất 1% | 17,7 – 18,0 ms | 17,4 – 18,3 ms |
| Theo dõi âm thanh mỗi khung | 0,03 ms | 0,05 – 0,08 ms |
| Bộ nhớ JS | 6 – 11 MB | 32 – 45 MB |
| Âm thanh đã giải mã | 0 | 45 – 55 MB, trần 64 MB |

- Tổng tệp MP3: 8,50 MB, tải dần theo cảnh. Mở Menu 0,93 MB; vào một màn thêm khoảng 1,1 – 1,9 MB (nhạc, âm nền, jingle). Trình duyệt giữ 7 ngày.
- Tối đa 28 giọng tổng hợp cùng lúc; dồn dập 6 giây thì sau đó về 0.
- Đỉnh trước bộ chặn khi dồn 8 tiếng: 0,34 (mặc định), 0,54 (mọi thanh 100). Không vỡ tiếng.
- Tab ẩn thì dừng cả âm thanh; hiện lại thì chạy tiếp.

## 8. Kiểm thử

Tự động:

| Bộ | Kết quả |
|---|---|
| Mọi tệp test trừ replay | 1.565 / 1.565 Pass |
| `replay.test.js` | 707 / 707 Pass (khoảng 2 giờ, chạy cùng lúc với việc khác) |
| `integration.py` | 39 mục Pass |

Trong đó `tests/audio-v2.test.js` (mới) dùng Web Audio giả và engine thật: chơi trọn 28 màn bằng input thật, đếm tiếng khớp với chuyện xảy ra; chọn nhạc; cài đặt; mất mạng; tiếng không lặp khi snapshot lặp, nối lại hay chơi lại.

Bằng tay, trong Chrome:

| Việc | Kết quả |
|---|---|
| Chạm lần đầu mới có tiếng, chỉ tải bài của cảnh | Pass |
| Nhạc và âm nền đúng cảnh ở T01, W1-02, W2-01, W3-04, W4-02; âm nền nhỏ hơn nhạc ít nhất 10 dB | Pass (đo) |
| Lặp 3 vòng qua chỗ nối, 6 bài | Pass (đo trên sóng: không có khoảng lặng, bước nhảy ở chỗ nối không vượt mức có sẵn trong bài) |
| Chết, chơi lại, đổi màn cùng World: nhạc không phát lại | Pass |
| Tạm dừng nhỏ đi, chơi tiếp trở lại | Pass |
| Thắng: một jingle, vào sau hợp âm | Pass |
| Cài đặt 1024×768, 844×390, 667×375 (giả lập cảm ứng) | Pass |
| Tắt tiếng im tuyệt đối, giữ thanh trượt; Mặc định | Pass |
| Online hai trình duyệt: vào phòng, sẵn sàng, bắt đầu, đi, nhảy, mất kết nối, nối lại, chơi lại | Pass (mỗi việc đúng một lần, đứng yên thì im) |

**Not Tested:**

- Nghe bằng tai người: độ dễ chịu, cân bằng, chỗ nối nhạc có lộ không. Mọi kết quả ở trên là đo bằng số.
- iPhone / iPad / Android thật, Safari, Firefox, tai nghe Bluetooth.
- Online với độ trễ cao và mạng di động.
- Chơi liên tục 30 – 60 phút (rò bộ nhớ dài hạn, mệt tai).

## 9. Điểm cần biết

- Gạt im lặng trên iPhone có thể tắt luôn tiếng của game (hành vi của iOS với Web Audio).
- Safari cũ có thể chừa khoảng lặng ở hai đầu MP3. Code tự cắt khoảng lặng, chưa thử trên máy thật.
- Almost Home to lên khoảng 1,4 dB ở chỗ nối vì bài mở đầu bằng một nốt gảy. Nên nghe thử.
- Mức mặc định khá nhỏ (nhạc 35%), đúng theo yêu cầu.

## 10. Nguồn gốc tệp

16 tệp lấy từ gói `Kuma-Tora-Audio-V2.zip` do chủ dự án cung cấp; tên, mô tả tạo và SHA-256 ở `public/audio/manifest.json` (không phục vụ ra web). Test kiểm SHA-256. Ghi chép này là nguồn gốc, không phải chứng nhận miễn khiếu nại bản quyền. Audio Playground không nằm trong game.

## 11. Tệp thay đổi

- `public/audio.js`, `public/audio/`, `public/app.js`, `public/index.html`, `public/style.css`, `public/campsite.js` (chú thích), `server.js`.
- `tests/audio-v2.test.js`, `tests/helpers/audio.js` (mới); `tests/polish`, `visual-consistency`, `network-recovery`, `session-recovery`, `pending-entry`, `integration.py`; `package.json`.
