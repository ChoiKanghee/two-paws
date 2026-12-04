# Two Paws – v0.3.0 (Multiplayer prototype)

Game hợp tác hai người: Gấu và Hổ phong cách Mochi, 5 màn, cõng nhau, checkpoint chung, hồi sinh. Chơi online qua mã phòng, không cần tài khoản. Người tạo phòng là Gấu, người tham gia là Hổ.

## Chạy thử

Cần Node.js 18 trở lên. Không cần `npm install`.

```sh
npm start
```

Hoặc mở `start.bat` trên Windows. Rồi mở http://localhost:3000.

- **Hai thiết bị cùng Wi-Fi:** chạy `ipconfig` trên PC, lấy IPv4 (ví dụ 192.168.1.10), mở `http://<IPv4>:3000` trên thiết bị kia. Cho phép Node.js qua Windows Firewall (mạng Private) nếu được hỏi.
- Người thứ nhất bấm "Tạo phòng" và gửi mã 6 ký tự. Người thứ hai nhập mã và bấm "Tham gia". Đủ 2 người thì game chạy.
- Điều khiển: A/D/W (Gấu), phím mũi tên (Hổ), hoặc nút cảm ứng. Cả hai đều có thể chơi lại hoặc chuyển màn.
- Mất kết nối: game tạm dừng; tải lại cùng tab sẽ nối lại phiên. "Rời phòng": Hổ nhường chỗ, Gấu đóng phòng.
- Chơi local một máy: `/local.html` (cũng mở độc lập được từ file `public/local.html`).

## Cấu trúc

```
server.js            HTTP + SSE server, quản lý phòng, giới hạn lạm dụng
game-core.js         logic game phía server
public/index.html    client online
public/local.html    bản local
tests/               test 5 màn (Node) và test tích hợp (Python)
docs/                kiến trúc, triển khai
```

Chi tiết: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Hướng triển khai: [docs/DEPLOY.md](docs/DEPLOY.md). Lịch sử: [CHANGELOG.md](CHANGELOG.md).

## Kiểm thử

```sh
npm test
```

Cần Node.js và Python 3. `npm test` chạy hai bộ:

- `tests/levels.test.js` (`node --test`): lái `game-core` bằng input hợp lệ và kiểm cả 5 màn thắng được, không ai bị hồi sinh. Đây là test hồi quy cho đúng một lời giải mỗi màn, không chứng minh mọi cách chơi.
- `tests/integration.py`: khởi động server thật (cổng 38573 và 38574) và dùng hai client HTTP/SSE. Gồm 12 kiểm tra đồng bộ/phòng của v0.3.0 và 9 kiểm tra hardening: healthz, header bảo mật, giới hạn phòng theo IP, giới hạn tốc độ tạo/vào phòng, `TRUST_PROXY`.

**Đã kiểm (5/12/2026, Windows 11, Node 26.14, Python 3.12):** toàn bộ test trên đạt. Ngoài ra đã mở trang bằng trình duyệt tích hợp: tạo phòng, tham gia từ tab thứ hai, Hổ di chuyển và đồng bộ giữa hai tab, không có lỗi console với CSP mới; `local.html` cũng chạy. CI GitHub Actions chạy cùng test (Node 22).

**Chưa kiểm:** chơi hết 5 màn online bằng giao diện, điện thoại thật, mạng độ trễ cao, tải nhiều phòng, deploy Internet.

## Giới hạn và việc cần làm

Đã có (Giai đoạn 2): giới hạn tối đa 5 phòng cùng lúc và 10 lần tạo phòng/phút mỗi IP, 30 lần vào phòng/phút mỗi IP, header bảo mật (CSP, `X-Content-Type-Options`, `Referrer-Policy`), `/healthz`, so sánh token chống timing attack, xử lý lỗi khi đọc file tĩnh.

Còn lại:

- Đứng sau proxy/CDN (Render, Cloudflare…) **phải** đặt biến môi trường `TRUST_PROXY` bằng số proxy phía trước (ví dụ `1`); nếu không, mọi người chơi bị tính chung một IP và chung hạn mức. Xem [docs/DEPLOY.md](docs/DEPLOY.md).
- Hạn mức nằm trong RAM và tính theo IP, nên nhiều IP phối hợp vẫn có thể làm đầy 100 phòng. Chưa có xác thực người chơi.
- Token phiên nằm trong URL của SSE (EventSource không gửi được header). Đã đặt `Referrer-Policy: no-referrer` và `Cache-Control: no-store`, nhưng token vẫn có thể xuất hiện trong log của proxy.
- CSP còn cho phép `'unsafe-inline'` vì script và style nằm ngay trong HTML; sẽ siết lại nếu tách ra file riêng.
- Nội suy/dự đoán phía client: animation online có thể giật; chưa đo.
- Phòng chỉ lưu trong RAM, chỉ chạy được một instance.
