# Two Paws – Obstacle System / Implementation Handoff

## Mục tiêu

Triển khai đủ **12 cơ chế** trong `two-paws-obstacle-lab.html` thành hệ thống tái sử dụng cho các màn Adventure. Mockup chỉ diễn tả trạng thái, hình ảnh và ý đồ gameplay, không phải engine hay thông số vật lý chính thức. Đọc source hiện tại trước khi sửa. Giữ tạo hình Mochi, lửa trại cuối màn, ba chế độ chơi, Ground Slam / Double Jump / Dash và các màn Tutorial hiện có. Không làm lại dự án.

## 1. Checklist cơ chế (đủ 12 mục)

Các giá trị thời gian bên dưới là **điểm bắt đầu để playtest**, không phải yêu cầu cố định. Các cơ chế 01–04 dùng chung moving platform; không xây bốn hệ vật lý riêng.

| ID | Cơ chế | Luật triển khai | Acceptance riêng |
|---|---|---|---|
| 01 | Vertical elevator | Bệ chạy dọc giữa hai điểm, dừng tại điểm cuối. Có thể gọi từ hai tầng hoặc điều khiển bằng tín hiệu. | [ ] Lên/xuống đúng điểm; Gấu, Hổ, cả hai khi đang cõng đều đứng được; nhảy khỏi bệ bình thường. |
| 02 | Horizontal platform | Bệ chạy ngang qua vực, chở người đứng trên bệ, có nút gọi từ hai bờ. | [ ] Qua được vực không cần nhảy quá tầm; bệ gọi lại được kể cả không có người đứng trên. |
| 03 | Automatic moving platform | Chạy qua lại theo chu kỳ, có thời gian dừng ở hai đầu (gợi ý 0,8–1,5 s). Có thể dọc/ngang/chéo nếu engine hỗ trợ. | [ ] Đúng chu kỳ; không trượt khỏi bệ khi đứng yên; bỏ lỡ chuyến vẫn đợi được. |
| 04 | Pressure-controlled lift | Nút giữ kích hoạt; khi nhả, bệ dừng hoặc về điểm gốc theo config. Có báo trước khi đổi hướng (gợi ý 0,3 s). Nút phía bên kia gọi/giữ bệ để đổi vai. | [ ] Giữ/nhả nhanh không làm trạng thái sai; cả hai qua được; troll được bằng việc nhả nút. |
| 05 | Retractable spikes | Chông bật/tắt theo tín hiệu hoặc chu kỳ. Khi thu hoàn toàn, hitbox nguy hiểm tắt; khi bật lại có cảnh báo. | [ ] Không chết khi chông đã thu; chạm chông đang bật thì respawn; hai bờ có cách vô hiệu hóa. |
| 06 | Falling rocks | Chu kỳ cảnh báo bóng/bụi → rơi → biến mất → nghỉ. Tạo vùng trú/đường tránh. Gợi ý báo trước 0,8–1,2 s. | [ ] Đá và hitbox đồng bộ; không spawn đá ngay trên điểm hồi sinh; có thể tránh bằng cả hai nhân vật. |
| 07 | Fragile platform | Sàn nguyên → nứt → sập; Gấu khiến sàn nứt nhanh hơn Hổ; Slam có thể phá ngay loại sàn được đánh dấu. | [ ] Collision khớp trạng thái; có cơ chế phục hồi nếu là đường bắt buộc hoặc Retry; không khóa vĩnh viễn. |
| 08 | Timed gate | Nút mở cổng trong thời gian config (gợi ý 3–5 s, tùy tầm đi/nhảy); đồng hồ hiển thị; bên kia có nút mở lại. | [ ] Hết giờ đóng đúng; không xuyên/kẹp nhân vật; có đường mở lại và đủ thời gian cho Solo. |
| 09 | Counterweight lift | Hai bệ di chuyển ngược nhau theo tải trọng. Gấu nặng hơn Hổ; có thể dùng hộp làm đối trọng nếu level hỗ trợ. Gợi ý tỷ lệ 3:1, điều chỉnh qua playtest. | [ ] Trọng lượng tính đúng khi cõng nhau; không dao động vô hạn; Hổ có thể chốt bệ/mở đường để Gấu lên. |
| 10 | Slam seesaw | Gấu Ground Slam vào đầu kích hoạt, Hổ đứng đầu còn lại được bật lên theo lực giới hạn. Không thêm skill/nút mới. | [ ] Chỉ phóng khi đúng điều kiện; có thể nối Double Jump/Dash theo luật hiện tại; không phóng liên tục hoặc xuyên trần. |
| 11 | Wind zone | Vùng gió có vector và lực; Gấu chịu lực nhỏ hơn, có thể chắn gió bằng cơ thể; hỗ trợ hướng ngang/dọc. | [ ] Hướng gió thể hiện rõ; Hổ đi qua khi Gấu chắn đúng vị trí; không tạo vòng chết ở spawn; Dash vẫn hoạt động theo luật. |
| 12 | Rising water | Kích hoạt có cảnh báo → nước dâng đến mức tối đa → van xả/reset. Nước nông theo luật cũ, nước sâu nguy hiểm cho cả hai. Có bục an toàn. | [ ] Mực nước, hitbox và hiệu ứng khớp nhau; van xả dùng được; thời gian đủ cho Solo; không kẹt sau respawn. |

## 2. Kiến trúc & dữ liệu

- [ ] Review `public/engine.js`, `public/levels.js`, `public/game.js`, `public/app.js`, `server.js`, `game-core.js` trước khi sửa. Giữ một engine chung client/server.
- [ ] Khai báo cấu hình qua `levels.js`: moving platforms (path/endpoints, speed, dwell, activation signal, release behavior), hazards (phase durations, signals, geometry), counterweights, seesaw, wind, water. Tên/schema cuối do developer quyết định; ghi lại trong tài liệu.
- [ ] Tái sử dụng hệ tín hiệu pad/lever/slam hiện có; cho phép nối cơ cấu qua điều kiện logic thay vì hardcode ID màn.
- [ ] Simulation sử dụng dt/tick, không dùng setTimeout/Date.now làm nguồn vật lý. Random (nếu có) dùng seed hoặc server state; animation hiển thị tách khỏi collision.
- [ ] Server authoritative cho Online: snapshot bao gồm vị trí, phase, timer, vận tốc và trạng thái tín hiệu cần thiết; client render từ state; không tự phát sinh hazard độc lập.
- [ ] Không bổ sung library hoặc đổi network architecture nếu không có lý do rõ ràng. Không thay đổi physics gốc ngoài phần cần cho obstacle mới.

## 3. Checklist physics & recovery

- [ ] Bệ chở nhân vật theo displacement thực tế mỗi tick, không tele­port hoặc trượt dần; không cộng displacement hai lần khi Hổ đang ngồi trên Gấu.
- [ ] Kiểm tra lên/xuống bệ, đứng mép, nhảy khỏi bệ, đổi hướng, bệ chuyển động khi đang Dash/Slam, bệ chạm sàn/trần/tường và va chạm nhiều vật thể.
- [ ] Không tunneling, xuyên tường, bị đẩy vào solid hoặc chết do lỗi collision; định nghĩa xử lý an toàn khi bị kẹp.
- [ ] Nút giữ cập nhật khi rời nút, nhảy, chết hoặc disconnect; không giữ trạng thái ma.
- [ ] Giữ nguyên hồi sinh cá nhân tại checkpoint chung gần nhất; nếu Gấu đang cõng Hổ và cả hai gặp nạn thì xử lý theo luật cũ.
- [ ] Retry Checkpoint khôi phục cả hai nhân vật và trạng thái cơ cấu động về snapshot hợp lệ (bao gồm phase/timer, vị trí bệ, đá, sàn, nước). Restart reset toàn màn.
- [ ] Checkpoint/spawn nằm trên vùng an toàn, không nằm trên bệ đang chạy hoặc vùng hazard có thể gây chết ngay.
- [ ] Có cách gọi bệ, mở cửa, xả nước, phục hồi sàn hoặc retry khi đồng đội bị bỏ lại; không bắt buộc input đồng thời trong Solo.
- [ ] Đảm bảo không lách puzzle bằng Double Jump + Dash, cõng nhau, Coyote Time, Jump Buffer hoặc respawn. Kiểm thử cả combo đầy đủ, không chỉ từng skill riêng lẻ.

## 4. UX / visual

- [ ] Giữ màu nền Cozy Mochi; bệ gỗ, ray, công tắc, đá và chông đọc được ở kích thước mobile. Tránh asset phức tạp; có thể dùng Canvas như hiện tại.
- [ ] Hiển thị ray/đường đi, hướng gió, bóng cảnh báo đá, vết nứt, thời gian cổng, giới hạn và chiều dâng nước.
- [ ] Dùng hình dạng + màu/animation để báo trạng thái, không chỉ màu; hitbox phải khớp hình ảnh nguy hiểm.
- [ ] Giữ điều khiển PC Local: Gấu AWD + S, Hổ mũi tên + ↓. Online/Solo hỗ trợ hai bộ phím; Solo Tab đổi vai. Mobile giữ ← ↑ → + Skill (chỉ khi skill mở); Solo thêm nút đổi vai; Local hiển thị hai cụm không tràn.
- [ ] Không thêm nút mới cho các obstacle; tương tác bằng đứng, nhảy, Dash, Slam và các nút/cần gạt trong map.
- [ ] Không che gameplay; kiểm tra 320×568, 390×844, 844×390, desktop 1280×720, cả hai hướng màn hình và safe area.

## 5. Trình tự triển khai

1. Phase A – moving platform dùng chung: 01–04. Kiểm tra carry, collision, tín hiệu, snapshot.
2. Phase B – hazards và cơ cấu: 05–08. Kiểm tra warning, hitbox, timer, recovery.
3. Phase C – phối hợp nâng cao: 09–12. Kiểm tra trọng lượng, lực, combo kỹ năng và nước dâng.
4. Tạo **Obstacle Lab nội bộ** hoặc các fixture riêng để test đủ 12 cơ chế. Mỗi fixture có start/checkpoint/đích, đường giải solo và co-op; không đưa 12 cơ chế cùng vào một màn chính.
5. Sau khi nghiệm thu hệ thống, đề xuất cách nâng cấp W1-01 và phân bổ W1-02…05. Không tự triển khai thêm bốn màn chính trong milestone này. Giữ W1-01 hiện tại để regression; thay đổi level chính cần review riêng.

## 6. Checklist nghiệm thu tổng thể

- [ ] 12/12 cơ chế có test riêng và một lời giải hợp lệ bằng input thực tế ở Solo / Local Co-op / Online.
- [ ] Kiểm tra người chơi đứng cùng bệ, cõng Hổ, rơi vực, chạm chông, Slam, Dash, nhảy kép, respawn cả hai, Retry và restart.
- [ ] Kiểm tra lặp thao tác troll nhiều lần, đổi vai, disconnect/reconnect khi bệ hoặc hazard đang chuyển động, không lệch state hoặc kẹt input.
- [ ] Chạy toàn bộ `npm test` hiện tại, bổ sung test cho engine parity, obstacle phases, snapshot/retry và integration online hai client.
- [ ] Regression T01–T08 và W1-01, bao gồm kiểm tra bypass nước bằng Double Jump + Dash.
- [ ] Kiểm tra UI bằng trình duyệt, ghi viewport; playtest PC/mobile thật nếu có điều kiện, ghi rõ chưa test nếu không thực hiện được.
- [ ] Báo cáo từng cơ chế: implemented / tested / failed / not tested, link test/evidence, blocker, risk; không đánh dấu Passed chỉ dựa trên code hoặc mockup.
- [ ] Cập nhật README, CHANGELOG và version phù hợp sau nghiệm thu; không tự push/deploy trước khi báo cáo kết quả.

## 7. Prompt gửi Claude (copy nguyên đoạn)

Hãy tiếp tục phát triển Two Paws theo hai file `two-paws-obstacle-lab.html` và `two-paws-obstacle-handoff.md`. Phạm vi gồm đủ 12 cơ chế, kể cả thang máy đối trọng, bập bênh kết hợp Ground Slam, quạt gió và mực nước dâng. Mockup là tham chiếu visual và trạng thái, không phải engine để thay thế source. Hãy đọc source hiện tại, lập kế hoạch theo Phase A/B/C và triển khai hệ thống obstacle tái sử dụng bằng engine chung client/server, cấu hình qua dữ liệu level. Giữ nguyên các tính năng đã có; chú trọng collision moving platform, carry, kỹ năng, retry/checkpoint, server-authoritative multiplayer, chống softlock và hỗ trợ Solo. Tạo các fixture thử nghiệm riêng cho đủ 12 cơ chế. Chạy regression và báo cáo bằng evidence theo checklist; phân biệt test đã chạy với chưa chạy. Chưa tự thiết kế/triển khai W1-02…05 hoặc thay đổi toàn bộ W1-01 khi chưa nghiệm thu các cơ chế. Không tự push/deploy trước khi báo cáo.
