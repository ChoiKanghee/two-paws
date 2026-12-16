# High-DPI Rendering & Graphics Quality (16/12/2026, nhánh `smoothness-v2`, chưa commit)

## 1. Nguyên nhân gốc (Root Cause)
- `<canvas id="game" width="960" height="470">`: bộ đệm vẽ **luôn** 960×470 điểm ảnh.
- `fit()` (app.js) chỉ đặt cỡ **CSS** của `#stage` theo khung trống; `canvas#game{width:100%;height:100%}` → trình duyệt kéo giãn ảnh 960×470 bằng nội suy.
- Đo thật: cửa sổ 1920×1080, DPR 1 → canvas hiển thị 1904×932 CSS px, tức phóng **×1,98**. Ở DPR 1,25/1,5 (Windows Display Scaling) hệ số là ×2,5 / ×3. Đó là lý do PC nhòe, càng to càng nhòe.
- Điện thoại thực ra cũng bị phóng (ví dụ 541 CSS px × DPR 3 ≈ ×1,7) nhưng điểm ảnh vật lý rất nhỏ nên mắt khó thấy.
- Lớp tĩnh của khu nghỉ (`campStatic`, campsite.js) cũng cache cố định 960×470: nếu chỉ tăng canvas chính thì khu nghỉ vẫn nhòe.
- Không phải lỗi `image-rendering`, không phải lỗi camera; engine/netsync không liên quan.

## 2. Cơ chế mới
Ba lớp tách riêng:
| Lớp | Giá trị |
|---|---|
| Logic (engine, camera, hitbox) | 960×470, **không đổi** |
| Hiển thị (CSS) | do `fit()` tính như cũ |
| Bộ đệm vẽ | `960k × 470k`, k = max(1, min(cssW × min(DPR, trần DPR) / 960, √(trần điểm ảnh / 451200))) |

- `draw()` (game.js) mở đầu mỗi khung bằng `c.setTransform(cv.width/960, 0, 0, cv.height/470, 0, 0)`: mọi lệnh vẽ cũ giữ nguyên tọa độ logic. `setTransform` đặt lại tuyệt đối mỗi khung nên không thể scale chồng / nhân đôi DPR.
- `setRes()` (app.js) chỉ chạy khi `fit()` chạy (resize, ResizeObserver, xoay màn hình, vào màn chơi, fullscreen) và khi DPR đổi (media query `resolution`, ví dụ zoom trình duyệt hoặc kéo cửa sổ sang màn khác). **Không** chạy trong vòng lặp; chỉ gán `width/height` khi giá trị thật sự đổi.
- k ≥ 1: không bao giờ vẽ thấp hơn bản cũ. Tỉ lệ bộ đệm luôn 960:470 (đã đo 2.0426 ở mọi cấu hình).
- Khu nghỉ: `campStatic` nhận k của canvas đích, cache ở cùng độ nét, khóa cache có k.
- Không dùng `image-rendering: pixelated`. Không đụng engine, levels, server, netsync, dự đoán, touch controls.

## 3. Graphics Quality (Cài đặt → 🖼 Đồ họa)
| Mức | Trần DPR | Trần điểm ảnh | Ghi chú |
|---|---|---|---|
| Thấp | 1 | 0 (= 960×470) | giống hệt bản trước, nhẹ nhất |
| Vừa | 1,5 | 1,6 MP | |
| Cao | 2 | 3,7 MP | đủ 1440p, 1080p ở 125–150 % |
| Siêu nét | 3 | 8,3 MP | tới 4K |
| **Tự động** (mặc định) | máy tính: như Cao; cảm ứng: như Vừa | | tụt thử một bậc nếu FPS < 45 trong 4 s; nếu FPS không tăng ≥ 15 % thì trả lại bậc cũ và thôi tự chỉnh (máy khóa 30 Hz) |

- Lưu `localStorage['twopaws.gfx.v1']`; đổi trong lúc chơi không cần tải lại; chỉ máy đó, không gửi lên server.

## 4. Độ phân giải bộ đệm trước / sau (đo bằng `#game.width × height`)
| Cấu hình | Trước | Sau (Tự động) |
|---|---|---|
| Cửa sổ 1920×1080, DPR 1 (canvas 1904×932) | 960×470 | 1904×932 (1:1) |
| Như trên, DPR 1,25 (giả lập) | 960×470 | 2380×1165 |
| Như trên, DPR 1,5 / 2 / 3 (giả lập) | 960×470 | 2749×1346 (trần 3,7 MP) |
| Như trên, DPR 2, Siêu nét | 960×470 | 3808×1864 |
| Điện thoại 375×812 dọc, DPR 2 | 960×470 | 960×470 |
| Điện thoại 812×375 ngang, DPR 2 | 960×470 | 960×470 |

## 5. FPS (máy dev này, pane trình duyệt đang hiện, DPR giả lập 3)
Thấp 960×470: 60,3 · Vừa 1808×885: 60,3 · Cao 2586×1266: 60,3 · Siêu nét 3879×1899: 60,3 fps; khung chậm nhất 16,9–17,4 ms ở mọi mức.
Khi pane bị ẩn, trình duyệt khóa 30 fps ở **mọi** mức (không do độ phân giải): chính trường hợp này làm lộ lỗi Auto tụt vô ích, đã sửa bằng bước "tụt thử rồi trả lại".

## 6. Before / After
Ảnh cắt cùng vùng (Gấu và Hổ) ở cửa sổ 1920×1080: trái = Thấp (giống bản cũ, phóng ×1,98) mép mềm; phải = Cao (vẽ 1:1) viền, sọc Hổ và cỏ sắc. Chụp trong pane của Claude, chưa lưu file.

## 7. Kiểm thử
**Pass (đã chạy thật):**
- `node --test` (30 file): 1011 pass, 2 fail **trong lần chạy bị tranh CPU** với một lượt test trùng (16 phút). Chạy lại riêng `online-puzzles` + `online-world2`: pass hết. `campsite.test.js` pass trước và sau thay đổi.
- `python tests/integration.py`: 34/34 pass.
- Trình duyệt localhost: công thức k ở 5 DPR × 5 mức; tỉ lệ giữ đúng; resize 1024×768 → 1920×1080 → 375×812 → 812×375 (xoay); khu nghỉ W2 cache theo k (1526×747); Auto tụt thử 4,2 s rồi trả lại 8,2 s; chọn mức đổi ngay + lưu qua reload; hộp Cài đặt trên 375 px không tràn.
- Online 2 tab: Gấu Thấp → đổi sang Cao giữa chừng, Hổ Siêu nét; vị trí hai bên khớp (Hổ 715, Gấu 130), dự đoán vẫn bật; console không lỗi ở cả hai.

**Not Tested:**
- Màn hình thật 1366×768, 2560×1440, 3840×2160; Windows Display Scaling thật; zoom trình duyệt 80/125/150 % thật (chỉ giả lập DPR); fullscreen thật.
- Android / iOS thật, máy yếu, xoay thật, độ nhạy nút cảm ứng.
- PC + Mobile, Mobile + Mobile qua mạng thật.
- Chơi tay toàn bộ World 1–3, đo input latency.
- Đo bộ nhớ dài hạn (chỉ có một canvas đổi cỡ, cache khu nghỉ dùng lại một canvas).

## 8. Rủi ro / việc còn mở
- Máy tính GPU yếu ở 1440p/4K: Auto bắt đầu ở Cao (tối đa 3,7 MP, gấp ~8 lần bản cũ). Nếu chậm thì tự tụt; nếu máy khóa 30 Hz thì không tụt (đúng chủ ý).
- Máy tính bảng (cảm ứng, cỡ lớn) ở Auto sẽ vẽ tới 1,6 MP: chưa đo trên máy thật.
- Ảnh nhân vật ở Menu (`heroCanvas` 640×400) và avatar nhỏ vẫn cố định độ phân giải: ngoài phạm vi khung chơi, có thể hơi mềm trên màn lớn.
- `?lab` khu nghỉ (`campLab`, 960×470) dùng chung cache với màn chơi: nếu mở cả hai sẽ vẽ lại cache, chỉ ảnh hưởng chế độ Lab.
