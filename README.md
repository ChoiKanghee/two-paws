# Two Paws – v0.4.1

Game hợp tác hai người: Gấu và Hổ phong cách Mochi, 5 màn, cõng nhau, checkpoint chung, hồi sinh. Có ba chế độ chơi, không cần tài khoản.

| Chế độ | Dùng khi | Bàn phím | Điện thoại |
|---|---|---|---|
| **Chơi Online** | 2 người, 2 thiết bị, nối bằng mã phòng (người tạo phòng là Gấu, người tham gia là Hổ) | A W D hoặc ← ↑ → (chỉ nhân vật của bạn) | Một bộ 3 nút `[←][↑][→]` |
| **Chơi cùng thiết bị** | 2 người, 1 màn hình | Gấu: A W D · Hổ: ← ↑ → | Hai bộ nút độc lập, Gấu bên trái (nâu), Hổ bên phải (cam) |
| **Chơi một mình** | 1 người điều khiển cả hai | A W D hoặc ← ↑ → cho nhân vật đang chọn; **Tab** để đổi | Một bộ nút và nút "Đổi nhân vật" |

Nhân vật không được điều khiển đứng yên nhưng vẫn chịu vật lý (đang cõng thì vẫn được cõng, công tắc đã bật vẫn giữ). Không có AI.

## Chạy thử

Cần Node.js 18 trở lên. Không cần `npm install`.

```sh
npm start
```

Hoặc mở `start.bat` trên Windows. Rồi mở http://localhost:3000.

- **Hai thiết bị cùng Wi-Fi:** chạy `ipconfig` trên PC, lấy IPv4 (ví dụ 192.168.1.10), mở `http://<IPv4>:3000` trên thiết bị kia. Cho phép Node.js qua Windows Firewall (mạng Private) nếu được hỏi.
- **Online:** "Chơi Online" → người thứ nhất bấm "Tạo phòng" và gửi mã 6 ký tự (có nút Copy mã, và Chia sẻ nếu trình duyệt hỗ trợ). Người thứ hai nhập mã và bấm "Tham gia". Đủ hai người thì game tự bắt đầu. Cả hai đều có thể chơi lại hoặc chuyển màn (chơi lại luôn hỏi xác nhận để tránh bấm nhầm; online sẽ làm lại màn cho cả hai). Mở "Tạm dừng" để xem lại gợi ý của màn.
- Mất kết nối: game tạm dừng và hiện bảng trạng thái từng người; tải lại cùng tab sẽ nối lại phiên. "Đóng phòng" (Gấu) đóng phòng, "Rời phòng" (Hổ) nhường chỗ.
- **Đích:** cuối mỗi màn là một đống lửa trại. Cả hai cùng đứng bên lửa (và đã mở hết checkpoint) thì hoàn thành màn: hai bạn ngồi nghỉ hai bên lửa.
- **Checkpoint:** muốn qua màn phải mở hết cờ; cờ chỉ bật khi cả hai cùng đứng trong vùng cờ. Chết thì hồi sinh ở cờ đã mở xa nhất.
- **Tiến trình:** qua một màn thì màn kế được mở, lưu ngay trên thiết bị này (`localStorage`). Chơi một mình / Chơi cùng thiết bị cho chọn lại các màn đã mở; Online luôn bắt đầu từ màn 1. Không lưu vị trí giữa màn và không đồng bộ giữa các thiết bị; xóa dữ liệu trình duyệt hoặc "Xóa tiến trình" sẽ mất.
- **Điện thoại:** nên xoay ngang. Có thể giữ nút di chuyển và nhấn nhảy cùng lúc. Thanh nút cảm ứng nằm dưới khung chơi (không đè lên màn chơi) và chỉ hiện khi phát hiện màn hình cảm ứng, không hiện trên PC dùng bàn phím. Giữ hai phím cùng nghĩa (A và ←) rồi thả một phím thì nhân vật vẫn đi tiếp; chỉ thả khi thả hết. Có nút "Toàn màn hình" khi trình duyệt hỗ trợ Fullscreen API.
- Bản local độc lập `public/local.html` của v0.3.0 đã được gộp vào trang chính; đường dẫn cũ `/local.html` chuyển về `/`.

## Cấu trúc

```
server.js            HTTP + SSE server, quản lý phòng, giới hạn lạm dụng
game-core.js         logic game phía server
public/index.html    các màn hình: Menu, Sảnh online, Hướng dẫn, Gameplay
public/style.css     giao diện và nút cảm ứng
public/game.js       engine client + tạo hình Mochi (dùng cho Chơi cùng thiết bị / Chơi một mình, và để vẽ online)
public/app.js        điều hướng, nhập liệu (bàn phím/cảm ứng), mạng online
tests/               test 5 màn, test engine khớp nhau (Node) và test tích hợp (Python)
docs/                kiến trúc, triển khai
```

Chi tiết: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Hướng triển khai: [docs/DEPLOY.md](docs/DEPLOY.md). Lịch sử: [CHANGELOG.md](CHANGELOG.md).

## Kiểm thử

```sh
npm test
```

Cần Node.js và Python 3. `npm test` chạy hai bộ:

- `tests/levels.test.js` (`node --test`): cả 5 màn thắng được, không ai bị hồi sinh, trong **cả ba chế độ** và trên đúng engine của chế độ đó: Online (`game-core.js`), Chơi cùng thiết bị và Chơi một mình (`public/game.js` nạp trong `vm`). Ở Chơi một mình, mỗi tick chỉ một nhân vật nhận input (driver báo lỗi nếu vi phạm). Đây là test hồi quy cho đúng một lời giải mỗi màn, không chứng minh mọi cách chơi.
- `tests/engine-parity.test.js`: chạy `game-core.js` và `public/game.js` song song với cùng input và so sánh snapshot sau **mỗi tick** (lời giải 5 màn + 5 phút input ngẫu nhiên cố định seed). Sửa vật lý ở một bên mà quên bên kia sẽ làm test này đỏ.
- `tests/integration.py`: khởi động server thật (cổng 38573 và 38574) và dùng hai client HTTP/SSE. Gồm kiểm tra đồng bộ/phòng, hardening (healthz, header bảo mật, CSP không còn `unsafe-inline`, file tĩnh đúng loại và chỉ phục vụ danh sách file cho phép, `/local.html` chuyển hướng, giới hạn phòng/tốc độ theo IP, `TRUST_PROXY`) và hồi quy sập server khi Gấu đóng phòng lúc Hổ đang kết nối.

**Đã kiểm (5/12/2026, Windows 11, Node 26.14, Python 3.12):** toàn bộ test trên đạt; riêng các test mới đã được kiểm đột biến (đổi nhẹ hằng số vật lý ở một engine thì test đỏ; đưa lại mã server cũ thì test hồi quy đóng phòng đỏ). Giao diện được thử bằng trình duyệt tích hợp, giả lập các cỡ 1280×720, 844×390, 390×700, 320×568 và chạm bằng sự kiện PointerEvent giả; ở mỗi cỡ kiểm tra bằng script: không tràn ngang, không phần tử nào ra ngoài khung nhìn, thanh nút nằm dưới khung chơi, cỡ nút. Đã thử: menu, ba chế độ vào game, nút cảm ứng đúng số lượng/vị trí cho từng chế độ (Online 1 bộ, Local 2 bộ, Solo 1 bộ + Đổi nhân vật), đồng bộ giữa hai tab (Gấu bấm → Gấu đi ở cả hai tab; bàn phím A/D và mũi tên đều chỉ điều khiển Hổ ở máy Hổ), thả nút không kẹt phím, bảng mất kết nối, nối lại bằng tải lại trang, Gấu đóng phòng thì Hổ về sảnh với thông báo.

**Chưa kiểm (cần bạn thử):** Messenger/Zalo in-app browser; chế độ giảm chuyển động (`prefers-reduced-motion`, mới chỉ có luật CSS và nhánh mã, chưa bật thử); điện thoại thật (cảm giác bấm, đa chạm thật, độ trễ, thanh địa chỉ/safe-area/toàn màn hình trên iOS và Android); PC ↔ điện thoại online qua Internet; chơi hết 5 màn bằng tay trong giao diện (chỉ đã kiểm bằng kịch bản input trên engine); mạng độ trễ cao; tải nhiều phòng; deploy v0.4.1 lên Render.

## Giới hạn và việc cần làm

Đã có (Giai đoạn 2): giới hạn tối đa 5 phòng cùng lúc và 10 lần tạo phòng/phút mỗi IP, 30 lần vào phòng/phút mỗi IP, header bảo mật (CSP, `X-Content-Type-Options`, `Referrer-Policy`), `/healthz`, so sánh token chống timing attack, xử lý lỗi khi đọc file tĩnh.

Còn lại:

- Đứng sau proxy/CDN (Render, Cloudflare…) **phải** đặt biến môi trường `TRUST_PROXY` bằng số proxy phía trước (ví dụ `1`); nếu không, mọi người chơi bị tính chung một IP và chung hạn mức. Xem [docs/DEPLOY.md](docs/DEPLOY.md).
- Hạn mức nằm trong RAM và tính theo IP, nên nhiều IP phối hợp vẫn có thể làm đầy 100 phòng. Chưa có xác thực người chơi.
- Token phiên nằm trong URL của SSE (EventSource không gửi được header). Đã đặt `Referrer-Policy: no-referrer` và `Cache-Control: no-store`, nhưng token vẫn có thể xuất hiện trong log của proxy.
- Vì thanh nút nằm dưới khung chơi nên khung chơi nhỏ hơn: ở 844×390 chỉ còn khoảng 580×284 px; ở máy dọc (390 hoặc 320 px rộng) khung chỉ cao khoảng 150–190 px. Có nhắc xoay ngang nhưng không khóa hướng màn hình.
- Ở 320 px rộng, chế độ Chơi cùng thiết bị có nút 40 px (dưới mức 44 px khuyến nghị); các cỡ lớn hơn đều từ 44 px.
- Đổi nhân vật (Solo) khi đang giữ phím sẽ thả hết phím; muốn nhân vật mới đi tiếp phải nhấn lại.
- Gợi ý của màn hiện 8 giây rồi ẩn (xem lại ở Tạm dừng); trên điện thoại ngang gợi ý nằm trong khung chơi trong 8 giây đó.
- Nội suy/dự đoán phía client: animation online có thể giật; chưa đo.
- Phòng chỉ lưu trong RAM, chỉ chạy được một instance.
