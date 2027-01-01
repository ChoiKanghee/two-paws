# Changelog

## Chưa phát hành

### Sau v0.6.0

- **Nhân vật V2** (`docs/CHARACTER-POLISH-V2.md`): bỏ vòng tròn dưới chân ở Solo, thay bằng mũi tên kem nhỏ hiện 1,2 giây khi vào màn, đổi vai, hồi sinh và chơi lại. Bóng nằm trên mặt sẽ đáp xuống. Kuma và Tora nhìn nhau, có trái tim khi đứng sát nhau, ngồi nghỉ cạnh nhau, vẫy bạn khi tới đích trước, nhắm mắt khi cụng trần. Hạt tiếp đất theo từng World. Chỉ phần vẽ, không đổi cách chơi, âm thanh hay giao thức Online.
- **Cảm xúc nhân vật** (P0.2): Gấu và Hổ cười khi vừa cõng nhau và khi bạn hồi sinh, lo khi bạn ngã hoặc ở xa, ngủ gật khi cả hai đứng yên 20 giây, ôm nhau ở lửa trại sau khi thắng. Chỉ phần vẽ V5, không đổi cách chơi hay giao thức Online.
- **Tải lại trang nhanh và nhẹ hơn** (P0-006): máy chủ trả 304 cho tệp chưa đổi, trình duyệt dùng lại bản đã có. Có bản mới thì vẫn nhận ngay.
- **Menu và Cài đặt** (P0-003, 004, 005): phím Tab đi vòng trong hộp Cài đặt, không lọt ra nút phía sau. Nút Menu mờ cho tới khi game tải xong. Tệp mã tải lỗi thì hiện "Tải chưa xong" kèm nút Tải lại.
- **Không còn mất tiến trình khi mở game ở hai tab** (P0-002): mỗi lần thắng được cộng vào bản đã lưu mới nhất, các tab tự cập nhật theo nhau. Khách Online vào giữa chừng rồi thắng màn cuối của World thì World kế không bị khóa lại khi tải lại trang.
- **Trần và tường chặn cả Hổ đang được cõng** (P0-001): Gấu dừng trước lối thấp cho tới khi Hổ xuống. Hổ không còn chìm vào vách rồi văng sang bên kia.
- **Tutorial V2** (`docs/TUTORIAL-V2.md`): 8 màn mới, mỗi màn dạy đúng một việc, T08 tổng hợp. Gợi ý theo diễn biến thật (đứng yên 8 / 15 giây, hụt 3 / 5 lần), chỉ đúng vật và đúng phím của từng chế độ. Nút 💡 trong Tutorial mở cách làm và Xem mẫu. Xong T08 đi thẳng sang World 1; Online chờ cả hai sẵn sàng. Tiến trình cũ được giữ, không khóa lại màn đã mở. World 1–4, vật lý và engine không đổi.
- **Âm thanh V2 · Cozy Edition** (`docs/AUDIO-SYSTEM-V2.md`): nhạc riêng cho Menu, Sảnh và từng World, âm nền theo cảnh, tiếng nhân vật và cơ cấu mới, tiếng giao diện, jingle thắng. Cài đặt thêm âm lượng Tổng, Môi trường, Giao diện, Tắt tiếng và Mặc định. Không đổi luật chơi hay giao thức Online.
- **Âm thanh V2, ổn định:** jingle thắng dừng khi rời màn, không còn quá hai bài nhạc cùng lúc, nhạc và âm nền tự trở lại sau khi mạng lỗi.
- **Khung chơi lấp đầy cửa sổ trên máy tính:** HUD và dòng phím nổi lên trên cảnh như ở di động; cửa sổ rộng hơn tỉ lệ game một chút thì cắt mỏng trên / dưới (tối đa 24 đơn vị) thay vì để dải mờ hai bên. Di động và khu cắm trại không đổi.
- **Sửa W1-02 khu 5:** Hổ nhảy lên bục giữa hai cửa đóng không còn bị kẹt.
- **World 4 mở rộng** (`docs/WORLD4-EXPANSION.md`): năm màn từ 44 lên 95 khu, 29 lên 55 checkpoint, dài hơn gấp đôi, theo mockup V5. Thêm đêm hội hoa đăng ở hai khu cuối W4-05 và khu trại cuối World 4. Sửa lỗi người đứng trên thùng bị bỏ lại khi bè chạy, và dòng nước vẽ sai độ cao. World 1–3 không đổi; tiến trình đã lưu giữ nguyên.
- **World 3 mở rộng** (`docs/WORLD3-EXPANSION.md`): năm màn từ 43 lên 90 khu, 28 lên 49 checkpoint, dài hơn gấp đôi, theo mockup V5 đã duyệt. Thêm cực quang ở ba khu cuối W3-05 và khu trại cuối World 3. Engine và các World khác không đổi; tiến trình đã lưu giữ nguyên.
- **World 2 mở rộng** (`docs/WORLD2-EXPANSION.md`): năm màn từ 36 lên 83 khu, 24 lên 47 checkpoint, dài hơn gấp đôi. W2-01 theo bản V5 đã duyệt; W2-02 về đèn và mật mã, W2-03 về cân nặng, W2-04 về phản xạ, W2-05 chia năm phần từ khám phá tới thoát hiểm. World 1, 3, 4 không đổi; tiến trình đã lưu giữ nguyên.
- **Intro điện ảnh trên di động** (`docs/MOBILE-CINEMATIC-INTRO-V4.md`): màn "Chạm để bắt đầu" thành đoạn mở đầu 5 giây (rừng sáng dần, Kuma và Tora chạy vào, Tora nhảy lên đầu Kuma, logo hiện ra). Chạm lúc nào cũng vào game ngay. Máy tính, gameplay và giao thức mạng không đổi.
- **Nút ↻ Chơi lại đưa về checkpoint gần nhất** thay vì chơi lại cả màn (chưa mở checkpoint thì về đầu màn, giữ điểm). Bỏ nút ⚑ trùng việc trên thanh HUD, nhờ đó nút 💡 không còn bị đẩy sang che chữ trên di động. Chơi lại từ đầu màn vẫn có trong menu tạm dừng và ở kết quả sau khi thắng.
- **Hết kẹt phím hướng khi chơi Online:** bấm thả trái / phải rất nhanh không còn làm nhân vật tự đi tiếp hoặc đứng yên vì máy chủ tưởng phím vẫn đang giữ.
- **Nối lại nhanh hơn:** khi máy có mạng trở lại, game thử nối lại ngay thay vì đợi hết khoảng giãn (tới 15 giây).
- **Khung chơi lớn trên di động:** khi chơi một mình và Online, khung chơi chiếm hết chiều cao (hoặc bề ngang) màn hình; thanh HUD thu thành nút biểu tượng, joystick / nút bấm nổi trong mờ trên dải đất. Chơi cùng thiết bị, khu cắm trại và máy tính giữ bố cục cũ. Chỉ đổi hiển thị, engine không đổi. Thiết bị thật: Not Tested.
- **Trải nghiệm di động** (`docs/MOBILE-EXPERIENCE-UPGRADE.md`): mã phòng 6 chữ số + bàn phím số riêng, màn "Chạm để bắt đầu" mở toàn màn hình, joystick nổi (mặc định trên di động, đổi được về nút cũ trong Cài đặt). Desktop, engine, giao thức trong trận không đổi. Thiết bị thật: Not Tested.
- **World 1 mở rộng & camera liên tục** (`docs/WORLD1-EXPANSION-V6.md`): W1-01 làm lại thành 14 khu, W1-02…05 nối thêm 10 khu mỗi màn (tổng 71 khu, 39 checkpoint). Camera World 1 bám hai nhân vật theo cả hai chiều, có gợi ý khi chạm ranh giới khu. Mọi cổng mở bằng cách kéo lên. Điểm hiển thị là một tổng chung ⭐, không còn xếp hạng Gấu / Hổ (mọi World). Thiết bị thật, playtest người: Not Tested.
- **Mobile Landscape Experience** (`docs/MOBILE-LANDSCAPE-EXPERIENCE.md`): mở bằng điện thoại cầm dọc thì hiện hướng dẫn xoay (theo mockup đã duyệt), sau 3 giây tự chuyển giao diện ngang bằng CSS nếu máy vẫn dọc; xoay thật thì vào ngay. Nút "Chơi toàn màn hình" thử fullscreen + khóa ngang khi người chơi bấm. Đang chơi mà quay dọc thì giữ ngang, không gián đoạn Online. Desktop không đổi. Thiết bị thật: Not Tested.
- **Đổi tên thành Kuma & Tora** (PR #59, `docs/KUMA-TORA-BRANDING.md`): tên trên tab, logo, favicon / app icon, manifest, icon menu SVG; Kuma (Gấu), Tora (Hổ). Sau đó đổi nốt chú thích mã nguồn, log máy chủ, tên gói npm và README. Giữ repo, URL Render, khóa lưu trữ, biến môi trường, version 0.6.0.
- **Ổn định RC v0.6.0** (`docs/RC-STABILIZATION-v0.6.0.md`, không nâng version): khôi phục phòng khi tải lại không còn mất phiên vì lỗi mạng tạm thời; tạo / vào phòng gửi lại an toàn (không báo "phòng đã đủ" nhầm); một đường nối lại duy nhất + báo "Mạng yếu" khi luồng im lặng; chờ máy chủ thức khoá cả phím Enter; link mời chỉ `?room=MÃ`, thông báo lỗi rõ hơn, hỏi khi còn phòng cũ mà mở link phòng khác; cổng đóng hiện ngay; Cài đặt › Chuyển động; sửa tiếng bước chân khi cõng / đứng trên bệ; lửa trại + đom đóm động ở Sảnh và Hướng dẫn. Luật chơi: cầu thu / ván mục vỡ / sàn nứt vỡ dưới tâm nhân vật thì nhân vật rơi (trước đây còn đứng được nhờ 1 px mép).
- **V5:** tim nhỏ khi Gấu và Hổ đứng cạnh nhau lâu; cổng chìm / trồi khi mở / đóng; World 3 có dấu chân trên tuyết và tuyết bắn khi tiếp đất. Chỉ phần vẽ, không đổi engine.

### v0.6.0: Graphics V5 mặc định + polish theo review v0.6.0

- **Graphics V5 bật mặc định** (PR #28–#40, #44): nhân vật Pure Mochi, World 1–4, khu cắm trại, menu nền theo tiến độ, HUD, vật cản, mini game; từ World 1 bỏ nhãn chữ, dấu màu nối cơ cấu. `?art=legacy` quay về hình cũ. Báo cáo: `docs/GRAPHICS-OVERHAUL-V5.md`.
- **Sảnh Online:** copy link mời (`?room=MÃ`), timeout 15 s cho lệnh, báo "chưa nối lại được" sau 45 s, tự mở lại luồng bị đóng (PR #41); màn chờ đánh thức máy chủ khi Render đang ngủ + Thử lại (PR #42).
- **HUD gọn:** tên màn đầy đủ 3 s rồi chỉ còn mã màn, dòng phím mờ dần sau 6 s (PR #43); ô "Hồi sinh" chỉ hiện sau lần hồi sinh đầu tiên.
- **Khung chơi:** lấp viền trống quanh khung bằng mép cảnh kéo dài + làm mờ (PR #45).
- **Cảm giác chơi (V5):** hạt sáng khi nhặt đồ / tới điểm hẹn, nhìn nhau khi đứng gần, nghiêng khi đẩy hộp, rung nhẹ khi Gấu dậm (PR #46); cười khi gặp lại, tiếng bước chân nhỏ, viền nhũ băng sáng trong hang, bỏ dòng "ĐỨNG Ở ĐÀI ĐỂ ĐỌC".
- Không đổi engine, luật màn, transport. Đối chiếu review: `docs/AUDIT-v0.6.0.md`. Thiết bị thật: Not Tested.

### World 4 · Đầm lầy ngập nước (W4-01 … W4-05)

- **5 màn mới, 44 khu, 29 checkpoint** (dữ liệu `public/levels.js`, dựng từ mẫu khu dùng chung): bùn lầy, bè nổi chịu tải, van điều tiết, dòng chảy, giếng nâng bằng nước, đường chìm, cống nhiều tầng, dòng nước xiết, mưa lớn và nước dâng. Hoa sen (100 điểm, chia đều Gấu = Hổ), 3 kho báu.
- **Random hóa theo seed** (cùng hệ World 1–3): đường chìm 16 · van 5 · dòng chảy 4 · liên kết cống 2 · mini 3; Retry / hồi sinh / reconnect giữ đáp án, chơi lại đổi đáp án.
- **Mini game tùy chọn**: Raft Race, Lotus Rush, Flood Survival (thưởng một lần mỗi khu).
- **Engine (chỉ thêm, màn cũ không đổi)**: `L.mud`, obstacle `tank`, mover `cargo` + `kind: 'raft'`, fragile `sink`, `L.lakeMsg`, `ITEM_SCORE.lotus`. `netsync` LERP cho `tank`.
- **Hình / âm thanh / khu nghỉ**: vẽ World 4 + nền 5 cảnh, mưa, đom đóm; 5 hiệu ứng âm thanh + nhạc nền + tiếng ếch (WebAudio, không có tệp); lửa trại cuối World 4 có võng, đèn dầu, trà nóng: "Qua bao dòng nước, vẫn luôn có nhau."
- Test mới: `tests/world4.test.js`, `tests/online-world4.test.js`, World 4 trong `tests/replay.test.js`. Báo cáo: `docs/WORLD4.md`. Thiết bị thật, playtest người: Not Tested.

### Dự đoán mặc định & Gợi ý v2

- **Dự đoán v2 bật mặc định** khi chơi Online (PC và điện thoại). `?predict=0` tắt để QA; `?predict=1`, `?debug` giữ nguyên. Server vẫn authoritative. Lỗi nghiêm trọng khi dự đoán → tự về nội suy (overlay `?debug` ghi lý do).
- **Sửa:** sau Retry / Restart, frame input đời cũ (server bỏ mà không tăng `ack`) có thể bị replay vào màn mới (vd. một cú nhảy cũ). Nay bị bỏ theo `rev` (`predictor.drop`). Test mới trong `tests/netsync.test.js`.
- **Gợi ý v2:** bỏ hộp gợi ý tự hiện đè lên khung chơi. Nút 💡 Gợi ý trên HUD, sáng nhẹ khi sang khu mới; bấm mới hiện (trong thanh HUD khi ngang / desktop, trong khoảng trống trên khung chơi khi dọc), bấm lại hoặc Esc để đóng; không tạm dừng game. Điện thoại: gọi tên nút cảm ứng thay phím. Dùng chung cho Tutorial và World 1–3. Canvas không đổi kích thước.
- Báo cáo: `docs/PREDICT-DEFAULT-HINT.md`. Thiết bị thật: Not Tested.

### Multiplayer Smoothness v2 (P0, đợt World 1–3 Polish)

- **Snapshot delta** (`netsync.createSnapEncoder/Decoder`, `server.js`): client gửi `d=1` chỉ nhận phần game đổi; lossless (ghép đúng từng byte). W2/W3 từ 0,9–1,25 Mbit/s xuống 135–366 kbit/s mỗi người. Client cũ vẫn nhận bản đầy đủ. Vẫn SSE + POST.
- **Dự đoán v2** (`netsync.createPredictView`, `?predict=1`, **mặc định vẫn tắt** vì chưa đo trên điện thoại thật): reconcile một lần mỗi snapshot rồi engine tự chạy tiếp; sai lệch trả dần; người kia dùng nội suy (bệ, cõng, hộp xử lý riêng). Mô phỏng: phản hồi đi/dừng/đổi hướng/nhảy 17 ms ở mọi RTT thử.
- **Viewport Culling** (`game.js`): W2/W3 từ ~3.300–4.650 xuống ~1.000–1.950 lệnh canvas mỗi khung; hình giống hệt từng pixel. `?nocull` để so.
- `applyNetView` chỉ chạy trong vòng vẽ; bỏ ghi DOM thừa mỗi khung (nút kỹ năng, lia khung dọc). Engine: `rockStop` nhớ địa hình tĩnh (cùng kết quả).
- Overlay `?debug`: Input-to-Visual Latency (đi/dừng/nhảy/kỹ năng), kbit/s SSE, chi phí replay. Công cụ: `tools/perf-audit.js`; `tools/net-bench.js` thêm chế độ `predict2`, đo dừng/đổi hướng.
- Báo cáo: `docs/SMOOTHNESS-V2.md`. Test mới: `tests/smoothness.test.js`. Thiết bị thật: Not Tested.

### Campsite System v2 (trước World 3)

- **Khu nghỉ theo World** (`public/campsite.js`): theme registry 8 World × 2 biến thể (cuối màn 1–4 / cuối World), một renderer dùng chung, lớp tĩnh được cache. Đèn sáng/dịu từ từ, lệch pha; tùy chọn tắt hiệu ứng đèn và tắt chuyển động. Xem trước 16 cảnh: `?camp`. W1/W2 dùng trong game; W3–W8 chỉ có theme.
- **Bảng kết quả mới** dưới/cạnh khung chơi (không đè cảnh): điểm Gấu/Hổ, thời gian, điểm đội, hồi sinh, danh hiệu, tổng kết World; ẩn/hiện bảng điểm.
- **Ready System**: Solo 1 lần, Local 2 người (S / ↓), Online mỗi máy chỉ đổi ready của mình; server giữ ready theo epoch màn, `next` chuyển đúng một lần (`POST /api/ready`). Mất kết nối hủy ready của người đó.
- Không đổi `engine.js`, `levels.js`, transport, prediction. Test mới: `tests/campsite.test.js`, `tests/online-camp.test.js`.

### World 1: W1-02 … W1-05

- **Bốn màn Adventure mới** (dữ liệu trong `public/levels.js`, không đổi luật engine). Mỗi màn 4–5 đoạn, mỗi đoạn rộng một khung 960, checkpoint ở mép đoạn, camera chia đoạn như W1-01.
  - **W1-02 "Hổ đừng nhảy!"** (3 cờ): khe hẹp chỉ Hổ chui lọt + cần gạt → gai; bệ giữ nút qua vực 680 (HỔ GIỮ / GẤU GIỮ); chông thụt dưới trần thấp, giữ nút HẠ CHÔNG cho nhau; hộp vào ĐẶT HỘP + Gấu đứng GẤU NẶNG mở cửa hẹn giờ 4 giây.
  - **W1-03 "Gấu dậm nhẹ thôi!"** (3 cờ): sàn gỗ dễ vỡ qua vực (Gấu dậm là vỡ) + bục cần gạt; bập bênh, Gấu dậm phóng Hổ lên cần gạt; nước dâng mở cửa thoát, có van xả; bệ tự chạy qua vực 680.
  - **W1-04 "Đợi nhau một chút"** (3 cờ): khe 300 qua bằng Dash, gạt cần bắc cầu; thang nâng lên vách 300 (Hổ giữ nút dưới, Gấu giữ nút trên); hai cầu giữ nút nối tiếp qua đảo giữa; Gấu đẩy hộp làm bậc lên gờ GẤU NẶNG, Hổ đứng HỔ GIỮ.
  - **W1-05 "Không ai bị bỏ lại"** (4 cờ): cõng qua nước 520; cầu niềm tin qua vực 680; hai dải gai + Gấu dậm công tắc mở cổng; khe 160 dưới trần thấp (Dash) + nhảy kép lên cần gạt hạ cầu; công tắc phối hợp (Gấu dưới đất, Hổ trên bục) mở cửa 6 giây.
- **Lời giải** cho cả bốn màn ở co-op và solo (`tests/helpers/solutions.js`), tự chạy trong `levels.test.js` (ba engine) và `engine-parity.test.js` (so snapshot từng tick + fuzz).
- **`tests/world1-levels.test.js`** (61 test): vị trí hồi sinh nằm trong khung và không trên cầu/gai/nước; đứng yên ở mọi chỗ hồi sinh không chết; Hổ một mình và Gấu một mình 60 giây không mở hết cờ; Retry ngay sau từng checkpoint vẫn thắng (co-op và solo); lưới thử nhảy + nhảy kép + Dash (260 tổ hợp) không lách được các vực/chông/nước/cổng cần phối hợp.
- **Giao diện.** Vẽ lại nước nông: lòng hồ chuyển màu theo độ sâu, bờ đất bo tròn, mặt nước gợn sóng phủ lên chân Gấu khi lội, có vòng sóng quanh Gấu; bỏ chữ "Gấu cõng Hổ qua nước" trong lòng hồ (gợi ý vẫn ở thanh trạng thái). Mặt nước thấp hơn mép cỏ; Gấu đứng trong nước được vẽ lún tới ngực (28 px, lún dần trong 45 px từ mép bờ) để thấy nước đủ sâu làm Hổ chìm; chỉ là hình vẽ, engine không đổi. Hộp chọn màn: số thứ tự trong huy hiệu tròn, tên đứng riêng, 🔒 / ✓ ở bên phải; mã màn (T01, W1-02) chuyển vào tooltip và nhãn đọc màn hình. Tutorial / Adventure thành mục gập/mở (mỗi lúc một nhóm, mặc định nhóm đang chơi dở, nhớ nhóm vừa mở trong phiên); Tab đi qua tiêu đề nhóm.
- **Test.** 285 test Node + 34 kiểm tra `integration.py`.

### v0.5.1: ổn định hoá sau code review

- **Sửa lỗi Online.** `drain()` không còn gộp Nhảy/Nhảy kép/Dash/Slam khi hàng đợi input dài; frame input mang `rev` nên frame cũ đến muộn sau Restart/Retry/Reconnect bị bỏ (`inStale` trong `/api/diag`).
- **Sửa lỗi engine.** `rockStop()` kiểm tra lại tường tĩnh, đá không còn xuyên tường.
- **Mobile.** 8 nút Local Co-op vừa màn 320 px chiều dọc.
- **Bàn phím.** Hộp Tạm dừng tự focus "Tiếp tục", hộp xác nhận Về cờ / Chơi lại tự focus "Hủy"; Tab / Shift+Tab chỉ đi vòng trong hộp đang mở, không lọt ra nút HUD phía sau.
- **Chốt.** Retry Checkpoint: mover/counter/seesaw khôi phục snapshot, sáu loại còn lại reset về đầu (`docs/OBSTACLES.md`). Prediction vẫn tắt mặc định (`docs/PREDICTION-BENCH.md`).
- **Test.** 212 test Node + 34 kiểm tra `integration.py`. Chi tiết và mục Not Tested: `docs/MILESTONE-REPORT.md`.

### v0.5.0: Online mượt hơn, Obstacle System, Terrain System

- **Online mượt hơn** (chi tiết: `docs/NETWORK.md`). Server gửi snapshot 60 Hz kèm `tick`, `st`, `rev`, `ack`, xếp input theo frame (một frame mỗi tick), có `/api/diag` và hành động `ping`. Client (`public/netsync.js`, file tĩnh mới) nội suy snapshot với độ trễ tự điều chỉnh, không ngoại suy; dự đoán bằng `replay()` là thử nghiệm (`?predict=1`). Công cụ: overlay `?debug`, giả lập đường truyền `?netsim=RTT,jitter,mất%`, `tools/net-bench.js` (kết quả: `docs/NETWORK-BENCH.md`). Giao thức vẫn SSE + POST. Chưa thử trên hai thiết bị thật trên mạng thật.
- **Obstacle System (OBS-01–12)** (chi tiết: `docs/OBSTACLES.md`). Mười hai cơ chế dùng chung server/client trong `engine.js`: thang máy, bệ ngang, bệ tự động, bệ giữ công tắc, chông, đá rơi, sàn dễ vỡ, cửa hẹn giờ, đối trọng, bập bênh, quạt gió, nước dâng. Mười hai màn thử L01–L12 (nhóm **Lab**, chỉ hiện khi mở trang với `?lab`, không lưu tiến trình, không nằm trong chuỗi Tutorial/Adventure).
- **Terrain System (TER-01–06)** (chi tiết: `docs/TERRAIN.md`). Mặt đất gấp khúc / dốc (`terrain` trong `levels.js`): bước lên dốc, dốc đứng không đứng lại được, băng trơn có quán tính, hộp trượt xuống dốc kèm nút RESET HỘP. Sáu màn thử R01–R06 (nhóm **Terrain**, cũng chỉ hiện khi mở `?lab`). Chỉ bật khi màn có `terrain`; màn cũ chạy đúng như trước.
- **Sửa lỗi.** `?lab` không hiện nhóm Lab/Terrain vì regex trong `app.js` chứa một ký tự backspace thô thay cho ``.
- **Test.** 173 test Node (thêm `netsync`, `net`, `obstacles`, `terrain`); đã chơi trọn L01–L12 và R01–R06 bằng phím thật trong trình duyệt. Báo cáo: `docs/MILESTONE-REPORT.md`. Chưa chạy `tests/integration.py` (máy thử không có Python).
- Không đổi W1-01 và chưa làm W1-02…05.

### Tutorial, kỹ năng và World 1 (milestone 1–6 của `two-paws-game-design-v2.md`)

- **Tách Tutorial / Adventure.** 5 màn cũ thành T01–T05 (luật, hitbox, vật lý giữ nguyên; chưa có kỹ năng mới). Thêm ba màn dạy kỹ năng: T06 Ground Slam, T07 Nhảy kép (hai màn này không có chỗ chết), T08 Dash (có một khe: rơi thì hồi sinh ở đầu màn). Adventure/World 1: **W1-01 "Tin nhau nào!"** (4 khu, 3 checkpoint chung, camera chia đoạn). Chưa làm W1-02…05.
- **Kỹ năng.** Gấu: *Ground Slam* (chỉ khi ở trên không; ấn công tắc dậm, phá sàn nứt, chỉ nảy Hổ ở màn bật `launch`). Hổ: *Double Jump* (một lần mỗi lần ở trên không) và *Dash* (lao ~103 px trên đất, bay lơ lửng 0,18 s, hồi chiêu 1 s, một lần mỗi lần ở trên không, không xuyên tường). Phím S / ↓ (cả ba chế độ); nút cảm ứng riêng cạnh cụm ← ↑ → (Gấu ⬇, Hổ ⚡), mờ/sáng theo trạng thái, có thanh hồi chiêu, ẩn khi màn chưa mở kỹ năng. Số đo (từ `tools/measure.js`): Gấu nhảy cao 82/xa 145; Hổ cao 137/xa 244; nhảy kép cao ≈252/xa ≈470; nhảy + Dash ≈349; nhảy kép + Dash ≈557.
- **Màn dài.** `levels.js` thêm: nhiều checkpoint kèm `spawns`, `cams` (camera chia đoạn, nhân vật bị kẹp trong khung nên không bị bỏ lại hay đi lạc), `floors` (vực), tường/cổng theo tín hiệu, nút giữ (A hoặc B), cầu giữ nút có báo trước khi thu (nhấp nháy 0,3 s), công tắc dậm, sàn nứt, nhiều cần gạt, nhiều vùng nước/gai, gợi ý theo đoạn.
- **Retry Checkpoint.** Nút ⚑ "Về cờ" (HUD và Tạm dừng, chỉ khi đã mở cờ) đưa cả hai về cờ gần nhất và trả hộp/cần gạt/nút/công tắc/sàn nứt về đúng lúc mở cờ; luôn hỏi xác nhận; Online do server thực hiện (`POST /api/retry`). Không đổi số lần hồi sinh. "Chơi lại" vẫn reset cả màn.
- **Một engine duy nhất.** Logic game chuyển sang `public/engine.js`, dữ liệu màn sang `public/levels.js`; `game-core.js` chỉ còn nạp chúng cho server, `public/game.js` chỉ còn phần vẽ. Trước đây vật lý có hai bản phải sửa song song. Đây là thay đổi kiến trúc (xem báo cáo) nhưng không đổi giao thức mạng ngoài các trường mới: `input.skill`, `create.start`, hành động `retry`, hai file tĩnh mới.
- **Tiến trình v2.** `twoPawsProgress` = `{tutorial, adventure}` (chỉ số màn cao nhất đã mở trong từng nhóm). Dữ liệu cũ `{openLevel:n}` tự chuyển thành `{tutorial:n, adventure:0}`; W1-01 luôn mở. Hộp "Chọn màn" luôn hiện (kể cả người mới) và chia hai nhóm; lobby Online có chọn bắt đầu từ Tutorial hoặc Adventure; màn cuối mỗi nhóm có nút "Về Menu".
- **Vẽ.** Camera mượt (nền xa trôi chậm hơn), vực có chữ, tường/cổng đá, nút giữ, công tắc dậm, sàn nứt, cầu (mờ khi chưa hiện), nhiều cần gạt; hiệu ứng kỹ năng (vệt Dash, đường dậm và sóng chấn động, khói nhảy kép). Lửa trại đặt theo `goalX()`. Tạo hình Mochi và UI Design System giữ nguyên.
- **Test.** 78 test Node (thêm `skills.test.js`, `world1.test.js`; `levels` và `engine-parity` mở rộng lên 9 màn, kỹ năng, Retry) và tích hợp mở rộng. `tools/` chứa công cụ đo.
- Sửa nhỏ: `retry()` không ném lỗi nếu thiếu snapshot checkpoint (quay về chơi lại màn).

### Trước đó (chưa phát hành)

- Đích mỗi màn là **lửa trại** thay cho ngôi nhà (vẽ bằng canvas, không dùng asset ngoài): ngọn lửa Mochi co giãn nhẹ, ba khúc gỗ, vài viên đá, quầng sáng ấm và đốm lửa bay lên. 0/2 cháy nhẹ; 1/2 lửa lớn hơn một chút và hiện "Đang chờ… 1/2"; 2/2 (hoàn thành) Gấu và Hổ trượt về hai bên lửa và ngồi nghỉ, lửa sáng hơn, có trái tim, đốm lửa nhiều màu và vòng sáng lan ra, hộp thoại "Cùng nghỉ một chút nào!". Chỉ đổi hình vẽ và chữ: vùng đích (x 830–950), hitbox, vật lý, thiết kế màn và điều kiện thắng giữ nguyên; trạng thái lửa tính từ state của game nên Online hai máy khớp nhau.
- Nút ở HUD khi hoàn thành: "Đi tiếp thôi! →"; màn cuối là "Về Menu" (Online: rời phòng) thay cho "Chơi từ đầu". Tên và gợi ý màn 1 và màn 3 đổi chữ "nhà" thành "lửa trại"; Hướng dẫn có mục "Lửa trại ở đích".
- Luật qua màn mới: phải mở **hết** checkpoint của màn thì cổng nhà mới mở; về tới nhà mà còn thiếu cờ thì hiện "Chưa mở hết checkpoint (k/n)!" và không thắng. Cờ chỉ bật khi cả hai cùng đứng trong vùng cờ. Cổng nhà hiện "🚩 k/n" khi còn thiếu cờ. Hồi sinh ở checkpoint đã mở xa nhất.
- Engine (cả `game-core.js` và `public/game.js`) hỗ trợ nhiều checkpoint mỗi màn: `cp` là một số hoặc mảng số, trạng thái `cpHit[]` có trong snapshot. 5 màn hiện tại giữ nguyên một cờ mỗi màn (coi như màn làm quen); các màn dài hơn sẽ thêm sau.
- `createGame(levelsOverride)` và `createClientEngine({ levels })` cho phép test dựng màn riêng; thêm `tests/checkpoints.test.js` (luật mở hết cờ, nhiều cờ, hồi sinh, hai engine khớp nhau).
- Lưu tiến trình trên thiết bị (`localStorage`, khóa `twoPawsProgress`): qua một màn (ở bất kỳ chế độ nào) thì mở màn kế. Menu hiện "đã mở N/5 màn"; Chơi một mình và Chơi cùng thiết bị có hộp "Chọn màn" (màn chưa mở bị khóa, có "Xóa tiến trình" cần bấm hai lần). Người chơi mới vào thẳng màn 1. Chỉ lưu màn đã mở, không lưu vị trí giữa màn; Online luôn bắt đầu từ màn 1 và tiến trình không đồng bộ giữa các thiết bị.
- Online: khi phòng không còn nữa (Gấu rời phòng, phòng hết hạn hoặc máy chủ khởi động lại), người còn lại thấy hộp thoại "Phòng đã đóng" ngay trên màn chơi (đứng yên, khóa điều khiển); bấm OK (hoặc Enter/Esc) để về Menu. Trước đây bị đưa thẳng về sảnh kèm một dòng chữ nhỏ.

## 0.4.1

Làm lại giao diện theo bản thiết kế mockup (`two-paws-ui-mockup.html`). Không đổi gameplay, vật lý, thiết kế màn, tạo hình Mochi hay giao thức mạng.

- Màu và nút theo mockup: nền kem `#F7F3E9`, xanh rừng `#496F52`, nút bo 12–18 px có viền đáy.
- Menu: dùng chính cảnh nền và hai nhân vật của game (Hổ ngồi trên đầu Gấu, nảy nhẹ; nhịp thở của `updateMotion()`), Online là nút chính, Solo/Local là lựa chọn phụ, Hướng dẫn/Toàn màn hình nhỏ hơn. Ngang: nhân vật bên trái, lựa chọn bên phải; dọc: xếp dọc.
- Sảnh online: avatar Gấu/Hổ (vẽ bằng `animal()`), mã phòng cỡ lớn, trạng thái từng người, Sao chép/Chia sẻ, Rời/Đóng phòng. Điện thoại ngang: bố cục hai cột để không phải cuộn.
- Gameplay: HUD gọn (Tạm dừng, Màn x/5, nhân vật đang điều khiển, kết nối, Chơi lại, Tiếp theo khi thắng). Thanh nút cảm ứng tách khỏi khung chơi (không còn đè lên màn chơi), nút nâu/cam với mũi tên tối, nút nhảy lớn hơn 15%, ≥ 44 px (40 px chỉ ở Local trên máy 320 px rộng).
- Chơi lại luôn hỏi xác nhận (thay cho bấm hai lần). Tạm dừng có mục "Gợi ý màn này"; gợi ý trong khung chơi hiện 8 giây rồi ẩn (dọc: hiện phía trên khung, không che màn chơi).
- Hướng dẫn: ngắn gọn hơn, có minh họa; vẫn đủ điều khiển, cõng, checkpoint và hồi sinh.
- Nhập liệu: một phím game do nhiều nguồn giữ (A và ←, hoặc phím và nút cảm ứng) chỉ thả khi nguồn cuối cùng thả. Trước đây thả một trong hai phím sẽ làm nhân vật dừng dù phím kia còn giữ.
- Không còn khóa zoom toàn trang (bỏ `maximum-scale`, `user-scalable=no`); chỉ chặn cử chỉ trong màn chơi. Tôn trọng `prefers-reduced-motion`. Khung chơi tính đúng theo padding và safe-area.
- `game.js`: `c` chuyển từ `const` sang `let`, `draw()` tách thành `drawScene()` + `drawHud()` (nội dung không đổi); thêm `heroPose()`, `drawHero()`, `drawAvatar()` để vẽ Menu/sảnh bằng chính hình của game.

## 0.4.0

Giao diện và điều khiển. Không đổi gameplay, vật lý, thiết kế màn, tạo hình Mochi hay animation squash & stretch.

- Tách `public/index.html` thành `index.html` (các màn hình), `style.css`, `game.js` (engine + tạo hình Mochi, giữ nguyên từ v0.3.0), `app.js` (điều hướng, nhập liệu, mạng).
- Ba chế độ, mỗi chế độ một luồng riêng: **Chơi Online**, **Chơi cùng thiết bị**, **Chơi một mình** (Tab hoặc nút "Đổi nhân vật" để đổi nhân vật; nhân vật còn lại không nhận input nhưng vẫn chịu vật lý).
- Màn hình: Menu chính, Sảnh online (tạo phòng, nhập mã, copy/chia sẻ mã, trạng thái Gấu/Hổ), Hướng dẫn, Gameplay gọn (tên màn, nhân vật đang điều khiển, trạng thái kết nối, Menu/Tạm dừng, Chơi lại).
- Bàn phím theo chế độ (Online/Solo: A W D hoặc ← ↑ →; Local: A W D cho Gấu, ← ↑ → cho Hổ). Sửa lỗi cũ: gõ A/D/W trong ô nhập mã phòng bị chặn.
- Nút cảm ứng `[←][↑][→]` (nhảy ở giữa, to hơn), Gấu nâu / Hổ cam, bán trong suốt, hiệu ứng nhấn thu 90% rồi bật lại; đa chạm theo từng ngón; thả hết nút khi mất focus, ẩn tab, xoay màn hình, `pointercancel`. Chỉ hiện khi phát hiện cảm ứng.
- Mobile: ưu tiên ngang, safe-area, chặn cuộn/zoom/chọn chữ trong màn chơi, nút Toàn màn hình (khi trình duyệt hỗ trợ).
- Server: thêm trường `players` (`bear`, `tiger`, `tigerJoined`) vào snapshot SSE để sảnh/HUD hiện trạng thái từng người (trường cũ giữ nguyên). Chỉ phục vụ danh sách file tĩnh cố định. CSP bỏ `unsafe-inline`. `/local.html` chuyển hướng về `/`; `public/local.html` bị xóa (gộp vào trang chính).
- **Sửa lỗi nghiêm trọng (có từ v0.3.0):** Gấu gửi `leave` khi Hổ đang kết nối SSE làm server ném `ERR_STREAM_WRITE_AFTER_END` và sập tiến trình (mất mọi phòng). Đã sửa và có test hồi quy.
- Test: `levels.test.js` chạy 5 màn ở cả ba chế độ trên đúng engine của chế độ đó (Solo ép mỗi tick một nhân vật); thêm `engine-parity.test.js` so sánh `game-core.js` với `public/game.js` từng tick; mở rộng test tích hợp.

## 0.3.1 (chuẩn hóa, hardening, deploy)

- Chuẩn hóa repository: `.gitignore`, `.gitattributes`, `npm test`, CI, tài liệu trong `docs/`.
- Thêm giấy phép MIT.
- Server: giới hạn 5 phòng/IP và 10 lần tạo phòng, 30 lần vào phòng mỗi phút/IP (`TRUST_PROXY` cho môi trường sau proxy); header bảo mật và CSP; `/healthz`; so sánh token bằng `timingSafeEqual`; xử lý lỗi khi đọc file tĩnh.
- Test: `tests/levels.test.js` kiểm tra cả 5 màn hoàn thành được; mở rộng test tích hợp cho các giới hạn mới.
- Thêm `render.yaml` (Blueprint cho Render, gói free, `TRUST_PROXY=2`) và hướng dẫn deploy; ghi rõ giới hạn IP trên Render chưa được xác minh.
- Không thay đổi gameplay, vật lý, tạo hình Mochi hay giao thức mạng.

## 0.3.0

- Multiplayer prototype qua mã phòng: Gấu (người tạo phòng) và Hổ (người tham gia).
- Server mô phỏng 120 Hz, gửi snapshot SSE 30 Hz, nhận input qua POST.
- Nối lại phiên bằng `sessionStorage`; tạm dừng khi mất kết nối.

## 0.2.1

- Bản local 5 màn: Gấu và Hổ phong cách Mochi, cõng nhau, checkpoint, hồi sinh. Còn lại ở `public/local.html`.
