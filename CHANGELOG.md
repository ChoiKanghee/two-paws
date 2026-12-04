# Changelog

## Chưa phát hành

- Chuẩn hóa repository: `.gitignore`, `.gitattributes`, `npm test`, CI, tài liệu trong `docs/`.
- Thêm giấy phép MIT.
- Server: giới hạn 5 phòng/IP và 10 lần tạo phòng, 30 lần vào phòng mỗi phút/IP (`TRUST_PROXY` cho môi trường sau proxy); header bảo mật và CSP; `/healthz`; so sánh token bằng `timingSafeEqual`; xử lý lỗi khi đọc file tĩnh.
- Test: `tests/levels.test.js` kiểm tra cả 5 màn hoàn thành được; mở rộng test tích hợp cho các giới hạn mới.
- Thêm `render.yaml` (Blueprint cho Render, gói free, `TRUST_PROXY=2`) và hướng dẫn deploy; ghi rõ giới hạn IP trên Render chưa được xác minh.
- Không thay đổi gameplay, vật lý, tạo hình Mochi hay giao thức mạng.

## 0.3.0

- Multiplayer prototype qua mã phòng: Gấu (người tạo phòng) và Hổ (người tham gia).
- Server mô phỏng 120 Hz, gửi snapshot SSE 30 Hz, nhận input qua POST.
- Nối lại phiên bằng `sessionStorage`; tạm dừng khi mất kết nối.

## 0.2.1

- Bản local 5 màn: Gấu và Hổ phong cách Mochi, cõng nhau, checkpoint, hồi sinh. Còn lại ở `public/local.html`.
