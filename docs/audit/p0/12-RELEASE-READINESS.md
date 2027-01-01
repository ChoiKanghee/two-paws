# 12 · Mức sẵn sàng và kết luận

## Điểm: 77/100, mức "Cần cải thiện đáng kể" (70–79)

| Hạng mục | Trọng số | Điểm | Lý do trừ | Độ tin cậy |
|---|---:|---:|---|---|
| Gameplay & Level Design | 20 | **16** | −2: không câu đố nào cần hai người cùng lúc, thiên về lần lượt. −1: P0-001 cho bỏ qua đường gai ở ba màn. −1: van / mật mã lặp lại, W2-04 và W4-05 dài | Cao về khả năng thắng; thấp về độ vui (chưa có người chơi) |
| Character & Physics | 10 | **7** | −3: P0-001 ở 15/20 màn World | Cao |
| Multiplayer & Network | 15 | **12** | −1: không vào lại được màn đang dở. −1: giật lùi rõ ở mạng rất xấu. −1: chưa thử hai máy thật | Trung bình: rất kỹ trên giả lập |
| Mobile Experience | 15 | **11** | −3: chưa có máy thật nào. −1: hiệu năng khi CPU yếu chưa chắc chắn | Thấp: chỉ giả lập |
| Graphics & UI | 10 | **9** | −1: tên nhân vật và biểu tượng chưa thống nhất | Cao |
| Audio | 10 | **9** | −1: chưa nghe bằng tai, chưa thử iOS | Cao trên Chrome |
| Performance & Stability | 10 | **8** | −1: P0-006. −1: P0-004, và vòng vẽ không tự hồi phục khi lỗi | Cao trên PC, thấp trên điện thoại |
| UX & Accessibility | 5 | **3** | −1: P0-003. −1: P0-005 và câu báo mã phòng | Trung bình |
| Progress & Persistence | 5 | **2** | −2: P0-002 mất tiến trình. −1: chỉ giữ lượt gần nhất, không giữ lượt tốt nhất | Cao |
| **Tổng** | **100** | **77** | | |

Phần chưa kiểm được trên máy thật bị trừ điểm vì chưa có bằng chứng, không phải vì thấy lỗi.

## Kết luận: CONDITIONAL GO

Game **chưa Release Ready** vì còn một lỗi Critical (P0-002). Có thể chuyển sang P0.2 khi đủ các điều kiện:

| # | Điều kiện | Bắt buộc trước |
|---|---|---|
| 1 | Sửa P0-002 (hai tab làm mất tiến trình) | P0.2 |
| 2 | Duyệt cách sửa và sửa P0-001 (Hổ xuyên trần). P0.2 có phần biểu cảm khi cõng, đúng ngay chỗ này | P0.2 |
| 3 | Làm sáu mục máy thật: MD-01, 02, 06, 10, 14, 20 | World 5 |
| 4 | Sửa P0-003 đến P0-006 | World 5 |
| 5 | Quyết định về việc vào lại màn đang dở khi Online | World 5 |

## Khả năng làm Character Interaction & Emotion

Nhiều phần đã có sẵn trong Graphics V5. Chưa triển khai gì trong đợt này.

| Tính năng | Hiện có | Khả thi | Rủi ro | Phạm vi |
|---|---|---|---|---|
| Heart Effect | Có: tim khi đứng cạnh nhau lâu | Cao | Thấp | Lớp vẽ |
| Looking at Each Other | Có: nhìn nhau khi gần, cười khi gặp lại | Cao | Thấp | Lớp vẽ |
| Piggyback Emotion | Có tim, chưa có biểu cảm riêng | Cao | Thấp, sau khi sửa P0-001 | Lớp vẽ |
| Victory Hug | Có ăn mừng, chưa ôm | Cao | Thấp: cần căn vị trí hai nhân vật lúc thắng, chỉ khi vẽ | Lớp vẽ, khu nghỉ |
| Worried Reaction | Chưa | Cao | Thấp–vừa: suy từ "bạn vừa chết", "bạn ở xa"; tránh nhấp nháy khi mạng xấu | Lớp vẽ |
| Idle Animation | Có: thở, chớp mắt, đuôi | Cao | Thấp | Lớp vẽ |
| Sleeping | Có ở khu nghỉ, chưa có trong màn | Cao | Thấp: phải thức ngay khi bấm phím | Lớp vẽ |
| Together Idle | Có một phần | Cao | Thấp | Lớp vẽ |
| Wave | Chưa | Vừa | **Vừa: cần gửi qua mạng khi Online** | Client, máy chủ, nút di động |
| Emote | Chưa | Vừa | **Vừa–cao: giao thức mới, chống bấm dồn, chỗ đặt nút trên điện thoại** | Như trên |

Đề xuất chia hai đợt: đợt đầu là tám mục chỉ đụng lớp vẽ, đợt sau mới tới Wave và Emote vì phải đổi giao thức.
