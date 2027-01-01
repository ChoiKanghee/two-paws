# Graphics Overhaul V5 — Phase 0 … 14 (cả 4 World, khu cắm trại, menu, vật cản, mini game, vật phẩm, sửa lỗi nhỏ, bỏ nhãn chữ)

Branch: `feature/graphics-overhaul-v5`. Phase 0–3 (cả World 1) đã merge vào `main` (PR #28, #29) và lên production, vẫn tắt mặc định (chỉ hiện với `?art=v5`). Phase 4–7 (World 2–4, khu cắm trại, menu) đã merge (PR #30–#34). Phase 7b (nền sảnh / hướng dẫn) đã push (commit 9b08017), PR do chủ dự án tạo.
Phase 7c (HUD) và Phase 8 (vật cản World 3–4) đã merge (PR #36, fcb7672).
Phase 8b đã merge (PR #37). Phase 9 (mini game) đã push (commit 5cabbd6).
Phase 9 + 10 đã merge (PR #38). Phase 11 (sửa 5 lỗi nhỏ, cc69704) đã merge (PR #39). Phase 12 (đồ còn hình cũ World 3–4, d342f06) và Phase 13 (từ World 1 bỏ nhãn chữ trong màn, dấu màu nối cần gạt / nút với thứ nó điều khiển, 6d3fc16) đã merge (PR #40). Trạng thái: **Phase 0–13 đã merge, vẫn sau cờ `?art=v5`; chưa quyết định bật mặc định.**

## Cách chạy

```
node server.js
```

| URL | Kết quả |
|---|---|
| `http://localhost:3000/` | **V5 (mặc định từ nhánh `feature/art-v5-default`)** |
| `http://localhost:3000/?art=v5` | V5 (link cũ vẫn chạy) |
| `http://localhost:3000/?art=legacy` | Đồ hoạ cũ |
| `http://localhost:3000/?debug=1` | V5 + hitbox, vùng va chạm, vùng điểm hẹn/đích, thời gian vẽ |

Lưu ý: `?debug=1` là cờ có sẵn của app.js nên cũng bật bảng Network Lab.

## Rollback

- Tắt V5 cho một người: mở `?art=legacy` — không có code V5 nào chạy (art-v5.js dừng ngay ở dòng kiểm tra cờ; `art-v5.css` vẫn nạp nhưng mọi luật nằm dưới `html.v5` nên không có tác dụng).
- Tắt V5 cho mọi người: trong `public/art-v5.js` đổi `q.get('art') !== 'legacy'` thành `q.get('art') === 'v5'` (một dòng), hoặc revert commit bật mặc định.
- Gỡ hẳn: xoá `<script src="art-v5.js">` trong `public/index.html` và dòng `'/art-v5.js'` trong `server.js`.
- Hoặc revert commit của phase tương ứng. Phần refactor `game.js` cho ra ảnh giống hệt từng pixel (xem dưới) nên giữ lại cũng không sao.

---

## Phase 0 — Audit

### Kiến trúc vẽ hiện tại

- Canvas logic 960×470, mặt đất y=400. `app.js` `setRes()` đã xử lý High-DPI (GFX low/medium/high/ultra, `draw()` đặt transform `cv.width/960`) — không cần sửa DPR.
- Toàn bộ vẽ màn chơi nằm trong `drawScene()` của `public/game.js`; mô phỏng nằm ở `engine.js` — đã tách sẵn, vẽ chỉ đọc state.
- Script là classic script chung global scope → hàm khai báo ở `game.js` có thể bị script sau (art-v5.js) thay thế mà không đụng engine.
- `updateMotion(dt)` chạy mỗi tick 1/120 s chỉ cho hoạt ảnh (impact/puff/aj) → chỗ móc CharacterAnimator.
- Lửa trại/ngủ: `campsite.js` (Campsite v2, `drawCampScene`, `campAnimal`).
- Online: client prediction + snapshot uỷ quyền `net.latest().game` (có `cpHit`).

### Mockup (zip Two-Paws-V5)

- `Characters-V5.html`: Pure Mochi V5 — thân 1 path, tai tròn, má hồng, mắt/mũi dịch theo hướng nhìn; Gấu rộng = hitbox + 37, Hổ = hitbox + 17.
- `Atlas-V5.html`: 20 màn, mỗi màn có ảnh bg / play / end / mini + cờ điểm hẹn flag0/flag1 (SVG).
- `Checkpoints-V5.html`: đèn lồng + hai dấu chân, 4 biến thể theo World.
- Không dùng ảnh chụp mockup làm nền màn; W1-01 được vẽ lại bằng code theo số đo từ SVG của Atlas.

### Tồn kho 20 màn

| Màn | CP | Dài | Bục | Tường | Cần | Nút | Dậm | Cầu | Gai | Nước | Obstacle | Puzzle | Mini |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W1-01 | 3 | 3420 | 2 | 3 | 2 | 2 | 1 | 4 | 1 | 1 | | | |
| W1-02 | 3 | 3510 | 4 | 6 | 2 | 6 | 0 | 0 | 1 | 0 | mover spikes tgate | code | |
| W1-03 | 3 | 3510 | 7 | 4 | 2 | 2 | 0 | 0 | 0 | 0 | fragile seesaw flood tgate mover | code | |
| W1-04 | 3 | 3510 | 0 | 3 | 1 | 8 | 0 | 3 | 0 | 0 | mover tgate | | |
| W1-05 | 4 | 4360 | 6 | 3 | 1 | 4 | 1 | 2 | 2 | 1 | tgate | code | |
| W2-01 | 4 | 6060 | 14 | 9 | 5 | 4 | 0 | 2 | 0 | 0 | mover rocks counter | code scale memory | coin |
| W2-02 | 4 | 6060 | 25 | 10 | 1 | 6 | 0 | 2 | 0 | 1 | rocks | code scale memory | coin |
| W2-03 | 5 | 6060 | 16 | 7 | 2 | 10 | 0 | 0 | 0 | 0 | counter mover seesaw tgate | scale code | coin |
| W2-04 | 5 | 6060 | 12 | 6 | 1 | 10 | 1 | 1 | 0 | 0 | fragile rocks mover spikes flood tgate | code | coin |
| W2-05 | 6 | 6910 | 23 | 8 | 4 | 11 | 0 | 3 | 0 | 1 | counter mover seesaw flood tgate | code memory | coin |
| W3-01 | 5 | 6910 | 10 | 14 | 4 | 3 | 0 | 4 | 0 | 6 | fragile dial snowball | | downhill |
| W3-02 | 5 | 6910 | 14 | 10 | 2 | 8 | 0 | 0 | 0 | 0 | latch shards dial beam mover icicle | | |
| W3-03 | 5 | 6910 | 4 | 17 | 3 | 7 | 0 | 2 | 0 | 5 | fragile mover | | coin |
| W3-04 | 6 | 7760 | 5 | 11 | 4 | 5 | 0 | 1 | 0 | 0 | wind mover icicle latch dial avalanche | | snow |
| W3-05 | 7 | 8610 | 23 | 22 | 2 | 14 | 0 | 1 | 0 | 2 | dial latch beam mover avalanche shards wind | | coin |
| W4-01 | 5 | 6910 | 11 | 15 | 4 | 5 | 0 | 1 | 0 | 3 | fragile dial latch mover | | raft |
| W4-02 | 5 | 6910 | 13 | 13 | 1 | 7 | 0 | 0 | 0 | 2 | dial latch tank beam mover fragile | | lotus |
| W4-03 | 6 | 7760 | 15 | 21 | 2 | 8 | 0 | 0 | 0 | 2 | mover dial beam fragile wind tank latch | | raft |
| W4-04 | 6 | 7760 | 12 | 18 | 3 | 10 | 0 | 0 | 0 | 0 | tank dial latch beam | | flood |
| W4-05 | 7 | 8610 | 23 | 21 | 3 | 8 | 0 | 0 | 0 | 2 | fragile dial latch beam mover wind tank | | coin |

17 loại obstacle: mover, spikes, tgate, fragile, seesaw, flood, rocks, counter, dial, snowball, latch, shards, beam, icicle, wind, avalanche, tank.
15 kind bục/tường: (không kind), stump, stone, roof, snow, ice, bar, icewall, hurdle, log, bank, reed, sluice, rock, mound.
→ Rollout các màn sau cần renderer cho từng loại này; W1-01 chỉ dùng bục/tường không kind, cần gạt, nút giữ, nút dậm, cầu, gai, nước.

### Trạng thái nhân vật có sẵn (không thêm state mạng)

Đứng, chạy (vx), nhảy/rơi (vy, grounded), chở (tiger trên bear), dậm (slamAt), nhảy đôi (aj), lướt (dash), chết/hồi sinh (dead/teleport), thắng (`won`), ngủ (campsite). Mọi hoạt ảnh V5 suy ra từ các trường này.

### Rủi ro đã ghi nhận

1. Sprite V5 rộng hơn hitbox → có thể đè lên tường/bục. Đã xử lý bằng `squeeze()` (chỉ vẽ).
2. Lửa trại sau khi thắng vẫn là scene Campsite v2 — mới đổi nhân vật sang V5, chưa vẽ lại khu cắm trại theo mockup.
3. 19 màn còn lại: nhân vật V5 nhưng bối cảnh cũ — trộn phong cách khi bật `?art=v5`.
4. Menu, thẻ kết quả, avatar dùng hàm vẽ nhân vật chung nên cũng đổi sang V5 khi bật cờ.

---

## Thay đổi code

| File | Thay đổi |
|---|---|
| `public/game.js` | Refactor thuần: tách các bước trong `drawScene()` thành hàm top-level (`drawBackdrop`, `drawGround`, `drawPlat`, `drawWall`, `drawPad`, `drawSlamPad`, `drawBridge`, `drawSpikes`, `drawCheckpoint`, `charShadow`, `rideHeart`, `artFront`) và bảng màu nước `WATER_C`. Không đổi logic. |
| `public/art-v5.js` | Mới. Toàn bộ renderer V5, chỉ chạy khi `?art=v5`. |
| `public/index.html` | Thêm `<script src="art-v5.js">` sau campsite.js. |
| `server.js` | Thêm `/art-v5.js` vào danh sách file được phục vụ. |
| `docs/evidence/v5/` | Ảnh trước/sau. |

Không đụng: `engine.js`, `levels.js`, `netsync.js`, `app.js`, điều khiển, giao thức mạng, lưu tiến trình.

**Kiểm chứng refactor:** chụp hash pixel 70 khung (mọi màn, nhiều vị trí camera/checkpoint) trước và sau refactor ở chế độ cũ → khớp hết, trừ W4-02/W4-05 ở một khung vốn đã không tất định ngay trên code gốc.

## Phase 1 — Nhân vật Pure Mochi V5

Trong `art-v5.js`:

- **CharacterRenderer** `pet()`: chép trực tiếp logic vẽ của mockup (path thân, tai, sọc + đuôi cong của Hổ, bụng/mõm kem, má hồng, mắt open/blink/shut/happy/wow, mũi, miệng). Chiều rộng vẽ = hitbox + 37 (Gấu) / + 17 (Hổ), chân luôn ở đáy hitbox.
- **CharacterAnimator** (móc vào `updateMotion`, chỉ đọc state):
  - đứng: nhìn thẳng, thở, chớp mắt;
  - chạy: mắt + mũi nhìn theo hướng đi, thân không xoay, về giữa khi dừng; nhún nhẹ;
  - nhảy: kéo dài; rơi lâu: mắt tròn "wow" + miệng chữ o;
  - tiếp đất: nén + bật đàn hồi; Gấu bị nén khi Hổ đáp lên lưng;
  - chở: Gấu hơi nén, giọt mồ hôi khi di chuyển;
  - Gấu dậm: kéo dài + vạch tốc độ + vòng sóng + bụi;
  - Hổ nhảy đôi: vòng phồng + tia sáng; Hổ lướt: giãn ngang + bóng mờ + vệt;
  - hồi sinh: hiện ra bật nhẹ + tia sáng; chết: bụi;
  - thắng: mắt cười, nhìn thẳng; ngủ (khu cắm trại): mắt nhắm, quay mặt về nhau theo vị trí, zzz.
- **squeeze()**: nếu phần sprite thò ra ngoài hitbox chạm bục/tường/cầu/hộp thì nén phía đó lại — chỉ vẽ, không đổi hitbox.
- **ParticleSystem**: pool 200 object tái sử dụng; mật độ ×0.45 ở GFX low; xoá khi đổi màn.
- Tôn trọng "giảm chuyển động" của game (tắt đom đóm/lá rơi).

## Phase 2 — W1-01 "Tin nhau nào!" (vertical slice)

Phase 2 chỉ làm W1-01; Phase 3 mở rộng ra cả World 1 (xem dưới).

- **Thứ tự lớp:** trời (gradient + nắng) → xa (parallax .1) → giữa (.22) → cây khung (.45) → bụi (.6) → đom đóm/lá rơi (sau gameplay) → nền đất/bục/tường → vật tương tác → nhân vật → hiệu ứng → vignette → HUD.
- **Số đo** lấy từ SVG Atlas W1-01 (1000×500, mặt đất 351) quy đổi sang toạ độ game.
- **Nền đất:** tile 240×84 cache sẵn; vực có sương + chữ "VỰC SÂU"; mép cỏ rõ để đọc được chỗ đứng.
- **Tường:** cổng gỗ khi đóng (mở thì không vẽ, như bản cũ); trần treo có rễ + rêu; vách đất có cỏ.
- **Vật tương tác** (chỉ hiện state thật của engine): cần gạt (cam → xanh), nút giữ (nổi → lún + sáng), nút dậm (tấm nứt + mũi tên), cầu gỗ (bật / nhấp nháy / mờ nét đứt giữ đúng quy ước alpha cũ), gai (đế đỏ), nước (bảng màu rừng). Nhãn tiếng Việt: CẦN GẠT / ĐÃ MỞ, NÚT GIỮ / ĐANG GIỮ, GẤU DẬM XUỐNG / ĐÃ BẬT.
- **Điểm hẹn:** đèn lồng gỗ + hai dấu chân. Dấu chân sáng khi nhân vật đó đứng trong vùng; đèn sáng + "✓ ĐÃ LƯU" + toast "Đã lưu điểm hẹn k/n" + tia sáng **chỉ khi game xác nhận** (`cpHit` — Online lấy từ snapshot server, không lấy từ prediction). Đèn tự quay sang phía không có nút/cần để không che nhãn. Điều kiện kích hoạt không đổi.
- **Đích:** lều + cột đèn (sáng khi sẵn sàng/thắng) + lửa trại cũ; nhãn "Điểm hẹn k/n" / "Đang chờ bạn… 1/2" / "Lửa trại n/2".
- **Cache:** lớp nền vẽ sẵn vào canvas phụ (xoá khi đổi màn), gradient cache theo context, Path2D cache; glow dùng một gradient cố định + scale (không tạo gradient mỗi khung).

## Phase 3 — W1-02 … W1-05 (hết World 1)

Atlas-V5 vẽ 5 màn World 1 cùng một bố cục rừng, chỉ khác 5 màu (trường `colors` của từng màn: trời trên, trời dưới, tán lá, nước, nước sâu). Bối cảnh W1-01 thành hàm `forest(id, colors)`; W1-01 giữ nguyên màu cũ.

| Màn | Không khí | Màu (trời trên / dưới / lá / nước / nước sâu) |
|---|---|---|
| W1-02 | chiều xanh lá | a3d981 / ffefad / 255846 / 63c5ad / 1d655a |
| W1-03 | hoàng hôn cam | ffbe72 / ffe8ba / 814543 / f28667 / 583c55 |
| W1-04 | sương sớm xanh lam, không có mặt trời (như mockup) | 70b6cb / f0fcda / 215673 / 57afa7 / 153f5e |
| W1-05 | chạng vạng tím | ad85b6 / ffd49d / 483958 / c58584 / 3e3960 |

Vật cản mới của World 1 (thay bản vẽ cũ trong bảng `OBD`, chỉ ở màn có bối cảnh V5; màn khác và các skin World 3/4 vẫn dùng bản cũ):

- **Bệ di chuyển** (`mover`, ngang và thang dọc): ván gỗ có dây buộc vàng để khác bục đứng yên; dây dẫn nét đứt + cọc hai đầu, hoặc hai cột gỗ cho thang. Nhấp nháy cảnh báo, mũi tên hướng, thanh "sắp chạy", nhãn TỰ ĐỘNG ⟷ / ◀ QUAY VỀ / ! / KẸT giữ đúng điều kiện bản cũ.
- **Chông thụt** (`spikes`): cùng hình răng cưa và chiều cao theo `k`; rãnh đỏ khi nguy hiểm, cam khi sắp bật, xám khi thụt; nhãn AN TOÀN / ! CHÔNG SẮP BẬT.
- **Cổng hẹn giờ** (`tgate`): khung + cánh gỗ đai sắt, khoá dấu chân khi đóng; cánh kéo gọn lên đỉnh khi mở như bản cũ; đồng hồ ⏱ trên nền sáng.
- **Sàn gỗ mục** (`fragile`): gỗ sáng hơn bục thường; vết nứt tăng theo `k`, rung khi sắp gãy, hai mảnh rơi + bụi khi gãy, khung nét đứt + thanh mọc lại.
- **Bập bênh** (`seesaw`): ván gỗ + trụ gỗ + bản lề; nhãn GẤU DẬM ⬇ / ⬇ DẬM.
- **Nước dâng** (`flood`): màu nước theo bảng màu của màn, sóng bọt; vạch MỨC NƯỚC TỐI ĐA, thước đo, NƯỚC SẮP DÂNG / ĐANG RÚT / rút sau n s.
- **Mật mã gốc cây** (`code`): cùng bố cục bản cũ; thẻ kem viền gỗ, mọi nhãn có nền sáng (bản cũ chữ trơn khó đọc trên nền rừng tối). Bục `stump` vẽ thành mặt cắt gốc cây vừa khít hộp va chạm.
- Hộp gỗ và cổng thường (`walls` có `on`) dùng hình đã có.

Sửa thêm: thông báo "Đã lưu điểm hẹn k/n" bị cắt khi điểm hẹn sát mép màn hình → đẩy vào trong khung nhìn. Đuôi Hổ luôn ở phía sau hướng chạy.

## Phase 4 — World 2 · hang pha lê (W2-01 … W2-05)

Atlas-V5 vẽ World 2 là hang: trần nhũ đá có pha lê treo, cột đá có đèn cam, măng đá mờ phía xa, đom đóm, nền đá tím viền cát với nhũ đá nhỏ dưới mép. Vị trí nhũ / măng / pha lê / đom đóm khác nhau từng màn — lấy nguyên từ SVG của mockup (`CAVE_GEO`). Hàm `cave(id, colors)`; mã bối cảnh rừng tách theo `E.kind`.

| Màn | Màu (trời trên / dưới / đá / nước / nước sâu) | Pha lê |
|---|---|---|
| W2-01 | 183144 / 479b94 / 112039 / 2f8d99 / 102442 | 69ebde ngọc |
| W2-02 | 2e2150 / 946cab / 231937 / 6453a1 / 272346 | d496ff tím |
| W2-03 | 452a3a / c77c56 / 342036 / 956047 / 372538 | ffb864 cam |
| W2-04 | 172541 / 56627a / 121b34 / 465e77 / 11243c | acc8ef lam |
| W2-05 | 442d59 / f7ac62 / 2c193d / dd8974 / 36203d | ffe685 vàng |

- **Nền, vách, trần thấp**: chất liệu đá tím thay cho đất (cùng hình, cùng hộp va chạm). Dốc (`terrain`) tô màu đá + viền cát.
- **Bục**: `stone` = phiến đá xám tím; `roof` (mái che đá rơi) = ván gỗ có gờ. Bục khác như World 1.
- **Đá rơi** (`rocks`): gờ đá trên cao có mấu ở từng làn; bóng báo trước đậm dần, bụi rơi + "!" khi sắp rơi; đá tím có vệt rơi cam; vỡ vụn khi chạm đất. Cùng `rockLanes / rockY / rockStop` của engine.
- **Đối trọng** (`counter`): xà gỗ, ròng rọc, dây thừng, hai ván gỗ; nhãn ⚖ tải hai bên và 🔒 CHỐT có nền sáng.
- **Câu đố**: `scale` (cân gỗ, đĩa đồng, nhãn số trên nền sáng), `memory` (bảng XEM + thanh thời gian, thẻ kem viền gỗ), `code` như World 1.
- **Điểm hẹn**: đèn pha lê (mockup `mark(0)`, world 1); sáng theo màu pha lê của màn.
- **Lửa trại**: mái che gỗ hai đèn treo (mockup W2 end); ngọn lửa vẫn là bản cũ theo state thật.
- Giữ bản cũ: vật phẩm pha lê, hộp, cửa chuyển khu, vết nứt, biển mini game.

Đã bỏ: vệt cảnh báo đỏ dọc đường rơi của đá (nhìn giống dây treo).

## Phase 5 — World 3 · núi tuyết (W3-01 … W3-05)

Atlas-V5 vẽ W3-01/03/04/05 là núi tuyết: sườn núi mờ có mũ tuyết, rừng thông phủ tuyết (mỗi cây 3 tầng), mặt trời nhạt, đom đóm; W3-02 là hang băng (bố cục hang World 2, pha lê tím). Vị trí núi / cây / nhũ đá lấy từ SVG mockup từng màn (`SNOW_GEO`, `CAVE_GEO['W3-02']`). Hàm `snowy(id, colors)`.

| Màn | Màu (trời trên / dưới / núi-cây / nước / nước sâu) | Ghi chú |
|---|---|---|
| W3-01 | 79c6ef / f5fafa / 376582 / 76c1da / 2a6291 | trời xanh |
| W3-02 | 233877 / 70e5ee / 202e62 / 459dc3 / 193967 | hang băng, pha lê d496ff |
| W3-03 | a99edf / ffe1da / 45558b / b4e1ed / 5b70ba | hồ băng, chiều tím |
| W3-04 | 526683 / caddeb / 233552 / 9ebacf / 31496a | đỉnh gió, trời xám |
| W3-05 | 242954 / dd93ad / 262449 / 857fbb / 262c56 | hoàng hôn |

- **Nền đất**: tuyết theo mockup (thân 4e89ac, dải băng b6e4f5, mép trắng, nhũ băng a2dbef đều dưới mép). Vách đá phủ tuyết; phiến đá `stone` xanh xám mặt tuyết.
- **Điểm hẹn**: đèn lồng gỗ có mũ tuyết + nhũ băng trên xà, tuyết trên nóc đèn (mockup `mark(0)`, world 2).
- **Lửa trại**: lều vàng / xanh băng (mockup W3 end).
- **Nhãn cũ dưới mép đất** (BƯỚC LÊN ĐỂ XOAY, VỰC SÂU…): chữ sáng trên dải tuyết sáng khó đọc → khi nền là tuyết V5, chữ sáng nằm dưới mép đất có thêm viền tối (bọc hàm `text`, chỉ ở World 3 V5).
- Giữ bản cũ (vốn đã vẽ theo chủ đề tuyết): băng `ice` / tuyết `snow` / `icewall` / `bar` / `hurdle`, dốc tuyết + băng trơn, hồ băng, tuyết rơi, và các vật cản riêng World 3: `dial`, `snowball`, `latch`, `shards`, `beam`, `icicle`, `wind`, `avalanche`, `fragile` skin băng/ô, `mover` skin tảng băng. Bệ di chuyển thường (không skin) dùng ván gỗ V5.
- Bỏ: nền riêng cũ theo `L.bg` (hồ phẳng, mây bão, cực quang hoàng hôn) — thay bằng bảng màu từng màn của mockup. Tuyết rơi dày ở W3-04 (bão) vẫn giữ.

## Phase 6 — World 4 · đầm lầy (W4-01 … W4-05)

Mockup Atlas-V5 vẽ World 4 bằng **đúng bố cục rừng của World 1** (cây khung + rễ đước, dây leo, tán lá hai lớp, bụi cây, đom đóm), chỉ khác màu từng màn. Dùng lại `forest(id, colors)`.

| Màn | Màu (trời trên / dưới / lá / nước / nước sâu) | Ghi chú |
|---|---|---|
| W4-01 | 92d9be / fff2bc / 245c50 / 50bca5 / 124855 | lối mòn sáng |
| W4-02 | 819fac / ffd396 / 254656 / 68bfc2 / 194059 | rừng chiều |
| W4-03 | ff9a91 / ffe1a9 / 653e61 / 8e8aca / 343963 | sông hồng tím |
| W4-04 | 465876 / 9dc6ce / 203c50 / 5893a3 / 142842 | mưa: không mặt trời, mặt nước dâng sau cảnh (mockup y 303), mưa chéo |
| W4-05 | 302859 / b07999 / 262344 / 605dac / 171b42 | đập cổ, đêm tím |

- **Điểm hẹn**: đèn hoa sen ba cánh + lá (mockup `mark(0)`, world 3); cột gỗ không dây leo.
- **Lửa trại**: mái che lá xanh hai đèn treo (mockup W4 end).
- Phiến đá `stone` xám rêu.
- Giữ bản cũ: khúc gỗ `log`, đá `rock`, bờ `bank`, lau `reed`, gốc `stump`, cửa cống `sluice`, gò `mound`, dòng chảy `flow`, bùn, hồ, bè, bồn nước `tank`, van, chốt, gió dòng chảy, ô dò, vật phẩm hoa sen, mini game.
- Bỏ: nền riêng cũ theo `L.bg` (đầm sen, rừng ngập, sông, đập cổ) — thay bằng bảng màu mockup. Mưa W4-04 vẽ lại trong nền V5.

## Phase 7 — Menu & UI (trang chủ, hộp thoại)

Theo trang "Menu & UI" của mockup (index.html trong zip). Bản xem trước được chủ dự án duyệt ngày 2026-12-20.

- **Trang chủ**: cảnh V5 phủ toàn màn hình, Gấu cõng Hổ bên trái cạnh lửa trại + lều / mái che, logo "Two Paws." chữ kem viền xanh góc trái trên, hộp menu kem bên phải (tiêu đề "Cùng nhau về nhà"; Chơi Online xanh đậm, hai nút chơi vàng).
- **Nền theo tiến độ**: màn xa nhất đang mở của World xa nhất đã mở (đã qua hết World → màn cuối). Chỉ đọc `progress`, không ghi. Ví dụ đang ở W2-03 → hang hoàng hôn; máy đã qua hết 4 World → W4-05.
- Dòng phụ dưới nút: chỉ mô tả ngắn ("Tự điều khiển Gấu và Hổ", "Hai người · Một màn hình"); dòng tiến độ từng World bỏ ở V5 (vẫn xem ở hộp chọn màn) — theo góp ý "hơi nhiều thông tin". Bản thường giữ nguyên.
- Mobile ngang (cao ≤ 460 px): hộp menu gọn, ẩn dòng phụ. Màn dọc: logo giữa trên, cảnh ở nửa trên, hộp menu dưới, ba nút phụ một hàng.
- **Sảnh Online và Hướng dẫn** (Phase 7b): nền là ảnh tĩnh của chính cảnh trang chủ (cùng nền theo tiến độ, Gấu cõng Hổ, lửa trại), vẽ một lần mỗi lần mở trang (~15 ms lúc bấm, không vẽ lại mỗi khung hình). Từ RC v0.6.0 (PR 4): lửa trại + đom đóm là lớp canvas động nhỏ trên ảnh nền (~30 hình / giây, chỉ khi đang ở trang đó và không giảm chuyển động). Màn rộng (≥ 900 px, ngang): thẻ sảnh đặt bên phải như mockup "Phòng chờ". Màn dọc: cảnh ở nửa trên, thẻ sảnh ở nửa dưới. Chữ "ONLINE CO-OP" / "HƯỚNG DẪN" trắng có bóng.
- **HUD trong màn** (Phase 7c, theo thanh `.bar` của mockup; duyệt 2026-12-20): nút Menu / Chơi lại kem không viền có bóng dưới, ô tên World + màn bo tròn ở giữa, nút Gợi ý vàng; ô gợi ý khi mở cũng bo tròn. Trang "Cùng nghỉ một chút nào!" sau khi thắng và chi tiết màn: nút cùng kiểu ("Đi tiếp" xanh đậm). Thanh HUD vẫn nằm ngoài khung chơi (không che màn); chỉ CSS. Nút cảm ứng giữ nguyên (so màu nút hai bản trùng nhau); HUD thấp hơn 1 px (bỏ viền dưới) nên khung chơi cao thêm 1 px.
- **Hộp thoại** (tạm dừng, kết quả, xác nhận, cài đặt, chọn màn) và thẻ sảnh Online / hướng dẫn: nền kem, nút chính xanh đậm `#24614e`, nút phụ vàng `#ffda86`.
- Không đổi: id / thứ tự nút / logic app.js (trừ dòng phụ ở trên), HUD trong màn, nút cảm ứng.
- File: `public/art-v5.css` (mới, chỉ nạp khi `?art=v5`), `public/art-v5.js` (cảnh trang chủ, ẩn ô HUD trống ở menu), `public/app.js` (một dòng: bỏ tiến độ ở dòng phụ khi V5), `server.js` (thêm `art-v5.css` vào danh sách file tĩnh, như `art-v5.js` ở Phase 0).

## Phase 8 — Vật cản World 3–4 (duyệt 2026-12-20)

Chỉ `public/art-v5.js`, sau cờ `?art=v5`. Mọi hình vẽ khít đúng hộp va chạm cũ; nhãn chữ, cảnh báo (chìm, quá tải, sắp vỡ) và thanh chờ giữ như bản cũ.
- Bục: `log` thành tấm ván cam có chấm đinh (mockup W4-01/02); `rock` đá có rêu; `snow` tuyết trắng có mép tuyết; `ice` khối băng mới (thân xanh nhạt, mặt trắng, vệt sáng).
- Vách: `bank` / `mound` cùng kiểu vách đất V5 (đỉnh cỏ); `stump` cọc gỗ có vân; `stone` tường đá xếp; `log` tấm ván; `hurdle` rào đỏ–trắng.
- Cổng có điều kiện (đóng = vẽ, mở = không vẽ như cũ): `reed` thân tre xanh có đốt, `sluice` tường đá có thanh ngang, `bar` sọc đỏ–trắng, `ice` / `icewall` khối băng mới.
- Vật cản: bè gỗ (`mover` kind `raft`) thành tấm ván có dây buộc; bè băng (`floe`), sàn băng mỏng (`fragile` skin `ice` / `tile`) và nhũ băng cắm dùng khối băng mới (thay `iceBlock` khi có cảnh V5); bè nổi trong bể nước (`tank.float`) thành tấm ván.
- **Phase 8b** (duyệt 2026-12-20), chỉ lớp sau, lớp trước (tia, "✓ ĐÃ MỞ") như cũ:
  - Tia sáng World 3 (`beam`): đèn nguồn thành lồng đèn cam viền xanh đậm; gương thành thanh băng trắng viền xanh đậm (không còn đĩa); đầu nhận pha lê có viền: xanh nhạt khi tắt, vàng + nhấp nháy khi có tia (khác màu pha lê trang trí tím).
  - Dòng nước World 4 (`beam` skin `flow`): ống xả đá vành gỗ; ngã rẽ là van gỗ; đầu nhận là bánh xe nước gỗ trục cam (mockup W4-02), quay khi có nước.
  - Bánh xoay (`dial`): World 4 van đỏ trên cọc + bệ gỗ; World 3 đĩa kem viền xanh đậm (xanh lá khi đúng nấc).
  - Sàn mục World 4 (`fragile` có skin): tấm ván bạc màu (thay `plank` của bản cũ trong lúc vẽ), khác tấm ván cam chắc chắn.
  - Cờ gió World 3 (`wind` skin `flag`): cột gỗ, cờ đỏ có sọc trắng; bay / rủ như cũ.
  - Nhãn ỐNG XẢ, BÁNH XE, tên nấc, GIÓ GIẬT / LẶNG GIÓ đặt trên nền kem (sửa nhãn xám khó đọc trên nền tối World 4).
- Giữ hình cũ vì đã hợp nền: nhũ băng treo, quả cầu tuyết, tuyết lở (tuyết trắng / băng), dòng nước xiết World 4 (dải nước trong mờ).

## Phase 9 — Mini game (duyệt 2026-12-20)

Chỉ `public/art-v5.js`: thay `drawMiniOne` khi có cảnh V5 (bản cũ giữ nguyên khi không có `?art=v5`). Cùng vị trí, cùng dữ liệu (`mn`, `ledger.minis`), cùng câu chữ; bảng mini game trên màn hình (`drawMiniHud`) giữ nguyên.
- Biển vào: cột gỗ, thẻ kem viền gỗ, ô vào vàng.
- Chữ trong đấu trường (tên đấu trường, nhập bên trái / phải, CỜ, XUẤT PHÁT, tiến độ đua, THOÁT, GHẾ CHỜ, TĂNG TỐC / TUYẾT DÀY / NƯỚC XIẾT / NƯỚC ĐỌNG) đặt trên nhãn nền kem — trước đây chữ cam / nâu khó đọc trên nền tối.
- Đấu trí ghi nhớ: chuỗi ký hiệu trên thẻ xanh đậm (mockup W2-02); ký hiệu trên bục cũng trên thẻ xanh đậm; bục đang chọn có vạch vàng.
- Đua (dốc băng, bè): cờ cam cột kem (mockup W4-01), vạch xuất phát trắng – xanh đậm, mũi tên tăng tốc dạng ">" màu kem.
- Né (đá / tuyết lở / lũ): đá màu cảnh có viền, cầu tuyết viền xanh đậm, sóng có mặt nước sáng; dấu "!" thành nhãn vàng; ghế chờ là băng ghế gỗ.
- Sàn băng: ô băng xanh nhạt mép trắng, sắp vỡ nhấp nháy đỏ cam + nhãn "!".

## Phase 10 — Vật phẩm, rương, hộp, vết nứt, biển cửa khu (duyệt 2026-12-20)

Áp dụng mọi World có cảnh V5 (hộp, rương, biển cửa khu có ở World 1–4). Cùng vị trí, kích thước, trạng thái như bản cũ.
- `public/game.js`: tách ba đoạn vẽ trong `draw()` thành hàm có tên `drawCracks(T)`, `drawBoxes()`, `drawPassSigns()` (gọi đúng chỗ cũ). Kiểm bằng script: 6 dòng bị bỏ khỏi `draw()` đều nằm nguyên văn trong thân hàm mới; phần thêm chỉ là khai báo hàm + lời gọi. Bản cũ vẽ y hệt.
- `public/art-v5.js`: pha lê nhặt viền xanh đậm + vòng sáng; mảnh ghép thẻ vàng viền nâu có "?"; rương gỗ cam nắp nâu, đai + khoá vàng, nhãn GẤU + HỔ trên nền kem; hộp đẩy ván cam khung nâu đậm nẹp chéo; thùng World 4 đai ngang khoá cam; vết nứt World 2 phiến đá màu cảnh có đường nứt sáng; nắp băng nứt World 3 khối băng mới + nhãn GẤU DẬM trên nền kem; biển cửa khu cọc gỗ + bảng kem viền gỗ (đã qua: xanh nhạt "✓ QUA KHU").
- Hộp pha lê World 3 giữ khối băng mới đã có. Hoa sen, bông tuyết, xu giữ hình cũ.

## Phase 11 — Sửa 5 lỗi đồ họa nhỏ (duyệt 2026-12-20)

Chỉ `public/art-v5.js` và `public/art-v5.css`; chỉ khi có `?art=v5`.
- Nhãn trên nền kem: VÁCH BĂNG, CHẮN, CỔNG, CỬA CỐNG (cổng / vách) và BĂNG TRƠN (dốc băng, đè đúng chỗ nhãn cũ).
- W2-01: pha lê trang trí đổi từ xanh ngọc sang tím để tách khỏi pha lê nhặt (pha lê nhặt giữ màu). Màu này cũng dùng cho đèn pha lê và giọt nước của màn.
- Hang World 2: cột đèn nền tách khỏi ảnh nền dựng sẵn, vẽ mỗi khung (cùng thị sai 0,45 và cùng phép đổi đơn vị mockup) và mờ dần rồi ẩn khi nằm sau cân / đối trọng / bập bênh. Vị trí các chỗ khác không đổi.
- Trang chủ: mái che World 2 / 4 (và lều World 1 / 3) dời sang trái, không còn bị hộp menu che. Khu cắm trại trong màn giữ nguyên vị trí.
- Sảnh Online ở mobile ngang (rộng 600–899 px, cao ≤ 460 px): thẻ sảnh dời sang phải, rộng tối đa 62 % màn, chừa chỗ cho Gấu / Hổ.

## Phase 12 — Đồ còn hình cũ World 3–4 + nhãn mờ (duyệt 2026-12-20)

Chỉ `public/art-v5.js`; chỉ khi có `?art=v5`. Cùng trạng thái, vị trí, kích thước như bản cũ.
- Nhũ băng: viền xanh đậm, nửa phải bóng, vệt sáng; gờ băng trên trần; bóng chỗ rơi nhấp nháy khi rung; cắm thành cột = khối băng V5; mọc lại cùng kiểu; nhãn BẬC trên nền kem. Lúc vỡ giữ mảnh băng bản cũ.
- Cầu tuyết: viền xanh đậm, bóng nửa dưới, đốm xoay theo quãng lăn; nhãn "🐻 ĐẨY" trên nền kem.
- Nước xiết World 4: dải nước đậm hơn, vệt sóng trắng có bóng, mũi tên kem viền đậm; nhãn NƯỚC XIẾT / NƯỚC ÊM trên nền kem; thanh nhịp như cũ.
- Đồ nhặt: bông tuyết (đĩa kem viền xanh đậm), hoa sen (cánh hồng viền mận, lá viền đậm), xu (viền nâu, mặt vàng).
- Nhãn trên nền kem: BƯỚC LÊN ĐỂ XOAY, BÙN LẦY, HỒ BĂNG LẠNH / NƯỚC ĐẦM SÂU (chữ gốc được ẩn để không lộ dưới nền). Hồ băng: phần nước giữ nguyên.

## Phase 13 — Bỏ nhãn chữ từ World 1, dấu màu nối cơ cấu (duyệt 2026-12-20)

Quyết định của chủ dự án: nhãn chữ trong màn (tên vật, cách làm) làm câu đố quá dễ. Chỉ `public/art-v5.js`; chỉ khi có `?art=v5`; Tutorial / Lab giữ nguyên chữ.
- Trong lớp thế giới của màn có `world ≥ 1`, mọi chữ viết hoa (nhãn) bị bỏ: tên cần gạt / nút (CỔNG ĐẦM, GỌI BÈ…), cách làm (GẤU DẬM XUỐNG, 🐻 ĐẨY…), tên địa hình (BĂNG TRƠN, BÙN LẦY, NƯỚC XIẾT…), ĐIỂM HẸN, chữ trên biển cửa khu. Còn biểu tượng thì giữ biểu tượng (🐻, ✓, →).
- Giữ: chuỗi có số / dấu ! ? ⚠ … (đếm, cân, điểm hẹn x/y, cảnh báo), thông báo câu thường, bảng mã + ô nhập mã (`drawSigns`, `drawPuzzles`: nội dung câu đố), mini game (`drawMini`), nấc đang chọn của bánh xoay / van (trạng thái để đối chiếu bảng mã).
- Dấu màu: đọc biểu thức tín hiệu của màn (`on`, `show`, `toA`, `toB`, `trig`, `stop`, `lock`…) cho cần gạt `l`, nút giữ `p`, công tắc dậm `s`; cơ cấu và thứ chúng điều khiển (cổng, cầu, bè, nhũ băng, bồn…) cùng nhóm có chung một chấm màu viền xanh đậm. Màu xếp theo vị trí trong màn (6 màu, lặp lại). Chấm trên bè đi theo bè. Không đổi dữ liệu màn.

## Phase 14 — Tutorial T01–T08 (2026-12-23)

Trước đó Tutorial có nhân vật V5 nhưng nền, đất, vật thể vẫn kiểu cũ. Chỉ đổi phần vẽ; luật chơi, hình học màn và nhãn chữ của Tutorial giữ nguyên.

- Cảnh: rừng World 1 lúc sáng sớm; trời, lá và mặt trời đổi dần qua 8 màn để nối liền sang W1-01.
- Bản V5 cho bốn vật chỉ Tutorial dùng: vực + cầu (T05), lối nhỏ (T04), nút hộp / nút đôi (T03, T05), cổng (T01, T03; trượt khi mở như các World). `game.js` tách bốn vật này thành `drawPit` / `drawTunnel` / `drawPlate` / `drawGate`, nét vẽ cũ không đổi.
- Cổng V5 vẽ từ mép trên khung, khớp hộp va chạm (bản cũ vẽ từ y = 80 dù va chạm từ y = 0).
- T03, T08: cột đèn điểm hẹn lật bên để không che cổng / nhãn cần gạt; bỏ cọc đèn lửa trại đứng sát cột đó.
- Đã xem (desktop): cả 8 màn; T01, T04, T05, T08 khi cần gạt đã bật; T03 đẩy hộp bằng phím thật tới lúc cổng trượt; T01 lưu điểm hẹn. Di động giả lập 375×812: T01. `?art=legacy`: T03–T05 vẫn hình cũ. Không lỗi console. `draw()` desktop median 0,9 / p95 1,5 ms.
- Ảnh: `before-p14-*`, `preview-p14-*` (trước khi sửa cột đèn T03 / T08), `after-p14-*`.
- `npm test` (2026-12-23, Windows 11): node 1609 / 1609, integration 38 / 38 Pass.
- Not Tested: máy thật, Online hai máy, chơi trọn cả 8 màn bằng phím thật.

## Khu cắm trại V5 (sau khi thắng, World 1–4)

Mockup không có trang riêng cho khu cắm trại; dùng cảnh "end" (khung cuối) của từng màn trong Atlas-V5.

- **Nền**: chính nền V5 của màn vừa thắng (rừng / hang / tuyết / đầm, đúng màu màn đó) + dải đất V5. Trang xem trước `?camp` (không có màn) lấy màn đầu của World.
- **Lều / mái che** bên phải giống lửa trại trong màn: lều cam (World 1), lều tuyết (World 3), mái che gỗ (World 2), mái lá xanh (World 4). Code dùng chung hàm `shelter()` với lửa trại trong màn.
- **Thanh đèn treo** bên trái (mockup): số bóng = thứ tự màn trong World (màn 3 → 3 bóng), cuối World đủ 5 bóng; sáng / dịu theo nhịp như bản cũ, tắt "Đèn" thì bóng xám, không quầng sáng.
- Giữ từ `campsite.js`: bố cục chỗ ngồi, zoom, tư thế (ngủ, chăn, lắc nước…), ngọn lửa, hiệu ứng (lá, tuyết, đom đóm, giọt nước), giỏ vật phẩm thật, tim bay ở cảnh cuối World, dây cờ, cốc, rương.
- Bỏ ở V5: cây/đồi/vòm hang/cầu gỗ/võng/mái lá kiểu cũ và dây đèn cũ (thay bằng thanh đèn mockup).
- World 5–8 (chưa có màn) và khu cắm trại sau Tutorial: không đổi.

---

## Hiệu năng (đo thật, desktop, Chrome trong app)

| Đo | Legacy | V5 |
|---|---|---|
| CPU `draw()` W1-01, canvas 1218×596 | median 0.2 ms, p95 0.3–0.4 | median 0.5–0.6 ms, p95 0.7–1.0 |
| Chơi thật V5 (rAF) | — | 60.7 FPS, khung median 16.70 ms, p95 16.80; `draw()` median 0.8 ms, p95 1.4 |

| CPU `draw()` World 1, từng khu của 5 màn, canvas 1008×494 | median 0.1–0.3 ms, p95 0.3–0.5 | median 0.4–0.8 ms, p95 0.5–1.3 |
| CPU vẽ cảnh trang chủ (`drawHero`) | median 0.1 ms, p95 0.2 (canvas 640×400) | median 0.2 ms, p95 0.5 (canvas 1440×705) |
| Mở sảnh / hướng dẫn V5 (`showView`, vẽ + mã hoá ảnh nền JPEG 1440×705, 10 lần) | — | median 15.1 ms, lâu nhất 19.3 (một lần lúc bấm) |
| Trang chủ V5 (rAF, 240 khung, 2 lần) | — | 60.0–60.2 FPS, khung median 16.7 ms, lâu nhất 19.3 |
| CPU `drawCampScene()` World 1–4, cuối màn + cuối World | median 0.1 ms, p95 0.1–0.2 | median 0.3–0.4 ms, p95 0.5–0.9 |
| Khu cắm trại thật W3-05 cuối World, mobile ngang 740×360 (rAF, 240 khung) | — | 60.0 FPS, khung median 16.7 ms, p95 17.2, lâu nhất 17.6 |
| Phase 13: CPU `draw()` W2-01, W4-01, W3-04 (300 lần × 2) | — | median 0.7–0.9 ms, p95 1.1–1.5 |
| Phase 12: CPU `draw()` W3-04, W3-01, W4-03, W4-01 (300 lần) | — | median 0.7–0.9 ms, p95 1.0–1.3 (lần đo đầu W3 p95 2.2–2.3, đo lại 2 lần không lặp lại) |
| Phase 11: CPU `draw()` W2-03 (sau đối trọng), W2-01, W3-01 (300 lần) | — | median 0.7–0.8 ms, p95 1.1–1.3 |
| Phase 10: CPU `draw()` W2-01 (2 chỗ), W3-03, W4-01, 300 lần × 2 | median 0.3–0.4 ms, p95 0.5–0.8 | median 0.6–0.8 ms, p95 0.9–1.4 (lần đo đầu p95 tới 2.7, đo lại không lặp lại) |
| Phase 9: CPU `draw()` trong đấu trường W2-02 (nhớ) / W3-01 (đua) (120 lần) | median 0.4 ms, p95 0.5–0.6 | median 0.5–0.6 ms, p95 0.9–1.0 (một lần W4-02 p95 2.1) |
| Phase 8b: CPU `draw()` W3-02 tia, W4-02 dòng nước, W4-01 van, W3-04 cờ gió (120 lần) | median 0.4–0.5 ms, p95 0.6–1.6 | median 0.6–0.8 ms, p95 1.0–1.4 |
| Phase 8: CPU `draw()` W4-01 bè gỗ, W4-04 khu 2, W3-01 khu 4, W4-02 khu 2 (120 lần) | median 0.3–0.4 ms, p95 0.5–0.8 (W4-01/04, W3-01) | median 0.8 ms, p95 1.2–1.5 |
| CPU `draw()` World 4, khu 1/4/7 của 5 màn, canvas 1008×494 | median 0.3–0.5 ms, p95 0.5–0.7 (W4-01/03/05) | median 0.5–0.8 ms, p95 0.8–1.6 (một lần 2.4 ms lúc dựng cache ở W4-05) |
| Chơi thật V5 W4-04 có mưa (rAF, 240 khung) | 60.0 FPS (bản cũ cùng chỗ) | 60.0 FPS, khung median 16.6 ms, p95 17.5, lâu nhất 18.1; `draw()` median 1.1 ms, p95 1.6 |
| CPU `draw()` World 3, khu 1/4/7 của 5 màn, canvas 1008×494 | median 0.3–0.4 ms, p95 0.5–1.1 (W3-01/02/04) | median 0.5–0.8 ms, p95 0.8–1.3 |
| Chơi thật V5 W3-01 khu 7 (rAF, 240 khung) | — | 60.0 FPS, khung median 16.6 ms, p95 17.4, lâu nhất 19.1; `draw()` median 0.9 ms, p95 1.3 |
| CPU `draw()` World 2, khu 1/3/5 của 5 màn, canvas 1008×494 | median 0.3–0.5 ms, p95 0.5–0.7 (W2-01/03/05) | median 0.5–0.8 ms, p95 0.8–1.4 (một lần 2.2 ms lúc dựng cache lần đầu) |

- Chỉ là thời gian CPU phía JS, không gồm raster GPU.
- Khi khung trình duyệt bị ẩn, trình duyệt giới hạn rAF ~30 FPS cho cả hai bản — các số FPS ở trên đo lúc khung đang hiện.
- Đo bằng vòng lặp gọi `draw()` liên tục có đột biến định kỳ 8–10 ms (đôi khi ~300 ms) ở **cả bản cũ lẫn V5** (trình duyệt xả lệnh vẽ dồn lại); khi chơi thật bằng rAF không thấy (khung lâu nhất 19 ms). Số median/p95 ở trên không bị ảnh hưởng.
- Canvas cache ở GFX high: 1200×525, 1218×533, 787×597, 1218×597, 305×107, 960×470.
- **Chưa đo trên máy mobile thật.** Không kết luận đạt mục tiêu mobile.
- Xem số trực tiếp: `?art=v5&debug=1` (thanh dưới) hoặc `__artV5.stats()` trong console.

## Ảnh (docs/evidence/v5)

- Trước: `before-w1-01-zoneA.jpg`, `before-w1-01-zoneC.jpg`, `before-w1-01-zoneD.jpg`
- Sau: `after-menu.jpg`, `after-w1-01-zoneA.jpg`, `after-w1-01-zoneB-bridge.jpg`, `after-w1-01-zoneC-water-carry.jpg`, `after-w1-01-zoneD-campfire.jpg`, `after-w1-01-victory.jpg`, `after-camp-sleep.png`, `after-w1-01-carry.jpg` (chụp trước khi sửa vệt nối nền đất — vệt đó đã hết)
- QA: `qa-wall-clip-before-squeeze.png`, `qa-wall-clip-after-squeeze.png`
- Mobile (giả lập): `after-mobile-landscape.jpg` (740×360), `after-mobile-portrait.jpg` (375×812), `after-mobile-landscape-w1-03.jpg`
- Phase 3 trước: `before-w1-02-zoneA.jpg`, `before-w1-03-zoneB.jpg`, `before-w1-04-zoneB.jpg`, `before-w1-05-zoneE.jpg`
- Phase 7 trước: `before-p7-menu.jpg`
- Phase 7 sau: `preview-p7-menu-desktop.jpg`, `preview-p7-menu-mobile-landscape.jpg`, `preview-p7-menu-mobile-portrait.jpg`, `preview-p7-lobby.jpg`, `preview-p7-pause.jpg`, `preview-p7-menu-w1.jpg` … `preview-p7-menu-w4.jpg` (nền theo tiến độ; ảnh mobile / sảnh / tạm dừng chụp trước khi rút gọn dòng phụ)
- Phase 13 trước / sau: `before-p13-w4-01-start.png` / `preview-p13-w4-01-start.png`, `before-p13-w3-04.png` / `preview-p13-w3-04.png`; thêm `preview-p13-w4-01-bridge.png`, `preview-p13-w4-01-valves.png`, `preview-p13-w2-01-scale.png`, `preview-p13-tutorial-t01.png` (Tutorial giữ chữ)
- Phase 12 trước / sau: `before-p12-w3-01-snowball.png` / `preview-p12-w3-01-snowball.png`, `before-p12-w3-02-icicle.png` / `preview-p12-w3-02-icicle.png` (+ `preview-p12-w3-04-icicle.png`), `before-p12-w3-01-lake.png` / `preview-p12-w3-01-lake.png`, `before-p12-w4-03-current.png` / `preview-p12-w4-03-current.png`, `before-p12-w4-01-lotus.png` / `preview-p12-w4-01-lotus.png`; bản cũ: `legacy-p12-w3-04.png`
- Phase 11 trước (V5 trước Phase 11) / sau: `before-p11-home-w2.jpg` / `preview-p11-home-w2.jpg`, `before-p11-home-w4.jpg` / `preview-p11-home-w4.jpg`, `before-p11-lobby-740x360.jpg` / `preview-p11-lobby-740x360.jpg` (+ `preview-p11-lobby-640x360.jpg`), `before-p11-w3-01-ice.png` / `preview-p11-w3-01-ice.png` (+ `preview-p11-w3-01-icewall.png`), `before-p11-w2-01-crystal.png` / `preview-p11-w2-01-crystal.png`, `before-p11-w2-03-lamp.png` / `preview-p11-w2-03-lamp.png`
- Phase 10 trước (V5 trước Phase 10): `before-p10-w2-01-box.png`, `before-p10-w2-01-chest.png`; sau: `preview-p10-w2-01-box.png`, `preview-p10-w2-01-chest.png`, `preview-p10-w2-01-piece.png`, `preview-p10-w4-01-crate.png`, `preview-p10-w3-03-box.png`; bản cũ sau khi tách hàm: `legacy-p10-w4-01.png`
- Phase 9 trước (V5 trước Phase 9): `before-p9-sign-w2-02.png`, `before-p9-memory-w2-02.png`, `before-p9-survival-w2-04.png`, `before-p9-race-w3-01.png`, `before-p9-floor-w3-03.png`, `before-p9-raft-w4-01.png`; sau: `preview-p9-*.png` cùng tên + `preview-p9-flood-w4-04.png`, `preview-p9-avalanche-w3-04.png`, `preview-p9-lotus-w4-02.png`
- Phase 8b trước (bản cũ / V5 trước 8b): `before-p8b-w3-02-beam.png`, `before-p8b-w4-02-flow.png`, `before-p8b-w4-01-dial.png`, `before-p8b-w3-04-flag.png`; sau: `preview-p8b-*.png` cùng tên + `preview-p8b-w4-01-fragile.png`
- Phase 8 trước (bản cũ `?art=legacy`): `before-p8-w4-04.png`, `before-p8-w4-01-raft.png`; sau: `preview-p8-w4-04.png`, `preview-p8-w4-01-raft.png`, `preview-p8-w4-01-stump.jpg`, `preview-p8-w3-01-wall.jpg`, `preview-p8-w3-03-ice.png`, `preview-p8-w3-03-floe.png`
- Phase 7c trước: `before-p7-hud.jpg`, `before-p7-hud-mobile-landscape.jpg`; sau: `preview-p7-hud.jpg`, `preview-p7-hud-hint.png`, `preview-p7-hud-mobile-landscape.jpg`, `preview-p7-hud-win.jpg`
- Phase 7b sau: `preview-p7-lobby-scene.jpg`, `preview-p7-howto-scene.jpg`, `preview-p7-lobby-mobile-landscape.jpg`, `preview-p7-lobby-mobile-portrait.jpg`
- Khu cắm trại trước: `before-camp-w1-rest.jpg`, `before-camp-w4-final.jpg`, `before-camp-ingame-w2-03.jpg`
- Khu cắm trại sau: `after-camp-w1-rest.jpg`, `after-camp-w1-final.jpg`, `after-camp-w2-rest.jpg`, `after-camp-w4-final.jpg`, `after-camp-ingame-w2-03.jpg`, `after-mobile-landscape-camp-w3-05.jpg`
- Phase 6 trước: `before-w4-01-zoneA.jpg`, `before-w4-04-rain.jpg`, `before-w4-05-end.jpg`
- Phase 6 sau: `after-w4-01-zoneA.jpg`, `after-w4-02-valves.jpg`, `after-w4-03-dock.jpg`, `after-w4-04-rain.jpg`, `after-w4-05-end.jpg`, `after-mobile-landscape-w4-04.jpg`
- Phase 5 trước: `before-w3-01-zoneA.jpg`, `before-w3-02-mirrors.jpg`, `before-w3-05-end.jpg`
- Phase 5 sau: `after-w3-01-zoneA.jpg`, `after-w3-01-snowball.jpg`, `after-w3-02-mirrors.jpg`, `after-w3-03-lake.jpg`, `after-w3-03-zoneC.jpg`, `after-w3-04-icicles.jpg`, `after-w3-04-avalanche-sign.jpg`, `after-w3-05-end.jpg`, `after-mobile-landscape-w3-04.jpg`
- Phase 4 trước: `before-w2-01-zoneA.jpg`, `before-w2-01-rocks.jpg`, `before-w2-03-counter.jpg`
- Phase 4 sau: `after-w2-01-zoneA.jpg`, `after-w2-01-code.jpg`, `after-w2-01-rocks.jpg`, `after-w2-01-scale-counter.jpg`, `after-w2-02-water-end.jpg`, `after-w2-03-counter.jpg`, `after-w2-04-flood.jpg`, `after-w2-05-flood.jpg`, `after-mobile-landscape-w2-02.jpg`
- Phase 3 sau: `after-w1-02-zoneA.jpg`, `after-w1-02-zoneC-ceiling-puzzle.jpg`, `after-w1-02-zoneD-tgate-open.jpg`, `after-w1-03-zoneA-fragile.jpg`, `after-w1-03-zoneB-seesaw-code.jpg`, `after-w1-03-zoneC-flood.jpg`, `after-w1-03-fragile-broken.png`, `after-w1-04-zoneB-lift.jpg`, `after-w1-04-zoneC-bridges.jpg`, `after-w1-05-zoneA-water.jpg`, `after-w1-05-zoneE-code.jpg`, `qa-w1-02-debug-hitbox.jpg`

## Kiểm thử

Xem mục "Kết quả test" cuối file.

### Đã kiểm tra bằng mắt (local co-op, desktop)

Menu, 4 khu W1-01, chở/chồng nhau, hướng nhìn theo di chuyển rồi về giữa, lội nước khi chở, cầu bật/ẩn, đèn điểm hẹn + dấu chân, cổng/nút dậm/trần/cầu D, lều + lửa trại, thắng (mắt cười) → khu cắm trại ngủ quay mặt nhau, nén sprite sát tường, overlay debug. Không có lỗi console. Mobile giả lập ngang/dọc: nút điều khiển giữ nguyên.

Phase 3: mọi khu của W1-02…W1-05; chông thụt khi giữ HẠ CHÔNG, cổng hẹn giờ mở + đếm ngược, sàn mục nứt → gãy → khung mọc lại, nước dâng, bệ chạy khi giữ nút, bập bênh, overlay debug (hình khớp hộp va chạm), mobile ngang W1-03. Trạng thái được tạo bằng cách đặt nhân vật/hộp lên nút qua console, không phải chơi trọn màn.

Phase 4: một hoặc nhiều khu của cả 5 màn W2 (dốc + hộp, mật mã, đá rơi đang cảnh báo, cân, đối trọng, bộ nhớ, nước dâng, nước, lửa trại), World 1 xem lại không đổi, mobile ngang W2-02. Không có lỗi console. Đặt nhân vật qua console, không chơi trọn màn.

Phase 5: một hoặc nhiều khu của cả 5 màn W3 (dốc tuyết/băng, gương xoay ánh sáng, hồ băng + ô dò, nhũ băng, biển Avalanche Survival, quả cầu tuyết, lửa trại), nhãn dưới mép đất đọc được, mobile ngang W3-04. Không có lỗi console. Đặt nhân vật qua console, không chơi trọn màn.

Phase 6: một hoặc nhiều khu của cả 5 màn W4 (bùn, cống đầm, van + ống, bến thùng hàng, mưa + mặt nước dâng, lửa trại trên đập), mobile ngang W4-04. Không có lỗi console. Đặt nhân vật qua console, không chơi trọn màn.

Phase 7: trang chủ desktop, mobile ngang 740×360, mobile dọc 375×812; sảnh Online, hộp tạm dừng; nền theo tiến độ World 1–4 (giả lập tiến độ trong bộ nhớ, không ghi localStorage); bản thường không nạp CSS / không đổi canvas. Phase 7c: HUD desktop (đóng / mở gợi ý), trang thắng W1-01, HUD + nút cảm ứng mobile ngang W2-02 so với bản cũ. Phase 7b: sảnh + hướng dẫn desktop, sảnh mobile ngang / dọc, bản thường vẫn nền đồi cũ. Không có lỗi console.

Phase 13: T01 (giữ chữ), W2-01 (cân, ròng rọc), W3-04 (nhũ băng + cần gạt cùng màu, cổng ở tầm mắt), W4-01 (cần gạt ↔ cổng lau, nút + cần gạt ↔ cầu, van + bảng mã giữ nguyên). Chưa chơi trọn màn nào khi không có nhãn; chưa xem W1, W2-02…05, W3-02/03/05, W4-02…05.

Phase 12: W3-01 (cầu tuyết, nhãn XOAY, hồ băng, bông tuyết), W3-02 và W3-04 (nhũ băng treo, BẬC), W4-03 (nước xiết, hoa sen), W4-01 (hoa sen, BÙN LẦY); `?art=legacy` W3-04 không đổi; không lỗi console. Chưa xem: nhũ băng lúc rơi / cắm / vỡ / mọc lại, cầu tuyết đang lăn, xu (chỉ có trong mini game), W4-05.

Phase 11: trang chủ World 1 / 2 / 4; sảnh Online giả lập 740×360 và 640×360; W3-01 (VÁCH BĂNG, BĂNG TRƠN); W2-01 (pha lê, vị trí cột đèn so với trước); W2-03 (cột đèn sau đối trọng ẩn, cạnh bập bênh vẫn hiện); `?art=legacy` trang chủ không đổi; không lỗi console. Chưa xem: nhãn CHẮN lúc cổng đóng (cùng đoạn code với VÁCH BĂNG), W2-05 (cân + bập bênh), sảnh trên điện thoại thật.

Phase 10: W2-01 (hộp, pha lê, mảnh ghép, rương, vết nứt, biển cửa khu), W3-03 (hộp, nắp băng), W4-01 (thùng); bản cũ W4-01 không đổi; không lỗi console. Chưa xem: hộp đang bị đẩy / rơi, rương lúc mở, World 1 (hộp W1-02/04), mobile.

Phase 9: vào mini game thật bằng cách đặt cả hai vào ô biển vào (đếm ngược, chạy): W2-02 nhớ, W2-04 né đá, W3-01 đua dốc, W3-03 sàn băng, W3-04 tuyết lở, W4-01 đua bè, W4-02 hoa sen, W4-04 lũ; bản cũ W2-02 không đổi; không lỗi console. Chưa xem: trang kết quả cuối ván, biển "✓ Đã chơi", W3-05 / W4-05 (chọn một trong hai ván), lượt về của đua, mobile.

Phase 8b: W3-02 (tia sáng, bánh xoay), W4-02 (dòng nước, van), W4-01 (van, sàn mục), W3-04 (cờ gió); bản cũ cùng chỗ không đổi; không lỗi console. Chưa xem: lúc tia mở cửa, đèn nguồn bị khoá, van đổi nấc khi chơi, mobile, W3-05, W4-03/04/05.

Phase 8: W4-01 (cổng tre, khúc gỗ, cọc gỗ, bè gỗ), W4-02 (bờ đất, tường đá, bè nổi), W4-04 (gò đất, cổng tre), W3-01 (rào chắn, vách băng, bục tuyết, sàn băng mỏng), W3-02 / W3-03 (bục băng, vách băng, bè băng), trạng thái đứng yên; không lỗi console. Chưa xem: bè chìm / quá tải, băng sắp vỡ, mobile, W3-04/05, W4-03/05.

Khu cắm trại: trang `?camp` World 1–4 × cuối màn / cuối World; trong game sau khi thắng W2-03 (màn 3, 3 bóng đèn) và W3-05 (cuối World, mobile ngang). Không có lỗi console. Thắng được tạo bằng `won = true` qua console.

### Not Tested

- HUD V5: mobile dọc (ô gợi ý nằm dưới HUD), HUD lúc chơi Online (chấm trạng thái hai người), nút "Về cờ".
- Sảnh khi đã tạo phòng (đợi bạn) và lúc vào lại phòng cũ ngay khi tải trang — mới xem trang tạo / tham gia phòng.
- Menu V5: máy mobile thật, màn hình rất rộng (21:9), thao tác bàn phím / trình đọc màn hình trên menu mới, các hộp thoại còn lại (kết quả, cài đặt, chọn màn) mới xem qua CSS.
- Khu cắm trại: giỏ vật phẩm có đồ thật, tắt Đèn / Chuyển động trong cài đặt, chuyển mềm 0,8 s từ màn sang khu nghỉ khi thắng bằng phím thật, Online.
- Online hai thiết bị thật (logic điểm hẹn Online đọc snapshot server — mới kiểm bằng đọc code).
- Hiệu năng mobile thật.
- Hiệu ứng lướt / dậm / nhảy đôi / hồi sinh khi bấm phím thật (mới thấy qua state mô phỏng).
- Hai nhân vật chồng nhau sát trần thấp.
- Chơi trọn W4 bằng phím thật; bè trôi, dòng chảy, bồn nước đầy/cạn, mini game W4 (vẫn vẽ bản cũ).
- Chơi trọn W3 bằng phím thật; gió đang thổi, tuyết lở đang rơi, cầu tuyết lăn, mini game W3 (vẫn vẽ bản cũ).
- Chơi trọn W2-01…W2-05 bằng phím thật; đá rơi trúng nhân vật; cân lúc đủ tải; bộ nhớ lúc đang hiện thẻ; mini game W2 (vẫn vẽ bản cũ).
- Chơi trọn W1-02…W1-05 từ đầu tới lửa trại bằng phím thật.
- Bập bênh đang nghiêng và lúc phóng Hổ (mới thấy ở trạng thái cân bằng).

## Known issues

- Phase 13: dấu màu chỉ nối cần gạt / nút / công tắc dậm; cân → cổng, bánh xoay → cầu không có dấu. Nhóm có nhiều hơn 6 liên kết trong một màn thì màu lặp lại. Độ khó khi mất nhãn chưa được thử bằng người chơi thật.

- `?debug=1` mở cả Network Lab (cờ cũ của app.js).
- Khu cắm trại World 4: võng, cầu gỗ trên nước và hoa súng kiểu cũ không còn (mockup vẽ đầm bằng bố cục rừng). World 5–8 vẫn cảnh cũ.
- Nhãn đặt ở lớp sau nhân vật (giống bản cũ) nên có lúc bị Gấu/Hổ che, ví dụ GẤU DẬM ⬇ trên bập bênh, ĐANG GIỮ trên nút.
- W1-05 khu cuối: bảng mã, đèn điểm hẹn và thông báo lưu nằm sát nhau (bố cục màn có sẵn, không đổi).

## Bật mặc định (nhánh `feature/art-v5-default`, chờ thử máy thật)

- Cờ: `ART.v5 = ?art !== 'legacy'` (trước: `?art === 'v5'`). Không có `location` (test Node) thì vẫn tắt.
- `art-v5.css` nạp sẵn trong `<head>` của `index.html` thay vì art-v5.js thêm thẻ link lúc chạy → không nháy giao diện cũ khi tải trang. Đã kiểm: 0 luật nằm ngoài `html.v5`.
- Link mời giữ `?art=` nếu người mời đang dùng `?art=legacy`.
- Đo `draw()` trên link thường (desktop, Chrome trong app, 300 khung): T01 median 0,20 / p95 0,50 ms · W1-01 0,50 / 0,90 · W2-01 0,80 / 1,40 · W3-04 0,60 / 1,10 · W4-01 0,70 / 1,30.
- **Chưa đo trên điện thoại.** Không merge trước khi chạy checklist "F. Graphics V5 mặc định" trong `docs/REAL-DEVICE-TEST.md`.

## Cảm giác chơi (nhánh `feature/game-feel`, duyệt 2026-12-20)

Chỉ hình, chỉ đọc state (trong `updateMotion` của art-v5.js):
- Nhặt đồ (`ledger.got` có id mới): 20 hạt vàng tại món đồ. Tới điểm hẹn (`cpHit[i]` chuyển sang true): 22 hạt quanh cờ. Vào / đổi màn không bắn hạt cho đồ đã có.
- Đứng yên gần bạn (< 190 px ngang, < 70 px dọc) hơn 0,7 s: quay mặt nhìn bạn (`gaze` ±0,75). Đi là nhìn theo hướng đi như cũ.
- Đẩy hộp (đang đi về phía hộp, hộp sát người, hộp chạy cùng chiều trong tick đó): nghiêng ~7° về phía hộp + giọt mồ hôi. Hộp kẹt thì hết nghiêng.
- Gấu dậm chạm đất: rung dọc 3 px giảm dần trong 0,22 s (chỉ cảnh, không rung HUD). Tắt khi `campOpts.motion` tắt (Cài đặt hoặc giảm chuyển động).
- QA: `window.__artV5.shake()` (thời gian rung còn lại), `window.__artV5.live()` (số hạt đang sống).
- Đo `draw()` desktop: W1-02 0,40 / 0,80 ms · W2-01 0,70 / 1,30 · W4-01 0,70 / 1,20 (median / p95), không đổi; phần tính thêm < 0,001 ms.

> Từ Character Polish V2 (`docs/CHARACTER-POLISH-V2.md`): nhìn nhau sau 1 s (trước 0,7 s) và chỉ khi cả hai đứng yên; tim hiện sau 1,5 s đứng sát nhau (trước 4 s), phải tách ra rồi lại gần mới có lại.

## Cảm xúc nhân vật (P0.2, nhánh `feature/character-emotions`, duyệt 2027-01-01)

Chỉ hình, chỉ đọc state (`updateMotion`, `pose`, `campV5` trong art-v5.js). Online: mỗi máy tự suy ra từ snapshot, không gửi thêm dữ liệu. `?art=legacy` không có.
- Hổ vừa lên đầu Gấu: cả hai cười 1 s, nghỉ 6 s mới cười lại.
- Bạn ngã: lo cho tới khi bạn hồi sinh, rồi cả hai cười 1 s.
- Đứng yên khi bạn ở xa (> 450 px ngang hoặc > 220 px dọc) hơn 3 s: lo 2,5 s, nghỉ 15 s, mắt nhìn về phía bạn.
- Cả hai đứng yên 20 s: ngủ gật; một bạn cử động là thức cả hai. Không áp dụng ở menu.
- Ôm ở lửa trại: trong 2,6 s ăn mừng, Hổ chạy sang cạnh Gấu rồi về chỗ. Tắt chuyển động thì không ôm. World 8 ngồi sát sẵn nên bỏ qua.
- Ưu tiên: rơi → cười → lo → ngủ → chớp mắt; đang dậm hoặc lướt thì không hiện mặt lo.
- QA: `window.__artV5.mood(bear)`, `window.__artV5.hug(t)`. Test: `tests/emotions.test.js`.

## Việc nhỏ còn sót (nhánh `feature/small-polish`, v0.6.0, duyệt 2026-12-20)

- Ô "Hồi sinh" trên HUD chỉ hiện sau lần hồi sinh đầu tiên; tên khu lên dòng trên khi chưa có ô Hồi sinh (`hudRight()` trong `game.js`, cả hình cũ).
- Từ World 1 (V5) bỏ dòng "ĐỨNG Ở ĐÀI ĐỂ ĐỌC" dưới bảng chưa mở: bảng mờ với dấu "?" đã đủ. Tutorial và `?art=legacy` giữ chữ.
- Nhũ băng trong hang tối (W3-02): viền xanh sáng `#7fd3ee` thay viền xanh đậm.
- Cười khi gặp lại: tách xa hơn 3 s rồi lại gần thì cả hai cười tít mắt 1,4 s.
- Tiếng bước chân (`audio.js`, cả hình cũ): rất nhỏ, chỉ khi chạy trên đất.
- Ảnh: `docs/evidence/polish/`. Đã đo bằng trình duyệt: số tiếng bước chân theo quãng chạy (Gấu 3 tiếng / 222 px, Hổ 4 tiếng / 240 px, đứng yên và trên không 0). Tai nghe thật: Not Tested.

## Tính năng nhỏ (nhánh `feature/small-features`, duyệt 2026-12-20)

- Tim nhỏ: đứng yên cạnh nhau hơn 4 s → một trái tim bay lên giữa hai nhân vật; chờ 15 s mới hiện lại.
- Cổng trượt: mở thì chìm xuống trong 0,35 s, đóng thì trồi lên trong 0,2 s (chỉ hình, va chạm vẫn theo engine, đổi tức thì). Cổng cao vượt mép trên được cắt theo phần thấy trên màn. Tắt Chuyển động: đổi ngay như cũ.
- World 3: dấu chân trên nền tuyết (Gấu to, Hổ nhỏ, mờ dần trong 5 s, tối đa 48 dấu); bụi tiếp đất màu trắng + bông tuyết bắn lên.
- Mức Đồ họa thấp: hiệu ứng 1 hạt (tim) không còn bị làm tròn thành 0.
- QA: `window.__artV5.prints()`. Ảnh: `docs/evidence/features/`.

## Việc tiếp theo (chờ duyệt)

Theo roadmap: quyết định bật V5 mặc định. Vật cản, bục, vật phẩm và mini game World 1–4 đã có bản V5 (phần nước hồ băng giữ hình cũ vì đã hợp nền). Nên thử trên máy mobile thật trước khi bật, và giữ `?art=legacy` để quay về.

## Kết quả test (2026-12-19, máy dev Windows)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ replay | **Pass** — 857/857, 126 suite, 0 fail (481 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested (treo)** — hết giới hạn 900 s, không có output nào. Lỗi treo này đã có từ trước nhánh này; file chỉ nạp `game-core` + `levels.js`, không nạp `game.js`/`art-v5.js` nên thay đổi đồ hoạ không chạm tới. |

### Phase 3 (2026-12-19)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ replay | **Pass** — 857/857 |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước, không nạp file đồ hoạ) |

### Phase 4 (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` và `online-replay` | **Pass** — 853/853 (415 s) |
| `node --test tests/online-replay.test.js` | **Pass** — 4/4 |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước, không nạp file đồ hoạ) |

### Phase 5 (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | **Pass** — 857/857 (460 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước, không nạp file đồ hoạ) |

### Phase 6 (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | **Pass** — 857/857 (426 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước, không nạp file đồ hoạ) |

### Khu cắm trại V5 (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | **Pass** — 857/857 (437 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước, không nạp file đồ hoạ) |

### Phase 7 (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | **Pass** — 857/857 (436 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước, không nạp file đồ hoạ) |

### Phase 7b (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | 856/857 — hỏng 1: `online-world3.test.js` "khu A qua mạng…" (*Hổ không nhận snapshot cùng tick*, test mạng phụ thuộc thời gian) |
| `node --test tests/online-world3.test.js` chạy lại riêng 3 lần | **Pass** — 3/3 mỗi lần |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước, không nạp file đồ hoạ) |

Phase 7b chỉ đổi `art-v5.js` / `art-v5.css` (giao diện, chỉ khi `?art=v5`); test Online không nạp hai file này.

### Phase 7c (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | **Pass** — 857/857 (388 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước, không nạp file đồ hoạ) |

### Phase 8 (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | **Pass** — 857/857 (388 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước, không nạp file đồ hoạ) |

### Phase 8b (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | 856/857 (388 s) — lỗi duy nhất: `online-world4.test.js` "bùn lầy qua mạng…" (`Hổ không nhận snapshot cùng tick`) |
| `node --test tests/online-world4.test.js` chạy lại riêng 3 lần | **Pass** 3/3 mỗi lần — lỗi chập chờn do thời gian mạng (cùng kiểu Phase 7b); thay đổi chỉ ở file đồ hoạ, test không nạp file đồ hoạ |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước, không nạp file đồ hoạ) |

### Phase 9 (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | **Pass** — 857/857 (394 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước, không nạp file đồ hoạ) |

### Phase 10 (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | **Pass** — 857/857 (388 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước) |

### Phase 11 (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | **Pass** — 857/857 (387 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước) |

### Phase 12 (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | **Pass** — 857/857 (416 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước) |

### Phase 13 (2026-12-20)

| Bộ test | Kết quả |
|---|---|
| `node --test` toàn bộ trừ `replay` (có `online-replay`) | **Pass** — 857/857 (392 s) |
| `python tests/integration.py` | **Pass** — 34/34 |
| `node --test tests/replay.test.js` | **Not Tested** — không chạy lại (treo từ trước) |
