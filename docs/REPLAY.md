# Two Paws: Puzzle Replayability & Polish (World 1–3)

Nhánh `world3-complete`. Đợt này làm theo phase và nghiệm thu từng World. **World 1 (Phase 1–3) đã nghiệm thu. Phase 4 (World 2) đã xong và đang chờ nghiệm thu.** Phase 5–7 (World 3, hình ảnh/âm thanh, kiểm thử tổng) chưa bắt đầu.

| Phase | Nội dung | Trạng thái |
|---|---|---|
| 1 | Puzzle Audit cả 15 màn Adventure | **Xong** (mục 1) |
| 2 | Randomized Puzzle Engine dùng chung | **Xong** (mục 2) |
| 3 | World 1: ba puzzle nhẹ có biến thể | **Đã nghiệm thu** (mục 3) |
| 4 | World 2: mật mã, ghi nhớ, Memory Battle, cân | **Xong, chờ nghiệm thu** (mục 3b) |
| 5 | World 3: băng an toàn, bản đồ, mê cung, ánh sáng, tinh thể, Ice Race | Chưa làm: kế hoạch ở mục 1.4 |
| 6 | Hình ảnh, âm thanh, Settings âm lượng, Mobile Portrait | Chưa làm |
| 7 | Kiểm thử tổng cả 15 màn | Một phần (mục 4); phần còn lại làm cùng Phase 4–6 |

---

## 1. Puzzle Audit (Phase 1)

### 1.1 Cách đọc

**Puzzle ID**
- Nếu puzzle có `id` trong `levels.js` thì dùng `id` đó (vd. `w2b-code`).
- Nếu không, ID ghép từ `màn-khu-chỉ số` (vd. `W1-01-A`). Chỉ số lấy theo tín hiệu trong engine: `l` = cần gạt, `p` = nút giữ, `s` = công tắc dậm, `o` = obstacle, `z` = puzzle.

**Phân loại**
- **Randomized Answer**: đáp án (chuỗi, ô, hướng) đổi theo seed của lượt. Địa hình giữ nguyên.
- **Validated Variant**: đổi cả cấu hình (vị trí, số lượng, nối mạch). Chỉ đưa vào game những biến thể đã có lời giải bằng input thật trong test.
- **Fixed Mechanic**: cơ chế phối hợp hoặc vật lý không có "đáp án" để học thuộc, như giữ nút cho nhau, cõng, bập bênh, bệ nâng. Random hóa những cơ chế này không tăng giá trị chơi lại mà chỉ thêm rủi ro softlock, nên giữ nguyên.

**Nguy cơ softlock** là đánh giá của biến thể đề xuất, không phải của bản hiện tại. Bản hiện tại đều đã có test không kẹt và Retry ở mọi checkpoint.

### 1.2 World 1 (W1-01 … W1-05)

Trước đợt này, World 1 không có `L.puzzles`. Mọi "câu đố" của World 1 đều là cơ chế phối hợp.

| Level | Khu | Puzzle ID | Loại | Đáp án hiện tại | Gợi ý | Hoàn thành | Phụ thuộc | Random hóa | Nguy cơ softlock | Kiểm thử | Phân loại |
|---|---|---|---|---|---|---|---|---|---|---|---|
| W1-01 | A | W1-01-A (l0) | cần gạt trên tường cao | Hổ lên tường (cõng / nhảy kép), gạt cần | hints[0] | bậc hiện (l0) | — | không | — | solutions.js | Fixed Mechanic |
| W1-01 | B | W1-01-B (p0\|p1) | cầu niềm tin | một người giữ nút, người kia qua | hints[1] | qua vực | — | không | — | world1.test | Fixed Mechanic |
| W1-01 | C | W1-01-C | gai + nước | cõng qua nước | hints[2] | CP3 | — | không | — | solutions.js | Fixed Mechanic |
| W1-01 | D | W1-01-D (s0, l1) | dậm công tắc → Dash → cần gạt | cố định | hints[3] | cầu (l1) | s0 → l1 | không | — | world1.test | Fixed Mechanic |
| W1-02 | A | W1-02-A (l0) | khe hẹp + cần gạt | Hổ chui khe gạt cần | hints[0] | khe mở | — | không | — | solutions.js | Fixed Mechanic |
| W1-02 | B | W1-02-B (o0) | bệ giữ nút | HỔ GIỮ / GẤU GIỮ đổi lượt | hints[1] | qua vực | — | không | — | solutions.js | Fixed Mechanic |
| W1-02 | C | W1-02-C (o1) | chông thụt giữ nút | HẠ CHÔNG đổi bên | hints[2] | qua dải chông | — | không | — | solutions.js | Fixed Mechanic |
| W1-02 | C | **w1b-myst (z0)** | **công tắc bí ẩn (mới)** | 1 trong 3 gốc cây | hints[2] | cổng mở (z0) | sau W1-02-C | **có** | thấp: sai chỉ báo, không phạt | replay.test | **Randomized Answer** |
| W1-02 | D | W1-02-D (l1, o2) | hộp + công tắc nặng + cửa hẹn giờ | cố định | hints[3] | cửa mở 4 s | l1 → p4 & p5 | không | — | solutions.js | Fixed Mechanic |
| W1-03 | A | W1-03-A (o0–o5, l0) | sàn gỗ dễ vỡ | Gấu đi liền một mạch | hints[0] | cổng (l0) | — | không | — | solutions.js | Fixed Mechanic |
| W1-03 | B | W1-03-B (o6, l1) | bập bênh phóng Hổ | cố định | hints[1] | giếng mở | — | không | — | solutions.js | Fixed Mechanic |
| W1-03 | B | **w1c-code (z0)** | **mã thứ tự biểu tượng (mới)** | thứ tự 3 ký hiệu trên bảng gỗ | bảng mã (ai cũng đọc) | cổng gỗ (z0) | sau l1 | **có** | thấp | replay.test | **Randomized Answer** |
| W1-03 | C | W1-03-C (o7, o8) | nước dâng + cửa thoát | cõng qua trước khi nước sâu | hints[2] | CP3 | p0 → o7 → o8 | không | — | solutions.js | Fixed Mechanic |
| W1-03 | D | W1-03-D (o9) | bệ tự chạy | canh lúc bệ đỗ | hints[3] | lửa trại | — | không | — | solutions.js | Fixed Mechanic |
| W1-04 | A–D | W1-04-A…D | khe Dash, thang giữ nút, hai cầu, hộp + nút đôi | cố định | hints[0–3] | — | — | không | — | solutions.js | Fixed Mechanic |
| W1-05 | A–D | W1-05-A…D | cõng, cầu niềm tin, dậm, Dash | cố định | hints[0–3] | — | — | không | — | solutions.js | Fixed Mechanic |
| W1-05 | E | **w1e-code (z0)** | **Gấu đọc · Hổ nhập (mới)** | thứ tự 3 ký hiệu, chỉ Gấu đọc được | bảng mã 🐻 | cổng (z0) | trước cửa phối hợp o0 | **có** | thấp | replay.test | **Randomized Answer** |
| W1-05 | E | W1-05-E (o0) | công tắc phối hợp | GẤU GIỮ + HỔ GIỮ | hints[4] | cửa mở 6 s | sau z0 | không | — | solutions.js | Fixed Mechanic |

### 1.3 World 2 (W2-01 … W2-05)

| Level | Khu | Puzzle ID | Loại | Đáp án hiện tại | Gợi ý | Hoàn thành | Phụ thuộc | Random hóa | Nguy cơ softlock | Kiểm thử | Phân loại đề xuất |
|---|---|---|---|---|---|---|---|---|---|---|---|
| W2-01 | B | w2a-code (z0) | mật mã 3 ký hiệu (Gấu đọc, Hổ nhập) | ● ■ ▲ | bia 1 bia | vách đá | — | có | thấp | w2-solutions | Randomized Answer |
| W2-01 | E | w2a-scale (z1) | cân 3 = 3 (đá base + hộp) | Gấu 3 \| Hổ 1 + hộp 2 | nhãn cân | thang đối trọng | hộp | hạn chế | **cao** (hộp, đá base) | w2-solutions | Validated Variant (chỉ mẫu có lời giải) |
| W2-01 | F | w2a-mem (z2) | ghi nhớ 4 | ◆ ☾ ☀ ✿ | đá XEM | cửa đá | — | có | thấp | w2-solutions | Randomized Answer |
| W2-02 | B | w2b-code (z0) | mật mã 4, hai bia (Gấu 1–2, Hổ 3–4) | ▲ ● ☾ ■ | 2 bia | cổng đá | — | có (bia tự đổi theo seq) | thấp | w2-solutions | Randomized Answer |
| W2-02 | D | w2b-scale (z1) | cân 3 = 2 + 1 | Gấu \| hộp + Hổ | nhãn cân | cầu đá | hộp | hạn chế | cao | w2-solutions | Validated Variant |
| W2-02 | F | w2b-mem (z2) | ghi nhớ 4 (bục thấp/cao) | ● ☾ ▲ ■ | đá XEM | cửa đá | — | có (chỉ ký hiệu trên bục với tới được) | trung bình: bục cao chỉ Hổ | w2-solutions | Randomized Answer có ràng buộc |
| W2-02 | mini | Memory Battle | đấu trí ghi nhớ | chuỗi cố định | — | tùy chọn | — | có | thấp | w2-mini | Randomized Answer |
| W2-03 | B | w2c-scale (z0) | cân 3 = 2 + 1 | Gấu \| hộp + Hổ | nhãn cân | cổng đá | hộp | hạn chế | cao | w2-solutions | Validated Variant |
| W2-03 | G | w2c-code (z1) | mật mã 3 (Gấu đọc trong hốc) | ■ ▲ ● | bia | cổng cuối | — | có | thấp | w2-solutions | Randomized Answer |
| W2-04 | C | w2d-code (z0) | mật mã 3, hai bia (Gấu 1, Hổ 2–3), Gấu nhập | ● ■ ▲ | 2 bia | cửa thoát | — | có | thấp | w2-solutions | Randomized Answer |
| W2-05 | B | w2e-code (z0) | mật mã 4, ba bia | ☾ ▲ ■ ● | 3 bia | cầu đá | — | có | thấp | w2-solutions | Randomized Answer |
| W2-05 | F | w2e-mem (z1) | ghi nhớ 5 | ▲ ■ ☾ ● ▲ | đá XEM | cửa đá | — | có | thấp | w2-solutions | Randomized Answer |
| W2-01…05 | khác | cần gạt, bệ, đối trọng, bập bênh, đá rơi, nước dâng, cửa hẹn giờ | cơ chế | cố định | hints | — | — | không | — | w2-solutions | Fixed Mechanic |

Như vậy World 2 có đủ 5 mật mã, 3 ghi nhớ, Memory Battle và 3 cân như brief nêu.

### 1.4 World 3 (W3-01 … W3-05)

Ở World 3, puzzle nằm trong obstacle: `dial`, `latch`, `beam`, `shards`, `fragile probe`, `snowball`, `mover floe`. Chỉ W3 có `L.signs` (bản đồ, sơ đồ).

| Level | Khu | Puzzle ID | Loại | Đáp án hiện tại | Gợi ý | Hoàn thành | Phụ thuộc | Random hóa | Nguy cơ softlock | Kiểm thử | Phân loại đề xuất |
|---|---|---|---|---|---|---|---|---|---|---|---|
| W3-01 | E | w3a-ball (o3, o4, o5) | xoay hai nút + đẩy cầu tuyết | CẦU GỖ, THANH CHẮN theo hướng cố định | nhãn nút | vách băng vỡ | dial → snowball | có (hướng đúng của dial) | trung bình: quả cầu lăn sai thì GỌI CẦU | w3-solutions | Validated Variant |
| W3-01 | F | W3-01-F (o6–o11 + biển) | bản đồ dẫn đường | DƯỚI · TRÊN · DƯỚI | đài quan sát | CP5 | — | có (2³ − 1 mẫu) | thấp: ô sai vỡ → hồi sinh gần | w3-solutions | Randomized Answer (biển + ô cùng nguồn) |
| W3-01 | G | Ice Race | mini | làn cố định | — | tùy chọn | — | redesign | thấp | w3 mini | Validated Variant (Phase 5) |
| W3-02 | A | o0, o1 | latch cổng băng | p0 & l0 | — | cổng | — | không | — | w3-solutions | Fixed Mechanic |
| W3-02 | C | w3b-light1 (o2–o5) | phản chiếu 3 gương | 3 hướng cố định | tia sáng | đầu nhận | — | có: nhiều mạng gương khác lời giải | trung bình | w3-solutions | Validated Variant |
| W3-02 | F | w3b-shards (o10) | ghép 3 mảnh vào 3 ổ | ■ ● ▲ → ổ cố định | hình ổ | cửa chuyển khu | — | có (ổ nào nhận hình nào) | thấp: sai thì mảnh tự về | w3-solutions | Randomized Answer |
| W3-02 | G | w3b-light2/3 (o11–o15) | hai mạng gương nối tiếp | cố định | tia | cổng chốt | o14 → o15 | có | trung bình | w3-solutions | Validated Variant |
| W3-03 | A | W3-03-A (o0–o5 probe) | dò băng chắc/mỏng | mẫu ô cố định | Hổ dò ✓/✗ | CP1 | — | có (mẫu ô có đường đi) | thấp: phải luôn có đường liền | w3-solutions | Randomized Answer có ràng buộc |
| W3-03 | B | W3-03-B (o6–o9 + biển) | bản đồ an toàn | cố định | đài cao | CẦU CHUNG | — | có | thấp | w3-solutions | Randomized Answer |
| W3-03 | C–F | hộp rơi, bè quá tải, cầu NÚT CỨU, kho báu | cơ chế | cố định | hints | — | — | không | — | w3-solutions | Fixed Mechanic |
| W3-04 | A–H | gió, bệ, nhũ, bè gió, tuyết lở | cơ chế theo nhịp | cố định | hints | — | — | không | — | w3-solutions | Fixed Mechanic |
| W3-04 | F | dial thanh chắn | hướng MỞ | cố định | nhãn | vách băng | — | có (hướng đúng) | thấp | w3-solutions | Randomized Answer |
| W3-05 | B | biển phân nhánh | đường dưới đúng | cố định | biển | CP2 | — | có (nhánh đúng, kèm bậc về) | trung bình: nhánh cụt phải có bậc về | w3-solutions | Validated Variant |
| W3-05 | C | mê cung (p3–p6, o1, o2) | sơ đồ + hai ngã | ● rồi ◆ | đài cao | CP3 | — | có (2 × 2) | thấp | w3-solutions | Randomized Answer |
| W3-05 | D | w3e-crystal (o3–o5) | tinh thể + 2 gương | cố định | tia | CP4 | crystal → beam | có | trung bình | w3-solutions | Validated Variant |
| W3-05 | I | w3e-final (o11–o18) | ba chốt tổng hợp | cố định | — | CP7 | gió → lift → latch → beam → latch → nút | có (hướng gió, gương) | trung bình | w3-solutions | Validated Variant |
| W3-05 | H | Ice Race / Snowflake Rush | mini | — | — | tùy chọn | — | Ice Race redesign (Phase 5) | thấp | w3 mini | Validated Variant |

### 1.5 Tổng hợp

| | World 1 | World 2 | World 3 |
|---|---|---|---|
| Randomized Answer | **3 (đã làm)** | 9 (5 mật mã, 3 ghi nhớ, Memory Battle) | ~6 (bản đồ ×2, dò băng, mê cung, ghép tinh thể, hướng thanh chắn) |
| Validated Variant | 0 | 3 cân | ~6 (gương ×3, cầu tuyết, phân nhánh, chuỗi cuối) + Ice Race |
| Fixed Mechanic | còn lại | còn lại | còn lại |

---

## 2. Randomized Puzzle Engine (Phase 2)

Code nằm trong `public/engine.js`, phần "Randomized Puzzle Engine". Đây là phần mở rộng trên engine cũ, không viết lại engine.

- **Dữ liệu biến thể**: đối tượng trong màn (puzzle, obstacle, biển, mini) có thể có `vary: [patch, …]`.
  - Biến thể 0 là bản gốc; biến thể k là bản gốc ghép với `patch[k-1]`.
  - Khóa chọn là `vkey` hoặc `id`. Các đối tượng cùng `vkey` đổi đồng bộ, nên bia, bản đồ, nút và điều kiện giải đều lấy từ cùng một nguồn.
- **Không sửa template**: mỗi bản ghép được dựng một lần, đóng băng (`Object.freeze`) và cache theo đối tượng gốc (`WeakMap`). Engine, phần vẽ (`drawPuzzles` → `pzList()`) và test đều đọc qua cùng hàm `vv()` / `pzList()`.
- **Trạng thái của lượt**: `pv = {khóa: chỉ số}` và `seed`.
  - Hai giá trị này nằm trong snapshot, nhưng chỉ ở màn có biến thể. Màn cũ không tốn thêm byte nào.
  - Online: server chọn biến thể, client nhận qua `loadState` và không tự random.
- **Lượt mới chọn lại biến thể**: Chơi lại màn (`reset`), sang màn (`next`), chọn màn (`setLevel`).
- **Giữ nguyên biến thể**:
  - Retry Checkpoint.
  - Retry khi chưa có checkpoint (dùng `reset(true)`, cùng lượt).
  - Hồi sinh, nhập sai.
  - Reconnect (snapshot).
- **Không lặp đáp án**: khi có seed thật, lượt mới so sánh **đáp án thực tế** (`seq` / `ans` / cả patch), không chỉ chỉ số. Nếu trùng lượt trước của cùng màn trong engine (phòng) đó thì chọn biến thể khác.
- **Nguồn seed**:

  | Môi trường | Nguồn |
  |---|---|
  | Server | `crypto.randomInt`, riêng từng phòng (`server.js` → `roomGame`) |
  | Chơi cùng thiết bị / một mình | `Math.random` của chính máy, trong `app.js`. Chỉ có một engine nên không có hai client lệch nhau. |
  | Test (không đặt gì) | Xác định theo id màn, không phụ thuộc lịch sử, nên hai engine chạy song song luôn khớp |

- **QA**:
  - Seed cố định: `?seed=123` (local) hoặc `TWO_PAWS_SEED=123` (server).
  - Ép biến thể: `?pv=w1c-code:2,w1e-code:0`.
  - Engine API: `setSeed`, `seedEntropy`, `forceVariant`.
- **Không tự mở cổng**: sinh biến thể không đụng tới `pz` (trạng thái giải). Test kiểm tra mọi biến thể vừa sinh đều chưa giải và cổng còn đóng.
- **Sổ điểm**: không đổi luật cũ.
  - Retry giữ ledger.
  - Giải lại sau Retry không được cộng lần hai (`ledger.solved`).

---

## 3. World 1 Upgrade (Phase 3) — Puzzle Variant Catalog

Ba puzzle nhẹ, mỗi cái một kiểu theo brief. Địa hình, checkpoint và cơ chế chính giữ nguyên; chỉ thêm gốc cây (bục cao 60) và một cổng. Cả ba thưởng đội 50 điểm, một lần mỗi lượt.

| Puzzle | Vị trí | Kiểu | Ai đọc / ai nhập | Biến thể (đáp án) | Số biến thể |
|---|---|---|---|---|---|
| `w1b-myst` | W1-02 khu C, sau dải chông, trước CP3 | Công tắc bí ẩn: 3 gốc "?", một gốc mở cổng | không có gợi ý / ai cũng nhập (phải nhảy lên gốc) | ☀ · ✿ · ☾ | 3 |
| `w1c-code` | W1-03 khu B, sau giếng bập bênh, trước CP2 | Công tắc theo thứ tự biểu tượng | bảng mã ai cũng đọc / Hổ nhập | ▲■● · ●▲■ · ●■▲ · ■▲● | 4 |
| `w1e-code` | W1-05 khu E, đầu khu, trước công tắc phối hợp | Quan sát gợi ý và phối hợp | chỉ Gấu đọc / chỉ Hổ nhập | ☀✿☾ · ☾☀✿ · ☾✿☀ · ✿☀☾ | 4 |

**Ràng buộc thiết kế** (đều có test kiểm tra):
- **Thứ tự có nghĩa**: bỏ thứ tự trái→phải và phải→trái. Nếu không bỏ, đi một mạch qua dãy gốc cây là tự giải.
- **Gốc cao 60**: đi dưới đất không tính là nhập. Gấu (cao 82) và Hổ đều nhảy lên được.
- **Khe giữa hai gốc ≥ 44, rộng hơn thân Hổ (40)**: Hổ xuống đất được giữa hai gốc, không bị buộc bước sang gốc khác.
- **Bố trí cổng**: cổng mới không chạm chỗ hồi sinh và không cắt checkpoint. Retry ở checkpoint sau đó giữ puzzle đã giải.
- **Nhập sai**: xóa chuỗi và báo nhẹ ("Không phải gốc này…" / "Sai thứ tự…"). Không chết, không trừ điểm.
- **Không biến World 1 thành World 2**:
  - Chuỗi ngắn (1–3 ký hiệu), không có bia nhiều phần, không có ghi nhớ.
  - W1-01 (màn nhập môn) và W1-04 giữ nguyên.

Ảnh: `docs/evidence/replay/w1-02-cong-tac-bi-an-sai.jpg`, `w1-03-ma-thu-tu.jpg`, `w1-05-gau-doc-ho-nhap.jpg`, `resp-844x390-w1-05.jpg`, `resp-390x844-w1-05.jpg`.


## 3b. World 2 Upgrade (Phase 4) — Puzzle Variant Catalog

Random hóa cả 12 điểm đố của World 2: 5 mật mã, 3 ghi nhớ, Memory Battle và 3 cân. **Không đổi hình học nào**: nút, bục, bia, cân, hộp giữ nguyên vị trí và kích thước. Khối lượng vật lý toàn hệ thống giữ nguyên: Gấu 3, Hổ 1, hộp 2.

### Mật mã và ghi nhớ: đổi ký hiệu trên nút + chuỗi, đồng bộ mọi chỗ hiển thị
- Mỗi biến thể là một cặp (ký hiệu đặt lên từng nút, chuỗi đáp án). Nút đứng yên; ký hiệu trên nút đổi theo biến thể.
- **Đáp án thực tế** (`ans`) là thứ tự VỊ TRÍ nút phải bước, ví dụ `2013` = nút thứ 3, 1, 2, 4 tính từ trái. Các biến thể trong cùng một puzzle khác nhau ở `ans`, không chỉ ở ký hiệu. Test "không lặp đáp án" so sánh `ans`.
- **Bia nhiều phần đổi cùng lúc**: W2-02 hai bia, W2-04 hai bia, W2-05 ba bia. Mỗi bia hiện các vị trí `nums` của chính chuỗi của biến thể. Vẽ và luật cùng đọc `pzList()`, nên không thể lệch.
- **Loại thứ tự đi một mạch** (trái→phải, phải→trái). Nếu không loại, đi qua dãy nút là tự giải.
- **Ghi nhớ 5 ký hiệu (W2-05)**: có ký hiệu lặp nhưng không lặp liền nhau, và dùng đủ 4 ký hiệu. Gấu nhớ nửa đầu (3), Hổ nửa sau (2).
- **Danh mục cố định, không Math.random**: sinh bằng PRNG theo Puzzle ID trong `levels.js` (`symSets`). Engine chọn một biến thể theo seed của lượt.
- **Nhập được với hình học hiện tại**: mỗi biến thể đều được chạy bằng input thật. Hổ nhảy qua nút ở giữa để tới nút không kề; nhảy kép khi xa. W2-01 B là nút dưới đất: đi bộ qua nút sẽ nhập nhầm, nên thứ tự không kề phải nhảy qua.

| Puzzle | Màn · khu | Nút | Người nhập | Số biến thể | Đáp án (thứ tự vị trí nút) |
|---|---|---|---|---|---|
| `w2a-code` | W2-01 B | 3 nút dưới đất | Hổ | 4 | 021 · 120 · 102 · 201 |
| `w2a-mem` | W2-01 F | 4 bục | ai cũng được | 8 | 1302 · 2103 · 0132 · 2301 · 1023 · 3201 · 3021 · 0312 |
| `w2b-code` | W2-02 B (2 bia) | 4 bục | ai cũng được | 8 | 0231 · 2301 · 2130 · 0132 · 2013 · 3021 · 3120 · 2031 |
| `w2b-mem` | W2-02 F | 4 bục (2 bục cao chỉ Hổ với tới) | ai cũng được | 8 | 3102 · 0132 · 1230 · 2103 · 1032 · 3021 · 2013 · 2301 |
| `w2c-code` | W2-03 G | 3 bục | Hổ | 4 | 102 · 120 · 201 · 021 |
| `w2d-code` | W2-04 C (2 bia) | 3 bục nặng | Gấu | 4 | 021 · 201 · 120 · 102 |
| `w2e-code` | W2-05 B (3 bia) | 4 bục | Hổ | 8 | 3021 · 2013 · 2103 · 0321 · 2130 · 3012 · 0312 · 3201 |
| `w2e-mem` | W2-05 F | 4 bục, chuỗi 5 | Gấu 3 + Hổ 2 | 8 | 23013 · 20231 · 23130 · 23101 · 31012 · 20312 · 01032 · 23210 |
| `w2b-memo` | W2-02 Memory Battle (mini, tùy chọn) | 2 dãy 4 bục | mỗi người một dãy | 8 | 1023 · 3120 · 0312 · 1203 · 2031 · 0213 · 0132 · 1032 |

Với mật mã 3 nút, chỉ có 4 thứ tự hợp lệ (6 hoán vị trừ 2 thứ tự đi một mạch). Danh mục đã phủ hết.

**Memory Battle**: hai dãy nút của Gấu và Hổ luôn cùng ký hiệu theo vị trí. Engine chọn biến thể qua `miniAll()` / `miniCfg()` (đã đi qua `vv`), và vẽ cũng đọc `miniAll()`.

### Cân: 4 mẫu hợp lệ trên cùng hình học
Hộp luôn được đẩy lên bàn A (như lời giải cũ). Biến thể chỉ đổi **số cần** (`need`) và **đá đặt sẵn** (`base`, tải cố định, không phải vật thể). Đá đặt sẵn vẽ trên đĩa cân treo kèm con số, không bị hộp che. Badge `x / need` ở hai bên vẫn như cũ.

| Mẫu | Bàn A | Bàn B | Cần | Cách giải |
|---|---|---|---|---|
| 0 (gốc) | hộp 2 + Hổ 1 | Gấu 3 | 3 | Gấu sang B, Hổ lên hộp |
| 1 | hộp 2 + đá 1 | Gấu 3 | 3 | Gấu sang B; **Hổ đứng ngoài** (Hổ lên hộp là lệch) |
| 2 | hộp 2 + đá 2 | Gấu 3 + Hổ 1 | 4 | Gấu sang B, **Hổ ngồi trên đầu Gấu** |
| 3 | hộp 2 + Gấu 3 | đá 4 + Hổ 1 | 5 | **Gấu đứng trên hộp**, Hổ sang B |

Test kiểm bằng cách liệt kê mọi cách đặt Gấu / Hổ / hộp:
- mẫu nào cũng có lời giải;
- cân trống, chỉ có hộp, hay thiếu Gấu thì không bao giờ cân.

Mỗi mẫu được chạy bằng input thật ở cả ba cân (W2-01 E, W2-02 D, W2-03 B).

Gợi ý cân đã viết lại, không còn đáp án cứng: "Xếp hai bàn cho bằng số cần trên cân (Gấu 3, Hổ 1, hộp 2, đá ghi sẵn số)". Gợi ý W2-03 G bỏ chuỗi "■ ▲ ●".

Ảnh: `docs/evidence/replay/w2-02-ma-ghep-doi-bien-the.jpg` (bia 1 hiện ☾ ■ của biến thể 5; nút đổi thành ■ ▲ ● ☾), `w2-02-can-mau-2-da-ghi-so.jpg` (mẫu 2: đá 2 trên đĩa A, Gấu cõng Hổ, 4/4), `resp-375x812-w2-02-can.jpg`.

## 3c. World 3 Upgrade (Phase 5) — Puzzle Variant Catalog

Random hóa 12 nhóm ở 4/5 màn World 3. Nhiều vật cùng một khóa (`vkey`) luôn lấy **cùng chỉ số biến thể**: ô băng + bản đồ, gương + đá xoay + đầu nhận, sơ đồ + chốt. Mọi patch trong cùng nhóm mang cùng nhãn đáp án `ans`, nên test "không lặp đáp án" so đáp án thực tế chứ không so số thứ tự. Engine thêm `obCfg()` (cấu hình chướng ngại theo biến thể, có memo) và `signList()` (bảng chữ theo biến thể). Hình vẽ và luật đọc cùng một nguồn.

| Màn | Khu | Khóa | Loại | Biến thể | Cái gì đổi |
|---|---|---|---|---|---|
| W3-01 | E | w3a-ball | cầu tuyết lăn (2 đá xoay) | 3 | nấc ban đầu của hai đá: cần xoay cả hai / chỉ thanh chắn / chỉ cầu gỗ |
| W3-01 | F | w3a-map | ô băng hai tầng + bản đồ | 8 | tầng chắc của từng đoạn (D/T × 3); bản đồ trên đài ghi đúng mẫu |
| W3-01 | G | w3a-race | Ice Race đổ dốc | 4 | bố trí vùng tăng tốc / tuyết dày |
| W3-02 | C | w3b-light1 | phản xạ ánh sáng (3 gương) | 3 | vị trí đầu nhận (cao / sát đất / bên trái) + nấc gương ban đầu |
| W3-02 | F | w3b-shards | ghép tinh thể (3 mảnh) | 6 | hoán vị hình trên 3 ổ |
| W3-02 | G | w3b-light23 | hai mạng gương nối tiếp | 4 | đầu nhận mạng 1 và mạng 2 (phải/trái × phải/trái) |
| W3-03 | A | w3c-probe | dò băng (Hổ đứng thử) | 8 | tầng chắc của từng đoạn |
| W3-03 | B | w3c-map | đường băng theo bản đồ | 8 | tầng chắc + bản đồ |
| W3-05 | C | w3e-maze | mê cung băng (2 ngã) | 4 | ký hiệu đúng ở mỗi ngã (● / ◆); sơ đồ và chốt đổi cùng |
| W3-05 | D | w3e-crystal | gương + khối tinh thể | 3 | vị trí pha lê nhận (phải / trái / trên cao) + nấc gương |
| W3-05 | H | w3e-race | Ice Race đổ dốc | 4 | như W3-01 G |
| W3-05 | I | w3e-final | ba chốt cuối (gương trên gờ gió) | 2 | đầu nhận dưới / trên |

**Không random hóa** (để Fixed, có lý do): W3-04 (cơ chế theo nhịp gió/tuyết lở, chỉ một đá xoay hai nấc, đổi nấc là đổi đáp án hiển nhiên); đá xoay tuyết lở W3-05 E; bảng rẽ nhánh W3-05 B; mảnh tinh thể đơn W3-02 B và mảnh kho báu W3-05 (một ổ, không có hoán vị).

### Phản xạ ánh sáng: lời giải thật sự khác nhau
Gương lấy hướng từ nấc đá xoay (`/` hoặc `\`). Test thử **mọi tổ hợp nấc gương** trong engine thật, cho mỗi biến thể:
- vừa sinh thì tia chưa tới đầu nhận;
- có ít nhất một lời giải;
- tập lời giải của các biến thể khác nhau (W3-02 G so cả hai mạng gộp lại).

| Nhóm | Lời giải (bit = nấc từng gương) |
|---|---|
| w3b-light1 | v0: 110 · v1: 111 · v2: 100 hoặc 101 |
| w3b-light23 | mạng 2: 11 / 10 · mạng 3: 1 / 0 |
| w3e-crystal | 11 / 10 / 00 hoặc 01 |
| w3e-final | 1 / 0 |

Đá xoay gương không còn tô xanh "đúng" (`ok: -1`): trước đây màu xanh lộ đáp án của từng gương.

### Ô băng và bản đồ
8 mẫu D/T (mỗi đoạn đúng **một** tầng chịu được Gấu). Bản đồ "1 · DƯỚI / 2 · TRÊN / …" sinh từ cùng mẫu với ô. Ở W3-03 A, Hổ đứng thử thì ô lộ chắc / mỏng mà không vỡ.

### Ice Race v2 (đổ dốc)
Thay cho đường đua đi–về cũ (W3-01 G, W3-05 H):
- **Đổ dốc một chiều**: đỉnh phẳng → dốc băng trơn có **quán tính** (grip thấp, lực kéo xuống dốc) → chân dốc tuyết nén. Về tới cờ là xong một lượt, đưa về vạch xuất phát; 2 lượt là về đích.
- **Chướng ngại**: hai rào thấp trên dốc.
- **Lối tắt**: bục tuyết trên chân dốc (cả Gấu và Hổ nhảy lên được).
- **Vùng tăng tốc** (mũi tên vàng, ×1,5–1,6) và **tuyết dày** (×0,45). Vùng chỉ tác dụng khi chân trên mặt đường đua, không tác dụng trên bục tắt. Bố trí vùng là phần đổi theo biến thể, nên **tuyến nhanh nhất đổi theo lượt**: vùng tuyết dày dưới bục thì lên bục nhanh hơn, vùng tăng tốc dưới bục thì đi dưới nhanh hơn.
- **Cân bằng hai vai**: trong ván, cả hai cùng tốc độ, cùng độ trơn, **cùng lực nhảy (bằng Gấu), Hổ không nhảy kép, không Dash**. Đo bằng bot (giữ phải, nhảy trước rào), thời gian 2 lượt:

| Biến thể | Đi dưới: Gấu / Hổ | Lên bục: Gấu / Hổ | Tuyến nhanh hơn |
|---|---|---|---|
| 0 | 4,62 s / 4,78 s | 3,53 s / 3,68 s | bục |
| 1 | 3,22 s / 3,37 s | 3,53 s / 3,68 s | dưới |
| 2 | 3,22 s / 3,37 s | 3,53 s / 3,68 s | dưới |
| 3 | 4,58 s / 4,75 s | 3,50 s / (bot Hổ trượt bục) | bục |

  Chênh hai vai 3–5% (Hổ hẹp hơn nên tâm tới cờ muộn hơn vài px). Đây là thời gian bot, không phải thời gian người chơi.
- Ô THOÁT đặt giữa chân dốc và bục (trước cờ; qua cờ là tính về đích), không vùng nào của biến thể phủ lên. Lời giới thiệu và tiêu đề riêng: "⛸ ICE RACE · ĐỔ DỐC".
- Mini game vẫn **tùy chọn**: đường chính không đi qua đấu trường.

Gợi ý không còn lộ đáp án cứng: W3-02 khu 3 trước ghi "tới đầu nhận trên cao", nay ghi "tới đầu nhận (vị trí đổi mỗi lượt)".

Ảnh:
- `docs/evidence/replay/w3-01-ice-race-do-doc.jpg`: biến thể 0, dốc, rào, vùng TĂNG TỐC, TUYẾT DÀY dưới bục, ô THOÁT.
- `w3-02-guong-dau-nhan-ben-trai.jpg`: w3b-light1 biến thể 2, đầu nhận thấp bên trái.
- `w3-01-ban-do-bang-tren-duoi-tren.jpg`: w3a-map biến thể 5, Hổ trên đài đọc "1 · TRÊN / 2 · DƯỚI / 3 · TRÊN".

## 3d. Visual & Audio Polish (Phase 6)

Giữ nguyên phong cách Flat 2D Mini Mochi, End Screen v3.1 và Campsite System. Không đổi engine, luật chơi hay transport.

### Âm thanh (`public/audio.js`, mới)
- **Tự tổng hợp bằng Web Audio**: không có tệp âm thanh, không tải gì từ ngoài, nên không vướng giấy phép. Test kiểm `public/` không có .mp3/.ogg/.wav và `audio.js` không gọi `fetch` / `new Audio` / URL.
- **Hiệu ứng** sinh ra từ thay đổi trạng thái giữa hai khung hình. Chỉ đọc biến của engine, nên chạy giống nhau ở Online (trạng thái từ server), Solo và Local, và không gửi gì lên mạng:
  - Gấu nhảy, Hổ nhảy, nhảy kép, Dash, dậm, đáp đất, chết;
  - nhặt vật phẩm (vật phẩm lớn có tiếng riêng);
  - nhập ký hiệu, nhập sai, giải xong puzzle, xoay đá / gạt cần / bước lên nút, cổng mở;
  - checkpoint, sang khu;
  - mini game: đếm ngược, xuất phát, kết thúc;
  - về đích.
- **Nhạc nền** theo World: World 1 Rừng (sáng, nảy), World 2 Hang đá (trầm, có tiếng vọng), World 3 Thung lũng băng (chuông trong). Tutorial dùng nhạc World 1. Trong mini game, nhịp nhạc nhanh hơn 15%. Khi Tạm dừng nhạc nhỏ lại; ở lửa trại nhạc nhỏ hơn nữa, kèm tiếng lửa tí tách và âm môi trường riêng: chim rừng, giọt nước trong hang, gió tuyết.
- Trình duyệt không có Web Audio thì game vẫn chạy, chỉ không có tiếng (có test).

### Cài đặt (mới)
- Nút **⚙ Cài đặt** ở Menu chính và trong menu Tạm dừng.
- Hai thanh trượt **Nhạc nền** (mặc định 55%) và **Hiệu ứng** (80%); kéo về 0 là tắt. Có nút nghe thử.
- Ô **🔍 Phóng to khung chơi khi cầm điện thoại dọc** (mặc định bật).
- Lưu trên thiết bị (`twopaws.audio.v1`, `twopaws.view.v1`). Không đụng tới tiến trình (`PROGRESS_KEY`) hay kết quả World.

### Gợi ý ngắn hơn, không đọc như lời giải
- Viết lại 75 gợi ý khu và 5 lời giới thiệu màn dài hơn 110 ký tự. Trước: trung bình 129, dài nhất 228 ký tự. Sau: trung bình 89, dài nhất 109; bong bóng tối đa 2 dòng.
- Gợi ý nói **mục tiêu và cơ chế** (nút nào làm gì, vật nào nặng), không kể từng bước "Gấu làm X rồi Hổ làm Y".
- Test: mọi gợi ý Tutorial + World 1–3 ≤ 110 ký tự, và không có dãy ký hiệu mật mã nào trong gợi ý.
- **Vị trí**: trên màn hình ngang / desktop, gợi ý nằm trên dải đất cuối khung (nhân vật không xuống dưới mặt đất), không che bia, bảng, cần gạt. Cỡ chữ co theo bề rộng khung. Thông báo ngắn (checkpoint, sai thứ tự…) vẫn ở trên. Màn hình dọc: gợi ý nằm phía trên khung chơi như trước. Đã sửa lỗi đã biết "bia W2-02 trên gờ cao bị bong bóng che" (ảnh `p6-w2-02-goi-y-khong-che-bia.jpg`).

### Mobile Portrait
- Khung chơi **phóng to ×1,6** theo chiều cao còn trống (375×812: cao 281 px, trước là 176 px). Hai bên bị cắt, khung **tự lia theo nhân vật đang điều khiển**. Ở Chơi cùng thiết bị, khung lia theo điểm giữa hai bạn.
- Chỉ là cách hiển thị canvas (CSS). Camera theo khu, va chạm, luật và Online không đổi. Tắt được trong Cài đặt. Tự tắt ở màn hình ngang, desktop và màn lửa trại.

### Thông báo hoàn thành World
- Trước: thắng màn cuối World luôn ghi "Hoàn thành World N!", kể cả khi thiết bị chỉ có số liệu 1/5 màn (vào thẳng màn 5, xóa tiến trình, đổi máy).
- Sau: chỉ ghi "Hoàn thành World N!" khi có kết quả thắng của **mọi màn** trong World. Thiếu số liệu thì ghi "Màn cuối World hoàn thành · Về tới cuối World N!", kèm ghi chú "Tổng chỉ gồm x/5 màn…"; tiêu đề Tổng kết ghi "(x/5 màn có số liệu)". Danh hiệu cả World vẫn chỉ có khi đủ số liệu, như trước.

### World 3: môi trường và độ tương phản
- Mỗi màn một nền (chỉ trang trí, `bg` trong `levels.js`):
  - W3-01: thung lũng gốc;
  - W3-02: hang băng;
  - W3-03 **hồ băng**: mặt hồ phẳng có vệt sáng;
  - W3-04 **bão tuyết**: trời xám, mây mù trôi, tuyết rơi dày và nhanh;
  - W3-05 **hoàng hôn trên đỉnh**: trời hồng, núi cao hơn, cực quang nhạt.
- **Bục băng tương phản hơn**: thêm viền xanh đậm, bóng đổ dưới đáy và dải đậm ở mép dưới. Áp dụng cho bục băng, ô băng hai tầng và cầu băng. Bục tuyết có bóng đổ.
- Tắt "giảm chuyển động" thì mây và tuyết đứng yên, như các hiệu ứng khác.

Ảnh trong `docs/evidence/replay/`:
- `p6-cai-dat-am-luong.jpg`
- `p6-portrait-375x812-zoom.jpg`
- `p6-landscape-844x390-goi-y.jpg`
- `p6-w2-02-goi-y-khong-che-bia.jpg`
- `p6-cuoi-world-thieu-so-lieu.jpg`
- `p6-w3-03-ho-bang-tuong-phan.jpg`
- `p6-w3-04-bao-tuyet.jpg`
- `p6-w3-05-hoang-hon.jpg`

---

## 4. Kiểm thử

### 4.1 Baseline (trước khi sửa)
- Commit `624c5a8`, `npm test`: **Pass 664/664 Node + integration Pass (EXIT 0)**.

### 4.2 Test mới
- **`tests/replay.test.js`** (38 test):
  - **Catalog**: mỗi biến thể đều có nút cho mọi ký hiệu, không trùng đáp án, không phải thứ tự đi một mạch, gốc có bục, khe đủ rộng.
  - **Exhaustive bằng input thật**: 11 biến thể × coop và solo = 22 lượt. Engine server (game-core) và engine client (game.js) chạy song song và so snapshot từng tick. Mỗi lượt đi hết màn tới lửa trại, không hồi sinh.
  - **Seed**:
    - 1.000 lượt sinh cho mỗi puzzle; cùng seed cho cùng chuỗi, khác seed cho chuỗi khác.
    - Mọi biến thể đều trong phạm vi.
    - **0 lần lặp đáp án ở lượt kế**.
    - Phân bố đều (±40%).
    - Seed cố định (QA) và ép biến thể (QA).
  - **Theo lượt**:
    - Retry, Retry Checkpoint, hồi sinh, nhập sai đều giữ đáp án.
    - Chơi lại màn: 30 lượt liên tiếp không lặp.
    - Reconnect (loadState) nhận đúng biến thể và chuỗi nhập dở của server.
    - Vừa sinh thì cổng còn đóng.
    - Retry rồi giải lại không cộng điểm lần hai.
  - **Phòng độc lập**: hai engine khác seed thì độc lập; reset phòng A không đổi phòng B. Template `levels.js` không bị sửa.
- **`tests/online-replay.test.js`** (2 test, server thật + SSE):
  - Hai client cùng phòng nhận cùng `pv` và `seed`.
  - Chơi lại màn 4 lần, đáp án đổi mỗi lần.
  - Retry giữ đáp án. Ngắt SSE rồi nối lại vẫn cùng đáp án.
  - Hai phòng khác seed; reset phòng A không đổi phòng B.

### 4.3 Seed coverage (1.000 lượt Chơi lại, entropy mulberry32 seed 12345)

| Puzzle | Biến thể | Số lần mỗi biến thể | Lặp đáp án ở lượt kế |
|---|---|---|---|
| w1b-myst | 3 | 336 / 321 / 343 | 0 |
| w1c-code | 4 | 246 / 239 / 264 / 251 | 0 |
| w1e-code | 4 | 250 / 234 / 261 / 255 | 0 |
| w2a-code | 4 | 248 / 255 / 261 / 236 | 0 |
| w2a-scale | 4 | 235 / 267 / 245 / 253 | 0 |
| w2a-mem | 8 | 108 / 127 / 139 / 123 / 126 / 135 / 123 / 119 | 0 |
| w2b-code | 8 | 124 / 134 / 117 / 128 / 113 / 131 / 132 / 121 | 0 |
| w2b-scale | 4 | 258 / 251 / 247 / 244 | 0 |
| w2b-mem | 8 | 129 / 128 / 127 / 125 / 116 / 116 / 135 / 124 | 0 |
| w2b-memo | 8 | 124 / 129 / 126 / 128 / 116 / 124 / 119 / 134 | 0 |
| w2c-scale | 4 | 239 / 270 / 236 / 255 | 0 |
| w2c-code | 4 | 263 / 244 / 233 / 260 | 0 |
| w2d-code | 4 | 242 / 265 / 257 / 236 | 0 |
| w2e-code | 8 | 136 / 120 / 137 / 134 / 116 / 128 / 106 / 123 | 0 |
| w2e-mem | 8 | 113 / 123 / 122 / 138 / 130 / 131 / 129 / 114 | 0 |
| w3a-ball | 3 | 339 / 328 / 333 | 0 |
| w3a-map | 8 | 127 / 125 / 118 / 136 / 128 / 125 / 121 / 120 | 0 |
| w3a-race | 4 | 253 / 234 / 273 / 240 | 0 |
| w3b-light1 | 3 | 314 / 340 / 346 | 0 |
| w3b-shards | 6 | 166 / 152 / 176 / 161 / 184 / 161 | 0 |
| w3b-light23 | 4 | 239 / 241 / 255 / 265 | 0 |
| w3c-probe | 8 | 117 / 122 / 135 / 124 / 128 / 133 / 129 / 112 | 0 |
| w3c-map | 8 | 125 / 139 / 126 / 123 / 132 / 103 / 129 / 123 | 0 |
| w3e-maze | 4 | 246 / 266 / 239 / 249 | 0 |
| w3e-crystal | 3 | 333 / 331 / 336 | 0 |
| w3e-final | 2 | 500 / 500 | 0 |
| w3e-race | 4 | 265 / 236 / 249 / 250 | 0 |

### 4.4 Regression
- Test cũ phải sửa: `tests/collectibles.test.js`, "màn cũ (Tutorial, World 1) không có sổ điểm".
  - W1-02, W1-03, W1-05 giờ có puzzle nên có sổ điểm.
  - Test đổi thành: màn không tính điểm (Tutorial, W1-01, W1-04) không mang sổ, màn có puzzle thì có.
- Lời giải cũ `tests/helpers/solutions.js` (W1-02, W1-03, W1-05) có thêm bước nhập mã. Bước này đọc biến thể từ snapshot, không viết cứng đáp án.
- `tests/helpers/solutions.js` W1-03: nhánh "sau Retry ở CP3" trước đây bắt Gấu đi lên trước Hổ 70 px, tức là bước ra sát mép vực. Lời giải chỉ đúng khi bệ tự chạy tình cờ đang đỗ ở bờ này. Puzzle mới làm lệch nhịp nên lỗi này lộ ra. Đã sửa: Hổ nhảy thẳng lên đầu Gấu tại chỗ hồi sinh. Lỗi nằm ở lời giải test, không phải ở màn chơi.
- World 1 (Phase 3): `npm test` Pass 704/704 Node + 34/34 integration (EXIT 0). Baseline là 664; 40 test mới là 38 replay + 2 online-replay.
- **World 2 (Phase 4)**:
  - Lời giải `tests/helpers/w2-solutions.js` không còn viết cứng `[x, ký hiệu]`. Hai hàm chung đọc biến thể của lượt từ snapshot:
    - `K.code`: nhảy tới tâm nút, nhảy qua nút ở giữa, Hổ nhảy kép khi xa;
    - `K.scale`: đi theo mẫu cân.
  - `tests/helpers/w2-mini.js` (Memory Battle) cũng đọc biến thể.
  - Hai lỗi lời giải test lộ ra khi chạy mọi biến thể, đều không phải lỗi màn chơi:
    - W2-05 F: Gấu dừng ngay dưới bục, nên Hổ đáp nhầm lên đầu Gấu. Sửa: Gấu ra khỏi dãy bục.
    - W2-03 B đường phụ: với mẫu cân 1/3, Hổ không ở trên hộp để nhảy lấy pha lê. Sửa: Hổ về hộp từ phía đang đứng.
  - Kiểm thêm ngoài test: đi cả đường phụ với mọi biến thể của 5 màn, tất cả Pass.
  - **`npm test` cuối: Pass 802/802 Node + 34/34 integration (EXIT 0).** 98 test mới so với World 1:
    - `tests/replay.test.js` từ 38 lên 135 test. Gồm catalog cho 12 điểm đố W2, 12 test seed 1.000 lượt, 56 lượt exhaustive (28 × coop/solo), luật cân / bia / danh mục, Retry / CP / hồi sinh / Chơi lại cho 5 màn, và reconnect Memory Battle.
    - `tests/online-replay.test.js` từ 2 lên 3 test (thêm W2-02).
- **World 3 (Phase 5)**:
  - Lời giải `tests/helpers/w3-solutions.js` đọc biến thể từ snapshot:
    - `dialTo` xoay đá tới nấc cần;
    - `mirrorWant` tra bảng lời giải gương;
    - `crossTiles` đi theo mẫu ô;
    - mê cung đọc sơ đồ;
    - ghép tinh thể đọc ổ.
  - `tests/helpers/w2-mini.js` hỗ trợ đua một chiều.
  - Lỗi lời giải test lộ ra khi chạy mọi biến thể, không phải lỗi màn:
    - W3-01 E đường phụ: khi cầu gỗ đã phủ rãnh từ đầu, Gấu không lấy được bông tuyết trong rãnh. Sửa: Hổ mở rãnh trước, rồi đứng ở mép phải đá để không bị Gấu cõng theo.
    - `dialTo` đọc nấc trước khi lần dậm được xử lý. Sửa: chờ 0,05 s.
  - Test chống lách cũ ở `tests/world3.test.js` (W3-01 F, W3-03 A, W3-05 C) kiểm luật trên đáp án gốc, nên nay ép biến thể 0. Mọi biến thể khác được kiểm ở `replay.test.js` (ô sai vỡ, ô đúng không vỡ, nút sai không mở chốt).
  - Thêm vào `tests/replay.test.js`:
    - catalog W3: số biến thể, nhóm đồng bộ, ô/bản đồ, gương thử mọi tổ hợp, mê cung, tinh thể, cầu tuyết;
    - chống lách theo từng biến thể;
    - Ice Race v2: hai vai chênh ≤ 10%, tuyến nhanh nhất đổi theo biến thể;
    - exhaustive W3: 2 × (8 + 6 + 8 + 4) = 52 lượt coop/solo, lượt lẻ đi cả đường phụ và mini game;
    - 12 test seed 1.000 lượt;
    - Retry / Chơi lại cho W3.
  - `tests/online-replay.test.js`: thêm W3-02 (gương + ghép tinh thể) qua server thật.
  - Ngoài test: đi cả đường phụ (EXTRAS) và mini game với mọi biến thể, coop và solo: Pass.
  - **`npm test` cuối: Pass 922/922 Node + 34/34 integration (EXIT 0).** 120 test mới so với World 2 (802).
- **Phase 6**: thêm `tests/polish.test.js` (7 test: độ dài gợi ý, không lộ chuỗi mã, audio không dùng tệp ngoài, lưu/kẹp âm lượng, chạy êm khi không có Web Audio, server phục vụ `audio.js`, nền World 3). `tests/integration.py` kiểm thêm `/audio.js` được phục vụ đúng kiểu. **`npm test`: Pass 929/929 Node + 34/34 integration (EXIT 0).**

### 4.5 Not Tested
- Playtest người thật (mọi World): thời lượng, độ khó, chỗ gây khó hiểu, số lần thử lại.
- Nghe thử âm thanh trên loa / tai nghe thật; cảm ứng và FPS trên điện thoại thật.
- Chơi hết một màn từ đầu tới cuối qua Online thật bằng hai máy (test online chơi từng khu qua server thật, không chơi hết màn W2/W3).

(Mục dưới là ghi chép Not Tested từ Phase 3, giữ nguyên.)
- Playtest người thật (người chưa biết lời giải): thời lượng, độ khó, chỗ gây khó hiểu, số lần thử lại.
- Cảm ứng thật trên điện thoại; FPS và độ trễ online trên thiết bị thật.
- Online qua mạng thật cho toàn bộ W1-02/03/05. Test online dùng server thật nhưng chỉ kiểm tra biến thể, Retry và reconnect, không chơi hết màn qua mạng.
- ~~Disconnect giữa lúc đang nhập mã qua server thật~~: đã có test ở Phase 7 (`online-puzzles.test.js`).

---

## 4b. Phase 7: Báo cáo kiểm thử tổng

### Baseline (trước khi sửa trong Phase 7)
`npm test` trên code cuối Phase 6: **Pass 929/929 Node + 34/34 integration (EXIT 0)**, 562 giây.

### Đối chiếu yêu cầu với bằng chứng

| Yêu cầu Phase 7 | Bằng chứng | Kết quả |
|---|---|---|
| Đủ 15 màn Adventure World 1–3 | `world1-levels`, `world1`, `world2`, `world3`: mỗi màn chơi bằng input thật tới lửa trại, coop + solo, server + client so từng tick | Pass |
| Mọi biến thể có lời giải hợp lệ | `replay.test.js` exhaustive: W1 (11 × 2 chế độ), W2 (28 × 2), W3 (26 × 2). Gương thử mọi tổ hợp nấc trong engine thật | Pass |
| ≥ 1.000 lượt sinh seed mỗi loại puzzle random hóa | `replay.test.js`: 27 nhóm × 1.000 lượt: xác định theo seed, trong phạm vi, phân bố đều ±40% | Pass |
| Exhaustive tập biến thể hữu hạn | như trên; cân W2 liệt kê mọi cách đặt Gấu / Hổ / hộp | Pass |
| Biến thể đại diện bằng input thật | exhaustive chạy bằng input thật (không đặt trạng thái); lượt lẻ đi cả đường phụ và mini game | Pass |
| Không lặp đáp án ở lượt kế | 1.000 lượt × 27 nhóm: 0 lần lặp; 30 lượt Chơi lại liên tiếp mỗi màn | Pass |
| Hai phòng Online độc lập | `online-replay.test.js`: khác seed, reset phòng A không đổi phòng B | Pass |
| Hai client cùng phòng cùng cấu hình | `online-replay.test.js` (W1-03, W1-05, W2-02, W3-02 qua server thật) | Pass |
| Retry tại mọi checkpoint | mặc định: `world1-levels` / `world2` / `world3` (mọi checkpoint + mọi cửa chuyển khu). **Mới**: Retry mọi checkpoint khi đang chơi biến thể khác mặc định, W1–W3, server + client song song; giữ biến thể + sổ điểm, vẫn thắng | Pass (56 test mới) |
| Disconnect / Reconnect giữa puzzle | **Mới** `online-puzzles.test.js`: Hổ rớt SSE khi đã nhập 1/3 ký hiệu, server giữ chuỗi dở, hai client thấy giống nhau, nhập tiếp mở cửa, không thưởng trùng. Engine: loadState giữ chuỗi dở (`replay.test.js`) | Pass |
| Disconnect / Reconnect giữa mini game | `online-minigame.test.js`: rớt mạng giữa ván thì đồng hồ dừng, nối lại chơi tiếp; quá 5 giây thì hủy ván không thưởng. `replay.test.js`: reconnect Memory Battle | Pass |
| Không softlock | Retry mọi checkpoint (mặc định + biến thể); hộp / khối kẹt có nút GỌI / RESET; mini game có ô THOÁT | Pass |
| Không death loop | đứng yên ở đầu màn và mọi chỗ hồi sinh (W1 6 giây, W2/W3 8 giây). **Mới**: ở MỌI tổ hợp biến thể của 12 màn random hóa, 6 giây | Pass (12 test mới) |
| Không bypass | test "một mình không qua" từng khu (W1–W3); ô sai / nút sai không mở ở mọi biến thể (`replay.test.js`) | Pass |
| Không farm điểm | `collectibles`, `puzzles`, `minigame`: Retry / hồi sinh / nối lại không cộng lại; mini game chơi một lần mỗi lượt; Tổng kết World ghi đè, không cộng dồn | Pass |
| Regression Tutorial + hệ thống hiện có | toàn bộ `npm test` (Tutorial, Lab, Terrain, Campsite, Warp, net / SSE, bảo mật trong `integration.py`) | Pass |
| Desktop / Mobile Portrait / Mobile Landscape | quét bằng trình duyệt: 15 màn × 1024×768, 375×812, 844×390 × Solo + Local. Khung, gợi ý và nút điều khiển nằm trong màn hình; không cuộn trang; 0 lỗi console. Chiều cao khung tối thiểu: 493 / 281 / 306 px. Ảnh ở mục 3–3d | Pass |
| Playtest người chưa biết lời giải | không có người kiểm thử trong đợt này | **Not Tested** |

### Thời lượng
Mọi thời gian ở trên là **thời gian bot**, không phải thời gian người chơi. Thời lượng, độ khó, điểm gây khó hiểu và số lần thử lại của người thật: **Not Tested**.

### Kết quả cuối Phase 7
`npm test`: **Pass 998/998 Node + 34/34 integration (EXIT 0)**, 782 giây. 69 test mới so với baseline: 56 Retry mọi checkpoint × biến thể, 12 không vòng chết mọi biến thể, 1 rớt mạng giữa lúc nhập mã qua server thật.

## 5. Acceptance checklist: World 1

| # | Hạng mục | Kết quả |
|---|---|---|
| 1 | Audit đủ 15 màn, gồm cả obstacle/dial/latch/switch | Pass (mục 1) |
| 2 | Seed riêng từng lượt, seed theo Puzzle ID | Pass |
| 3 | Server authoritative; hai client cùng cấu hình; không Math.random trên client Online | Pass (online-replay) |
| 4 | Không mutate template dùng chung | Pass |
| 5 | Chơi lại màn đổi đáp án (kiểm tra đáp án thực tế) | Pass (1.000 lượt, 0 lặp) |
| 6 | Respawn / Retry / nhập sai / reconnect giữ đáp án | Pass |
| 7 | Gợi ý, ký hiệu, điều kiện giải cùng một nguồn | Pass (`pzList()` dùng cho cả vẽ và luật) |
| 8 | Không sinh puzzle vô nghiệm; mọi biến thể có lời giải bằng input thật | Pass (11/11 × coop/solo) |
| 9 | Không tự mở cổng khi vừa sinh | Pass |
| 10 | Fixed seed + variant ID cho QA | Pass |
| 11 | Không reset ledger / cộng điểm trùng khi Retry | Pass |
| 12 | World 1 giữ độ khó nhập môn, địa hình, checkpoint, cơ chế chính | Pass theo thiết kế; độ khó thực tế: **Not Tested** (cần người chơi) |
| 13 | Desktop / 844×390 / 390×844 hiển thị | Pass (ảnh) |
| 14 | Playtest người thật | **Not Tested** |

## 5b. Acceptance checklist: World 2

| # | Hạng mục | Kết quả |
|---|---|---|
| 1 | 5 mật mã random hóa; bia nhiều phần đổi cùng lúc (chuỗi, ký hiệu, nút, gợi ý từng bia) | Pass |
| 2 | 3 ghi nhớ random hóa (gồm chuỗi 5 có lặp, chia Gấu/Hổ) | Pass |
| 3 | Memory Battle random hóa, hai dãy nút đồng bộ, reconnect giữ chuỗi | Pass |
| 4 | 3 cân: 4 mẫu hợp lệ, không đổi khối lượng Gấu/Hổ/hộp; không tự cân, thiếu Gấu không cân | Pass |
| 5 | Mọi chuỗi nhập được với hình học hiện tại (input thật, coop + solo, server + client lockstep) | Pass (28 lượt × 2 chế độ, cộng thêm đường phụ) |
| 6 | Chơi lại màn đổi đáp án của MỌI puzzle; Retry / Retry mọi CP / hồi sinh giữ | Pass |
| 7 | Online: hai client cùng phòng cùng biến thể; reset / retry / reconnect SSE | Pass (W2-02 qua server thật) |
| 8 | Gợi ý không còn lộ đáp án cứng (cân, W2-03 G) | Pass |
| 9 | Không đổi hình học, không đổi transport, không đổi khối lượng | Pass |
| 10 | Chơi hết màn W2 qua Online thật; disconnect giữa ván Memory Battle qua SSE | **Not Tested** (đã kiểm ở engine bằng loadState) |
| 11 | Độ khó thực tế với 8 biến thể, playtest người thật | **Not Tested** |

## 5c. Acceptance checklist: World 3

| # | Hạng mục | Kết quả |
|---|---|---|
| 1 | Đường băng an toàn / dò băng / bản đồ: 8 mẫu, bản đồ khớp ô, ô sai vỡ ở mọi biến thể | Pass |
| 2 | Mê cung băng: 4 biến thể, sơ đồ khớp chốt, nút sai không mở | Pass |
| 3 | Phản xạ ánh sáng: lời giải khác nhau thật (thử mọi tổ hợp), vừa sinh không sáng | Pass |
| 4 | Ghép tinh thể: 6 hoán vị | Pass |
| 5 | Cầu tuyết (snowball): 3 cấu hình ban đầu, luôn phải xoay ít nhất một đá | Pass |
| 6 | Puzzle nhiều bước (W3-02 G hai mạng nối tiếp, W3-05 I ba chốt) random hóa | Pass |
| 7 | Ice Race v2: đổ dốc, quán tính, rào, lối tắt, vùng tăng tốc / tuyết dày; tuyến nhanh nhất đổi theo biến thể | Pass (bot) |
| 8 | Ice Race cân bằng hai vai | Pass (bot: chênh 3–5%); cảm nhận người chơi: **Not Tested** |
| 9 | Mini game vẫn tùy chọn | Pass |
| 10 | Mọi biến thể giải được bằng input thật, coop + solo, server + client lockstep | Pass (52 lượt + đường phụ) |
| 11 | Chơi lại đổi đáp án mọi nhóm; Retry / hồi sinh giữ; online hai client cùng biến thể | Pass |
| 12 | Gợi ý không lộ đáp án cứng (W3-02 khu 3; gương không tô xanh) | Pass |
| 13 | Không đổi art style, transport, World 4–8 | Pass |
| 14 | Playtest người thật, độ khó Ice Race mới | **Not Tested** |

## 5d. Acceptance checklist: Phase 6 (Visual & Audio Polish)

| # | Hạng mục | Kết quả |
|---|---|---|
| 1 | Giữ Flat 2D Mini Mochi, End Screen v3.1, Campsite System | Pass (chỉ đổi chữ tiêu đề khi thiếu số liệu; bố cục không đổi) |
| 2 | Đa dạng môi trường World 3 | Pass (5 màn, 5 nền khác nhau; ảnh) |
| 3 | Tăng tương phản bục băng | Pass (ảnh) |
| 4 | Gợi ý ngắn, không lộ lời giải từng bước | Pass (≤ 110 ký tự, có test) |
| 5 | Mobile Portrait | Pass (phóng to + lia; ảnh 375×812). Cảm ứng thật: **Not Tested** |
| 6 | Thông báo hoàn thành World khi thiếu dữ liệu | Pass (ảnh) |
| 7 | Hiệu ứng âm thanh + nhạc nền World 1–3 | Pass. Đã kiểm trình duyệt có tạo âm khi nhảy, khi chết, khi có nhạc. **Chất lượng nghe thực tế: Not Tested** (không có người nghe) |
| 8 | Chỉnh âm lượng trong Cài đặt, lưu trên thiết bị | Pass (có test) |
| 9 | Chỉ dùng âm thanh tự tạo | Pass (tổng hợp Web Audio; có test không có tệp / URL âm thanh) |
| 10 | Desktop / 844×390 / 375×812 | Pass (ảnh) |

## 6. Known issues và rủi ro regression
- **Âm thanh**:
  - Chỉ phát sau thao tác đầu tiên (chính sách trình duyệt).
  - Nhạc và hiệu ứng chưa được người thật nghe thử trên loa / tai nghe điện thoại; mức to nhỏ giữa các tiếng có thể cần chỉnh.
  - Ở Online, mỗi máy tự phát tiếng theo trạng thái nhận được. Mạng giật thì tiếng có thể trễ theo hình.
- **Phóng to khi cầm dọc** cắt hai bên khung. Bảng / bia ở mép xa có thể nằm ngoài khung cho tới khi nhân vật đi tới gần. Tắt được trong Cài đặt.
- **World 3, phần chưa random hóa**: W3-04 toàn màn; đá xoay tuyết lở W3-05 E; bảng rẽ nhánh W3-05 B; mảnh tinh thể đơn W3-02 B và mảnh kho báu W3-05. Lý do ở mục 3c.
- **World 3, mê cung**: đứng lên cả hai nút một ngã vẫn mở chốt (thử hết cả hai). Có từ trước, không do biến thể; không phạt.
- **World 3, Ice Race**: biến thể chỉ đổi bố trí vùng, hình học dốc / rào / bục giữ nguyên. Luật nhảy trong ván (Hổ nhảy bằng Gấu, không nhảy kép / Dash) chỉ áp dụng cho Ice Race đổ dốc; các mini game khác giữ nguyên.
- **World 3, đá xoay gương** không còn tô xanh khi đúng: người chơi nhìn tia sáng để biết, không nhìn màu đá.
- **World 2, nút dưới đất W2-01 B**: thứ tự không kề phải nhảy qua nút giữa. Đi bộ qua sẽ nhập nhầm, rồi bị báo sai và nhập lại. Không phạt, nhưng người mới có thể thấy khó hơn bản cũ (bản cũ đáp án là đi một mạch).
- **World 2, mẫu cân 3** (Gấu đứng trên hộp): người chơi phải nghĩ khác hẳn mẫu gốc. Nhãn trên cân ghi đủ khối lượng, badge `x / cần` cập nhật theo thời gian thực.
- ~~Bia trên gờ cao W2-02 (bia 2) bị bong bóng gợi ý che~~: đã sửa ở Phase 6 (gợi ý dời xuống dải đất).
- **Biến thể có thể lặp sau khi tải lại trang**: lịch sử "đáp án lượt trước" nằm trong engine (theo phòng / theo trang). Tải lại trang Chơi cùng thiết bị có thể ra lại đáp án của lượt ngay trước đó (xác suất 1/3 hoặc 1/4).
- **Công tắc bí ẩn (W1-02) là thử-sai có chủ ý**: đây là kiểu "bí ẩn", không có gợi ý. Thử hết tối đa 3 gốc, không phạt.
- **Màn hình dọc 390×844**: vùng chơi vẫn nhỏ; ký hiệu trên gốc cây đọc được nhưng nhỏ. Cải thiện Mobile Portrait thuộc Phase 6.
- **Rủi ro regression**:
  - `public/engine.js` dùng chung. Phần mới chỉ chạy khi màn có `vary`; màn cũ không đổi snapshot (không có khóa `pv`).
  - `reset()` nhận thêm tham số `keepRun`.
  - `server.js` gọi `reset()` thêm một lần khi tạo phòng để nạp nguồn seed.
- **Tổng kết World 1 trên thiết bị đã có dữ liệu cũ**: World 1 giờ "có tính điểm". Kết quả W1 lưu trước đợt này có điểm 0. Tổng kết chỉ đọc số đã lưu, không mất tiến trình; điểm puzzle chỉ có từ lượt chơi mới.
