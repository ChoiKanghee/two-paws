# World 2 · Hang động bí ẩn — mở rộng đủ 5 màn: báo cáo nghiệm thu

> Báo cáo này là bản 36 khu trước đây. Bản hiện tại (83 khu): [WORLD2-EXPANSION.md](WORLD2-EXPANSION.md).

Nguồn yêu cầu: brief "TWO PAWS – WORLD 2 COMPLETE EXPANSION" (Markdown là yêu cầu chính, HTML là mockup tham khảo, JSON chỉ để tham khảo thiết kế, **không** nạp làm dữ liệu màn).
Phạm vi: chỉ World 2 (W2-01 … W2-05). **Chưa triển khai World 3 đến World 8. Không tự push hoặc deploy trước nghiệm thu.**

Quy ước: **Pass** = đã chạy thật và đạt · **Fail** = đã chạy và không đạt · **Not Tested** = chưa chạy.

---

## 1. Tổng quan

| Màn | Tên | Khu | Checkpoint | Cửa chuyển khu | Puzzle | Obstacle | Pha lê | Rương chung | Mini game |
|---|---|---|---|---|---|---|---|---|---|
| W2-01 | Bí mật dưới lòng đất (mở rộng, không nhân bản) | 7 | 4 | 2 | mật mã, cân, ghi nhớ | mover, rocks, counter | 12 | 2 | Coin Rush |
| W2-02 | Mật mã trong bóng tối | 7 | 4 | 2 | mật mã ba bia, cân, ghi nhớ | rocks | 16 | 1 | Đấu trí ghi nhớ |
| W2-03 | Ai nặng hơn? | 7 | 5 | 1 | cân, mật mã | counter, mover (gọi/chở), seesaw, cổng hẹn giờ | 14 | 2 | Coin Rush |
| W2-04 | Hang động sụp đổ | 7 | 5 | 1 | mật mã hai bia | sàn vỡ, đá rơi (dừng bằng nút), thang máy giữ nút, chông, nước dâng, cổng hẹn giờ | 14 | 2 | Trụ vững |
| W2-05 | Kho báu dưới lòng đất | 8 | 6 | 1 | mật mã ba bia, ghi nhớ 5 ký hiệu | counter + cần KHÓA, mover gọi, seesaw, nước dâng đẩy bệ, cổng hẹn giờ | 16 | 2 (có kho báu lớn 500 điểm) | Coin Rush |
| **Tổng** | | **36** | **24** | 7 | | | 72 | 9 | 5 |

Đạt mục tiêu brief: 36 khu, 24 checkpoint. Pha lê chia đều theo vai: mỗi màn số pha lê 🐻 = số pha lê 🐯.

### Luật dùng chung (không thêm vật lý mới)
- Mỗi khu là một khung nhìn 960 px; cuối khu là **checkpoint** (lưu, Retry về đây) hoặc **cửa chuyển khu** (chỉ sang khung kế, không lưu, Retry về checkpoint trước đó).
- Vật phẩm `who: 'bear' | 'tiger'` chỉ vai đó nhặt; rương `'both'` cần cả hai đứng cạnh. Puzzle thưởng đội 100 một lần mỗi lượt. Sổ điểm nằm ngoài dữ liệu checkpoint → Retry/hồi sinh không cộng lại điểm.
- Mini game nằm ở đấu trường riêng ngoài đường chính, không bắt buộc; ván đã chốt không chơi lại trong lượt đó (không farm điểm).
- Đường phụ (pha lê, rương) không chặn đường chính.

## 2. Thay đổi kỹ thuật

| File | Thay đổi |
|---|---|
| `public/levels.js` | Bộ dựng màn theo khu `zoneLevel` (tọa độ tương đối, tự đánh chỉ số tín hiệu), `miniArena` (Coin Rush / Đấu trí ghi nhớ / Trụ vững), W2-01 mở rộng, W2-02…W2-05 mới. `z.item` nhận điểm riêng (kho báu lớn). |
| `public/engine.js` | Trạm (`stops/stage/stopSpawn`, cửa chuyển khu `psHit`), nhiều hộp (`xb`), mật mã nhiều bia (`clues`, bit trong `lit`), mini game ghi nhớ / trụ vững, đá rơi dừng theo nút (`rocks.stop`). Sửa lỗi: hộp rơi nhanh không còn xuyên mặt đỡ. Hòa trong Đấu trí ghi nhớ mặc định 1,5 s (bù Hổ chạy nhanh hơn). Màn cũ không đổi hành vi (test regression). |
| `public/game.js` | Nền hang động cho World có `theme.cave` (World 1 và các World khác vẽ như cũ). Vẽ bảng mã nhiều bia, hộp thêm, biển cửa chuyển khu, bục đá, tên khu trên HUD, gợi ý theo khu (`stage()`), đấu trường + HUD + kết quả của Đấu trí ghi nhớ / Trụ vững, biển "ĐÁ ĐÃ DỪNG". |
| `public/app.js`, `index.html`, `style.css` | **Tổng kết World** ở thẻ kết quả màn cuối World; lưu kết quả thắng gần nhất từng màn (`localStorage.twoPawsJourney`, chỉ trên thiết bị). **Giữ tiến trình cũ**: người đã qua W2-01 (khi World 2 chỉ có 1 màn) được mở W2-02, dấu "đã qua World 2" chờ thắng W2-05. Cách chơi mini game hiện 8 giây rồi ẩn. |
| `public/netsync.js` | Nội suy vị trí hộp thêm (`xb`) ở Online. Không đổi transport, không bật prediction. |
| `tests/world2.test.js`, `tests/helpers/w2-solutions.js`, `tests/helpers/w2-mini.js` | Bộ test chung cho mọi màn World 2 + test chống lách từng màn; lời giải bằng input thật. Thay `tests/helpers/w2-solution.js` cũ. |
| `tests/online-world2.test.js` | Cập nhật theo bố cục mới. |

## 3. Bằng chứng kiểm thử

### 3.1 Test tự động
Lời giải chạy bằng phím thật trên **hai engine song song** (server `game-core` + client `public/*.js`), so snapshot sau mỗi tick.

| Bộ test | Kết quả |
|---|---|
| `node --test tests/world2.test.js tests/online-world2.test.js` | **Pass** 143/143 |
| `npm test` (toàn bộ Node + `tests/integration.py`) | **Pass** 499/499 Node + integration 34/34 (mục 3.3) |

Mỗi màn World 2 được kiểm tra:
- cấu trúc (khu, trạm, khung nhìn, pha lê chia đều, đấu trường ngoài khung nhìn đường chính);
- **Local Co-op và Solo** về lửa trại, 0 lần hồi sinh, giải đủ mọi puzzle;
- đi cả đường phụ: nhặt hết vật phẩm, **điểm 🐻 = 🐯**;
- Retry ngay sau **từng** checkpoint vẫn thắng, sổ điểm không đổi; Retry sau cửa chuyển khu về checkpoint trước;
- mini game: vào / thoát / chơi hết không chặn đường, Retry không đổi sổ điểm (không farm);
- một nhân vật một mình (spam nhảy/Slam/Dash 60 s) không thắng; không vòng chết ở mọi điểm hồi sinh;
- chống lách riêng từng khu (W2-01 … W2-05).

### 3.2 Thời gian của lời giải tự động (đã biết đáp án, không sai lần nào)

| Màn | Đường chính (Co-op / Solo) | Đi cả đường phụ | Điểm khi đi cả đường phụ (🐻 / 🐯 / đội) |
|---|---|---|---|
| W2-01 | 94,8 s | 103 s | 600 / 600 |
| W2-02 | 97,2 s | 109,8 s | 800 / 800 / 500 |
| W2-03 | 85,3 s | 99,7 s | 700 / 700 / 600 |
| W2-04 | 119,6 s | 144,2 s | 700 / 700 / 500 |
| W2-05 | 94,7 s | 107,6 s | 800 / 800 / 900 |
| World 2 | ≈ 8,2 phút | ≈ 9,4 phút | |

Đây là **mức tối thiểu cơ học** (bot biết đáp án, không đọc gợi ý, không thử sai, không chơi mini game). **Không** phải thời gian chơi thật.

### 3.3 Regression toàn dự án
`npm test` sau khi hoàn tất W2-05 và phần vẽ: **Pass** 499/499 test Node (0 fail, ~3,6 phút) + `tests/integration.py` **Pass** 34/34. Lần chạy đầu có 1 Fail: test terrain cũ chỉ cho W2-01 có terrain; đã sửa phạm vi (màn ngoài R0x/World 2 vẫn phải không có terrain), chạy lại đạt.

**Kiểm tra lại sau khi làm nền hang (12/12/2026):** `npm test` **Pass** 499/499 Node + 34/34 integration (~3,7 phút).
- Một lần chạy giữa chừng có 1 Fail ở `online-world2` ("Hổ không nhận snapshot cùng tick"). Lần đó chạy cùng lúc với game đang mở trong trình duyệt trên cùng máy; test này đo theo thời gian thực (giới hạn 2–5 s mỗi bước). Chạy riêng 3 lần liên tiếp: **Pass** 3/3. Chạy lại toàn bộ khi máy rảnh: **Pass**. Ghi nhận: test Online thời gian thực có thể chập chờn khi máy bận (rủi ro của bộ test, không phải của luật chơi).
- Sửa nhầm đã khôi phục: một lần chỉnh chữ trước đó đổi nhầm câu gợi ý của **L12 "Mực nước dâng"** (World 1). Đã trả về nguyên văn. `git diff` của `public/levels.js` giờ chỉ nằm trong khối World 2 (và mô tả World 2 trong `levels.worlds`).

### 3.4 Trình duyệt (preview cục bộ)

| Hạng mục | Kết quả |
|---|---|
| W2-05 khu A hiển thị (tên khu "Khu 1/8 · Ngã ba mỏ", bục RESET HỘP, ĐẶT HỘP) | **Pass** · `docs/evidence/world2/w2-05-khu-a.jpg` |
| Mật mã ba bia: mỗi bia chỉ hiện vị trí của nó, có số thứ tự | **Pass** · `docs/evidence/world2/w2-05-khu-b-ba-bia.jpg` |
| Đấu trí ghi nhớ: chuỗi hiện lúc đếm, ký hiệu trên bục hai nửa | **Pass** · `docs/evidence/world2/w2-02-mini-ghi-nho.jpg` |
| Trụ vững: làn, ghế chờ, HUD | **Pass** · `docs/evidence/world2/w2-04-mini-tru-vung.jpg` |
| Kết quả màn cuối + **Tổng kết World 2** (dữ liệu giả lập để chụp) | **Pass** · `docs/evidence/world2/w2-tong-ket-world.jpg` |
| Nền hang động (trần + nhũ đá, vách nhiều lớp, cột đá, khe sáng, pha lê trên vách; không còn trời/mặt trời/núi); dốc đá theo màu World; chữ HUD có tấm nền nhạt | **Pass** · `docs/evidence/world2/w2-03-nen-hang-dong.jpg` |
| Nền hang ở cả 5 màn (W2-01 khu A, W2-02 khu E, W2-03 khu D, W2-04 khu F, W2-05 khu G); khối đá không còn viền cỏ xanh; nền chữ HUD vừa khít chữ | **Pass** |
| World 1 không đổi (trời, mặt trời, núi, khối đá viền cỏ) | **Pass** · `docs/evidence/world2/w1-01-khong-doi.png` |
| Thẻ World 2 trong hộp chọn màn: trần + nhũ đá, không mặt trời; mô tả có đủ Ghi nhớ / Đấu trí ghi nhớ / Trụ vững | **Pass** · `docs/evidence/world2/w2-the-world-chon-man.jpg` |
| Điện thoại xoay ngang 812×375 (giả lập): bảng mã nhiều bia đọc được; nhãn bia trên gờ cao đặt bên phải bảng, không bị HUD che | **Pass** · `docs/evidence/world2/w2-02-dien-thoai-ngang.jpg` |
| Console không lỗi | **Pass** |
| Chơi tay đủ 5 màn trong trình duyệt | **Not Tested** |
| Điện thoại thật / màn hình cảm ứng | **Not Tested** |
| Online hai thiết bị thật qua W2-01 → W2-05 | **Not Tested** (đã có test Online tự động cho W2-01) |

## 4. Checklist theo brief

| Yêu cầu | Kết quả |
|---|---|
| Đủ 5 màn, W2-01 mở rộng không nhân bản | **Pass** |
| 36 khu, 24 checkpoint | **Pass** |
| Puzzle coop phức tạp hơn (nhiều bia, cân có hộp, ghi nhớ 5 ký hiệu, khóa đối trọng, nước đẩy bệ…) | **Pass** (test giải được + chống lách) |
| Địa hình / chướng ngại đa dạng | **Pass** (mục 1) |
| Đường phụ có pha lê + kho báu, không chặn đường chính | **Pass** |
| Mini game đối kháng, không chặn đường chính | **Pass** |
| Kết quả cuối màn + tổng kết World | **Pass** (trình duyệt, dữ liệu giả lập) |
| Không kéo dài nhân tạo (hành lang trống, chậm nhân vật, chờ ép buộc) | **Pass** theo thiết kế: không đổi tốc độ, mỗi khu một nhiệm vụ; cổng hẹn giờ / nước dâng là cơ chế phối hợp, không phải chờ suông |
| Giữ phong cách Flat 2D Mini Blob/Mochi, Gấu/Hổ không đổi | **Pass** (ảnh) |
| Một engine, không viết lại, không đổi framework | **Pass** |
| Không mất tiến trình cũ | **Pass** theo code + đọc lại định dạng cũ; chưa có test trình duyệt với dữ liệu thật của người chơi → kiểm tra lại khi nghiệm thu |
| Cân bằng điểm 🐻 / 🐯 | **Pass** (đi cả đường phụ: bằng nhau ở cả 5 màn) |
| Solo, Local Co-op giải được | **Pass** (test) |
| Online Co-op giải được | **Pass** một phần: engine Online là cùng engine (driver so snapshot server/client từng tick); phòng Online thật qua 5 màn **Not Tested** |
| Không softlock / death loop / bypass / farm điểm khi Retry | **Pass** (test) |
| Thời gian chơi 12–24 phút/màn, World 72–93 phút | **Not Tested** — xem rủi ro R1 |
| Playtest với người chưa biết đáp án | **Not Tested** |

## 5. Known issues · blocker · rủi ro regression

- **R1 · Thời lượng (rủi ro lớn nhất).** Lời giải tự động mất 1,4–2,4 phút/màn (đường phụ đầy đủ). Người chơi lần đầu sẽ lâu hơn nhiều (đọc gợi ý, thử sai mật mã/ghi nhớ, phối hợp, chết, chơi mini game), nhưng **chưa đo**. Nếu playtest thật cho kết quả dưới 12 phút/màn, cần thêm nội dung (khu/puzzle), không kéo dài nhân tạo. Đây là **blocker nghiệm thu** cho tiêu chí thời gian.
- **R2 · Online chỉ tạo phòng ở màn đầu nhóm** (luật server có sẵn): phòng World 2 bắt đầu ở W2-01 và đi tiếp tuần tự; chưa chọn thẳng W2-03 được ở Online.
- **R3 · Đấu trí ghi nhớ / Trụ vững không có ô THOÁT.** Ván ngắn (20 s / 40 s); Trụ vững kết thúc sớm khi cả hai trúng đá. Coin Rush vẫn có ô THOÁT.
- **R4 · Tổng kết World** lấy kết quả thắng **gần nhất** của từng màn trên **thiết bị này**; màn thắng ở thiết bị khác ghi là "chưa có số liệu", không suy đoán.
- **R5 · Thẻ gợi ý** (HTML) có thể che phần trên khung chơi trong 8 giây đầu mỗi khu/mini game (hành vi có sẵn).
- **Regression:** thay đổi engine chỉ kích hoạt khi màn có dữ liệu mới (`L.pass`, `L.boxes`, `clues`, `mini.type`, `rocks.stop`); màn cũ có test riêng. Riêng sửa lỗi hộp rơi nhanh xuyên sàn áp dụng cho mọi màn (chỉ khi rơi quá 2 px trong một tick).
- Ảnh trình duyệt chụp bằng cách đặt vị trí nhân vật qua console (để tới thẳng khu cần xem); camera theo `stage()` nên khi nhảy cóc như vậy có thể chưa theo kịp — không xảy ra khi chơi thật.

## 6. Việc cần làm trước khi phát hành
1. Playtest ≥ 2 cặp người chưa biết đáp án, đo thời gian từng màn (Local + Online) → ghi vào mục 3.
2. Chơi tay đủ 5 màn trên điện thoại thật.
3. Chủ dự án duyệt rồi mới commit / tạo PR. Chưa push, chưa deploy.
