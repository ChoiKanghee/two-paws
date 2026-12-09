# Two Paws — Game Design v2
## Character Skills, Tutorial & World 1

### 1. Mục tiêu và phạm vi
- Cozy Co-op Adventure: 2D puzzle platformer trên Web PC và Mobile, ưu tiên hai người phối hợp; có những cơ hội trêu nhau tự nhiên qua cơ cấu môi trường.
- Giữ phong cách Mini Blob / Mochi, squash & stretch, Ride / Carry / Boost Jump, lửa trại cuối màn, ba chế độ Online, Local Co-op và Solo Local.
- Chuyển 5 màn hiện tại thành Tutorial; xây Adventure riêng, dài hơn, có nhiều checkpoint chung.
- Không có chiến đấu, máu, mana, EXP, skill tree, giới hạn mạng hay giới hạn thời gian. Không thay engine/network stack nếu không cần thiết.
- Các con số và layout dưới đây là thiết kế đề xuất để playtest, không phải thông số physics đã đo. Triển khai theo từng milestone, chưa làm toàn bộ World 1 ngay.

### 2. Nhân vật và kỹ năng
| Kỹ năng | Gấu | Hổ |
|---|---|---|
| Di chuyển | Chậm, nặng | Nhanh, nhẹ |
| Nhảy | Thấp hơn | Cao hơn |
| Cõng / ngồi trên đầu | Cõng Hổ | Ngồi trên đầu Gấu, bật nhảy ra |
| Nước nông | Đi qua được | Cần Gấu cõng hoặc đường thay thế |
| Vật nặng | Đẩy được | Không đẩy được |
| Khe hẹp | Không qua được | Qua được |
| Công tắc nặng | Kích hoạt được | Không đủ trọng lượng |
| Ground Slam | Có | Không |
| Double Jump | Không | Có |
| Dash | Không | Có |

**Ground Slam:** Khi đang ở trên không, nhấn Skill để lao xuống. Chỉ phá bề mặt được đánh dấu là sàn nứt; có thể kích hoạt công tắc dậm hoặc làm Hổ nảy lên nếu đứng gần trên nền phù hợp. Không gây sát thương trực tiếp. Khi đang cõng Hổ, Hổ vẫn đi cùng Gấu trong cú dậm, trừ khi Hổ chủ động nhảy ra; không tự phát combo phóng Hổ khi đang ngồi. Tái sử dụng sau khi tiếp đất (có thể thêm cooldown ngắn nếu playtest cần). Khi đứng trên đất, Skill không gây cú dậm; hướng dẫn nhảy trước.

**Double Jump:** Nhấn nhảy lần nữa sau khi đã rời mặt đất, chỉ một lần cho mỗi lần ở trên không. Nhấn giữ không tự kích hoạt lần hai. Nhảy từ đầu Gấu là cú nhảy đầu tiên; vẫn có tối đa một cú nhảy kép trong lần bay đó. Đặt lại lượt khi tiếp đất hoặc đáp thành công lên đầu Gấu. Không đặt lại do Dash hoặc chạm tường.

**Dash:** Nhấn Skill để lao một đoạn ngắn theo hướng nhìn/di chuyển, trên đất hoặc trên không. Một lần mỗi lần ở trên không; đề xuất cooldown ban đầu 0,8–1,2 giây, điều chỉnh sau playtest. Không xuyên tường, không miễn nhiễm nước/chông, không tự động làm mới Double Jump. Hổ có thể Dash khỏi đầu Gấu nếu có khoảng trống hợp lệ. Dùng dấu hiệu thị giác khi skill sẵn sàng.

Ground Slam, Double Jump, Dash là ba skill mới ưu tiên. Mochi Spring, Wall Jump, bập bênh vật lý thực, skill tree, troll counter chi tiết để sau.

### 3. Input
| Chế độ | PC | Mobile |
|---|---|---|
| Online | AWD hoặc mũi tên; S hoặc ↓ dùng skill của mình | Một cụm ← ↑ → và một Skill |
| Local Co-op | Gấu A W D + S; Hổ ← ↑ → + ↓ | Hai cụm độc lập, mỗi cụm ← ↑ → và Skill |
| Solo Local | AWD hoặc mũi tên; S hoặc ↓; Tab đổi vai | Một cụm ← ↑ →, Skill và Đổi nhân vật |
- Nút Skill Gấu biểu tượng dậm xuống; Hổ biểu tượng tia chớp. Giữ ba nút chính cùng hàng theo thứ tự trái – nhảy – phải.
- Nút đổi vai không thay đổi physics, vị trí hoặc trạng thái đang đứng giữ công tắc/cõng nhau. Release input cũ khi đổi vai, mất focus, mất kết nối, xoay màn hình, respawn.
- Multi-touch: giữ hướng và bấm nhảy/skill; hai người local có thể thao tác độc lập. Đừng để các nút che bẫy, công tắc hoặc nhân vật. Không hiện touch controls trên PC dùng bàn phím.

### 4. Cấu trúc chọn màn
- Tutorial: T01–T05 dùng lại các màn hiện tại; T06–T08 dạy skill mới. Kiểm tra không bị bypass bởi skill mới; có thể giới hạn skill theo ngữ cảnh tutorial hoặc điều chỉnh layout nhỏ. Adventure dùng đủ skill ngay từ đầu, không phải hệ thống mở khóa skill.
- Adventure / World 1 — Khu rừng tinh nghịch: W1-01 đến W1-05.
- Tách ID và tiến trình Tutorial/Adventure, không coi người đã mở 5 màn cũ là đã hoàn thành 5 màn Adventure. Giữ dữ liệu tiến trình Tutorial cũ nếu tương thích; ghi rõ migration.
- Menu chọn màn hiển thị rõ hai nhóm, progress riêng; đề xuất không bắt người chơi cũ phải chơi lại Tutorial để vào Adventure 01.

### 5. Tutorial
| ID | Tên | Mục tiêu / thay đổi |
|---|---|---|
| T01 | Cùng nhau đến bên lửa | Di chuyển, nhảy, cõng, bật từ đầu Gấu, cả hai đến goal |
| T02 | Cõng nhau qua sông | Nước nông, vai trò Gấu và Hổ |
| T03 | Gấu khỏe quá | Đẩy hộp, công tắc, cửa |
| T04 | Hổ đi trước nhé | Khe hẹp, mở đường cho Gấu |
| T05 | Không bỏ ai lại phía sau | Cần gạt, cầu, chông, checkpoint, hồi sinh |
| T06 | Gấu dậm một cái | Nhảy rồi Slam lên sàn nứt / công tắc dậm, mở đường cho cả hai |
| T07 | Hổ nhảy thêm lần nữa | Double Jump tới cần gạt; hạ bậc cho Gấu |
| T08 | Hổ nhanh như chớp | Dash qua đoạn khe có bệ đáp an toàn; kích hoạt cơ cấu mở đường cho Gấu |
Mỗi tutorial tập trung một cơ chế chính, khoảng 30–90 giây, hướng dẫn theo ngữ cảnh và kết thúc ở lửa trại. T06–T08 không cần bẫy gây chết ở lần thử đầu tiên.

### 6. Adventure — quy tắc level design
- Mục tiêu 5–10 phút/màn trong lần chơi đầu; 3–5 checkpoint giữa màn (không tính spawn đầu màn/lửa trại). Không ép thời gian.
- Một màn có nhiều khu vực liên tiếp, không kết thúc sau một câu đố. Mỗi khu có khoảng 1–2 thử thách có liên hệ với nhau.
- Thiết kế dựa trên khả năng nhảy, dash, chiều cao, hitbox thực tế của engine, không dùng kích thước phỏng đoán làm thông số cuối. Có biên an toàn cho thao tác trên mobile và độ trễ online.
- Camera MVP: một bản đồ liên tục chia thành các đoạn gần bằng một viewport. Camera chung chuyển mượt qua đoạn tiếp theo khi hai nhân vật cùng kích hoạt checkpoint / qua cổng chuyển đoạn an toàn. Giữ hai nhân vật và puzzle đang giải trong khung hình; không ép teleport hay kéo nhân vật vào vực. Nếu một người chưa đến, hiển thị dấu chỉ vị trí/chờ đồng đội. Không cần split-screen cho milestone đầu.
- Khi xây map dài, dùng world coordinates; collision, puzzle, checkpoint, goal và network state không phụ thuộc camera. Giữ một nguồn layout dùng chung client/server hoặc có test parity tương đương.
- Cuối mỗi màn là lửa trại; cả hai đến mới thắng. Không thêm nhà hay hệ thống phần thưởng mới.

### 7. World 1 — kế hoạch 5 màn chính
| Màn | Chủ đề | Chuỗi khu vực | Checkpoint giữa màn |
|---|---|---|---|
| W1-01 | Tin nhau nào! | Bục cao + cõng → cầu giữ nút → nước nông + chông → Slam + nhảy kép/Dash → lửa trại | 3 |
| W1-02 | Hổ đừng nhảy! | Khe hẹp → cầu tạm → chông thụt → công tắc nặng + hộp → lửa trại | 3 |
| W1-03 | Gấu dậm nhẹ thôi! | Sàn nứt → Slam nâng Hổ → hố nước sâu → bệ di động → lửa trại | 3 |
| W1-04 | Đợi nhau một chút | Khe Dash → nâng/hạ bệ → hai cầu nối tiếp → hộp và công tắc đôi → lửa trại | 3 |
| W1-05 | Không ai bị bỏ lại | Cõng qua nước → cầu niềm tin → Slam + chông → nhảy kép/Dash → công tắc phối hợp → lửa trại | 4 |
W1-02–05 mới là phác thảo; chỉ xây sau khi W1-01 ổn và được nghiệm thu. Các cơ cấu bệ/thang máy và chông điều khiển là đề xuất mở rộng, không bắt buộc trong bản W1-01 đầu tiên.

### 8. W1-01 — Tin nhau nào! (level blueprint ưu tiên)

Luồng:
```
START -> [A: BỤC CAO] -> CP1
      -> [B: CẦU NIỀM TIN] -> CP2
      -> [C: NƯỚC NÔNG + CHÔNG] -> CP3
      -> [D: DẬM + NHẢY KÉP + DASH] -> CAMPFIRE
```

#### A. Bục cao — ôn Ride / Carry
- Spawn cả hai trên nền an toàn. Gấu đẩy hộp tới dưới bục; Hổ ngồi trên đầu Gấu rồi bật lên (có thể Double Jump).
- Hổ kích hoạt cần gạt hạ bậc / cầu cho Gấu lên. Cần gạt có thể giữ trạng thái đã mở.
- Không cho Hổ tự bỏ qua câu đố rồi kết thúc màn; Gấu phải được hỗ trợ để đến CP1. Không buộc chính xác một đường nhảy nếu có cách hợp tác khác.
- CP1 nằm ở nền rộng phía sau thử thách, đủ chỗ cho cả hai.

#### B. Cây cầu niềm tin — troll chủ đạo
- Vực sâu rộng hơn khả năng tự nhảy của cả hai (kể cả combo Hổ Double Jump + Dash). Cầu ban đầu không có collision.
- Plate A bên trái: Hổ đứng giữ để hiện cầu. Gấu đi qua. Nếu Hổ nhảy/rời plate, cầu thu lại sau tín hiệu ngắn, ai ở trên cầu có thể rơi.
- Plate B bên phải: Gấu đứng giữ để hiện lại chính cây cầu; Hổ qua. Logic cầu = A hoặc B, không phải latch vĩnh viễn. Cả hai đều có thể troll; Solo có thể chuyển vai để thực hiện tuần tự.
- Đề xuất delay cảnh báo 0,2–0,35 giây; cầu nhấp nháy trước khi mất collision. Không cho collision vô hình còn tồn tại sau khi cầu biến mất.
- Hai plate đặt trên đất an toàn, không cần người giữ nhảy qua trước. Gấu sang bờ phải có thể quay lại plate B bất kỳ lúc nào để cứu tình huống. Nếu người bên kia rơi, hồi sinh CP1 và có đường quay lại A.
- CP2 bên phải, chỉ kích hoạt khi cả hai cùng đến. Đặt cách plate B đủ xa để tránh kích hoạt checkpoint ngoài ý muốn.

#### C. Nước và chông
- Nước nông dài hơn tầm nhảy đơn lẻ của Hổ; Gấu chở Hổ qua. Nước sâu/vực là hazard cho cả hai nếu bổ sung ở khu khác.
- Sau đoạn nước có nền nghỉ an toàn. Chông có plate điều khiển nếu đã triển khai: một người giữ plate để chông hạ, người còn lại qua; có plate đối diện cho chiều ngược lại. Nếu chưa triển khai chông động, dùng chông tĩnh với bệ an toàn và biên nhảy rộng.
- Không yêu cầu vừa giữ plate vừa chạy bằng cùng một nhân vật. Độ khó nằm ở lựa chọn và phối hợp, không phải canh pixel/frame.
- CP3 sau toàn bộ nước/chông, trước phần skill mới.

#### D. Dậm đất, nhảy kép và Dash
- Gấu Slam phá sàn nứt được đánh dấu để mở tuyến dưới hoặc nhả cơ cấu hạ bệ; phải có nền an toàn bên dưới, không phá nhầm mọi mặt sàn.
- Hổ dùng Double Jump đến bục trung gian, rồi Dash qua khe ngang (có bệ đáp rõ ràng). Hổ kích hoạt cần gạt hạ cầu/bậc cho Gấu.
- Hai nhân vật đi đến vùng lửa trại chung. Khi đủ 2/2, ngồi nghỉ hai bên lửa, hiện hiệu ứng hoàn thành và nút đi tiếp hoặc về Menu.
- W1-01 phải có lời giải tuần tự cho Solo. Không phụ thuộc hai thao tác nhảy cùng một frame. Nếu Dash hoặc Double Jump khiến puzzle bị bypass, điều chỉnh layout dựa trên tầm di chuyển thực tế.

### 9. Chướng ngại vật và quy tắc troll
| Cơ chế | Logic | Troll / recovery |
|---|---|---|
| Vực sâu | Rơi qua ngưỡng an toàn -> respawn | Không giới hạn số lần rơi |
| Nước nông | Gấu đi được, Hổ không an toàn khi không cõng | Hổ tự nhảy xuống nước; hồi sinh nhanh |
| Nước sâu | Cả hai phải dùng cầu/bệ | Cầu có thể bị rút nếu người giữ nút rời đi |
| Chông | Chạm hitbox hazard -> respawn | Plate điều khiển (nếu có) phải báo trước khi bật lại |
| Cầu giữ nút | A OR B, có dấu hiệu sắp thu | Rời plate giữa lúc đồng đội đi qua |
| Sàn nứt | Chỉ Slam phá được bề mặt đánh dấu | Có thể phá dưới chân Hổ; luôn có recovery |
| Hộp / công tắc nặng | Gấu đẩy / kích hoạt | Có thể chặn đường; reset checkpoint để cứu hộp bị kẹt |
| Bệ nâng / hạ | Người giữ plate điều khiển vị trí | Rời plate khiến bệ hạ; phải có cách gọi bệ từ hai phía |
- Troll là hệ quả của môi trường và hành động, không thêm nút đánh/giết đồng đội. Không phân loại ý định người chơi dựa vào một sự kiện.
- Mọi puzzle có đường phục hồi hoặc reset checkpoint. Không có trạng thái khóa vĩnh viễn khi hộp rơi, cầu mất, nhân vật đổi vai, mất mạng hoặc một người rơi.

### 10. Checkpoint / respawn
- Checkpoint chung kích hoạt khi cả hai cùng hiện diện (Hổ đang trên đầu Gấu vẫn được tính nếu nằm trong vùng checkpoint phù hợp). Mỗi checkpoint có hai vị trí spawn an toàn được khai báo rõ, không chồng nhau, không trên cầu tạm, không trong hazard.
- Rơi vực/chạm chông/nước nguy hiểm: nhân vật gặp nạn hồi sinh sau khoảng 1 giây; nhân vật còn lại giữ vị trí. Nếu Gấu đang cõng Hổ và cả hai cùng rơi, cả hai hồi sinh và xóa trạng thái cõng cũ.
- Hồi sinh thường giữ trạng thái puzzle đã mở và vị trí vật thể; pressure plate, bridge, hazard động phải tính lại theo nhân vật hiện diện. Không hồi sinh tại vị trí đồng đội để tránh skip puzzle.
- Thêm Retry Checkpoint (reset cả hai và các puzzle/vật thể theo snapshot checkpoint gần nhất) để xử lý softlock. Restart Level reset toàn bộ màn. Online thực hiện thống nhất trên server; UI xác nhận để tránh vô tình reset người còn lại.
- Khi hồi sinh/reset: xóa velocity, input cũ, jump buffer, dash/slam state và quan hệ carry không hợp lệ; reset quyền sử dụng skill đúng trạng thái spawn. Không giữ input làm nhân vật tự lao vào bẫy khi spawn.

### 11. Milestone triển khai
1. Tách Tutorial / Adventure; giữ dữ liệu tiến trình cũ; cập nhật input và HUD Skill.
2. Ground Slam, Double Jump, Dash; test client/server parity và thêm T06–T08.
3. Long level + camera + checkpoint đa điểm + Retry Checkpoint; giữ các tutorial cũ hoạt động.
4. W1-01 với cầu giữ nút hai phía và các thử thách đã mô tả. Playtest thực tế trên PC/Mobile, cả ba mode.
5. Sau khi W1-01 được duyệt, mới thiết kế chi tiết và xây W1-02–05. Troll counter, sound, world mới để sau.

### 12. Acceptance criteria / QA gate
- [ ] T01–T08 có lời giải; giữ nguyên những chức năng đã chốt, không regression Ride/Carry/Boost Jump/Campfire.
- [ ] Ground Slam chỉ có tác dụng với đối tượng hợp lệ; Double Jump tối đa một lần bổ sung; Dash không xuyên vật thể hoặc bypass hazard.
- [ ] Các phím/nút skill đúng role, hỗ trợ multi-touch; Solo đổi vai an toàn; Online chỉ điều khiển nhân vật của mình.
- [ ] W1-01 dài hơn tutorial, có 3 checkpoint chung và 4 khu thử thách, không thể thắng với một nhân vật tại goal.
- [ ] Cầu hiện khi A hoặc B đang giữ; rời cả hai nút làm cầu mất sau cảnh báo; nhân vật trên cầu rơi tự nhiên; sau respawn vẫn có đường giải lại.
- [ ] Cả ba chế độ có ít nhất một lời giải khả thi, không cần thao tác đồng thời ở Solo.
- [ ] Camera chuyển đoạn mượt, không che puzzle, không mất người giữ plate; touch UI không che khu vực cần quan sát.
- [ ] Checkpoint không thể bị skip bởi một người; spawn an toàn; retry checkpoint phục hồi cả hai và puzzle; restart reset toàn bộ.
- [ ] Online đồng bộ skill, cầu, sàn nứt, respawn, checkpoint, goal; mất kết nối/reconnect không gây stuck input, lệch trạng thái hoặc softlock.
- [ ] Regression test engine, integration và playtest thực tế PC/Mobile; báo rõ test đã chạy, chưa chạy, lỗi/rủi ro còn lại. Không coi engine test là E2E trên thiết bị thật.

### 13. Handoff cho Claude
Review source đang có, xác định các thay đổi nhỏ nhất để triển khai lần lượt milestone 1–4. Không tự build cả World 1 cùng lúc. Trước khi thay thông số physics, đo tầm nhảy/dash và kiểm tra lại các tutorial hiện tại. Giữ nguyên UI/visual Mochi đã thống nhất, bổ sung nút skill, không đổi engine/multiplayer architecture nếu không cần. Báo cáo thay đổi, kết quả kiểm thử, blocker và quyết định chưa được xác nhận trước khi push/deploy.
