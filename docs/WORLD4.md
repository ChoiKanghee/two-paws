# World 4 · Đầm lầy ngập nước — 5 màn: báo cáo nghiệm thu

> Báo cáo này nói về bản đầu (44 khu). Bản mở rộng 95 khu: [WORLD4-EXPANSION.md](WORLD4-EXPANSION.md).

Nhánh `smoothness-v2` (từ `55604a2`). **Chưa commit, chưa push, chưa deploy** — chờ chủ dự án nghiệm thu.

Tài liệu gồm: thiết kế World 4 (§1), thay đổi kỹ thuật (§2), danh mục biến thể (Puzzle Variant Catalog, §3), báo cáo test tự động + seed coverage + regression (§4),
benchmark hiệu năng (§5), checklist nghiệm thu (§6), known issues (§7).
Quy ước trung thực: **Pass** chỉ cho thứ đã thực sự chạy; còn lại **Not Tested**. Thời gian lời giải của bot **không phải** thời gian người chơi.

## 1. Thiết kế World 4

| Màn | Tên | Cảnh (`bg`) | Khu | Checkpoint | Cờ nghỉ (pass) | Hoa sen | Rương | Mini game (tùy chọn) |
|---|---|---|---|---|---|---|---|---|
| W4-01 | Lối mòn trong đầm | đầm sen (`lotus`) | 8 | 5 | 2 | 14 | 1 | Raft Race |
| W4-02 | Bí mật của những chiếc van | rừng ngập nước (`forest`) | 8 | 5 | 2 | 14 | 0 | Lotus Rush |
| W4-03 | Chiếc bè trôi lạc | sông và bè gỗ (`river`) | 9 | 6 | 2 | 16 | 1 | Raft Race |
| W4-04 | Khi cơn mưa kéo đến | đầm lầy trong mưa (`rain`) | 9 | 6 | 2 | 16 | 0 | Flood Survival |
| W4-05 | Con đập cổ của đầm lầy | con đập cổ (`dam`) | 10 | 7 | 2 | 18 | 1 | chọn 1 trong 3: Raft Race / Lotus Rush / Flood (hai ván kia khóa thưởng) |
| **Tổng** | | | **44** | **29** | 10 | **78** | 3 | |

Khu của từng màn (khu cuối là bến nghỉ / lửa trại):

- **W4-01**: Lối mòn trong đầm · Cầu gỗ nổi · Thùng hàng qua bùn · Đường chìm · Van điều tiết · Bè gỗ qua sông · Đua bè · Bến nghỉ đầm sen
- **W4-02**: Ba chiếc van · Giếng nâng bằng nước · Dòng chảy · Bè chở thùng · Cống nhiều tầng · Hồ sen · Bản đồ chia đôi · Bến nghỉ trong rừng
- **W4-03**: Bè trôi lạc · Dòng chảy · Đường chìm không bản đồ · Kho hàng bên sông · Dòng nước xiết · Giếng nước cổ · Đua bè xuôi dòng · Cống nhiều tầng · Bến nghỉ ven sông
- **W4-04**: Bùn sau mưa · Nước dâng · Thùng hàng trong mưa · Van chống lũ · Kênh thoát nước · Giếng nước mưa · Cơn lũ · Cống chống lũ · Bến nghỉ dưới mái lá
- **W4-05**: Chân đập lầy · Lối chìm dưới đập · Van chân đập · Ống dẫn của đập · Kho báu của đập · Bè chở đá · Cửa xả của đập · Hồ trên đập · Cống của con đập · Lửa trại trên đập

Thời lượng mục tiêu 78–105 phút cho cả World: **chưa đo bằng người chơi thật (Not Tested)**. Thiết kế dựa trên 44 khu (W3 có 43 khu), không thêm khu đệm.

### 1.1 Cơ chế (mẫu khu dùng chung, `public/levels.js`)

Mỗi mẫu là một hàm dựng khu (`w4Mud`, `w4Bridge`, …). Cùng mẫu thì cùng luật ở mọi màn; test chống lách chạy trên MỌI khu cùng mẫu.

| Mẫu | Cơ chế | Vai Gấu / Hổ (không đổi bộ kỹ năng) |
|---|---|---|
| `w4Mud` | **Bùn lầy** (`L.mud`): Hổ đi chậm (×0,35) và **không nhảy được**; Gấu đi ×0,6, nhảy thấp hơn (×0,8) | Gấu cõng Hổ qua bùn; Hổ từ đầu Gấu nhảy lên cành gạt CỔNG ĐẦM |
| `w4Bridge` | Cầu gỗ nổi (NÚT CẦU giữ + CHỐT CẦU bên kia) | Gấu giữ nút, Hổ chạy qua gạt chốt |
| `w4Cargo` / `cargoOpt` | Thùng hàng qua bùn; bản tùy chọn mở **kho báu** (rương GẤU + HỔ) | Gấu đẩy thùng vào bệ, Hổ lên cao gạt cần |
| `w4Sunken` | **Đường chìm**: 4 đoạn × 2 tầng ván, mỗi đoạn đúng một tầng chịu được Gấu; ván sai **chìm cùng Gấu** (`sink`, hồi sinh) | Hổ đọc BẢN ĐỒ trên chòi (hoặc bản đồ chia đôi, hoặc Hổ dò ván ✓/✗) |
| `w4Valve` | **Van điều tiết**: ba van A, B (Gấu) và C (Hổ, trên bục cao); BẢNG VAN (Gấu đọc) | Cả hai phải xoay (van C luôn bắt đầu ngược bảng) |
| `w4Flow` | **Dòng chảy**: ống nước → hai ngã ống (Gấu: ngã dưới đất; Hổ: ngã trên bục) → bánh xe nước | Cả hai ngã đều bắt đầu lệch → một mình không mở được |
| `w4Raft` | **Bè nổi chịu tải** (tối đa 4 = Gấu 3 + Hổ 1); GỌI BÈ hai bờ; `drift`: bè tự trôi qua lại | Hổ gạt CHỐT BẾN trên bục cao |
| `w4RaftCargo` | Bè chở thùng (tối đa 5 = Gấu + thùng); thêm Hổ (6) là **bè chìm** rồi nổi lại | Gấu chở thùng; Hổ nhảy qua sông (nhảy kép + lướt) |
| `w4Lift` | **Giếng nâng bằng nước**: hai nút BƠM NƯỚC (dưới + trên bờ cao), phao nổi theo mặt nước | Một người bơm, người kia đứng phao lên bờ cao 260 |
| `w4Tide` | **Dòng nước xiết**: theo nhịp (Hổ bị đẩy lùi, Gấu lội chậm) hoặc xiết liên tục — Hổ đứng CHẶN DÒNG thì Gấu mới qua | Gấu che dòng cho Hổ (bóng chắn sau lưng Gấu), Hổ chặn dòng cho Gấu |
| `w4Rising` | **Mưa lớn, nước dâng** theo chu kỳ (báo trước ⚠ 1,5 s); hai nút VAN XẢ giữ nước không dâng | Một người giữ van xả, người kia qua đầm |
| `w4Sluice` | **Cống nhiều tầng**: Hổ đóng VAN VÀO → Gấu XẢ buồng 1 → Gấu xoay LIÊN KẾT theo SƠ ĐỒ CỐNG (Hổ đọc) → Hổ NẠP buồng 2 → hai người cùng đứng hai CHỐT | Sai thứ tự: thông báo, không phạt |
| Mini (`miniArena`) | Raft Race (dốc dòng nước, khúc gỗ), Lotus Rush (nhặt hoa sen), Flood Survival (né sóng tràn) | Tùy chọn, mỗi khu chỉ thưởng một lần |

Không có nút điều khiển mới; không vòng chết (đứng yên 6 giây ở mọi chỗ hồi sinh của mọi biến thể: test §4); sai thứ tự không phạt (chỉ thông báo một lần mỗi lần bấm).

### 1.2 Hình ảnh / âm thanh / khu nghỉ

- **Hình** (`public/game.js`, chỉ vẽ từ state): bùn (dải bùn sẫm + bong bóng), mặt nước bể/giếng/nước dâng (gợn sóng, mũi tên lên, "▼ ĐANG RÚT", cảnh báo ⚠ NƯỚC SẮP DÂNG),
  phao "BÈ NỔI", bè gỗ (khúc gỗ buộc dây, rung + ⚠ QUÁ TẢI, BÈ CHÌM · nổi lại), dòng nước xiết (vệt nước theo hướng + thanh nhịp, không có quạt),
  dòng chảy (ống xả, ngã ống, bánh xe nước quay khi có nước), van tay quay đỏ, ván đường chìm bằng gỗ rêu (ván chắc và mỏng trông giống hệt nhau),
  cổng sậy / cửa cống, khúc gỗ / đá / gò đất, thùng gỗ có đai, hoa sen 🪷. Nền theo màn: lá sen + hoa (đầm sen), cây đước rễ chống + đom đóm (rừng),
  dải sông trôi (sông), trời xám + mưa (mưa), tường đập cổ + thác tràn + đom đóm (đập). Mưa / đom đóm tắt khi "Giảm chuyển động". Art style Flat 2D Mini Blob giữ nguyên.
- **Âm thanh** (`public/audio.js`, tổng hợp WebAudio, không có tệp âm thanh): bùn (đáp xuống / bước vào bùn), nước bắn (gặp nạn ở World 4), van (xoay van),
  nước chảy (bể bắt đầu dâng/rút), bè (bè bắt đầu chạy); nhạc nền riêng World 4; âm nền khu nghỉ: tiếng ếch.
- **Khu nghỉ** (`public/campsite.js`): W4-01…04 bến nghỉ nhỏ (sàn gỗ trên nước, cây, đom đóm). W4-05 lửa trại đặc biệt: cầu gỗ, mái lá + đèn dầu, **võng**,
  đèn dầu treo, đom đóm, **hai cốc trà nóng**, Gấu & Hổ bên lửa; thông điệp **"Qua bao dòng nước, vẫn luôn có nhau."** End Screen v3.1, Ready System,
  Tổng kết World giữ nguyên (đã xem trong trình duyệt: "Về tới cuối World 4!", "World 5 chưa mở trong bản hiện tại").

## 2. Thay đổi kỹ thuật

Không rewrite engine; mọi luật vẫn ở **một** engine (`public/engine.js`, server dùng qua `game-core.js`). Tất cả phần thêm là tùy chọn dữ liệu: màn cũ không có dữ liệu đó nên hành vi không đổi.

| Tệp | Thay đổi |
|---|---|
| `public/engine.js` | `L.mud` + `mudAt` / `mudK` (tốc độ, độ cao nhảy trong bùn); obstacle mới **`tank`** (bể nước: `fill` / `drain` / `need` / `fillNeed` / `cycle` / `float` / `safe` / `deep`, thông báo sai thứ tự); mover `cargo` (thùng tính tải trên bè, thùng đi theo bè); mover `kind: 'raft'` (thông báo "Bè quá tải…" / "Bè chìm rồi!"); fragile **`sink`** (ván vỡ dưới Gấu thì Gấu chìm theo, không rơi xuống tầng dưới); `L.lakeMsg`; `ITEM_SCORE.lotus = 100` |
| `public/levels.js` | 5 màn W4-01…W4-05 từ các mẫu khu ở §1.1; `tilePats(n)` tổng quát (W3 giữ nguyên thứ tự); mini `skin: 'raft'` dùng địa hình `flow` / `bank`; `WORLDS[4]` mô tả; World 4 chèn sau World 3 trong danh sách màn |
| `public/netsync.js` | LERP `tank: ['lv', 'plv']` (mặt nước nội suy mượt ở chế độ nội suy) |
| `public/game.js` | vẽ World 4 (§1.2); `obSpan` cho `tank` (viewport culling) |
| `public/audio.js` | 5 hiệu ứng + nhạc nền World 4 + âm nền đầm lầy |
| `public/campsite.js` | prop `hammock`; cảnh cuối World 4 + thông điệp |
| Tests | mới: `tests/world4.test.js`, `tests/online-world4.test.js`, `tests/helpers/w4-solutions.js`; cập nhật: `replay.test.js` (World 4), `worlds.test.js` (cho phép World 4, vẫn cấm World 5–8), `terrain.test.js`, `polish.test.js`, `smoothness.test.js`; `package.json` thêm hai tệp test mới |

Không đổi: transport (SSE + POST), server authoritative, Prediction v2 mặc định + `?predict=0`, reconciliation, snapshot delta, viewport culling, bộ kỹ năng Gấu/Hổ, art style, World 1–3. Không có World 5–8.

### 2.1 Lỗ thiết kế do test chống lách tìm ra (đã sửa)

1. **Đường chìm**: Gấu cứ đi tầng trên, ván sai vỡ thì rơi xuống tầng dưới (luôn là ván chắc) → không cần bản đồ. Sửa: fragile `sink` (ván sai chìm cùng Gấu); ván tầng trên hẹp lại 80 px (khe 85 > thân Gấu 62) để bước xuống tầng dưới không chạm ván kế.
2. **Van**: mẫu có van C = ĐÓNG (trạng thái đầu) → Gấu một mình mở được. Sửa: van C bắt đầu **ngược** bảng ở mọi biến thể; bỏ mẫu ĐĐM (Hổ một mình mở được) → 5 mẫu.
3. **Dòng chảy**: trạng thái đầu chỉ lệch một ngã → nửa số biến thể Gấu một mình giải được. Sửa: cả hai ngã đều bắt đầu lệch.
4. (Hình) dòng nước khi chưa tới bánh xe chảy xuyên cả màn → `range: 350` (đủ tới mọi vị trí bánh xe, xa nhất 340).

## 3. Puzzle Variant Catalog (random hóa theo seed, dùng chung hệ của World 1–3)

Đổi đáp án khi **chơi lại cả màn / sang màn**; giữ nguyên khi Retry, Retry Checkpoint, hồi sinh, reconnect (server authoritative, client dựng từ snapshot `pv`). Seed cố định cho QA: `setSeed` / `forceVariant` (như World 1–3).

| Màn | Khóa (`vkey`) | Số biến thể | Nội dung đổi |
|---|---|---|---|
| W4-01 | `w4a-d-map` | 16 | tầng chắc của 4 đoạn đường chìm (bản đồ trên chòi) |
| | `w4a-e-valve` | 5 | tổ hợp van A/B/C (MĐM · ĐMM · MMĐ · MĐĐ · ĐMĐ, xoay vòng theo màn) |
| | `w4a-race` | 3 | Raft Race: vị trí vùng nước xiết / nước đọng → tuyến nhanh nhất (đi dưới hay lên khúc gỗ) đổi |
| W4-02 | `w4b-a-valve` | 5 | tổ hợp van |
| | `w4b-c-flow` | 4 | vị trí bánh xe (trên-phải · trên-trái · dưới-trái · dưới-phải) |
| | `w4b-e-link` | 2 | LIÊN KẾT cống (TRÁI / PHẢI, bắt đầu GIỮA) |
| | `w4b-g-map` | 16 | đường chìm, bản đồ chia đôi (Gấu đọc đoạn 1–2, Hổ đọc 3–4) |
| | `w4b-lotus` | 3 | Lotus Rush: thời điểm hiện hoa sen + vị trí hoa sen hiếm |
| W4-03 | `w4c-b-flow` | 4 | dòng chảy |
| | `w4c-c-map` | 16 | đường chìm **không bản đồ** (Hổ dò ván ✓ CHẮC / ✗ MỎNG) |
| | `w4c-h-link` | 2 | liên kết cống |
| | `w4c-race` | 3 | Raft Race |
| W4-04 | `w4d-d-valve` | 5 | tổ hợp van |
| | `w4d-e-flow` | 4 | dòng chảy |
| | `w4d-h-link` | 2 | liên kết cống |
| | `w4d-flood` | 3 | Flood Survival: thứ tự làn có sóng tràn |
| W4-05 | `w4e-b-map` | 16 | đường chìm, bản đồ chia đôi |
| | `w4e-c-valve` | 5 | tổ hợp van |
| | `w4e-d-flow` | 4 | dòng chảy |
| | `w4e-i-link` | 2 | liên kết cống |
| | `w4e-race` / `w4e-lotus` | 3 / 3 | hai ván mini random hóa |

Luật hợp lệ được test ở **mọi** biến thể (§4): mọi vật cùng khóa cùng đáp án; mỗi đoạn đường chìm đúng một tầng chắc, khớp chữ bản đồ; bảng van khớp chốt, van C bắt đầu ngược bảng, mẫu nào Gấu cũng phải xoay; dòng chảy đúng một tổ hợp tới bánh xe (chạy engine), trạng thái đầu cả hai ngã lệch; liên kết đầu không bao giờ là đáp án; gợi ý khớp đáp án (gợi ý không chứa đáp án; biển đọc theo biến thể).

## 4. Automated Test Report · Seed Coverage · Regression

Máy: PC Windows 11 của chủ dự án, Node 26. Tất cả dưới đây **đã chạy thật**; số liệu lấy từ log.

### 4.1 Baseline trước khi thêm World 4

`npm test` trên `55604a2` (trước dữ liệu World 4): **1013/1013** Node test pass, `integration.py` PASS, exit 0.

### 4.2 World 4 — `tests/world4.test.js` (153 test, Pass)

Mỗi màn: cấu trúc (thuộc World 4, đủ kỹ năng, tên + gợi ý từng khu, gợi ý ≤ 110 ký tự, id không trùng với World 2–4, checkpoint / cờ nghỉ / camera / spawn hợp lệ, hoa sen chia đều Gấu = Hổ, mỗi khu đường đi có một 🐻 và một 🐯);
lời giải bằng **input thật** chạy song song server (`game-core`) + client (`public/*.js`), so khớp mỗi tick, chế độ Co-op và Chơi một mình, không ai gặp nạn, sổ điểm đúng;
mini game tùy chọn (chơi thật, thưởng một lần, không farm); **chống lách theo mẫu khu** ở mọi khu cùng mẫu:

| Mẫu | Kiểm tra (Pass ở mọi khu cùng mẫu của 5 màn) |
|---|---|
| bùn | Hổ trong bùn không nhảy được, đi chậm < 50%; Gấu nhảy 40–70 px; Hổ một mình không gạt CỔNG ĐẦM; Gấu một mình không qua cổng |
| cầu gỗ | Gấu một mình không qua hồ / không gạt chốt; Hổ một mình không nhảy qua hồ 680 |
| thùng hàng | Gấu một mình (đẩy thùng, nhảy liên tục 20 s) không qua cổng; kho báu tùy chọn không chặn đường chính |
| đường chìm | mọi đoạn × hai tầng: ván sai làm Gấu gặp nạn, ván đúng không (mẫu gốc) |
| van | 8 tổ hợp: chỉ đúng tổ hợp trên bảng mới mở; Gấu một mình không mở |
| dòng chảy | đúng một tổ hợp tới bánh xe; trạng thái đầu chưa tới; Gấu một mình không giải |
| bè gỗ | bè chở Gấu + Hổ (tải 4) không chìm, sang bờ |
| bè chở thùng | neo tới khi NHỔ NEO; Gấu + thùng (5) đi được; thêm Hổ (6) bè chìm rồi nổi lại |
| giếng nâng | mỗi người một mình không lên được bờ cao 260 |
| dòng xiết | theo nhịp: Hổ bị đẩy lùi, Gấu lội được, không ai gặp nạn; liên tục: Gấu không qua khi Hổ chưa CHẶN DÒNG, chặn thì qua |
| nước dâng | báo trước rồi mới dâng; đứng giữa đầm cả chu kỳ thì gặp nạn; Hổ giữ VAN XẢ thì không |
| cống | chưa đóng VAN VÀO thì không xả (có thông báo); LIÊN KẾT sai thì không nạp; một mình không chốt được |

### 4.3 Replayability World 4 — trong `tests/replay.test.js` (Pass)

- Danh mục 22 nhóm + luật hợp lệ ở **mọi** biến thể (§3).
- **Mọi biến thể giải được bằng input thật**: 138 lượt (Co-op + Chơi một mình × 5 màn × tổ hợp biến thể; lượt lẻ có thêm vật phẩm phụ + mini game), server + client song song, không ai gặp nạn.
- **Seed coverage**: 22 nhóm × **1.000 lượt sinh** mỗi nhóm (×2 seed để so): xác định theo seed, trong phạm vi, không lặp đáp án ở lượt kế, mọi biến thể xuất hiện, phân bố trong ±40% của đều.
- Retry, Retry Checkpoint (mọi checkpoint), hồi sinh giữ đáp án; chơi lại cả màn đổi đáp án của mọi nhóm (30 lượt liên tiếp) — 5 màn.
- **Retry tại mọi checkpoint** (29 checkpoint) với biến thể khác mặc định: giữ biến thể + sổ điểm (không cộng điểm lần hai), chơi tiếp vẫn tới lửa trại.
- **Không vòng chết**: đứng yên 6 giây ở đầu màn và mọi chỗ hồi sinh × mọi tổ hợp biến thể (W4-01 16×8, W4-02 16×8, W4-03 16×9, W4-04 5×9, W4-05 16×10).

### 4.4 Online — `tests/online-world4.test.js` (server thật + 2 client HTTP/SSE, Pass)

Tạo phòng ở W4-01; snapshot có đủ trạng thái chướng ngại World 4 và biến thể do **server** chọn, hai client nhận cùng `pv`; bùn qua mạng (Hổ không nhảy, đi chậm; Gấu nhảy thấp),
hai client cùng trạng thái ở cùng tick; Retry giữ biến thể + sổ điểm. Đồng bộ nước / van / bè: đi qua cùng snapshot authoritative + snapshot delta;
`tests/smoothness.test.js` xác nhận delta ghép **đúng từng byte** trên mọi màn Tutorial + World 1–4 (có chạy, nhảy, kỹ năng, Retry).

### 4.5 Regression toàn dự án — `npm test` (Pass)

**1449/1449** Node test pass (141 suite, 0 skip), `integration.py` **34 PASS / 0 FAIL**, exit 0, ~26 phút. Gồm toàn bộ test Tutorial + World 1–3 (23 màn) cũ, không sửa kỳ vọng nào của World 1–3
(chỉ mở rộng danh sách màn sang World 4 ở `worlds` / `terrain` / `polish` / `smoothness`, và chủ đề nhạc 1–3 → 1–4).
Sau lượt regression này có thêm 3 chỉnh sửa nhỏ (tầm dòng chảy `range: 350`, nhãn nút "NẠP 2", phần vẽ); đã chạy lại: `world4`, `online-world4`, `polish`, `terrain`, `campsite`, `smoothness`, `levels`, `worlds` — 251/251 Pass, cùng các test World 4 trong `replay` (§4.3).

### 4.6 Trình duyệt (preview cục bộ `localhost:3000`, Chơi một mình)

Đã xem thật: W4-01 (bùn, đường chìm, van, bè gỗ), W4-02 (giếng nâng), W4-04 (mưa + nước dâng theo chu kỳ), W4-05 (đập cổ, cống nhiều tầng, van tay quay),
khung dọc 375×812 (giả lập), màn kết World 4 + lửa trại cuối World. Phát hiện và sửa: dòng nước chảy xuyên màn, nhãn "VỰC SÂU" trên giếng, ván chìm vẽ như băng, nhãn nút chồng nhau.
Không có lỗi console được ghi nhận khi xem. Ảnh chụp chỉ nằm trong phiên làm việc (không lưu vào repo).

## 5. Performance Benchmark — `node tools/perf-audit.js --only …` (PC, mô phỏng; không phải số đo điện thoại)

Intel i5-9400F, Node v26.14.0, cùng kịch bản với các đợt trước (cả hai giữ phải, nhảy 0,9 s, kỹ năng 2,3 s, Retry 15 s). World 3 chạy cùng lúc để so.

| màn | obstacle | byte/tin đầy đủ | kbit/s @60Hz | byte/tin **delta** | kbit/s **delta** | step µs (tb / p99) | snapshot+JSON µs | replay 24 tick ms |
|---|---|---|---|---|---|---|---|---|
| W3-03 | 14 | 2309 | 1108 | 333 | 160 | 38.8 / 231 | 18.0 | 1.62 |
| W3-05 | 19 | 2505 | 1203 | 340 | 163 | 60.0 / 256 | 21.0 | 2.55 |
| W4-01 | 13 | 2000 | 960 | 268 | 129 | 35.6 / 160 | 14.0 | 1.89 |
| W4-02 | 22 | 2439 | 1171 | 295 | 142 | 47.8 / 200 | 20.5 | 1.85 |
| W4-03 | 19 | 2551 | 1224 | **587** | **282** | 76.1 / 301 | 36.4 | 2.00 |
| W4-04 | 14 | 2147 | 1031 | 383 | 184 | 63.5 / 139 | 23.6 | 2.00 |
| W4-05 | 22 | 2518 | 1209 | 269 | 129 | 84.4 / 263 | 25.7 | 3.12 |

Nhận xét: World 4 cùng cỡ World 3. W4-03 có delta cao nhất (bè tự trôi + dòng xiết theo nhịp đổi state liên tục) nhưng vẫn ~0,28 Mbit/s mỗi người — dưới mức của World 2/3 trước khi có delta (~0,9–1,25 Mbit/s).
Một tick server ≤ 85 µs trung bình (ngân sách 8,33 ms ở 120 Hz). **FPS / frame time / độ trễ dự đoán trên điện thoại thật: Not Tested.** Viewport culling: `tank` có `obSpan` nên bể ngoài khung không vẽ.

## 6. Acceptance Checklist

| Hạng mục | Trạng thái |
|---|---|
| 5 màn W4-01…05, 44 khu, 29 checkpoint, không khu đệm | **Pass** (test cấu trúc) |
| Cơ chế: bùn, bè chịu tải, van, dòng xiết, giếng nâng, đường chìm, cống nhiều tầng, mưa + nước dâng | **Pass** (test chống lách theo mẫu, §4.2) |
| Gấu/Hổ khác nhau rõ (cân nặng, kích thước, kỹ năng); không đổi bộ kỹ năng; không thêm nút điều khiển bắt buộc | **Pass** |
| Không softlock / không vòng chết / sai thứ tự không phạt | **Pass** (mọi biến thể × mọi chỗ hồi sinh) |
| Random hóa theo seed; chơi lại đổi đáp án; Retry / Respawn / Reconnect giữ; server authoritative; seed cố định cho QA | **Pass** |
| Mọi biến thể giải được (Co-op + Chơi một mình, server + client) | **Pass** (138 lượt) |
| ≥ 1.000 lượt sinh seed mỗi nhóm random | **Pass** (22 nhóm) |
| Retry mọi checkpoint, không cộng điểm lần hai | **Pass** (29 checkpoint) |
| Mini tùy chọn (Raft Race, Lotus Rush, Flood Survival), không farm | **Pass** (test mini + thưởng một lần) |
| Gợi ý khớp đáp án; gợi ý ≤ 110 ký tự, theo yêu cầu (nút 💡) | **Pass** (tự động) · khung ngang trên điện thoại thật: **Not Tested** |
| Hình World 4 (5 cảnh, nước, mưa, sen, gợn, đom đóm), art style giữ nguyên | **Pass** (xem trong trình duyệt PC) |
| Âm thanh bùn / nước / van / bè qua Audio sẵn có, không asset trả phí | **Pass** (test không lỗi khi thiếu WebAudio, không có tệp âm thanh) · nghe thật: **Not Tested** |
| Khu nghỉ W4-01…04 + lửa trại W4-05 + thông điệp; End Screen v3.1, Ready, Tổng kết World | **Pass** (test campsite + xem trình duyệt) |
| Multiplayer Smoothness v2 giữ nguyên (prediction mặc định, `?predict=0`, delta, culling, SSE + POST) | **Pass** (smoothness + net test; transport không đổi) |
| Online: tạo phòng W4-01, đồng bộ, Retry | **Pass** (server thật, localhost) |
| Dự đoán trong tình huống: cùng đứng bè, Gấu cõng Hổ qua bùn, bè trôi, nước nâng/hạ bệ, cùng xoay van, Retry/reconnect giữa puzzle | Logic dùng chung engine (client replay = server), delta lossless: **Pass** tự động; cảm giác trên mạng thật / điện thoại: **Not Tested** |
| Regression 23 màn Tutorial + World 1–3; không mất tiến trình đã lưu | **Pass** (1449/1449 + integration; khóa lưu tiến trình không đổi, World 4 mở sau khi qua World 3) |
| Mobile portrait / landscape | Giả lập 375×812 đã xem · thiết bị thật: **Not Tested** |
| Benchmark FPS / frame time trên thiết bị | **Not Tested** (chỉ có benchmark PC §5) |
| Playtest người, thời lượng 78–105 phút | **Not Tested** |
| Không World 5–8; không push / deploy | **Pass** (test `worlds` cấm World 5–8; chưa commit) |

## 7. Known Issues · rủi ro

- **Chưa có playtest người**: độ khó và thời lượng chỉ là thiết kế. Đoạn dễ kẹt nhất theo dự đoán: bè chở thùng (Hổ phải nhảy kép + lướt qua sông 450 px từ trên thùng) và cống nhiều tầng (5 bước).
- Đường chìm W4-03 (dò ván): Hổ dò thì lộ ✓/✗ — đúng thiết kế nhưng làm đoạn này dễ hơn bản có bản đồ.
- Van: van C luôn bắt đầu ngược bảng nên Hổ "luôn phải xoay một lần" — người chơi lặp lại nhiều lượt có thể nhận ra; đáp án thật vẫn nằm ở van A/B (bảng đổi mỗi lượt).
- Mobile portrait dùng cơ chế khung dọc có sẵn (lia khung theo người chơi); chưa kiểm trên điện thoại thật.
- Ảnh chụp màn hình / video không lưu vào repo.
