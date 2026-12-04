# Triển khai public (đề xuất, chưa thực hiện)

Yêu cầu của server: Node 18+, HTTPS, hỗ trợ kết nối SSE kéo dài, **đúng một instance** (trạng thái phòng nằm trong RAM), biến môi trường `PORT`. Lệnh chạy: `npm start`.

Không dùng được: GitHub Pages, Vercel/Netlify Functions, Cloudflare Pages thuần tĩnh (không giữ được kết nối và trạng thái).

> Giá và điều kiện free tier dưới đây là từ trí nhớ, **chưa được kiểm tra lại**. Hãy xem trang giá hiện hành trước khi chọn.

| Phương án | Chi phí | Ghi chú |
|---|---|---|
| Cloudflare Tunnel từ PC | 0 | Phù hợp chơi thử với bạn bè. PC phải bật. |
| Render (web service free) | 0 | Kết nối GitHub là có HTTPS. Service ngủ khi không có truy cập, lần đầu vào sẽ chậm; đang chơi thì SSE giữ service thức. |
| Oracle Cloud Always Free VM | 0 | Chạy liên tục, nhưng phải tự cấu hình HTTPS (ví dụ Caddy) và domain. |
| Fly.io / Railway | vài USD/tháng | Luôn bật, ít tự quản lý. |

## Cấu hình bắt buộc khi đứng sau proxy

- Đặt `TRUST_PROXY=1` (số proxy tin cậy phía trước; ví dụ nền tảng hosting thêm một proxy thì là 1, thêm Cloudflare phía trước nữa thì là 2). Nếu quên, mọi người chơi bị tính chung một IP: cả server chỉ có tối đa 5 phòng và 10 lần tạo phòng mỗi phút. Nếu đặt quá lớn, server quay về dùng IP của proxy.
- Health check: `GET /healthz` trả `ok`.
- Chạy đúng một instance.

## Trước khi mở public

Đã có giới hạn tốc độ/phòng theo IP, header bảo mật và `/healthz`. Còn lại các giới hạn ghi trong README (token trong URL SSE, hạn mức nằm trong RAM, chưa đo hiệu năng nhiều phòng). Chưa có lần deploy thật nào để kiểm tra chuỗi proxy.
