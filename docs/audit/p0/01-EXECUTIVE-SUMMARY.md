# 01 · Tóm tắt kiểm định P0.1

**Kết luận: CONDITIONAL GO, 77/100.** Mọi màn chơi được từ đầu đến cuối và Online hồi phục tốt, nhưng còn một lỗi làm mất tiến trình và một lỗi va chạm ở 15 màn cần xử lý trước P0.2.

| | |
|---|---|
| Commit | `4ae3e9939d5b8a12642ec3625e91bcd2ed4b19df` (v0.6.0, `main` sau PR #81) |
| Ngày | 2026-12-31 |
| Ca audit | 203: 177 đạt, 10 hỏng, 0 blocked, 16 chưa kiểm |
| Test tự động | 2339 test Node (xem đính chính ở `02`), 2 `todo` tái hiện lỗi mới; 39/39 integration |
| Lỗi xác nhận | 0 Blocker, 1 Critical, 1 Major, 4 Minor |
| Mã sản phẩm | Không sửa dòng nào |

## Phát hiện chính

1. **P0-002, Critical.** Mở hai tab, tab cũ thắng một màn là xóa tiến trình của tab mới; World 2 khóa lại.
2. **P0-001, Major.** Hổ đang được cõng lún vào trần, rồi có thể văng qua vách tới 494 px trong 1/120 giây, vượt đường gai.
3. **Online không vào lại được màn đang dở.** Mất phòng là phải chơi lại World từ màn đầu.
4. **Chưa có bằng chứng nào từ điện thoại thật hay người chơi thật.** Đây là khoảng trống lớn nhất của đợt này.

## Độ bao phủ

| Nhóm | Mức | Ghi chú |
|---|---|---|
| Màn chơi | Cao | 28/28 theo ba cách, cộng bot ngẫu nhiên |
| Online | Cao trên giả lập | Hai Chrome thật, 5 mức mạng, 5 kiểu mất mạng |
| Âm thanh | Cao trên Chrome | Chưa nghe bằng tai |
| Hiệu năng | Cao trên PC | Điện thoại chỉ giả lập |
| Di động | Chỉ giả lập | 20 mục chờ nghiệm thu ở `11` |
| Độ vui | Nhận định chuyên môn | Chưa có dữ liệu người chơi |

## Khác với đề bài

- Game có **28 màn**, không phải 25: Tutorial có T01–T08.
- Kho mã không có `AGENTS.md`; đã theo `docs/` và quy tắc trong đề bài.

## Tài liệu

`02` checklist · `03` từng màn · `04` lỗi · `05` Online · `06` di động · `07` hiệu năng · `08` âm thanh · `09` trải nghiệm · `10` nợ kỹ thuật · `11` checklist máy thật · `12` kết luận · `evidence/` ảnh, kết quả, script.
