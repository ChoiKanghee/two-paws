# 08 · Hồi quy âm thanh V2

**Kết luận: không phát hiện hồi quy. Cả bốn lỗi cũ đều không tái diễn.** Chất lượng nghe bằng tai người: Not Tested.

| Lớp kiểm | Kết quả |
|---|---|
| Web Audio giả (`tests/audio-v2.test.js`) | 117/117 PASS |
| Chrome thật, nguồn phát thật | 12/12 PASS |
| Tai người, loa và tai nghe thật | **Not Tested** |
| Safari / iOS | **Not Tested** |

## Bốn lỗi cũ

| Lỗi cũ | Trên Chrome thật |
|---|---|
| 1. Jingle còn vang sau khi rời màn | PASS. Rời sau 100, 600 và 1.300 ms đều tắt; ở lại thì phát đúng một lần |
| 2. Tiếng nền không phục hồi sau lỗi tải | PASS. Tự trở lại, không cần bấm gì |
| 3. Quá hai bài nhạc cùng lúc | PASS. 60 lần đổi cảnh dồn dập: tối đa 2, cuối cùng còn đúng 1 |
| 4. Nhạc thay thế không trả chỗ cho MP3 | PASS. MP3 trở lại, nhạc thay thế dừng hẳn |

## Từng ca trên Chrome

Bài kiểm không tin số liệu tự báo của game. Nó theo dõi từng nguồn phát thật và đo mức tín hiệu ở ngõ ra.

| Ca | Kết quả |
|---|---|
| Trước khi chạm: không tải tệp, không có AudioContext chạy | PASS |
| Chạm: nhạc Menu phát, có tín hiệu thật ở ngõ ra, không vỡ (đỉnh < 1) | PASS |
| Jingle cuối World khác jingle màn; thắng W1-05 đúng một lần | PASS |
| BUG-3: đổi cảnh dồn dập 60 lần, không quá hai bài một lúc, còn đúng một bài | PASS |
| BUG-2: tiếng nền lỗi tải rồi tự phục hồi (không bấm gì) | PASS |
| BUG-1: thắng rồi về Menu ngay (đang chờ / đang phát jingle): jingle tắt, không vang lại | PASS |
| Chết / chơi lại / tạm dừng: nhạc không phát lại từ đầu; tạm dừng nhỏ tiếng | PASS |
| Ẩn tab (giả lập visibility): tạm ngừng; hiện lại: chạy tiếp cùng bài | PASS |
| Đúng bài từng nơi: Menu, Tutorial, W1–W4, sảnh; chuyển xong chỉ còn một bài, không lúc nào quá hai | PASS |
| Cài đặt: Tắt tiếng im hẳn, còn sau tải lại; thanh trượt giữ; Mặc định bật lại; Master 0 im | PASS |
| BUG-4: nhạc lỗi tải → nhạc thay thế có tiếng → MP3 trở lại, nhạc thay thế dừng | PASS |
| 50 lần thắng → chơi lại: nguồn phát và nút không tích lại | PASS |

"Ẩn tab" được giả lập bằng sự kiện `visibilitychange`, chưa phải chuyển ứng dụng thật trên điện thoại.

## Độ lớn các tệp

| Tệp | Dài | Trung bình | Đỉnh |
|---|---|---|---|
| Little-Morning | 46,2 s | -23,3 dB | -7,5 dB |
| Lazy-Afternoon | 44,4 s | -23,3 dB | -7,7 dB |
| A-Sunny-Beginning | 54,2 s | -23,3 dB | -5,4 dB |
| Somewhere-Together | 54,2 s | -23,3 dB | -9,7 dB |
| Floating-Clouds | 43,5 s | -23,3 dB | -7,4 dB |
| Almost-Home | 53,7 s | -23,3 dB | -3,2 dB |
| Home-Sweet-Home | 56 s | -23,3 dB | -7,4 dB |
| Map | 2,6 s | -23,3 dB | -8,2 dB |
| World | 4,6 s | -23,3 dB | -7,3 dB |
| Final | 5,6 s | -23,3 dB | -6,5 dB |

Nhạc nền và jingle cân bằng nhau (−23,3 dB). Không tệp nào vỡ tiếng. Bài World 4 có đoạn nhỏ hơn nhiều các bài khác do cách phối, không phải lỗi âm lượng.
