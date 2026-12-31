# 05 · Chơi Online

**Kết luận: Online chạy đúng và hồi phục tốt trong môi trường giả lập.** Chưa thử hai thiết bị thật qua Internet hoặc 4G (Not Tested).

Mọi kiểm tra dưới đây dùng hai trình duyệt Chrome độc lập, một máy chủ local thật và phím bấm thật, không phải hai bản engine. Không chạy tải lên máy chủ production.

## Vòng đời phòng

| Ca | Kết quả | Ghi chú |
|---|---|---|
| Tạo phòng, vào phòng, chọn nhân vật, bắt đầu | PASS | |
| Mã sai định dạng, phòng không tồn tại | PASS | Câu báo dễ hiểu lầm, xem `09` |
| Hai người chọn trùng nhân vật | PASS | Người sau không bấm được |
| Bỏ chọn / đổi nhân vật | PASS | Test `lobby-pick` |
| Người thứ ba vào phòng đầy | PASS | Báo phòng đã đủ hai người |
| Bấm "Tạo phòng" 6 lần liên tiếp | PASS | Chỉ một phòng |
| Tải lại trang (chủ, khách) | PASS | Vào lại đúng phòng, đúng vị trí |
| Chủ rời phòng | PASS | Khách được báo sau 0,2 giây |
| Khách rời, khách mới vào thay | PASS | |
| Chủ đóng hẳn tab | PASS | Khách thấy tạm dừng, chờ bạn |
| Cả hai cùng mất kết nối rồi quay lại | PASS | |
| Nhân đôi tab cùng phiên | PASS | Tab cũ tự nhường |
| Dọn phòng bỏ quên sau 30 phút | PASS (test tự động) | Không chờ 30 phút thật |
| Vào thẳng màn giữa World | **Không có** | Chỉ bắt đầu được ở màn đầu của Tutorial hoặc mỗi World |

## Đồng bộ trong màn

| Nội dung | Cách kiểm | Kết quả |
|---|---|---|
| Di chuyển, nhảy, cõng, checkpoint, thắng, chuyển màn, Retry | Chrome, T01–T02 bằng phím thật | PASS, hai máy lệch 0 px |
| Câu đố, cơ cấu, vật phẩm, mini game, khu nghỉ, World 2–4 | Test HTTP + SSE thật của dự án (`online-*.test.js`) | PASS |
| Hai trình duyệt chơi trọn một màn World 1–4 | Chưa làm | **Not Tested** (màn dài 3–5 phút, bot theo phím thật chưa đủ ổn định) |

## Nối lại ở thời điểm khó

| Ca | Kết quả | Ghi chú |
|---|---|---|
| Nối lại sau khi đã gạt cần (giữa puzzle T01) | PASS | cần vẫn bật, hai máy khớp |
| Cả hai cùng mất kết nối rồi cùng quay lại | PASS | 0 |
| Nối lại sau khi thắng (ở lửa trại): vẫn thắng, không sang màn, không cộng gì | PASS | progress khách 1 |
| Mất kết nối đúng lúc chuyển màn | PASS | cả hai ở T02 |
| Nối lại khi một người vừa chết (Hổ rơi xuống sông T02) | PASS | hồi sinh một lần, không trôi |
| Retry online: cả hai về đúng chỗ, input cũ không áp vào | PASS | hai máy khớp nhau |

## Độ trễ và mất gói

Cách giả lập: proxy TCP giữa một trình duyệt và máy chủ. Game dùng HTTP / SSE nên "mất gói" xuất hiện dưới dạng **trễ truyền lại, vẫn đúng thứ tự**. Mỗi cấu hình một lượt, 8 lần đổi hướng và 8 lần nhảy.

| Mạng | Dự đoán (`?predict`) | RTT đo được | Từ lúc bấm tới lúc thấy đi | Giật lùi | Nhảy được nhận | Lệch cuối | Lỗi trang |
|---|---|---|---|---|---|---|---|
| Good (40 ms, 0%) | bật | 59 ms | 14 ms | 0/431 khung, tối đa 0 px | 8/8 | 0 px | 0 |
| Good (40 ms, 0%) | tắt | 58 ms | 118 ms | 0/427 khung, tối đa 0 px | 8/8 | 0 px | 0 |
| Normal (100 ms, 0%) | bật | 114 ms | 11 ms | 0/427 khung, tối đa 0 px | 8/8 | 0 px | 0 |
| Normal (100 ms, 0%) | tắt | 115 ms | 163 ms | 0/430 khung, tối đa 0 px | 8/8 | 0 px | 0 |
| Weak (200 ms, 1%) | bật | 207 ms | 8 ms | 0/427 khung, tối đa 0 px | 8/8 | 0 px | 0 |
| Weak (200 ms, 1%) | tắt | 219 ms | 508 ms | 0/431 khung, tối đa 0 px | 8/8 | 0 px | 0 |
| Bad (300 ms, 3%) | bật | 309 ms | 12 ms | 7/430 khung, tối đa 4,3 px | 8/8 | 0 px | 0 |
| Bad (300 ms, 3%) | tắt | 362 ms | 639 ms | 1/432 khung, tối đa 14 px | 8/8 | 0 px | 0 |
| Very Bad (500 ms, 5%) | bật | 527 ms | 13 ms | 38/430 khung, tối đa 126,6 px | 8/8 | 0 px | 0 |
| Very Bad (500 ms, 5%) | tắt | 669 ms | 1422 ms | 28/424 khung, tối đa 92 px | 8/8 | 0 px | 0 |

- **Bật dự đoán (mặc định):** phím phản hồi trong 8–14 ms ở mọi mức mạng. Tới 200 ms không giật lùi; 300 ms gần như không thấy; 500 ms và mất 5% thì thấy rõ (tối đa 127 px).
- **Tắt dự đoán:** phím trễ hơn cả vòng mạng (118 ms tới 1,4 giây), và mạng rất xấu vẫn giật lùi. Bật là lựa chọn đúng.
- Không mất lần nhảy nào, không kẹt phím, hai máy luôn hội tụ về cùng vị trí.

## Mất mạng

| Ca | Cảnh báo sau | Hồi phục sau khi có mạng | Trôi thêm khi mất sóng | Hai máy lệch | Kết quả |
|---|---|---|---|---|---|
| 3 giây, im lặng | không cần | 3,1 s | 360 px | 0 px | PASS |
| 10 giây, im lặng | 4,0 s | 3,1 s | 420 px | 0 px | PASS |
| 10 giây, cắt hẳn | 1,0 s | 9,6 s | 4 px | 0 px | PASS |
| 30 giây, im lặng | 3,6 s | 5,7 s | 376 px | 0 px | PASS |
| 60 giây, im lặng | 3,5 s | 15,6 s | 428 px | 0 px | PASS |

"Trôi thêm" là lúc mất sóng khi đang giữ phím: máy chủ giữ hướng đi khoảng 1,8 giây rồi mới thả (R-02).

Thêm: 30 lần tắt / bật mạng liên tiếp không tích listener, hẹn giờ hay bộ nhớ. Input đến muộn, sai thứ tự, snapshot dồn cục: test tự động `net`, `netsync`, `audio-v2` đều đạt.

## Vấn đề

1. **Không vào lại được màn đang dở** (UX, tác động lớn). Mất phòng ở W3-04 là phải chơi lại từ W3-01.
2. R-02, R-03, R-04, R-05, R-08, R-09 trong `04`.
