# Triển khai public (đề xuất, chưa thực hiện)

Yêu cầu của server: Node 18+, HTTPS, hỗ trợ kết nối SSE kéo dài, **đúng một instance** (trạng thái phòng nằm trong RAM), biến môi trường `PORT`. Lệnh chạy: `npm start`.

Không dùng được: GitHub Pages, Vercel/Netlify Functions, Cloudflare Pages thuần tĩnh (không giữ được kết nối và trạng thái).

> Riêng Render đã được đối chiếu với [tài liệu Render](https://render.com/docs/free) ngày 5/12/2026. Các phương án còn lại là từ trí nhớ, **chưa kiểm tra lại**.

> Đã thử: Cloudflare **quick tunnel** (`cloudflared tunnel --url`) **không dùng được cho game này**. Trang và API chạy qua tunnel, nhưng luồng SSE không nhận được byte nào sau 15 giây (chạy local thì có ngay). Tunnel có tên (cần tài khoản/domain) chưa được thử.

| Phương án | Chi phí | Ghi chú |
|---|---|---|
| Cloudflare Tunnel từ PC | 0 | Phù hợp chơi thử với bạn bè. PC phải bật. |
| Render (web service free) | 0 | Kết nối GitHub là có HTTPS. Service ngủ khi không có truy cập, lần đầu vào sẽ chậm; đang chơi thì SSE giữ service thức. |
| Oracle Cloud Always Free VM | 0 | Chạy liên tục, nhưng phải tự cấu hình HTTPS (ví dụ Caddy) và domain. |
| Fly.io / Railway | vài USD/tháng | Luôn bật, ít tự quản lý. |

## Deploy lên Render (free)

Repo có sẵn [render.yaml](../render.yaml) (Blueprint): web service Node, gói free, region Singapore, `healthCheckPath: /healthz`, `TRUST_PROXY=1`, `NODE_VERSION=22`.

1. Đăng nhập https://dashboard.render.com bằng GitHub, cho Render quyền đọc repo `two-paws`.
2. **New → Blueprint**, chọn repo `two-paws`, nhánh `main`, rồi **Apply**.
3. Chờ build xong, mở URL `https://two-paws-….onrender.com`.

Điểm cần biết, theo tài liệu Render:
- Service free **ngủ sau 15 phút không có lưu lượng vào**; lần truy cập đầu sau đó mất khoảng một phút. Khi đang chơi, client gửi input mỗi 500 ms nên không bị ngủ.
- Render có thể **khởi động lại service bất kỳ lúc nào**, và mỗi lần deploy/restart là mất toàn bộ phòng (trạng thái nằm trong RAM). Client sẽ báo "Phòng đã đóng" và người chơi tạo phòng mới.
- 750 giờ instance miễn phí mỗi tháng cho mỗi workspace.
- Render đặt `PORT` (mặc định 10000); `server.js` đã đọc `PORT` và lắng nghe `0.0.0.0`.
- SSE trên Render: tài liệu và cộng đồng chưa thống nhất (có bài cũ báo SSE bị đệm). **Phải thử trực tiếp** (xem kết quả bên dưới khi đã thử).

## Cấu hình bắt buộc khi đứng sau proxy

- Đặt `TRUST_PROXY=1` (số proxy tin cậy phía trước; ví dụ nền tảng hosting thêm một proxy thì là 1, thêm Cloudflare phía trước nữa thì là 2). Nếu quên, mọi người chơi bị tính chung một IP: cả server chỉ có tối đa 5 phòng và 10 lần tạo phòng mỗi phút. Nếu đặt quá lớn, server quay về dùng IP của proxy.
- Health check: `GET /healthz` trả `ok`.
- Chạy đúng một instance.

## Trước khi mở public

Đã có giới hạn tốc độ/phòng theo IP, header bảo mật và `/healthz`. Còn lại các giới hạn ghi trong README (token trong URL SSE, hạn mức nằm trong RAM, chưa đo hiệu năng nhiều phòng). Chưa có lần deploy thật nào để kiểm tra chuỗi proxy.
