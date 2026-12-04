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
server.js            HTTP + SSE server, quản lý phòng
game-core.js         logic game phía server
public/index.html    client online
public/local.html    bản local
tests/               test tích hợp
docs/                kiến trúc, triển khai
```

Chi tiết: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Hướng triển khai: [docs/DEPLOY.md](docs/DEPLOY.md). Lịch sử: [CHANGELOG.md](CHANGELOG.md).

## Kiểm thử

```sh
npm test
```

Cần Python 3. Test khởi động server thật trên cổng 38573 và dùng hai client HTTP/SSE.

**Đã kiểm (5/12/2026, Windows 11, Node 26.14, Python 3.12):** 12/12 kiểm tra đạt: tạo phòng, vào phòng, từ chối người thứ ba, từ chối token sai, di chuyển Gấu/Hổ đồng bộ, reset chung, cõng, mang theo, tạm dừng khi ngắt kết nối, nối lại và nhảy xuống, rời/vào lại. CI GitHub Actions chạy cùng test (Node 22).

**Chưa kiểm:** giao diện trên trình duyệt, hoàn thành đủ 5 màn online, điện thoại thật, mạng độ trễ cao, tải nhiều phòng, deploy Internet.

## Giới hạn và việc cần làm

Đây là prototype chưa harden để chạy public. Hiện chưa có:

- Rate-limit theo IP khi tạo/vào phòng (có thể bị làm đầy 100 phòng trong 30 phút).
- Xử lý lỗi stream khi phục vụ file tĩnh, header bảo mật (CSP, `X-Content-Type-Options`).
- Token phiên nằm trong URL của SSE.
- Nội suy/dự đoán phía client: animation online có thể giật; chưa đo.
- Phòng chỉ lưu trong RAM, chỉ chạy được một instance.
