# Terrain System (TER-01–06)

Mặt đất gấp khúc / dốc, nằm trong `public/engine.js` (khối "Terrain System": `trSup`, `trMove`, `trResolve`, `boxStep`). Chỉ bật khi màn có `terrain`; các màn cũ chạy đúng code cũ.

```js
terrain: [{ pts: [[x,y], …], kind?, steep?, up?, down?, grip?, pull?, vmax?, box?, boxPull? }]
```
- Đỡ chân bằng 3 mẫu (trái/giữa/phải); bước lên khi dốc dưới ngưỡng, bị chặn khi dốc hơn; `kind: 'steep'` không đi bộ lên được và không đứng lại được (trượt xuống).
- `kind: 'ice'` + `grip` (độ bám), `pull` (lực kéo xuống dốc), `vmax`: quán tính, thả phím vẫn trượt.
- Hộp (`box`, `boxReset`): `box: 'slide'` cho hộp trượt xuống dốc với `boxPull`; nút `boxReset` đưa hộp về chỗ cũ; hộp rơi khỏi màn thì tự về.
- Nhân vật hồi sinh/Retry: vx về 0 và đặt lại trên mặt đất.

| TER | Màn | Ý chính | Lời giải (tests/helpers/terrain-solutions.js) |
|---|---|---|---|
| 01 | R01 | Hộp đẩy lên dốc, đặt vào nút ĐẶT HỘP trên đồi mở cổng | Gấu đẩy hộp vào nút, cả hai nhảy qua hộp |
| 02 | R02 | Xuống dốc tăng tốc, lên dốc chậm lại, cuối dốc có vực | Nhảy qua vực hoặc canh tốc độ |
| 03 | R03 | Ba ngọn đồi liền nhau, không giật/lún | Đi, nhảy, cõng nhau qua đỉnh |
| 04 | R04 | Dốc băng trơn | Nhảy khỏi băng trước khi hết sàn |
| 05 | R05 | Hộp trượt xuống nút | Hộp nằm trên nút giữ cổng mở; nhảy qua hộp |
| 06 | R06 | Dốc đứng + thang máy | Hổ nhảy kép lên đồi bấm GỌI BỆ cho Gấu |

Test: `tests/terrain.test.js` (lời giải co-op + solo, server/client khớp từng tick, fuzz không NaN, Gấu một mình không lên được R06).
Chưa kiểm thử: cảm giác chơi trên thiết bị cảm ứng thật.
