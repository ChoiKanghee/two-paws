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

**Tên miền sau khi đổi tên game thành Kuma & Tora (21/12/2026):** giữ nguyên `two-paws.onrender.com` và tên service `two-paws`. Tiến trình, cài đặt và phiên phòng nằm trong `localStorage` / `sessionStorage` của trình duyệt, gắn với **đúng tên miền**: sang tên miền khác là người chơi cũ thấy như mới cài, link mời cũ cũng hỏng. Nếu sau này muốn tên miền mang tên mới, gắn custom domain và làm bước chuyển tiến trình riêng trước khi bỏ tên miền cũ.

Điểm cần biết, theo tài liệu Render:
- Service free **ngủ sau 15 phút không có lưu lượng vào**; lần truy cập đầu sau đó mất khoảng một phút. Khi đang chơi, client gửi input mỗi 500 ms nên không bị ngủ.
- Render có thể **khởi động lại service bất kỳ lúc nào**, và mỗi lần deploy/restart là mất toàn bộ phòng (trạng thái nằm trong RAM). Client sẽ báo "Phòng đã đóng" và người chơi tạo phòng mới.
- 750 giờ instance miễn phí mỗi tháng cho mỗi workspace.
- Render đặt `PORT` (mặc định 10000); `server.js` đã đọc `PORT` và lắng nghe `0.0.0.0`.
- SSE trên Render: tài liệu và cộng đồng chưa thống nhất, nên đã thử trực tiếp. **Đã kiểm (5/12/2026):** luồng `/api/events` qua Render nhận khoảng 29,5 khung/giây trong 6 giây, đúng 30 Hz; trang, `/healthz` và header bảo mật đều đạt.

### Giới hạn IP trên Render: chưa xác minh

Đây là kết quả thử thực tế, chưa phải kết luận:

- `TRUST_PROXY=1`: từ một máy, giới hạn 5 phòng/IP bị áp dụng **thất thường** (có lần chặn từ phòng thứ 4, có lần cho tới phòng thứ 6 hoặc hơn), dù đã giả `X-Forwarded-For` hay không.
- `TRUST_PROXY=2`: 10/10 lần tạo phòng liên tiếp đều qua, tức giới hạn không còn chặn; cũng không có lần chặn nhầm nào.
- Chưa biết chuỗi `X-Forwarded-For` thật mà Render chuyển tới server (Render đứng sau Cloudflare). Máy thử có cả IPv4 và IPv6 nên cũng có thể làm lẫn kết quả.

Vì vậy `render.yaml` đang đặt `TRUST_PROXY=2` để không chặn nhầm người chơi, **nhưng không nên coi giới hạn theo IP là có tác dụng trên Render** cho tới khi đo được chuỗi header thật (ví dụ bằng một endpoint chẩn đoán tạm, có khóa bí mật).

## Cấu hình bắt buộc khi đứng sau proxy

- Đặt `TRUST_PROXY` bằng số proxy tin cậy phía trước server (mặc định 0). Nếu quên, mọi người chơi bị tính chung một IP của proxy: cả server chỉ có tối đa 5 phòng và 10 lần tạo phòng mỗi phút. Nếu đặt quá lớn và chuỗi `X-Forwarded-For` ngắn hơn, server quay về dùng IP kết nối trực tiếp. Số đúng phụ thuộc nền tảng; trên Render xem mục "Giới hạn IP trên Render" ở trên.
- Health check: `GET /healthz` trả `ok`.
- Chạy đúng một instance.

## Trước khi mở public

Đã có giới hạn tốc độ/phòng theo IP, header bảo mật và `/healthz`. Còn lại các giới hạn ghi trong README (token trong URL SSE, hạn mức nằm trong RAM, chưa đo hiệu năng nhiều phòng). Chưa có lần deploy thật nào để kiểm tra chuỗi proxy.
