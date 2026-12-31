# 07 · Hiệu năng và độ ổn định

**Kết luận: trên PC không có vấn đề; không thấy rò rỉ bộ nhớ đáng kể.** Số giả lập điện thoại chỉ để so sánh tương đối, **không phải hiệu năng điện thoại thật**.

Máy đo: i5-9400F, RTX 5060 Ti, Chrome 159 headless có GPU thật, bản local.

## PC, 1366×768, đủ 28 màn

Mỗi màn 3 giây chơi thật (phát lại input), bắt đầu ở 40% màn. FPS thấp nhất: **54,3**; P95 cao nhất: **18,4 ms**.

| Màn | FPS | Khung giữa (ms) | P95 | P99 | Chậm nhất | Vẽ JS: giữa / P95 (ms) | Long task |
|---|---:|---:|---:|---:|---:|---:|---:|
| T01 | 54,3 | 16,7 | 18,4 | 67,5 | 219,8 | 1,1 / 1,7 | 0 |
| T02 | 60 | 16,7 | 17,5 | 18,8 | 21,1 | 1 / 1,4 | 0 |
| T03 | 60 | 16,7 | 17,5 | 17,9 | 18,1 | 0,9 / 1,5 | 0 |
| T04 | 60 | 16,7 | 17,8 | 20,5 | 21 | 0,9 / 1,4 | 0 |
| T05 | 60 | 16,7 | 17,9 | 20,2 | 20,8 | 1 / 1,4 | 0 |
| T06 | 60 | 16,7 | 17,8 | 19 | 20,5 | 0,9 / 1,5 | 0 |
| T07 | 60 | 16,7 | 18 | 25,4 | 26 | 0,9 / 1,4 | 0 |
| T08 | 60 | 16,7 | 17,8 | 19,4 | 19,7 | 1 / 1,5 | 0 |
| W1-01 | 60 | 16,7 | 17,1 | 29 | 29,6 | 1,3 / 1,9 | 0 |
| W1-02 | 60 | 16,7 | 17,4 | 20,1 | 24,1 | 1,5 / 2,1 | 0 |
| W1-03 | 60 | 16,7 | 17,5 | 21,1 | 24,9 | 1,3 / 1,9 | 0 |
| W1-04 | 59,9 | 16,7 | 17,4 | 19 | 19,6 | 1,4 / 1,9 | 0 |
| W1-05 | 60 | 16,7 | 17,5 | 18,5 | 18,6 | 1,6 / 2,2 | 0 |
| W2-01 | 60 | 16,7 | 17,7 | 19,1 | 19,6 | 1,4 / 2 | 0 |
| W2-02 | 60 | 16,7 | 17,5 | 18,3 | 18,7 | 1,9 / 2,5 | 0 |
| W2-03 | 60 | 16,7 | 17,8 | 19,5 | 19,7 | 1,6 / 2,1 | 0 |
| W2-04 | 60 | 16,7 | 17,8 | 19,5 | 21,1 | 1,6 / 2,3 | 0 |
| W2-05 | 60 | 16,7 | 17,6 | 19 | 20,9 | 1,7 / 2,4 | 0 |
| W3-01 | 60 | 16,7 | 17,7 | 18,9 | 19,6 | 1,5 / 2 | 0 |
| W3-02 | 60 | 16,7 | 17,4 | 19,8 | 21,9 | 1,6 / 2,2 | 0 |
| W3-03 | 60 | 16,7 | 17,7 | 20,9 | 26,8 | 1,2 / 1,6 | 0 |
| W3-04 | 60 | 16,7 | 17,3 | 19,3 | 19,9 | 1,5 / 2,2 | 0 |
| W3-05 | 60 | 16,7 | 17,3 | 18,9 | 21,2 | 1,7 / 2,2 | 0 |
| W4-01 | 60 | 16,7 | 18 | 20,3 | 27,8 | 1,5 / 2 | 0 |
| W4-02 | 60 | 16,7 | 17,4 | 18 | 18,1 | 1,7 / 2,5 | 0 |
| W4-03 | 60 | 16,7 | 17,4 | 20 | 24,6 | 1,6 / 2,2 | 0 |
| W4-04 | 60 | 16,7 | 17,4 | 18,4 | 23,1 | 1,7 / 2,4 | 0 |
| W4-05 | 60 | 16,7 | 16,9 | 17,8 | 18,9 | 2,2 / 2,8 | 0 |

T01 thấp vì là màn đo đầu tiên: ngay sau khi mở trang có **một nhịp khựng 220–400 ms**. Đo lại sau khi trang đã ấm, T01 đạt 60 FPS; đặt T02 lên đầu thì T02 cũng khựng y như vậy. Chưa tìm nguyên nhân; ảnh hưởng nhỏ.

## Giả lập điện thoại 844×390 @3x, CPU chậm 4 lần

Các màn nặng. CPU bị làm chậm, nhưng GPU vẫn là GPU của PC nên kết quả lạc quan hơn máy thật.

| Màn | FPS | Khung giữa (ms) | P95 | P99 | Chậm nhất | Vẽ JS: giữa / P95 (ms) | Long task |
|---|---:|---:|---:|---:|---:|---:|---:|
| T08 | 60 | 16,7 | 16,9 | 18,5 | 19,7 | 3,9 / 6,3 | 0 |
| W1-05 | 59,3 | 16,7 | 16,8 | 19 | 50 | 7 / 11,1 | 1 |
| W2-01 | 57,7 | 16,7 | 16,8 | 17,7 | 133,4 | 6,6 / 9,5 | 1 |
| W2-05 | 59 | 16,7 | 16,8 | 33,3 | 33,3 | 8,8 / 13,6 | 0 |
| W3-04 | 59,7 | 16,7 | 16,8 | 18,5 | 33,3 | 6,3 / 10,3 | 0 |
| W3-05 | 59 | 16,7 | 19,5 | 33,4 | 35,4 | 8,4 / 12,6 | 0 |
| W4-02 | 60 | 16,7 | 16,8 | 17,9 | 17,9 | 7,8 / 10,4 | 0 |
| W4-04 | 60 | 16,7 | 16,8 | 19,2 | 21 | 6,7 / 9,7 | 0 |
| W4-05 | 57,3 | 16,7 | 23,4 | 33,4 | 33,9 | 9,5 / 15,7 | 0 |

## Như trên, CPU chậm 6 lần

| Màn | FPS | Khung giữa (ms) | P95 | P99 | Chậm nhất | Vẽ JS: giữa / P95 (ms) | Long task |
|---|---:|---:|---:|---:|---:|---:|---:|
| T08 | 59,7 | 16,7 | 17,3 | 21 | 32,5 | 6,8 / 10 | 0 |
| W1-05 | 54 | 16,7 | 33,3 | 33,4 | 33,4 | 10,2 / 17,1 | 0 |
| W2-01 | 52 | 16,7 | 33,4 | 50 | 133,3 | 9,4 / 16,8 | 1 |
| W2-05 | 49,4 | 16,7 | 33,4 | 50 | 50 | 10 / 22,6 | 1 |
| W3-04 | 55,7 | 16,7 | 33,3 | 33,4 | 33,4 | 7,3 / 16,5 | 0 |
| W3-05 | 46,8 | 16,7 | 33,4 | 50 | 51,1 | 10,4 / 22,7 | 2 |
| W4-02 | 52 | 16,7 | 33,4 | 33,4 | 35,4 | 8,9 / 20 | 0 |
| W4-04 | 53 | 16,7 | 33,4 | 33,4 | 50 | 9 / 18,9 | 0 |
| W4-05 | 43,8 | 16,7 | 33,4 | 50 | 50,1 | 10,2 / 26,6 | 1 |

Ở mức này các màn dưới 55 FPS: W1-05, W2-01, W2-05, W3-05, W4-02, W4-04, W4-05. Nên ưu tiên thử chúng trên Android tầm trung (MD-10).

## Online trên máy khách yếu (giả lập, RTT 100 ms)

| Màn | CPU chậm | FPS | P95 (ms) |
|---|---:|---:|---:|
| W2-01 | 1× | 60 | 17,9 |
| W2-01 | 4× | 52 | 33,4 |
| W2-01 | 6× | 41,1 | 50,8 |
| W4-01 | 1× | 60 | 17,7 |
| W4-01 | 4× | 59,5 | 17,4 |
| W4-01 | 6× | 51,5 | 33,4 |

## Chi phí máy chủ và băng thông

| Màn | Mỗi tick (µs, 120 lần/giây) | Băng thông mỗi người |
|---|---:|---:|
| T01 | 5 | 130 kbit/s |
| W1-05 | 34 | 235 kbit/s |
| W2-05 | 128 | 381 kbit/s |
| W3-05 | 120 | 235 kbit/s |
| W4-05 | 184 | 323 kbit/s |

Đo bằng `tools/perf-audit.js` khi máy đang chạy test khác, nên là mức cao hơn thực tế. Xem R-08.

## Stress

Đo sau khi ép dọn bộ nhớ: lúc bắt đầu → giữa → cuối.

| Ca | Số đo | Kết quả |
|---|---|---|
| Đổi World ×50 | heap 4.69→6.24→6.6 MB; listener 193→194; DOM 1317→1317; interval 1→1; nguồn âm 3 | PASS |
| Chơi lại từ đầu màn (nút thật) ×100 | heap 4.57→5.91→6.07 MB; listener 193→193; DOM 1317→1317; interval 1→1; nguồn âm 1 | PASS |
| Tạm dừng / tiếp tục (phím Esc) ×100 | heap 4.85→5.34→6.12 MB; listener 193→193; DOM 1318→1318; interval 1→1; nguồn âm 2 | PASS |
| Mở / đóng Cài đặt ×50 | heap 4.32→4.41→4.51 MB; listener 204→204; DOM 1322→1322; interval 1→1; nguồn âm 1 | PASS |
| Đổi Joystick ↔ Nút bấm ×50 | heap 6.11→6.26→6.52 MB; listener 218→218; DOM 1328→1328; interval 1→1; nguồn âm 2 | PASS |
| Menu → Màn → Menu ×50 | heap 4.93→5.54→5.74 MB; listener 194→194; DOM 1319→1319; interval 1→1; nguồn âm 3 | PASS |
| Đổi cỡ cửa sổ / xoay ×40 | heap 5.49→5.13→5.87 MB; listener 196→196; DOM 1315→1315; interval 1→1; nguồn âm 2 | PASS |
| Online: mất mạng rồi nối lại ×30 | heap 7.34→7.55; listener 208→208; interval 2→2; phòng 1 | PASS |

Không có vòng vẽ nhân đôi, không tích listener, DOM, hẹn giờ hay nguồn âm thanh.

## Chạy liên tục 30 phút

| Phiên | Heap: phút 1 → giữa → cuối | Listener | FPS thấp nhất theo phút | Lỗi |
|---|---|---|---:|---:|
| Chơi cùng thiết bị, đổi màn mỗi 40 giây | 4,6 → 8,88 → 9,59 MB | 192 → 197 | 59,6 | 0 |
| Online, chủ phòng | 5,81 → 6,74 → 7,1 MB | 210 → 211 | 59,7 | 0 |
| Online, khách | 5,78 → 6,82 → 7,2 MB | 210 → 211 | 59,6 | 0 |

Bộ nhớ máy chủ: 70,8 → 79,2 → 86,1 MB. Trong lúc này máy còn chạy các bộ test khác. Heap tăng chủ yếu trong 10 phút đầu rồi chậm hẳn: 20 phút sau chỉ thêm khoảng 0,7 MB. Không thấy rò rỉ đáng kể, nhưng 30 phút chưa đủ để loại trừ một rò rỉ rất nhỏ.

## Tải trang (bản live)

Mỗi mức đo một lượt, chỉ để biết cỡ.

| | Kết quả |
|---|---|
| Tải lần đầu | khoảng 510 KB |
| Tải lại | khoảng 500 KB, gần như không dùng lại gì (P0-006) |
| Cáp: thấy Menu → bấm được | 0,93 s → 1,43 s |
| 4G yếu giả lập (1,6 Mbit/s): thấy Menu → bấm được | 0,48 s → 2,94 s |
| Máy chủ vừa ngủ dậy | Một lần quan sát: phản hồi đầu sau 13,4 s |
| Nhạc | Tải khi cần, khoảng 0,9–1,1 MB mỗi bài |

## Chưa đo

FPS, nhiệt độ và pin trên điện thoại thật; Safari; nhiều phòng cùng lúc trên máy chủ production (đề bài không cho phép).
