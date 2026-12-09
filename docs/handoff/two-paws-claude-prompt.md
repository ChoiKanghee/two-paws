# Two Paws — Gameplay Expansion & Multiplayer Optimization

Đọc source hiện tại và các file đính kèm trước khi triển khai:
- `two-paws-game-design-v2.md`: định hướng game, kỹ năng, tutorial, Adventure.
- `two-paws-obstacle-lab.html`: mockup tương tác 12 obstacle.
- `two-paws-obstacle-handoff.md`: spec và acceptance chi tiết 12 obstacle.
- `two-paws-terrain-network-lab.html`: mockup 6 địa hình và demo snapshot interpolation.

Mockup chỉ là minh họa hình ảnh/trạng thái, không phải physics chuẩn hoặc benchmark production. Không triển khai trùng các phần đã có. Nếu source mới khác spec, báo điểm khác biệt và ưu tiên bảo toàn gameplay đã chốt.

## Scope 1 — Multiplayer Smoothness (ưu tiên trước)
- [ ] Baseline: chạy regression, đo RTT, jitter, FPS, snapshot interval/rate, input latency; kiểm tra SSE buffering và input nhảy/skill bị gộp/mất.
- [ ] Thêm debug overlay development, server tick, timestamp, snapshot sequence, snapshot buffer; tách render state khỏi authoritative state.
- [ ] Nội suy nhân vật, moving platform, vật thể, mực nước; animation và camera dựa trên render state. Nội suy bệ và người đứng/cõng nhau trên cùng timeline; không lệch hoặc cộng displacement hai lần.
- [ ] Xử lý snapshot thiếu/muộn, giới hạn extrapolation; reset buffer khi respawn, retry, restart, next, reconnect, room closed. Không nội suy qua teleport hoặc trạng thái rời rạc (chết/thắng, collision, công tắc).
- [ ] Nếu vẫn trễ điều khiển: triển khai prediction + reconciliation cùng nhau, acknowledgment input, replay input chưa xác nhận; không cho client quyết định kết quả puzzle. Kiểm tra nhấn nhảy kép/Dash/Slam liên tiếp.
- [ ] Chỉ đánh giá migrate WebSocket sau khi đo, không tự ý đổi transport.

## Scope 2 — Obstacle System (đủ 12)
- [ ] OBS-01 Thang máy dọc.
- [ ] OBS-02 Bệ ngang qua vực.
- [ ] OBS-03 Bệ di động tự động theo chu kỳ (ngang/dọc/chéo).
- [ ] OBS-04 Bệ điều khiển bằng công tắc.
- [ ] OBS-05 Chông bật/tắt.
- [ ] OBS-06 Đá rơi, có cảnh báo.
- [ ] OBS-07 Sàn dễ vỡ theo trọng lượng/thời gian/Slam.
- [ ] OBS-08 Cửa hẹn giờ.
- [ ] OBS-09 Thang máy đối trọng.
- [ ] OBS-10 Bập bênh + Ground Slam phóng Hổ.
- [ ] OBS-11 Quạt gió ngang/dọc, Gấu có thể chắn gió.
- [ ] OBS-12 Mực nước dâng, có van xả và vùng an toàn.

Dùng chung moving platform cho OBS-01–04, tái sử dụng signal system và khai báo qua level data. Thực hiện acceptance chi tiết trong obstacle handoff. Cần cơ chế gọi bệ từ hai đầu, đứng/nhảy/rời bệ, cõng nhau, tránh xuyên/kẹp. Hazard có cảnh báo, hitbox khớp hình, không death loop. Trọng lượng, timer, lực phóng và tốc độ là thông số playtest, không phải giá trị cố định.

## Scope 3 — Terrain System (đủ 6)
- [ ] TER-01 Dốc lên, di chuyển tự nhiên.
- [ ] TER-02 Dốc xuống, gia tốc/giảm tốc có thể cấu hình.
- [ ] TER-03 Đồi nhấp nhô.
- [ ] TER-04 Dốc trơn, ma sát thấp.
- [ ] TER-05 Dốc cho hộp/đá trượt, kích hoạt cơ cấu và có cách reset.
- [ ] TER-06 Dốc đứng, cần phối hợp kỹ năng.

Khai báo bề mặt, độ dốc, ma sát trong level data. Collision khớp hình vẽ; chuyển mặt phẳng/dốc/moving platform không giật hoặc chìm/lơ lửng. Hỗ trợ jump, Double Jump, Dash, Ground Slam, cõng, đẩy hộp, trọng lực vật thể và respawn trên địa hình mới. Kiểm tra tốc độ cao/tunneling, mép nối, contact và hướng nhảy. Giữ physics Tutorial cũ.

## Constraints chung
Giữ Mini Blob/Mochi, lửa trại, bộ kỹ năng hiện tại, ba mode Solo/Local/Online, điều khiển PC/Mobile, checkpoint chung và hồi sinh không giới hạn. Không thêm nút điều khiển, chiến đấu, EXP, mana hoặc skill tree. Troll vui nhưng không softlock, death loop hay mất toàn bộ tiến trình. Solo phải có lời giải không cần input đồng thời. Retry khôi phục cả hai và puzzle/phase/timer/vị trí bệ, đá, nước đúng snapshot checkpoint; restart reset toàn màn. Server authoritative, shared engine, deterministic tick, tách render/physics/network; không hardcode theo level. Giữ dữ liệu progress cũ. Không refactor ngoài phạm vi cần thiết.

## Thứ tự thực hiện
1. Baseline và diagnostics.
2. Interpolation, benchmark; prediction/reconciliation nếu cần.
3. Moving platform OBS-01–04.
4. Terrain TER-01–06.
5. Dynamic hazards OBS-05–08.
6. Advanced co-op OBS-09–12.
7. Integration, regression và benchmark sau thay đổi.

Tạo Obstacle Lab, Terrain Lab, Network Lab nội bộ để kiểm chứng mechanic độc lập và kết hợp. Chưa thiết kế lại W1-01 hoặc làm W1-02–05 trong đợt này. Adventure redesign sau nghiệm thu (màn dài 5–10 phút, 3–5 checkpoint, puzzle phối hợp, troll, lửa trại).

## Master acceptance
- [ ] 12/12 obstacle, 6/6 terrain có test độc lập và combo.
- [ ] T01–T08, W1-01 hoàn thành được trong cả 3 mode, không bypass bắt buộc bằng Double Jump + Dash, không softlock/death loop.
- [ ] Checkpoint, respawn, Retry, restart, completion và progress hoạt động đúng.
- [ ] Network: cùng Wi-Fi, khác mạng, PC–Mobile, reconnect; giả lập RTT 50/100/200/300 ms, jitter 0/30/60/100 ms, packet loss 0/1/3/5% (qua network emulator phù hợp với TCP; không giả định SSE làm mất packet trực tiếp). So sánh trước/sau trong cùng điều kiện; không coi cấu hình test là SLA.
- [ ] Hai client cùng kết quả gameplay; moving platform, carry, hazard đồng bộ, không mất input bất thường.
- [ ] Mobile portrait/landscape, 320×568, 390×844, 844×390; Local 8 nút không tràn, multi-touch, safe area; PC 1280×720.
- [ ] Toàn bộ automated test cũ pass, bổ sung test mới, không JS error.

## Deliverables
Sau mỗi milestone báo file thay đổi, kiến trúc nếu có, checklist Pass/Fail/Not Tested, automated/manual test, evidence ảnh/video/log, benchmark trước/sau, blocker và regression risk. Phân biệt giả lập với thiết bị thật. Không đánh dấu Pass khi chưa test. Không tự push/deploy trước nghiệm thu. Ưu tiên chất lượng và độ mượt Online thay vì số lượng màn.
