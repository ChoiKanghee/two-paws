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
- Không bao giờ quá hai bài cùng lúc; tải lỗi thì tự thử lại (mục 12).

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
- Mạng di động thật. (Độ trễ 200 – 500 ms và chơi tự động liên tục: đã đo ở mục 12.)

## 9. Điểm cần biết

- Gạt im lặng trên iPhone có thể tắt luôn tiếng của game (hành vi của iOS với Web Audio).
- Safari cũ có thể chừa khoảng lặng ở hai đầu MP3. Code tự cắt khoảng lặng, chưa thử trên máy thật.
- Almost Home to lên khoảng 1,3 dB ở chỗ nối vì bài mở đầu bằng một nốt gảy. Đo lại ở mục 12: nằm trong dao động của chính bài, giữ nguyên.
- Mức mặc định khá nhỏ (nhạc 35%), đúng theo yêu cầu.

## 10. Nguồn gốc tệp

16 tệp lấy từ gói `Kuma-Tora-Audio-V2.zip` do chủ dự án cung cấp; tên, mô tả tạo và SHA-256 ở `public/audio/manifest.json` (không phục vụ ra web). Test kiểm SHA-256. Ghi chép này là nguồn gốc, không phải chứng nhận miễn khiếu nại bản quyền. Audio Playground không nằm trong game.

## 11. Tệp thay đổi

- `public/audio.js`, `public/audio/`, `public/app.js`, `public/index.html`, `public/style.css`, `public/campsite.js` (chú thích), `server.js`.
- `tests/audio-v2.test.js`, `tests/helpers/audio.js` (mới); `tests/polish`, `visual-consistency`, `network-recovery`, `session-recovery`, `pending-entry`, `integration.py`; `package.json`.

## 12. Stability & Polish (PR #81, vòng 2)

Bản được review: `78e9d99`. Chỉ sửa `public/audio.js`; không đổi gameplay, giao thức, điều khiển, hình hay 16 tệp âm thanh.

### A. Xác minh lỗi

| ID | Tái hiện | Nguyên nhân | Cách sửa | Trạng thái |
|---|---|---|---|---|
| BUG-01 Jingle còn phát sau khi thoát màn | Có, trên Web Audio giả | Không ai giữ nguồn jingle; bản đang tải chỉ kiểm `won` và số màn, nên vào lại đúng màn cũ vẫn lọt | Mỗi lần thắng có một thẻ riêng. Rời lần thắng đó thì thẻ hết hiệu lực, jingle tắt trong 0,2 giây, nhạc về đủ âm lượng. Bản thay tổng hợp cũng tắt theo | Đã sửa |
| BUG-02 Âm nền không phục hồi | Có, đủ 5 âm nền × 3 kiểu lỗi | Tải lỗi nhưng lớp nền vẫn nằm trong `layers`, nên không bao giờ tải lại | Lớp nền có trạng thái `loading`, `playing`, `failed`, `stopped`; lỗi thì thử lại theo hạn | Đã sửa |
| BUG-03 Quá hai bài cùng lúc | Có. Chrome thật: tới 7 bài | Chỉ quản lý bài hiện tại, bài đang mờ đi thì bỏ mặc | Giữ cả bài đang mờ. Có lần chuyển mới thì bài đó tắt nhanh trong 0,03 giây rồi bài mới mới vào | Đã sửa |
| BUG-04 Nhạc thay không trả chỗ cho MP3 | Có | Nhạc thay mang tên bài nên bị coi là "đúng bài rồi" | Tới hạn thì thử tải lại, được thì mờ chéo sang MP3. Nhạc thay có nút âm lượng riêng nên tắt được cả nốt đã xếp lịch | Đã sửa |

Cách thử lại, dùng chung cho nhạc và âm nền:

- Chờ 2, 5, 10, rồi 30 giây giữa các lần; tối đa 8 lần lỗi (khoảng 2 phút rưỡi). Đếm lại từ đầu khi đổi cảnh, khi trình duyệt báo có mạng (`online`) hoặc khi hiện lại tab; luôn cách lần lỗi trước ít nhất 2 giây.
- Không có hẹn giờ riêng. Chỉ thứ mà cảnh hiện tại đang cần mới được thử, nên rời cảnh hoặc tắt tiếng là ngừng.

Trong lúc đo trên Chrome thật còn lộ một lỗi của chính bản sửa: đồng hồ âm thanh nhích giữa hai lần đọc làm lịch dừng bài cũ và lịch vào bài mới lệch nhau vài mili giây (đếm được 3 nguồn). Đã sửa bằng một mốc thời gian chung, có test riêng.

### B. Kết quả test

| Bộ test | Tổng | Pass | Fail | Not tested |
|---|---|---|---|---|
| Mọi tệp test trừ replay (unit, gameplay, Online, phục hồi mạng, âm thanh) | 1.633 | 1.633 | 0 | 0 |
| – trong đó test ổn định mới của vòng này | 68 | 68 | 0 | 0 |
| `replay.test.js` (chạy 4 phần song song) | 707 | 707 | 0 | 0 |
| `integration.py` | 39 | 39 | 0 | 0 |

- Test mới kiểm trạng thái thật của nguồn phát, âm lượng ra tới loa, nguồn đã dừng, bản đang chờ tải, hẹn giờ và bộ nhớ đệm. Chạy bộ này trên `audio.js` cũ (`AUDIO_JS=<tệp cũ>`): 52 trên 68 test lỗi. Ba test dồn dập trong số đó dùng số liệu chẩn đoán mà bản cũ chưa có, nên không tính là bằng chứng.
- Web Audio giả được viết lại phần âm lượng: tính đúng theo lịch thay vì nhảy thẳng tới giá trị cuối.
- Một test cũ phải đổi: "không tải lại liên tục mỗi khung hình" trước quan sát 3 giây và đòi đúng 1 lần tải. Giờ có thử lại sau 2 giây nên quan sát 1,8 giây; điều kiện 30 khung hình và đúng 1 lần tải giữ nguyên.

### C. So sánh hiệu năng

Chrome trên máy phát triển, cùng một kịch bản: 30 lần đổi World, 30 lần Menu ↔ màn, 50 lần thắng rồi chơi lại, 100 lần tắt / bật tiếng kèm tạm dừng, 40 lần ẩn / hiện tab (giả lập sự kiện).

| Số đo | Trước (`78e9d99`) | Sau |
|---|---|---|
| Số bài nhạc cùng lúc, nhiều nhất | 7 | 2 |
| PCM của các nguồn đang giữ, nhiều nhất | 108 MB | 74 MB |
| Nguồn còn lại sau khi về Menu | 1 | 1 |
| Bộ nhớ đệm PCM | 52 – 64 MB | 52 – 64 MB |
| Heap JS về Menu cuối | 37 MB | 34 MB; chạy lại lượt hai: 36 MB |
| FPS | 58,6 – 60 | 59,5 – 60 |
| AudioContext | 1 | 1 |
| Yêu cầu tải còn treo | 0 | 0 |

- Trần 64 MB chỉ là của bộ nhớ đệm. Bài đã bị đẩy khỏi đệm mà còn đang phát vẫn giữ PCM của nó, nên tổng có thể cao hơn. `Sound.info().pcm` là tổng thật, không đếm trùng.
- Chơi tự động liên tục 49 phút (phím ngẫu nhiên, đổi màn, thắng, về Menu, tạm dừng mỗi 40 giây): 2 – 5 nguồn, tối đa 2 bài, tổng PCM cao nhất 72 MB, một AudioContext, hẹn giờ dao động 5 – 8 và không tăng. Bộ nhớ còn sống sau khi dọn: 54 MB ở phút 39, 49 MB ở phút 49. Không thấy rò.
- Trong lượt đó FPS là 60 ở 15 phút đầu rồi còn khoảng 56. Trang trắng trong cùng Chrome lúc đó cũng chỉ 56,6, còn game vẽ một khung mất 1,1 ms và theo dõi âm thanh 0,02 ms, nên mức giảm không do game. Máy khi đó đang chạy test song song.

**Điểm nối vòng lặp.** Đo chênh độ to (RMS) ngay trước và sau chỗ nối, so với mức thay đổi thường gặp giữa hai đoạn liền nhau trong chính bài:

| Bài | Chênh ở chỗ nối, cửa sổ 50 ms | Thường gặp trong bài: giữa / 95% | Bước nhảy sóng | Bước lớn nhất trong bài | Khoảng lặng |
|---|---|---|---|---|---|
| Little Morning | −1,0 dB | 0,7 / 5,5 | 0,003 | 0,042 | 0 ms |
| Lazy Afternoon | −0,2 dB | 0,3 / 2,0 | 0,001 | 0,015 | 0 ms |
| A Sunny Beginning | −0,6 dB | 1,2 / 7,2 | 0,004 | 0,060 | 0 ms |
| Somewhere Together | 0,0 dB | 0,6 / 3,6 | 0,002 | 0,052 | 0 ms |
| Floating Clouds | −1,3 dB | 1,0 / 5,7 | 0,003 | 0,022 | 0 ms |
| Almost Home | +1,3 dB | 1,1 / 6,6 | 0,011 | 0,054 | 0,1 ms |

Almost Home với cửa sổ dài hơn: 250 ms +6,0 dB (thường gặp 4,9 / 15,6), 1 giây +4,7 dB (4,4 / 10,3), 3 giây −6,8 dB (3,7 / 9,0). Mọi bài đều nằm dưới mức 95%, không có lặng do đệm MP3, không có bước nhảy bất thường, nên **giữ nguyên, không thêm xử lý**. Đây là số đo; tai người vẫn cần nghe lại.

### D. Di động

| Thiết bị | Trình duyệt | Kết quả | Bằng chứng |
|---|---|---|---|
| iPhone / iPad | Safari | **NOT TESTED** | Không có thiết bị |
| Android | Chrome | **NOT TESTED** | Không có thiết bị |
| Tai nghe Bluetooth, đổi loa ra | – | **NOT TESTED** | Không có thiết bị |
| Máy tính | Chrome | Ẩn / hiện 40 lần: không phát hai lần, có tiếng lại | Đo trong trình duyệt, sự kiện giả lập |

`suspended` và `interrupted` (cuộc gọi, Siri): lần chạm tiếp theo bất kỳ sẽ gọi `resume()`, không cần nút riêng. Phần này chỉ mới đọc mã và chạy trên Web Audio giả.

### E. Online

Hai Chrome độc lập qua một proxy tạm ở máy này, làm trễ 200 – 500 ms (RTT đo được khoảng 465 ms) và cắt mạng thật. Mỗi tiếng được ghi lại theo thời gian ở cả hai bên.

| Tình huống | Kết quả |
|---|---|
| Vào phòng, chọn nhân vật, bắt đầu; Tora nhảy lên đầu Kuma, gạt cần, checkpoint, về đích (mạng thường và mạng trễ) | Pass: mỗi việc một tiếng ở mỗi bên |
| Mất mạng 4 giây giữa jingle, nối lại khi vẫn đang thắng | Pass: jingle tắt trong 0,3 giây, không phát lần hai |
| Phòng sang màn mới lúc một người mất mạng | Pass: không phát bù |
| Một người chết 22 lần khi người kia đang đi | Pass: đúng 22 tiếng rơi nước và 21 – 22 tiếng hồi sinh mỗi bên |
| Trọn T01, W1-01, W1-03, W2-01, W4-01 với snapshot cách nhau 0,05 – 0,5 giây và một hoặc hai lần mất kết nối | Pass (tự động, Web Audio giả) |
| Hai người cùng bấm nhảy, cùng kích hoạt công tắc, tới đích gần như đồng thời | Chỉ có trong các lời giải tự động ở trên, không dựng riêng trên hai trình duyệt |

Cú nhảy bấm đúng khoảnh khắc Tora chạm đầu Kuma có thể bị máy chủ sửa lại; tiếng của lần bấm đó đã phát thì không thu hồi. Đây là đặc tính của dự đoán có từ trước.

### F. Rủi ro còn lại

- Chưa ai nghe bằng tai, chưa thử điện thoại thật.
- Máy chủ lỗi lâu hơn khoảng 2 phút rưỡi mà thiết bị vẫn có mạng: game ngừng thử tới khi đổi cảnh hoặc hiện lại tab. Trong lúc đó vẫn có nhạc thay.
- Một yêu cầu tải bị treo không báo lỗi thì phải đợi trình duyệt tự hủy; chưa đặt thời hạn riêng.
- Một người mất kết nối thì jingle của cả hai bên dừng, vì phòng tạm ngưng.
