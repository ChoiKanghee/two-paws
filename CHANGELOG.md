# Changelog

## Chưa phát hành

- Chuẩn hóa repository: `.gitignore`, `.gitattributes`, `npm test`, CI, tài liệu trong `docs/`.
- Thêm giấy phép MIT.
- Không thay đổi gameplay, vật lý, tạo hình Mochi hay giao thức mạng.

## 0.3.0

- Multiplayer prototype qua mã phòng: Gấu (người tạo phòng) và Hổ (người tham gia).
- Server mô phỏng 120 Hz, gửi snapshot SSE 30 Hz, nhận input qua POST.
- Nối lại phiên bằng `sessionStorage`; tạm dừng khi mất kết nối.

## 0.2.1

- Bản local 5 màn: Gấu và Hổ phong cách Mochi, cõng nhau, checkpoint, hồi sinh. Còn lại ở `public/local.html`.
