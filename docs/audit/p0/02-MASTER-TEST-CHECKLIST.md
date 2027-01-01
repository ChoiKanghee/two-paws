# 02 · Checklist tổng

Commit `4ae3e99` · Chrome 159 · Windows 11 · Node v26.14.0

| | Số ca |
|---|---:|
| Tổng ca audit | 203 |
| Passed | 177 |
| Failed | 10 |
| Blocked | 0 |
| Not Tested | 16 |

10 ca hỏng: 9 ca thuộc 6 lỗi trong `04` (một lỗi có thể làm hỏng nhiều ca), 1 ca là rủi ro hiệu năng R-09 trên máy rất yếu, mốc 55 FPS do đợt audit tự đặt.

## Bộ test tự động của dự án

| | Kết quả |
|---|---|
| Test Node | 2339 test, 2337 đạt ở lần chạy cuối, 2 `todo` |
| `python tests/integration.py` | 39/39 đạt |
| Test thêm trong đợt này | `tests/audit-p0.test.js`: 4 test, trong đó 2 `todo` tái hiện P0-001 và P0-002 |

**Đính chính:** đếm lại theo tên đầy đủ thì bộ test lúc audit có 2345 test, không phải 2339 (báo cáo ghi thiếu 6, chưa rõ 6 test nào). Lượt chạy sau khi sửa P0-001: 2347 test, 2346 đạt, 0 hỏng, 1 `todo` (P0-002); integration 39/39.

`todo` nghĩa là test đang hỏng đúng như báo cáo và không làm đỏ cả bộ. Sửa xong lỗi thì bỏ nhãn `todo`.

**Một lần chập chờn:** `online-puzzles` hỏng 1/193 ở lượt chạy khi CPU bị 6 tiến trình chiếm; chạy riêng lại 6/6 lần đều đạt; cả nhóm Online chạy lại khi máy rảnh: 193/193 đạt. Đây là test nhạy thời gian (D-02), không thấy dấu hiệu lỗi game. Không test cũ nào bị sửa hay nới lỏng.

## Màn chơi (Phase 3, 6)

84 ca: 84 đạt, 0 hỏng, 0 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 1 | T01 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 2 | T01 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 3 | T01 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 4 | T02 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 5 | T02 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 6 | T02 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 7 | T03 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 8 | T03 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 9 | T03 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 10 | T04 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 11 | T04 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 12 | T04 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 13 | T05 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 14 | T05 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 15 | T05 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 16 | T06 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 17 | T06 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 18 | T06 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 19 | T07 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 20 | T07 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 21 | T07 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 22 | T08 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 23 | T08 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 24 | T08 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 25 | W1-01 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 26 | W1-01 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 27 | W1-01 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 28 | W1-02 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 29 | W1-02 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 30 | W1-02 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 31 | W1-03 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 32 | W1-03 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 33 | W1-03 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 34 | W1-04 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 35 | W1-04 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 36 | W1-04 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 37 | W1-05 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 38 | W1-05 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 39 | W1-05 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 40 | W2-01 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 41 | W2-01 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 42 | W2-01 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 43 | W2-02 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 44 | W2-02 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 45 | W2-02 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 46 | W2-03 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 47 | W2-03 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 48 | W2-03 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 49 | W2-04 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 50 | W2-04 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 51 | W2-04 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 52 | W2-05 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 53 | W2-05 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 54 | W2-05 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 55 | W3-01 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 56 | W3-01 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 57 | W3-01 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 58 | W3-02 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 59 | W3-02 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 60 | W3-02 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 61 | W3-03 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 62 | W3-03 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 63 | W3-03 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 64 | W3-04 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 65 | W3-04 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 66 | W3-04 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 67 | W3-05 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 68 | W3-05 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 69 | W3-05 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 70 | W4-01 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 71 | W4-01 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 72 | W4-01 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 73 | W4-02 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 74 | W4-02 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 75 | W4-02 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 76 | W4-03 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 77 | W4-03 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 78 | W4-03 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 79 | W4-04 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 80 | W4-04 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 81 | W4-04 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |
| 82 | W4-05 hoàn thành, hai người | Engine, input hợp lệ | PASS | `03` |
| 83 | W4-05 hoàn thành, một người | Engine, input hợp lệ | PASS | `03` |
| 84 | W4-05 hoàn thành, trong Chrome | Phát lại input | PASS | `03` |

## Độ bền của màn (Phase 3)

7 ca: 4 đạt, 2 hỏng, 1 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 85 | Kẹt vĩnh viễn, ra ngoài bản đồ, NaN | Bot ngẫu nhiên, khoảng 7,8 giờ game | PASS | `03` |
| 86 | Về checkpoint sau khi bị phá, vẫn thắng được | 151 checkpoint, World 2–4 | PASS | `results/chaos-*.json` |
| 87 | Nhặt đủ vật phẩm và chơi mini game, World 2–4 | 15 màn | PASS | `03` |
| 88 | Mọi biến thể câu đố giải được | `replay.test.js` | PASS | log test |
| 89 | Không đi xuyên vật thể | Quét Gấu cõng Hổ ở mọi khu | **FAIL** | P0-001 |
| 90 | Không bỏ qua câu đố ngoài ý muốn | Quét như trên | **FAIL** | P0-001 |
| 91 | Thời gian hoàn thành của người thật | Cần người chơi | NOT TESTED | `11` |

## Nhân vật và vật lý (Phase 4)

8 ca: 7 đạt, 1 hỏng, 0 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 92 | Đi, nhảy, nhảy kép, Dash, dậm | Test cũ + bot | PASS | log test |
| 93 | Đứng trên đầu, cõng, nhảy khỏi đầu | Test cũ + bot | PASS | log test |
| 94 | Cụng trần, mép bục, dốc | Test cũ + bot | PASS | log test |
| 95 | Bệ di chuyển, kẹp giữa hai vật | Test cũ + bot | PASS | log test |
| 96 | Vực, chông, nước, hồi sinh, chết cùng lúc | Test cũ + bot | PASS | log test |
| 97 | Nhảy vô hạn, lơ lửng | Test cũ + bot | PASS | log test |
| 98 | Phím giữ được thả khi mất focus | Test cũ + bot | PASS | log test |
| 99 | Hổ được cõng không lún, không dịch chuyển tức thời | Quét + Chrome | **FAIL** | P0-001 |

## Cơ chế từng World (Phase 5)

5 ca: 4 đạt, 0 hỏng, 1 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 100 | World 1: công tắc, cửa, cửa sập, đối trọng, bập bênh, dậm | Kích hoạt, hủy, lặp lại, chết giữa chừng, Retry, Reset, Online: test cũ | PASS | log test |
| 101 | World 2: mật mã, cân, trí nhớ, đẩy thùng, đá lăn, sàn sập, Coin Rush | Kích hoạt, hủy, lặp lại, chết giữa chừng, Retry, Reset, Online: test cũ | PASS | log test |
| 102 | World 3: băng vỡ, gương và tia, tinh thể, gió, tuyết lở, Ice Race, Ice Floor, Avalanche | Kích hoạt, hủy, lặp lại, chết giữa chừng, Retry, Reset, Online: test cũ | PASS | log test |
| 103 | World 4: bùn, nước dâng hạ, van, dòng chảy, bè, thùng, cống, đường chìm, Raft Race, Lotus Rush, Flood Survival | Kích hoạt, hủy, lặp lại, chết giữa chừng, Retry, Reset, Online: test cũ | PASS | log test |
| 104 | Snowflake như một cơ chế riêng | Không có trong mã; bông tuyết là vật phẩm | NOT TESTED |  |

## Khởi động và Menu (Phase 2)

10 ca: 6 đạt, 3 hỏng, 1 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 105 | Mở lần đầu, mạng thường | Chrome | PASS | `sheet-ui.jpg` |
| 106 | Máy chủ ngủ dậy (cold start) | Một lần quan sát bản live, `/healthz` trả lời sau 13,4 s; chưa đo lặp lại | NOT TESTED | `07` |
| 107 | Mạng chậm: Menu bấm được khi đã hiện | Chrome giới hạn băng thông | **FAIL** | P0-005 |
| 108 | Lỗi tải `app.js` / `levels.js` có báo | Chrome chặn tệp | **FAIL** | P0-004 |
| 109 | Lỗi tải hình, CSS, âm thanh vẫn chơi được | Chrome chặn tệp | PASS | `results/ui.json` |
| 110 | Intro, từ chối toàn màn hình, thiếu API | `mobile-intro-e2e.js` | PASS | log |
| 111 | Menu, chọn màn, hướng dẫn, sảnh, cài đặt | Chrome 1366×768 | PASS | `sheet-ui.jpg` |
| 112 | Bấm dồn dập, đổi màn hình nhanh | 60 lần | PASS | `results/ui.json` |
| 113 | Bàn phím: Tab trong Cài đặt | Chrome | **FAIL** | P0-003 |
| 114 | Bàn phím: các hộp khác | Chrome | PASS | `results/ui.json` |

## Một mình và cùng thiết bị (Phase 6)

5 ca: 3 đạt, 0 hỏng, 2 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 115 | Đổi nhân vật, Tạm dừng, Retry | Test cũ + Chrome | PASS | log test |
| 116 | Hai người bấm 4 phím chồng nhau, thả từng phím | Chrome | PASS | `results/` |
| 117 | Mất focus khi đang giữ phím | Chrome | PASS | `results/` |
| 118 | Bàn phím thật chặn tổ hợp phím (ghosting) | Cần bàn phím thật | NOT TESTED | MD-19 |
| 119 | Bộ gõ tiếng Việt thật | Cần UniKey | NOT TESTED | MD-18 |

## Online (Phase 7)

34 ca: 32 đạt, 0 hỏng, 2 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 120 | Sai định dạng mã (5 số), phòng không tồn tại | Hai Chrome | PASS | `05` |
| 121 | Tạo, vào, chọn trùng nhân vật, đổi, người thứ ba, bắt đầu | Hai Chrome | PASS | `05` |
| 122 | Đồng bộ di chuyển, nhảy, cõng nhau | Hai Chrome | PASS | `05` |
| 123 | Tải lại trang giữa màn (chủ, rồi khách) → vào lại đúng phòng | Hai Chrome | PASS | `05` |
| 124 | Chủ phòng rời → khách được báo và về Menu | Hai Chrome | PASS | `05` |
| 125 | Khách rời → chủ chờ, khách mới vào thay được | Hai Chrome | PASS | `05` |
| 126 | Nhân đôi tab cùng phiên | Hai Chrome | PASS | `05` |
| 127 | Bấm Tạo phòng 6 lần dồn dập chỉ tạo một phòng | Hai Chrome | PASS | `05` |
| 128 | Phím đang giữ khi mất focus / mở Tạm dừng → thả ở server | Hai Chrome | PASS | `05` |
| 129 | Đóng hẳn tab chủ phòng (không bấm Rời) | Hai Chrome | PASS | `05` |
| 130 | Hoàn thành màn → khu nghỉ, Ready cả hai → sang màn cùng lúc | Hai Chrome | PASS | `05` |
| 131 | Nối lại sau khi đã gạt cần (giữa puzzle T01) | Hai Chrome qua proxy | PASS | `05` |
| 132 | Cả hai cùng mất kết nối rồi cùng quay lại | Hai Chrome qua proxy | PASS | `05` |
| 133 | Nối lại sau khi thắng (ở lửa trại): vẫn thắng, không sang màn, không cộng gì | Hai Chrome qua proxy | PASS | `05` |
| 134 | Mất kết nối đúng lúc chuyển màn | Hai Chrome qua proxy | PASS | `05` |
| 135 | Nối lại khi một người vừa chết (Hổ rơi xuống sông T02) | Hai Chrome qua proxy | PASS | `05` |
| 136 | Retry online: cả hai về đúng chỗ, input cũ không áp vào | Hai Chrome qua proxy | PASS | `05` |
| 137 | mất mạng 3s (nuốt gói) | Hai Chrome qua proxy | PASS | `05` |
| 138 | mất mạng 10s (nuốt gói) | Hai Chrome qua proxy | PASS | `05` |
| 139 | mất mạng 10s (cắt kết nối) | Hai Chrome qua proxy | PASS | `05` |
| 140 | mất mạng 30s (nuốt gói) | Hai Chrome qua proxy | PASS | `05` |
| 141 | mất mạng 60s (nuốt gói) | Hai Chrome qua proxy | PASS | `05` |
| 142 | Mạng Good, dự đoán bật | Proxy trễ + truyền lại | PASS | `05` |
| 143 | Mạng Very Bad, dự đoán bật | Proxy trễ + truyền lại | PASS | `05` |
| 144 | Mạng Good, dự đoán tắt | Proxy trễ + truyền lại | PASS | `05` |
| 145 | Mạng Normal, dự đoán bật | Proxy trễ + truyền lại | PASS | `05` |
| 146 | Mạng Normal, dự đoán tắt | Proxy trễ + truyền lại | PASS | `05` |
| 147 | Mạng Weak, dự đoán bật | Proxy trễ + truyền lại | PASS | `05` |
| 148 | Mạng Weak, dự đoán tắt | Proxy trễ + truyền lại | PASS | `05` |
| 149 | Mạng Bad, dự đoán bật | Proxy trễ + truyền lại | PASS | `05` |
| 150 | Mạng Bad, dự đoán tắt | Proxy trễ + truyền lại | PASS | `05` |
| 151 | Mạng Very Bad, dự đoán tắt | Proxy trễ + truyền lại | PASS | `05` |
| 152 | Hai Chrome chơi trọn màn World 1–4 | Chưa làm | NOT TESTED | `05` |
| 153 | Hai thiết bị thật qua Internet / 4G | Cần máy thật | NOT TESTED | MD-14 |

## Di động (Phase 8)

6 ca: 3 đạt, 0 hỏng, 3 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 154 | 12 ca `mobile-e2e.js` | Chrome giả lập | PASS | log |
| 155 | Các ca `mobile-intro-e2e.js` | Chrome giả lập | PASS | log |
| 156 | 8 cỡ × 2 chiều không tràn | Chrome giả lập | PASS | `sheet-mobile.jpg` |
| 157 | Android thật |  | NOT TESTED | MD-01… |
| 158 | iPhone thật |  | NOT TESTED | MD-02… |
| 159 | Máy tính bảng thật |  | NOT TESTED | MD-09 |

## Hình ảnh và giao diện (Phase 9)

5 ca: 4 đạt, 0 hỏng, 1 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 160 | 3 ảnh mỗi màn, 28 màn | Xem bằng mắt | PASS | `sheet-*.jpg` |
| 161 | Tràn chữ, đè lớp, font tiếng Việt | 1366×768 và 8 cỡ di động | PASS | `sheet-ui.jpg` |
| 162 | Đồ họa Thấp + Giảm chuyển động | 5 màn, Chrome | PASS | `low-w4.jpg` |
| 163 | Khu cắm trại, thẻ thắng | Chrome | PASS | `sheet-ui.jpg` |
| 164 | HiDPI trên màn hình thật | Cần máy thật | NOT TESTED |  |

## Âm thanh (Phase 10)

15 ca: 13 đạt, 0 hỏng, 2 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 165 | Trước khi chạm: không tải tệp, không có AudioContext chạy | Chrome thật | PASS | `08` |
| 166 | Chạm: nhạc Menu phát, có tín hiệu thật ở ngõ ra, không vỡ (đỉnh < 1) | Chrome thật | PASS | `08` |
| 167 | Jingle cuối World khác jingle màn; thắng W1-05 đúng một lần | Chrome thật | PASS | `08` |
| 168 | BUG-3 cũ: đổi cảnh dồn dập 60 lần, không quá hai bài một lúc, còn đúng một bài | Chrome thật | PASS | `08` |
| 169 | BUG-2 cũ: tiếng nền lỗi tải rồi tự phục hồi (không bấm gì) | Chrome thật | PASS | `08` |
| 170 | BUG-1 cũ: thắng rồi về Menu ngay (đang chờ / đang phát jingle): jingle tắt, không vang lại | Chrome thật | PASS | `08` |
| 171 | Chết / chơi lại / tạm dừng: nhạc không phát lại từ đầu; tạm dừng nhỏ tiếng | Chrome thật | PASS | `08` |
| 172 | Ẩn tab (giả lập visibility): tạm ngừng; hiện lại: chạy tiếp cùng bài | Chrome thật | PASS | `08` |
| 173 | Đúng bài từng nơi: Menu, Tutorial, W1–W4, sảnh; chuyển xong chỉ còn một bài, không lúc nào quá hai | Chrome thật | PASS | `08` |
| 174 | Cài đặt: Tắt tiếng im hẳn, còn sau tải lại; thanh trượt giữ; Mặc định bật lại; Master 0 im | Chrome thật | PASS | `08` |
| 175 | BUG-4 cũ: nhạc lỗi tải → nhạc thay thế có tiếng → MP3 trở lại, nhạc thay thế dừng | Chrome thật | PASS | `08` |
| 176 | 50 lần thắng → chơi lại: nguồn phát và nút không tích lại | Chrome thật | PASS | `08` |
| 177 | `audio-v2.test.js` 117 test | Web Audio giả | PASS | log |
| 178 | Nghe bằng tai, loa và tai nghe | Cần người | NOT TESTED | MD-12 |
| 179 | Safari / iOS | Cần máy | NOT TESTED | MD-13 |

## Lưu tiến trình (Phase 11)

10 ca: 6 đạt, 2 hỏng, 2 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 180 | Thắng màn, mở màn kế, mở World kế | Chrome | PASS | `results/` |
| 181 | Tải lại, đóng mở trình duyệt | Chrome | PASS | `results/` |
| 182 | Dữ liệu hỏng, sai kiểu, ngoài khoảng | Chrome | PASS | `results/` |
| 183 | Dữ liệu bản cũ (v0.5, World mở rộng) | Chrome | PASS | `results/` |
| 184 | localStorage / sessionStorage bị chặn, hết dung lượng | Chrome | PASS | `results/` |
| 185 | Cài đặt âm thanh, điều khiển, đồ họa | Chrome | PASS | `results/` |
| 186 | Hai tab: tab cũ không xóa tiến trình mới | Chrome, hai tab thật | **FAIL** | P0-002 |
| 187 | Hai tab: tab nền tự cập nhật | Chrome | **FAIL** | P0-002 |
| 188 | Kỷ lục tốt nhất qua các lượt | Game chưa có tính năng này, chỉ giữ lượt gần nhất | NOT TESTED | `09` |
| 189 | Sổ hành trình `twoPawsJourney` bị hỏng | Mới đọc mã, chưa chạy thử | NOT TESTED | R-10 |

## Hiệu năng và độ bền (Phase 12)

14 ca: 11 đạt, 2 hỏng, 1 chưa kiểm

| # | Ca | Cách kiểm | Kết quả | Bằng chứng |
|---|---|---|---|---|
| 190 | Đổi World ×50 | Chrome, đo heap, listener, DOM, hẹn giờ | PASS | `07` |
| 191 | Chơi lại từ đầu màn (nút thật) ×100 | Chrome, đo heap, listener, DOM, hẹn giờ | PASS | `07` |
| 192 | Tạm dừng / tiếp tục (phím Esc) ×100 | Chrome, đo heap, listener, DOM, hẹn giờ | PASS | `07` |
| 193 | Mở / đóng Cài đặt ×50 | Chrome, đo heap, listener, DOM, hẹn giờ | PASS | `07` |
| 194 | Đổi Joystick ↔ Nút bấm ×50 | Chrome, đo heap, listener, DOM, hẹn giờ | PASS | `07` |
| 195 | Menu → Màn → Menu ×50 | Chrome, đo heap, listener, DOM, hẹn giờ | PASS | `07` |
| 196 | Đổi cỡ cửa sổ / xoay ×40 | Chrome, đo heap, listener, DOM, hẹn giờ | PASS | `07` |
| 197 | Online: mất mạng rồi nối lại ×30 | Chrome, đo heap, listener, DOM, hẹn giờ | PASS | `07` |
| 198 | Chạy liên tục 30 phút, một máy + Online | Chrome | PASS | `07` |
| 199 | FPS 28 màn trên PC | Chrome, GPU thật | PASS | `07` |
| 200 | Một máy, CPU chậm 4 lần: từ 55 FPS | Chrome giả lập, 9 màn nặng | PASS | `07` |
| 201 | CPU chậm 6 lần, hoặc chậm 4 lần khi Online: từ 55 FPS | Chrome giả lập | **FAIL** | R-09 |
| 202 | FPS, nhiệt, pin trên điện thoại thật | Cần máy | NOT TESTED | MD-10, MD-11 |
| 203 | Tải lại trang dùng bộ nhớ đệm | Bản live | **FAIL** | P0-006 |
