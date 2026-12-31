# 09 · Trải nghiệm và thiết kế game

**Chưa có dữ liệu người chơi thật.** Mọi điểm và nhận xét ở đây là nhận định chuyên môn, dựa trên việc chạy đủ 28 màn, ảnh chụp và số đo của bot. Phần nào là số đo thì ghi rõ.

## Người mới mở game lần đầu

| Câu hỏi | Trả lời |
|---|---|
| Có biết bấm nút nào không? | Có. Ba nút lớn, mỗi nút một dòng giải thích. Nút đậm nhất là "Chơi Online", trong khi người mở một mình sẽ cần nút thứ hai. |
| Có hiểu khác biệt giữa các chế độ không? | Có: "Hai thiết bị", "Tự điều khiển Gấu và Hổ", "Một màn hình". |
| Có đoạn nào phải đoán không? | Có hai. (1) Game tên Kuma & Tora nhưng trong màn gọi Gấu và Hổ; người mới phải tự nối hai cặp tên. (2) Tutorial Online: một người bấm Enter là cả hai sang màn, còn World thì cần cả hai sẵn sàng. |
| Có quá nhiều thao tác không? | Một mình: 2 lần bấm là vào màn. Online: người tạo phòng cần khoảng 4 lần bấm và chờ bạn. Điện thoại có thêm một lần chạm ở màn mở đầu. |
| Thông báo lỗi nào khó hiểu? | Gõ nhầm mã phòng thì báo "Phòng này đã đóng hoặc hết hạn", dễ hiểu lầm là bạn mình đã thoát. Nên gợi ý "Kiểm tra lại mã". |
| Có gì thừa không? | Máy tính vẫn hiện mục "Phóng to khung chơi khi cầm điện thoại dọc". Trong Cài đặt còn vài emoji hệ thống lẫn với bộ biểu tượng riêng. |

## Điểm từng World

| Tiêu chí | Tutorial | World 1 | World 2 | World 3 | World 4 |
|---|---:|---:|---:|---:|---:|
| Ấn tượng đầu | 9 | 9 | 8 | 9 | 9 |
| Dễ hiểu | 9 | 8 | 7 | 7 | 6 |
| Độ vui | 7 | 8 | 8 | 9 | 8 |
| Thử thách | 6 | 7 | 8 | 8 | 8 |
| Phối hợp | 9 | 7 | 8 | 7 | 7 |
| Đa dạng cơ chế | 8 | 8 | 9 | 9 | 8 |
| Ít lặp lại | 9 | 7 | 7 | 8 | 6 |
| Thời lượng | 8 | 8 | 7 | 8 | 7 |
| Công bằng khi thua | 9 | 7 | 8 | 8 | 8 |
| Thỏa mãn khi xong | 8 | 8 | 9 | 9 | 9 |
| **Tổng / 100** | **82** | **77** | **79** | **82** | **76** |

Lý do các điểm thấp nhất (6):

- **Tutorial, thử thách:** mỗi màn chỉ một động tác. Đúng vai trò hướng dẫn.
- **World 4, dễ hiểu:** W4-02 có 18 van và 12 bể nước. Phải nhớ van nào ứng với bể nào.
- **World 4, lặp lại:** van và mực nước là trọng tâm của W4-02, W4-04 và xuất hiện lại ở W4-05.

## Trả lời từng câu

**Map nào quá ngắn?** T01–T08: bot mất 4–7 giây. Hợp lý cho màn hướng dẫn. Không màn World nào quá ngắn.

**Map nào quá dài?** W4-05 (bot 270 giây, 325 giây nếu lấy đủ), W2-04 (269) và W4-03 (256). Người thật có thể mất 10–15 phút. Checkpoint dày nên chết không mất nhiều, nhưng Online mất phòng là phải chơi lại từ đầu World.

**Map nào khó đột ngột?** W2-04, sau ba màn World 2 thiên về câu đố: 31 ô sàn sập, hai khu dài tới 41 giây. W4-05 có khu 16 dài 47,5 giây, dài nhất game.

**Map nào có puzzle khó hiểu?** W2-02: 10 câu đố trong một màn. W3-02: 18 gương và 12 tia sáng. W4-02: như trên. Nút 💡 theo từng khu giúp được, nhưng chưa biết người chơi có bấm hay không.

**Cơ chế nào lặp quá nhiều?** Mật mã ở W2-02 (6 lần). Van và bể nước ở World 4. Đẩy thùng xuất hiện ở World 2, 3 và 4.

**Map nào bắt một người chờ lâu?** Bot có thời gian không ai bấm gì cao nhất ở W2-04 (122 giây), W4-03 (108), W4-05 (95), W4-02 (81). Đây là lúc chờ bè, nước, sàn. Hợp để đặt biểu cảm nhân vật ở P0.2.

**Kuma và Tora có cân bằng không?** Khá cân. Gấu cần thao tác khoảng 55%, Hổ 45%. Lệch nhất là W2-03: Gấu 90 giây, Hổ 59 giây.

**Người mới có hiểu hướng giải không?** Tutorial dạy từng kỹ năng một, rất rõ. Từ World 1 bớt chữ, chủ yếu dùng dấu màu nối cơ cấu. Cách này đẹp nhưng cần kiểm chứng với người chơi thật.

**Điểm nào dễ gây khó chịu?**
- W1-02 "Hổ đừng nhảy!": Hổ rời đầu Gấu sai lúc là rơi xuống gai; Gấu chạm bẫy khi đang cõng thì cả hai cùng hồi sinh.
- Một người bấm Chơi lại là cả hai quay về.
- Mất phòng Online (quá 30 phút hoặc máy chủ khởi động lại) là phải chơi lại World từ màn đầu.

**Khoảnh khắc vui khi phối hợp?** Hổ cưỡi đầu Gấu, Gấu dậm bập bênh hất Hổ lên, "tim đập" bốn bước ở W4-05, bè chung, và khu cắm trại cuối màn.

**Đã đúng tinh thần "Cùng nhau về nhà" chưa?** Phần lớn rồi: không thể bỏ bạn lại, checkpoint cần cả hai, cuối màn cùng nghỉ. Chỗ còn thiếu: vì màn nào cũng phải chơi được một mình, **không câu đố nào đòi hai người hành động cùng một lúc**. Hiện là "lần lượt giúp nhau" nhiều hơn "cùng làm".

**Có lý do chơi lại không?** Có một phần: câu đố đổi đáp án mỗi lượt, có vật phẩm và mini game. Game lưu điểm, vật phẩm và thời gian của lượt thắng **gần nhất** mỗi màn, hiện ở tổng kết World. Nhưng **không giữ lượt tốt nhất**: chơi lại kém hơn là số cũ bị thay, và màn chọn màn không cho thấy còn thiếu vật phẩm nào.

## Nên giữ nguyên

Vai trò khác nhau của hai nhân vật, checkpoint dày, Retry không phạt, gợi ý theo khu, biến thể câu đố, khu cắm trại, và phong cách hình V5 nhất quán.

## Đề xuất (chưa làm, cần duyệt)

| Đề xuất | Loại |
|---|---|
| Cho tạo phòng Online ở bất kỳ màn nào đã mở, hoặc tạo lại phòng tại màn vừa chơi dở | Feature, tác động lớn nhất |
| Mỗi World thêm một câu đố chỉ dành cho hai người, làm phần thưởng phụ để không chặn chế độ một mình | Feature |
| Giữ lượt tốt nhất (thời gian, vật phẩm) và hiện ở màn chọn màn | Feature |
| Dùng một cặp tên: "Kuma (Gấu)", "Tora (Hổ)" ở lần xuất hiện đầu | UX |
| Sửa câu báo mã phòng sai | UX |
| Ẩn mục điện thoại trong Cài đặt trên máy tính | UX |
