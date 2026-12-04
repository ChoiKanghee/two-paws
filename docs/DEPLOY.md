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

## Trước khi mở public

Xem mục "Việc cần làm" trong README: rate-limit tạo phòng/vào phòng, xử lý lỗi stream file, header bảo mật. Hiện server **chưa harden** cho public.
