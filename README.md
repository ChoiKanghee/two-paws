# Kuma & Tora – v0.6.0 (chưa phát hành; xem CHANGELOG)

*Cùng nhau về nhà.* Trước đây tên là Two Paws. Repo `two-paws`, service Render `two-paws`, khóa lưu trữ `twoPaws…` / `twopaws.…` và biến môi trường `TWO_PAWS_*` giữ tên cũ để không mất tiến trình người chơi và không đổi URL (xem `docs/KUMA-TORA-BRANDING.md`).

Game hợp tác hai người: Kuma (Gấu) và Tora (Hổ) phong cách Mochi, cõng nhau, checkpoint chung, hồi sinh, ba kỹ năng (Gấu dậm xuống; Hổ nhảy kép và Dash). Gồm **Tutorial** (T01–T08: mỗi màn một cơ chế, có gợi ý theo diễn biến và Xem mẫu, T08 tổng hợp; `docs/TUTORIAL-V2.md`) và **Adventure** (World 1: W1-01 … W1-05, màn dài 14–15 khu, 6–9 checkpoint, camera bám hai nhân vật). Có ba chế độ chơi, không cần tài khoản.

| Chế độ | Dùng khi | Bàn phím | Điện thoại |
|---|---|---|---|
| **Chơi Online** | 2 người, 2 thiết bị, nối bằng mã phòng (vào phòng rồi mỗi người chọn Gấu hoặc Hổ, chủ phòng bấm Bắt đầu) | A W D hoặc ← ↑ →; **S** hoặc **↓** dùng kỹ năng (chỉ nhân vật của bạn) | Một bộ 3 nút `[←][↑][→]` |
| **Chơi cùng thiết bị** | 2 người, 1 màn hình | Gấu: A W D + S · Hổ: ← ↑ → + ↓ | Hai bộ nút độc lập, Gấu bên trái (nâu), Hổ bên phải (cam) |
| **Chơi một mình** | 1 người điều khiển cả hai | A W D hoặc ← ↑ → và S/↓ cho nhân vật đang chọn; **Tab** để đổi | Một bộ nút và nút "Đổi nhân vật" |

Nhân vật không được điều khiển đứng yên nhưng vẫn chịu vật lý (đang cõng thì vẫn được cõng, công tắc đã bật vẫn giữ). Không có AI.

## Chạy thử

Cần Node.js 18 trở lên. Không cần `npm install`.

```sh
npm start
```

Hoặc mở `start.bat` trên Windows. Rồi mở http://localhost:3000.

- **Hai thiết bị cùng Wi-Fi:** chạy `ipconfig` trên PC, lấy IPv4 (ví dụ 192.168.1.10), mở `http://<IPv4>:3000` trên thiết bị kia. Cho phép Node.js qua Windows Firewall (mạng Private) nếu được hỏi.
- **Online:** "Chơi Online" → người thứ nhất bấm "Tạo phòng" và gửi mã 6 chữ số (có nút Copy mã, và Chia sẻ nếu trình duyệt hỗ trợ). Người thứ hai nhập mã (trên điện thoại có bàn phím số riêng của game) và bấm "Tham gia". Đủ hai người thì game tự bắt đầu. Cả hai đều có thể chơi lại hoặc chuyển màn (chơi lại luôn hỏi xác nhận để tránh bấm nhầm; online sẽ làm lại màn cho cả hai). Mở "Tạm dừng" để xem lại gợi ý của màn.
- Mất kết nối: game tạm dừng và hiện bảng trạng thái từng người; tải lại cùng tab sẽ nối lại phiên. "Đóng phòng" (Gấu) đóng phòng, "Rời phòng" (Hổ) nhường chỗ.
- **Đích:** cuối mỗi màn là một đống lửa trại. Cả hai cùng đứng bên lửa (và đã mở hết checkpoint) thì hoàn thành màn: hai bạn ngồi nghỉ hai bên lửa.
- **Kỹ năng:** Gấu **Ground Slam** (đang ở trên không, nhấn S/nút ⬇ để dậm xuống: ấn công tắc dậm, phá sàn nứt). Hổ **Double Jump** (nhấn nhảy lần nữa khi đang bay) và **Dash** (↓/nút ⚡: lao nhanh một đoạn, hồi chiêu 1 giây, một lần mỗi lần ở trên không). Nút kỹ năng cảm ứng nằm cạnh cụm ← ↑ →, mờ khi chưa dùng được, có thanh tối dâng lên khi hồi chiêu; ẩn ở màn chưa mở kỹ năng.
- **Điều khiển trên điện thoại:** mặc định là joystick nổi bên trái, nút nhảy và kỹ năng bên phải. Đổi về bộ nút cũ ở Cài đặt › Điều khiển. Chơi cùng thiết bị luôn dùng bộ nút cũ. Chi tiết: [docs/MOBILE-EXPERIENCE-UPGRADE.md](docs/MOBILE-EXPERIENCE-UPGRADE.md).
- **Về cờ (Retry Checkpoint):** nút ↻ Chơi lại ở thanh trên đưa cả hai về cờ gần nhất, cần gạt/hộp/công tắc/sàn nứt trở lại như lúc mở cờ; luôn hỏi xác nhận (Online: cả hai người cùng về). Chưa mở cờ thì về đầu màn. Chơi lại từ đầu cả màn nằm trong menu tạm dừng.
- **Checkpoint:** muốn qua màn phải mở hết cờ; cờ chỉ bật khi cả hai cùng đứng trong vùng cờ. Chết thì hồi sinh ở cờ đã mở xa nhất.
- **Tiến trình:** Tutorial và Adventure có tiến trình **riêng**; qua một màn thì màn kế trong cùng nhóm được mở, lưu trên thiết bị này (`localStorage`, `twoPawsProgress` = `{tutorial, adventure}`; dữ liệu cũ `{openLevel}` và thứ tự màn trước Tutorial V2 tự chuyển, không khóa lại màn đã mở). W1-01 luôn mở, không bắt chơi lại Tutorial. Chơi một mình / Chơi cùng thiết bị cho chọn màn theo hai nhóm; Online: người tạo phòng chọn bắt đầu từ Tutorial hay Adventure, rồi cả hai chơi tuần tự (Online không khóa màn). Không lưu vị trí giữa màn và không đồng bộ giữa các thiết bị; xóa dữ liệu trình duyệt hoặc "Xóa tiến trình" sẽ mất.
- **Điện thoại:** nên xoay ngang. Có thể giữ nút di chuyển và nhấn nhảy cùng lúc. Thanh nút cảm ứng nằm dưới khung chơi (không đè lên màn chơi) và chỉ hiện khi phát hiện màn hình cảm ứng, không hiện trên PC dùng bàn phím. Giữ hai phím cùng nghĩa (A và ←) rồi thả một phím thì nhân vật vẫn đi tiếp; chỉ thả khi thả hết. Có nút "Toàn màn hình" khi trình duyệt hỗ trợ Fullscreen API.
- Bản local độc lập `public/local.html` của v0.3.0 đã được gộp vào trang chính; đường dẫn cũ `/local.html` chuyển về `/`.

## Cấu trúc

```
server.js            HTTP + SSE server, quản lý phòng, giới hạn lạm dụng
game-core.js         vỏ mỏng phía server: nạp engine.js + levels.js cho mỗi phòng
public/index.html    các màn hình: Menu, Sảnh online, Hướng dẫn, Gameplay
public/style.css     giao diện và nút cảm ứng
public/levels.js     dữ liệu các màn (Tutorial T01–T08, Adventure W1-01…05) — dùng chung server/client
public/engine.js     engine duy nhất (vật lý, kỹ năng, checkpoint, camera, Retry) — dùng chung server/client
public/game.js       phần vẽ + tạo hình Mochi (dùng cho Chơi cùng thiết bị / Chơi một mình, và để vẽ online)
public/app.js        điều hướng, nhập liệu (bàn phím/cảm ứng), mạng online
tests/               test màn, kỹ năng, World 1, engine khớp nhau (Node) và test tích hợp (Python)
tools/               công cụ đo (tầm nhảy, Dash, khe) và thử màn — chỉ cho phát triển
docs/                kiến trúc, triển khai
```

Chi tiết: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Hướng triển khai: [docs/DEPLOY.md](docs/DEPLOY.md). Lịch sử: [CHANGELOG.md](CHANGELOG.md).

## Kiểm thử

```sh
npm test
```

Cần Node.js và Python 3. `npm test` chạy các bộ sau:

- `tests/levels.test.js` (`node --test`): cả 13 màn (T01–T08, W1-01…05) thắng được, không ai bị hồi sinh, trong **cả ba chế độ** và trên đúng engine của chế độ đó: Online (`game-core.js`), Chơi cùng thiết bị và Chơi một mình (`public/game.js` nạp trong `vm`). Ở Chơi một mình, mỗi tick chỉ một nhân vật nhận input (driver báo lỗi nếu vi phạm). Đây là test hồi quy cho đúng một lời giải mỗi màn, không chứng minh mọi cách chơi.
- `tests/engine-parity.test.js`: chạy `game-core.js` và `public/game.js` song song với cùng input và so sánh snapshot sau **mỗi tick** (lời giải mọi màn + 5 phút input ngẫu nhiên cố định seed, có kỹ năng và Retry). Sửa vật lý ở một bên mà quên bên kia sẽ làm test này đỏ.
- `tests/skills.test.js`: Slam, Nhảy kép, Dash (tầm, hồi chiêu, một lần mỗi lần ở trên không, không xuyên tường), cầu giữ nút, sàn nứt, camera chia đoạn, Retry Checkpoint; mỗi bài chạy song song engine server và client.
- `tests/world1.test.js`: World 1 mở rộng (cả 5 màn): chơi trọn bằng input thật, nhặt đủ vật phẩm, Retry sau từng checkpoint, một mình không mở được trạm, cửa hẹn giờ không làm kẹt, hồi sinh đúng chỗ, camera không giật / không khuất nhân vật, điểm chung. `tests/world1-levels.test.js`: cùng loại kiểm tra cho W1-02…05 (Hổ/Gấu một mình không mở hết cờ, lưới nhảy kép + Dash không lách được, Retry sau từng cờ ở co-op và solo, không vòng chết khi đứng yên ở chỗ hồi sinh).
- `tests/obstacles.test.js`: 12 màn Lab (L01–L12) thắng được bằng input thật ở co-op và solo, bẫy/bệ đúng chu kỳ, không lách được, Retry và snapshot Online. `tests/terrain.test.js`: sáu màn Terrain (R01–R06) co-op và solo, fuzz không NaN. `tests/netsync.test.js`, `tests/net.test.js`: nội suy snapshot và server thật (hàng đợi input, snapshot 60 Hz, `/api/diag`). Hai nhóm màn thử chỉ hiện khi mở trang với `?lab`.
- `tests/integration.py`: khởi động server thật (cổng 38573 và 38574) và dùng hai client HTTP/SSE. Gồm kiểm tra đồng bộ/phòng, hardening (healthz, header bảo mật, CSP không còn `unsafe-inline`, file tĩnh đúng loại và chỉ phục vụ danh sách file cho phép, `/local.html` chuyển hướng, giới hạn phòng/tốc độ theo IP, `TRUST_PROXY`) và hồi quy sập server khi Gấu đóng phòng lúc Hổ đang kết nối.

**Đợt v0.5.0 (10/12/2026, Windows 11, Node 26.14):** 173 test Node đạt (`node --test` các file trên, trừ `integration.py`). Trong trình duyệt nhúng: chơi trọn L01–L12 (cùng thiết bị) và R01–R06 (một mình) bằng phím thật, 0 chết. **Chưa chạy lại `tests/integration.py`** (máy này không có Python); chưa thử hai thiết bị thật, mobile, Online hai tab cho Lab/Terrain. Xem `docs/MILESTONE-REPORT.md`.

**Đã kiểm (6/12/2026, Windows 11, Node 26.14, Python 3.12):** 78 test Node và toàn bộ `tests/integration.py` đạt (kể cả tạo phòng Adventure, input `skill`, `retry`). Trong trình duyệt nhúng của app: Menu và hộp chọn màn hai nhóm (dữ liệu cũ `{openLevel:3}` tự chuyển thành Tutorial 4/8), vẽ W1-01 ở các đoạn camera, phím S/↓ ở chế độ cùng thiết bị, nút kỹ năng cảm ứng (sự kiện pointer giả lập) và thanh hồi chiêu, nút Về cờ + hộp xác nhận, phòng Online hai tab chọn Adventure và Hổ Dash đồng bộ sang tab kia, bố cục 844×390.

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
- Gợi ý của màn không tự hiện đè lên khung chơi: bấm nút 💡 **Gợi ý** trên thanh trên cùng để xem gợi ý nhẹ, bấm lần nữa để xem cách làm (nút sáng nhẹ khi sang khu mới); chạm vào ô gợi ý, bấm 💡 thêm lần nữa hoặc Esc để đóng. Game không tạm dừng. Trên điện thoại, gợi ý gọi tên nút cảm ứng (⬇, ⚡, ← ↑ →) thay cho phím.
- Nội suy/dự đoán phía client: animation online có thể giật; chưa đo.
- Phòng chỉ lưu trong RAM, chỉ chạy được một instance.
