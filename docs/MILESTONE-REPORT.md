# Báo cáo milestone: bước 3, 5, 6 (Obstacle System)

Nguyên tắc: chỉ ghi **Pass** cho mục đã chạy thật. Mục chưa chạy ghi **Not Tested**.
Chưa commit, push hay deploy. Phạm vi: 12 cơ chế OBS-01–12 đã có sẵn trong `public/engine.js` (khối `OB.*`) từ trước; đợt này chỉ kiểm chứng, không viết lại.

## Bằng chứng chung
- `node --test tests/obstacles.test.js`: 58/58 pass (lời giải bằng input thật ở co-op và solo, server và client engine so snapshot mỗi tick).
- `node tools/lab-smoke.js`: 12 màn Lab (L01–L12) đứng yên 20 s, 0 chết, server và client khớp.
- Trình duyệt (`?lab`): cả 12 màn tải được, không lỗi trang. Chơi trọn bằng phím thật: cả 12 màn L01–L12 thắng, 0 chết (chế độ cùng thiết bị, dùng lời giải của màn). Pane trình duyệt chạy khoảng 7 khung hình/giây nên chạy chậm hơn máy thật; chưa đo độ mượt.
- Test Online: `tests/obstacles.test.js` (client dựng lại obstacle từ snapshot qua `loadState` suốt lời giải 12 màn), `tests/net.test.js` 5/5.

## Bước 3: Moving Platform (OBS-01–04), Phase A
| Mục | Test | Trình duyệt (phím thật) | Kết quả |
|---|---|---|---|
| 01 Thang máy (call, ride) | Pass: chở Gấu, Hổ, Gấu cõng Hổ; không cộng độ dời hai lần; gọi bệ trống ở hai tầng | Pass: L01 thắng trọn; Gấu lên bệ được chở từ y312 lên y62, đứng vững, 0 chết | **Pass** |
| 02 Bệ ngang qua vực | Pass: gọi bệ trống; đứng mép bờ không bị chở đi | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 03 Bệ tự động | Pass: chu kỳ 3,0 s chạy / 1,2 s dừng; lỡ chuyến thì có chuyến sau | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 04 Bệ giữ công tắc | Pass: báo trước 0,3 s; nhả nút giữa đường bệ quay về, không ai gặp nạn; giữ/nhả liên tục không sai trạng thái | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| Bệ chéo, Dash/Slam trên bệ, nút không giữ trạng thái "ma" | Pass | Not Tested (chỉ có test tự động) | Pass (test) |
| Bệ chạm trần: dừng, không nghiền | Pass | Not Tested (chỉ có test tự động) | Pass (test) |

## Bước 5: Dynamic Hazards, Phase B và các bẫy ở Phase C
| Mục | Test | Trình duyệt (phím thật) | Kết quả |
|---|---|---|---|
| 05 Chông (nút và chu kỳ) | Pass: chỉ chết khi bật; báo trước 0,6 s / 0,5 s | Pass: L05, Gấu đi thẳng vào chông, chết và hồi sinh (3 lần) | **Pass** |
| 06 Đá rơi | Pass: chu kỳ cố định, báo trước 1 s; trú dưới mái 20 s không sao | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 07 Sàn dễ vỡ | Pass: Gấu 0,85 s / Hổ 3 s; mọc lại sau 3 s; Slam phá ngay; Retry trả sàn nguyên | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 08 Cửa hẹn giờ | Pass: rời nút còn 3 s; không đóng khi có người trong khung; Dash không xuyên | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 11 Quạt gió | Pass: Hổ một mình không qua (20 s nhảy kép + Dash); Gấu chắn gió; gió dọc | Pass: L11, Hổ một mình bị chặn ở x=259, Gấu cõng Hổ đi ngược gió về lửa trại thắng, 0 chết | **Pass** |
| 12 Nước dâng | Pass: báo 1,5 s, dâng 20 px/s, giữ 6 s, rút 60 px/s; van xả; chết đuối hồi sinh ngoài vùng nước | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| Không có chết liên tục ở chỗ xuất phát / hồi sinh / cờ | Pass (đứng yên 30 s; vùng xuất phát không nằm trong bẫy) | n/a | **Pass** |

## Bước 6: Advanced Co-op (trọng lượng, lực, combo kỹ năng)
| Mục | Test | Trình duyệt (phím thật) | Kết quả |
|---|---|---|---|
| 09 Đối trọng | Pass: Gấu 3, Hổ 1, Gấu cõng Hổ 4; không dao động; `lock`; Hổ một mình và Gấu cõng Hổ không lách được | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 10 Bập bênh + Ground Slam | Pass: chỉ phóng khi Gấu Slam vào đầu đang ở trên và Hổ đứng đầu kia; đầu kia bị trần chặn thì không sập; Hổ một mình và Gấu cõng Hổ không lách được | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| 11 Gấu chắn gió (phối hợp) | Pass | Pass (L11, xem trên) | **Pass** |
| 12 Nước dâng: một người giữ van | Pass | Pass: thắng bằng phím thật, 0 chết (chế độ cùng thiết bị, lời giải của màn) | **Pass** |
| Co-op ở cả ba chế độ (Online, cùng thiết bị, solo) | Pass: lời giải chạy ở co-op (Online + Local) và solo | Chỉ chế độ cùng thiết bị; Online hai tab và solo (Tab đổi nhân vật) cho Lab chưa thử trong trình duyệt | Pass (test); trình duyệt: cùng thiết bị Pass, Online/solo Not Tested |
| Retry Checkpoint, Restart, snapshot Online cho obstacle | Pass: bẫy về pha an toàn; bệ và đối trọng khôi phục đúng | Not Tested (chỉ có test tự động) | Pass (test) |

## Chưa kiểm thử (Not Tested)
- Retry Checkpoint / Restart bằng phím thật trong trình duyệt (chỉ có test tự động).
- Hai thiết bị thật trên mạng thật cho các màn Lab; màn hình mobile và cảm ứng thật.
- So khớp hình ảnh với mockup (`docs/handoff/two-paws-obstacle-lab.html`): chưa so.
- `tests/integration.py`: máy không có Python.

## Rủi ro regression
- Thấp. Không sửa logic 12 cơ chế đợt này. Các thay đổi `engine.js` chung (snapshot extras, `loadState`, hook terrain) đã chạy cùng toàn bộ 173 test Node cũ, pass.
- Rủi ro còn lại: cảm giác chơi trên thiết bị thật, và các cơ chế chưa thử bằng phím thật trong trình duyệt.

## Blocker
- Không có blocker kỹ thuật. Cần bạn nghiệm thu và quyết định các mục Not Tested trước khi commit, push hay deploy.
