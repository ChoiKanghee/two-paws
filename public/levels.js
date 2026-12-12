'use strict';
// Dữ liệu các màn — MỘT nguồn cho cả server (game-core.js) và client (script này được nạp trước engine.js).
// Tutorial (T01–T08): 5 màn cũ + 3 màn dạy kỹ năng mới. Adventure: World 1.
// Trường của một màn (mọi trường đều tùy chọn trừ name/hint/cp):
//   id, group ('tutorial' | 'adventure'), name, hint, skills ['slam' | 'dj' | 'dash'] (kỹ năng được mở ở màn này)
//   cp: x checkpoint (số hoặc mảng số, bắt buộc mở hết mới qua màn) · spawns: [[xGấu, xHổ], …] chỗ hồi sinh của từng checkpoint
//   cams: mép trái khung nhìn sau khi mở 0, 1, 2… checkpoint (có = màn dài, camera chia đoạn) · goal: x vùng lửa trại (mặc định 830)
//   floors: các đoạn nền [{x,w}] (khoảng trống = vực) · plat: bục · walls: tường/cửa {x,y,w,h,on} · water, spikes: vùng (một hoặc mảng)
//   levers: cần gạt (chỉ Hổ) · pads: nút giữ {x,w,who,y?} · bridges: cầu giữ nút {x,y,w,show} · cracks: sàn nứt {x,y,w,h}
//   slamPads: công tắc dậm {x,w,y?} · launch: Slam làm Hổ nảy lên · box · lever/plate/gate/pit/tunnel: cơ cấu cũ của T01–T05
//   terrain: [{ pts: [[x, y], …], steep?, up?, down?, grip?, pull?, vmax?, box?, boxPull?, kind? }] — mặt đất gấp khúc / dốc, xem docs/TERRAIN.md · boxReset: biểu thức đưa hộp về chỗ cũ · pads có `who: 'box'`
//   obstacles: [{ type: 'mover' | 'counter' | 'seesaw' | 'fragile' | 'spikes' | 'rocks' | 'tgate' | 'wind' | 'flood', ... }] — Obstacle System, xem docs/OBSTACLES.md
//   mini: Coin Rush { id, x, w, arena, time, coin, spawn, exit, coins } — xem phần Mini Game trong engine.js
//   items: vật phẩm [{id, kind, x, y, who?, score?}] · puzzles: [{ id, type: 'code' | 'memory' | 'scale', ... }] — Gameplay v2, xem phần Puzzle System trong engine.js · bonus: {cp?, win?}
//   start: [xGấu, xHổ] chỗ xuất phát (mặc định 130, 50) · pads/levers có thể có `label` (chữ hiển thị)
// Biểu thức tín hiệu (on/show): 'p0' nút giữ 0 · 'l0' cần gạt 0 · 's0' công tắc dậm 0 · 'c0' sàn nứt 0 · 'o0' tín hiệu ra của obstacle 0 · 'g0' vật phẩm 0 đã nhặt · 'z0' puzzle 0 đã giải · '!x' phủ định · 'a|b' hoặc · 'a&b' và.
(function (root) {
  const tutorial = [
    { id: 'T01', group: 'tutorial', name: 'Cùng nhau đến bên lửa', hint: 'Hổ nhảy lên đầu Gấu, rồi bật lên bục cao để mở đường.', plat: [{ x: 450, y: 214, w: 182, h: 19 }], lever: { x: 557, y: 175, w: 32, h: 39 }, gate: 755, cp: 670 },
    { id: 'T02', group: 'tutorial', name: 'Cõng nhau qua sông', hint: 'Gấu đi được dưới nước. Hổ phải ngồi trên đầu Gấu để qua sông.', water: { x: 300, w: 330 }, cp: 690 },
    { id: 'T03', group: 'tutorial', name: 'Gấu khỏe quá', hint: 'Gấu đẩy hộp lên nút vàng. Hổ theo cùng đến lửa trại.', box: { x: 280, y: 350, w: 50, h: 50 }, plate: { x: 500, w: 66, kind: 'box' }, gate: 690, cp: 740 },
    { id: 'T04', group: 'tutorial', name: 'Hổ đi trước nhé', hint: 'Hổ chui qua khe hẹp và chạm cần gạt để mở đường cho Gấu.', tunnel: { x: 345, y: 80, w: 140, h: 260 }, lever: { x: 535, y: 361, w: 32, h: 39 }, cp: 650 },
    { id: 'T05', group: 'tutorial', name: 'Không bỏ ai lại phía sau', hint: 'Hổ bật từ đầu Gấu lên cần gạt để bắc cầu. Cùng vượt gai và đứng lên nút đôi.', plat: [{ x: 180, y: 214, w: 120, h: 19 }], lever: { x: 245, y: 175, w: 32, h: 39 }, pit: { x: 350, w: 250 }, spikes: { x: 690, w: 39 }, plate: { x: 760, w: 118, kind: 'both' }, cp: 615 },
  ];
  tutorial.forEach((l) => { l.skills = []; });   // T01–T05 giữ nguyên luật cũ: chưa có kỹ năng mới
  // T06–T08: mỗi màn dạy một kỹ năng, không có bẫy chết ở lần thử đầu (T08 có khe: rơi thì hồi sinh ở đầu màn).
  tutorial.push(
    { id: 'T06', group: 'tutorial', name: 'Gấu dậm một cái', hint: 'Gấu nhảy lên bục, rồi nhảy và nhấn S (nút ⬇) để dậm xuống công tắc. Cổng sẽ mở cho cả hai.', skills: ['slam'],
      plat: [{ x: 360, y: 335, w: 150, h: 16 }], slamPads: [{ x: 400, w: 70, y: 335 }], walls: [{ x: 700, y: 0, w: 24, h: 400, on: '!s0' }], cp: 640 },
    { id: 'T07', group: 'tutorial', name: 'Hổ nhảy thêm lần nữa', hint: 'Hổ nhảy, rồi nhấn nhảy lần nữa khi đang bay để lên bục cao và gạt cần. Cổng sẽ mở cho Gấu.', skills: ['dj'],
      plat: [{ x: 380, y: 205, w: 150, h: 16 }], levers: [{ x: 470, y: 166, w: 32, h: 39 }], walls: [{ x: 700, y: 0, w: 24, h: 400, on: '!l0' }], cp: 640 },
    { id: 'T08', group: 'tutorial', name: 'Hổ nhanh như chớp', hint: 'Khe quá rộng để nhảy. Hổ nhảy rồi nhấn Dash (S hoặc ⬇) khi đang bay, sang bên kia gạt cần để bắc cầu cho Gấu.', skills: ['dash'],
      floors: [{ x: 0, w: 330 }, { x: 630, w: 330 }], bridges: [{ x: 330, y: 400, w: 300, h: 14, show: 'l0' }], levers: [{ x: 700, y: 361, w: 32, h: 39 }], cp: 780 },
  );
  // ---- Adventure · World 1 · W1-01 "Tin nhau nào!": bốn khu liên tiếp, ba checkpoint giữa màn, camera chia đoạn (cams). ----
  // Số đo từ engine (node tools/measure.js): Gấu nhảy cao 82, xa 145; Hổ nhảy cao 137, xa 244; nhảy kép cao 252, xa 470; nhảy kép + Dash xa 619; Dash trên đất ≈ 103.
  //  A  x 0–905      Bục cao: tường cao 150 (Gấu không lên được, Hổ lên bằng cõng hoặc nhảy kép) có cần gạt; gạt xong hiện bậc cho Gấu → CP1 (800)
  //  B  x 755–1715   Cầu niềm tin: vực rộng 680 > 619 + 29 (mọi tổ hợp Hổ tự bay); nút A (trái) hoặc B (phải) giữ cầu → CP2 (1650)
  //  C  x 1595–2555  Gai (bệ nghỉ hai bên) rồi nước nông 520: Hổ phải được Gấu cõng → CP3 (2500)
  //  D  x 2445–3405  Công tắc dậm mở cổng (Gấu) → khe 160 dưới trần thấp, qua bằng Dash (hoặc nhảy kép) → bục cao 200 bằng nhảy kép, gạt cần hạ cầu cho Gấu → lửa trại (3260)
  const adventure = [
    { id: 'W1-01', group: 'adventure', name: 'Tin nhau nào!', skills: ['slam', 'dj', 'dash'],
      hint: 'Hổ lên bục cao (cõng hoặc nhảy kép) và gạt cần để hiện bậc thang cho Gấu.',
      hints: [
        'Hổ lên bục cao (Gấu cõng hoặc nhảy kép) rồi gạt cần: bậc thang hiện ra cho Gấu.',
        'Một người đứng giữ nút để hiện cầu, người kia đi qua. Qua rồi thì giữ nút bên kia cho bạn. Đừng rời nút khi bạn đang trên cầu!',
        'Gai thì nhảy qua. Nước thì Hổ phải ngồi trên đầu Gấu: Gấu đi được dưới nước.',
        'Gấu nhảy lên bục rồi dậm xuống công tắc (S/⬇). Hổ Dash qua khe, nhảy kép lên bục cao gạt cần hạ cầu cho Gấu.',
      ],
      cp: [800, 1650, 2500], spawns: [[775, 830], [1612, 1680], [2490, 2548]], cams: [0, 755, 1595, 2445], goal: 3260,
      floors: [{ x: 0, w: 905 }, { x: 1585, w: 1315 }, { x: 3060, w: 360 }],
      walls: [
        { x: 420, y: 250, w: 120, h: 150 },                                       // A: tường cao 150
        { x: 2800, y: 0, w: 24, h: 400, on: '!s0' },                              // D: cổng, mở khi dậm công tắc
        { x: 2870, y: 0, w: 220, h: 312 },                                        // D: trần thấp trên khe (Gấu đi lọt, Hổ nhảy không cao được)
      ],
      levers: [{ x: 435, y: 211, w: 32, h: 39 }, { x: 3150, y: 161, w: 32, h: 39 }],
      plat: [{ x: 2640, y: 335, w: 130, h: 16 }, { x: 3120, y: 200, w: 100, h: 16 }],
      slamPads: [{ x: 2670, w: 70, y: 335 }],
      pads: [{ x: 865, w: 30, who: 'any' }, { x: 1597, w: 50, who: 'any' }],
      bridges: [
        { x: 290, y: 345, w: 70, h: 16, show: 'l0', kind: 'step' }, { x: 360, y: 290, w: 60, h: 16, show: 'l0', kind: 'step' },   // A: bậc cho Gấu
        { x: 905, y: 400, w: 680, h: 14, show: 'p0|p1' },                                                                       // B: cầu niềm tin
        { x: 2900, y: 400, w: 160, h: 14, show: 'l1' },                                                                         // D: cầu qua khe
      ],
      spikes: { x: 1790, w: 50 }, water: { x: 1960, w: 520 } },
  ];
  // ---- W1-02 … W1-05: cùng khung như W1-01: mỗi đoạn rộng một khung nhìn 960, đoạn k bắt đầu ở 850·k (cams), checkpoint k ở 850·(k+1) + 45,
  // lửa trại ở 850·n + 820 (vùng đích chạm mép phải khung: đi quá cũng vẫn đứng trong vùng). Cổng/tường chặn đường đều cao từ y = −300 (không bay qua được kể cả đứng trên đầu Gấu + nhảy kép).
  // Vực/nước mà Hổ không được tự qua rộng ≥ 680 (> nhảy kép + Dash ≈ 619) hoặc nằm dưới trần thấp.
  const seg = (n) => Array.from({ length: n + 1 }, (_, k) => 850 * k);
  const cps = (n) => Array.from({ length: n }, (_, k) => 850 * (k + 1) + 45);
  const spw = (n) => Array.from({ length: n }, (_, k) => [850 * (k + 1) + 15, 850 * (k + 1) + 50]);
  const GATE = (x, on, w = 24) => ({ x, y: -300, w, h: 700, on });
  const CURB = (x) => ({ x, y: 370, w: 20, h: 30 });   // gờ thấp: chặn hộp, người nhảy qua được
  //  W1-02 "Hổ đừng nhảy!"
  //  A  x 0–960      Khe hẹp cao 60 (chỉ Hổ chui lọt) → cần gạt mở khe cho Gấu → gai → CP1 (895)
  //  B  x 850–1810   Cầu tạm: vực 680; bệ chạy khi có người giữ nút (HỔ GIỮ bờ trái / GẤU GIỮ bờ phải), nhả nút thì bệ quay về → CP2 (1745)
  //  C  x 1700–2660  Chông thụt dưới trần thấp (không nhảy qua được): giữ nút HẠ CHÔNG cho người kia qua rồi đổi bên → CP3 (2595)
  //  D  x 2550–3510  Hổ lên bục gạt cần mở cổng; Gấu đẩy hộp vào ĐẶT HỘP rồi đứng lên GẤU NẶNG: cửa mở, còn mở 4 giây sau khi rời nút → lửa trại (3370)
  adventure.push(
    { id: 'W1-02', group: 'adventure', name: 'Hổ đừng nhảy!', skills: ['slam', 'dj', 'dash'],
      hint: 'Gấu không chui lọt khe hẹp. Hổ chui qua, gạt cần mở đường cho Gấu, rồi cả hai nhảy qua gai.',
      hints: [
        'Gấu không chui lọt khe hẹp. Hổ chui qua, gạt cần mở đường cho Gấu, rồi cả hai nhảy qua gai.',
        'Gấu đứng lên bệ, Hổ giữ nút HỔ GIỮ: bệ chở Gấu qua vực. Gấu sang bờ phải đứng nút GẤU GIỮ để chở Hổ. Hổ đừng nhảy khỏi nút khi Gấu đang trên bệ!',
        'Trần thấp, không nhảy qua chông được. Một người giữ nút HẠ CHÔNG cho người kia qua, rồi người kia giữ nút bên phải.',
        'Hổ lên bục gạt cần mở cổng. Gấu đẩy hộp vào ĐẶT HỘP rồi đứng lên GẤU NẶNG: cửa mở, rời nút vẫn còn 4 giây.',
      ],
      cp: cps(3), spawns: spw(3), cams: seg(3), goal: 3370,
      floors: [{ x: 0, w: 1010 }, { x: 1690, w: 1820 }],
      walls: [
        { x: 330, y: -300, w: 160, h: 640, on: '!l0' },           // A: khe hẹp (đáy 340: Hổ cao 48 chui lọt, Gấu cao 88 thì không)
        { x: 1880, y: -300, w: 400, h: 612 },                     // C: trần thấp 312 trên dải chông (Gấu vừa lọt, không ai nhảy cao được)
        CURB(2790), GATE(3000, '!l1'), CURB(3170),                // D: gờ chặn hộp, cổng cần gạt, gờ dừng hộp đúng chỗ ĐẶT HỘP
      ],
      levers: [{ x: 600, y: 361, w: 32, h: 39 }, { x: 2715, y: 211, w: 32, h: 39 }],
      plat: [{ x: 2680, y: 250, w: 100, h: 16 }],
      spikes: { x: 720, w: 50 },
      box: { x: 2900, y: 350, w: 50, h: 50 },
      pads: [
        { x: 940, w: 50, who: 'tiger', label: 'HỔ GIỮ' }, { x: 1700, w: 40, who: 'bear', label: 'GẤU GIỮ' },
        { x: 1805, w: 50, who: 'any', label: 'HẠ CHÔNG' }, { x: 2300, w: 50, who: 'any', label: 'HẠ CHÔNG' },
        { x: 3060, w: 110, who: 'box', label: 'ĐẶT HỘP' }, { x: 3210, w: 60, who: 'bear', label: 'GẤU NẶNG' },
      ],
      obstacles: [
        { type: 'mover', mode: 'hold', a: [1010, 400], b: [1570, 400], w: 120, speed: 130, on: 'p0|p1', release: 'return', warn: .3 },
        { type: 'spikes', x: 1900, w: 360, down: 'p2|p3', warn: .6 },
        { type: 'tgate', x: 3290, y: -300, w: 26, h: 700, open: 'p4&p5', time: 4 },
      ] },
  );
  //  W1-03 "Gấu dậm nhẹ thôi!"
  //  A  x 0–960      Sàn gỗ dễ vỡ qua vực 360 (Gấu đi liền một mạch; Gấu dậm là vỡ) → Hổ lên bục gạt cần mở cổng → CP1 (895)
  //  B  x 850–1810   Bập bênh: Hổ chui vào giếng đứng đầu phải, Gấu dậm đầu trái phóng Hổ lên bục cần gạt, vách giếng mở (hình học của L10) → CP2 (1745)
  //  C  x 1700–2660  Hố nước sâu: KÍCH HOẠT làm nước dâng và mở cửa thoát; Gấu cõng Hổ qua trước khi nước quá sâu; VAN XẢ trên bục cao (hình học của L12) → CP3 (2595)
  //  D  x 2550–3510  Bệ tự chạy qua vực 680 (Hổ không tự bay qua), đỗ 1,5 giây mỗi đầu → lửa trại (3370)
  adventure.push(
    { id: 'W1-03', group: 'adventure', name: 'Gấu dậm nhẹ thôi!', skills: ['slam', 'dj', 'dash'],
      hint: 'Sàn gỗ nứt khi có người đứng: Gấu đi liền một mạch, đừng dậm! Hổ lên bục gạt cần mở cổng.',
      hints: [
        'Sàn gỗ nứt khi có người đứng: Gấu đi liền một mạch, đừng dậm! Hổ lên bục gạt cần mở cổng.',
        'Hổ chui vào giếng, đứng ở đầu phải bập bênh. Gấu nhảy lên đầu trái rồi dậm (S/⬇): Hổ bay lên bục cần gạt, giếng mở cho Gấu.',
        'Hổ ngồi trên đầu Gấu. Bước qua KÍCH HOẠT: nước dâng và cửa thoát mở, đi nhanh qua trước khi nước sâu. VAN XẢ trên bục cao rút nước.',
        'Bệ tự chạy qua vực và đỗ ở hai đầu. Canh lúc bệ đỗ để bước lên; lỡ chuyến thì đợi chuyến sau.',
      ],
      cp: cps(3), spawns: spw(3), cams: seg(3), goal: 3370,
      floors: [{ x: 0, w: 360 }, { x: 720, w: 1930 }, { x: 3330, w: 180 }],
      walls: [
        GATE(800, '!l0'),                                                          // A: cổng, mở bằng cần gạt trên bục
        { x: 1360, y: -300, w: 16, h: 616, on: '!l1' }, { x: 1420, y: -300, w: 30, h: 700, on: '!l1' },   // B: vách giếng (như L10)
      ],
      levers: [{ x: 748, y: 191, w: 32, h: 39 }, { x: 1380, y: 1, w: 32, h: 39 }],
      plat: [{ x: 735, y: 230, w: 60, h: 16 }, { x: 1376, y: 40, w: 44, h: 12 }, { x: 2030, y: 330, w: 100, h: 16 }, { x: 2170, y: 240, w: 100, h: 16 }],
      pads: [{ x: 1920, w: 50, who: 'any', label: 'KÍCH HOẠT' }, { x: 2190, w: 50, who: 'any', label: 'VAN XẢ', y: 240 }],
      obstacles: [
        ...[0, 1, 2, 3, 4, 5].map((j) => ({ type: 'fragile', x: 360 + 60 * j, y: 400, w: 60, h: 16, bear: .85, tiger: 3, regrow: 3 })),   // o0–o5
        { type: 'seesaw', x: 1270, y: 370, len: 300, amp: 26, h: 10, launch: 840, drift: 1.5 },                                        // o6
        { type: 'flood', x: 1900, w: 500, low: 400, high: 280, rise: 20, warn: 1.5, hold: 6, drain: 60, trigger: 'p0', valve: 'p1' },  // o7
        { type: 'tgate', x: 2390, y: -300, w: 26, h: 700, open: 'o7', time: .6 },                                                      // o8
        { type: 'mover', mode: 'auto', a: [2650, 400], b: [3210, 400], w: 120, speed: 120, dwell: 1.5 },                               // o9
      ] },
  );
  //  W1-04 "Đợi nhau một chút"
  //  A  x 0–960      Khe 300: Hổ nhảy + Dash (hoặc nhảy kép) sang bờ kia gạt cần bắc cầu cho Gấu → CP1 (895)
  //  B  x 850–1810   Thang nâng trong giếng lên vách cao 300: Hổ giữ nút HỔ GIỮ dưới đất, Gấu giữ nút trên đỉnh vách; nhả nút thì thang hạ → CP2 (1745)
  //  C  x 1700–2660  Hai cầu nối tiếp qua hai vực 240 với đảo giữa: mỗi cầu hiện khi có người đứng một trong hai nút của nó → CP3 (2595)
  //  D  x 2550–3510  Gấu đẩy hộp làm bậc lên gờ cao, đứng nút GẤU NẶNG; Hổ đứng nút HỔ GIỮ: cửa mở, rời nút còn 5 giây → lửa trại (3370)
  adventure.push(
    { id: 'W1-04', group: 'adventure', name: 'Đợi nhau một chút', skills: ['slam', 'dj', 'dash'],
      hint: 'Khe quá rộng cho Gấu. Hổ nhảy rồi Dash (hoặc nhảy kép) sang bờ kia, gạt cần bắc cầu cho Gấu.',
      hints: [
        'Khe quá rộng cho Gấu. Hổ nhảy rồi Dash (hoặc nhảy kép) sang bờ kia, gạt cần bắc cầu cho Gấu.',
        'Gấu đứng lên thang, Hổ giữ nút HỔ GIỮ: thang nâng Gấu lên đỉnh vách. Gấu giữ nút trên đỉnh để đưa Hổ lên. Nhả nút là thang hạ!',
        'Mỗi cầu chỉ hiện khi có người đứng trên một nút của nó. Đợi nhau: người này giữ nút, người kia qua, rồi đổi lại.',
        'Gấu đẩy hộp sát gờ cao làm bậc, leo lên đứng GẤU NẶNG. Hổ đứng HỔ GIỮ: cửa mở, rời nút vẫn còn 5 giây.',
      ],
      cp: cps(3), spawns: spw(3), cams: seg(3), goal: 3370,
      floors: [{ x: 0, w: 330 }, { x: 630, w: 520 }, { x: 1260, w: 640 }, { x: 2140, w: 150 }, { x: 2530, w: 980 }],
      walls: [{ x: 1260, y: 100, w: 160, h: 300 }, CURB(2640), { x: 3000, y: 300, w: 120, h: 100 }],   // B: vách cao 300 · D: gờ chặn hộp, gờ cao 100
      levers: [{ x: 700, y: 361, w: 32, h: 39 }],
      box: { x: 2780, y: 350, w: 50, h: 50 },
      bridges: [
        { x: 330, y: 400, w: 300, h: 14, show: 'l0' },                                    // A
        { x: 1900, y: 400, w: 240, h: 14, show: 'p2|p3' }, { x: 2290, y: 400, w: 240, h: 14, show: 'p4|p5' },   // C
      ],
      pads: [
        { x: 1060, w: 50, who: 'tiger', label: 'HỔ GIỮ' }, { x: 1300, w: 50, y: 100, who: 'any', label: 'NÂNG THANG' },
        { x: 1830, w: 50, who: 'any', label: 'CẦU 1' }, { x: 2145, w: 40, who: 'any', label: 'CẦU 1' },
        { x: 2245, w: 40, who: 'any', label: 'CẦU 2' }, { x: 2540, w: 40, who: 'any', label: 'CẦU 2' },
        { x: 3040, w: 60, y: 300, who: 'bear', label: 'GẤU NẶNG' }, { x: 3200, w: 50, who: 'tiger', label: 'HỔ GIỮ' },
      ],
      obstacles: [
        { type: 'mover', mode: 'hold', a: [1150, 400], b: [1150, 100], w: 110, speed: 110, on: 'p0|p1', release: 'return', warn: .3 },
        { type: 'tgate', x: 3300, y: -300, w: 26, h: 700, open: 'p6&p7', time: 5 },
      ] },
  );
  //  W1-05 "Không ai bị bỏ lại" (4 checkpoint)
  //  A  x 0–960      Nước nông 520: Hổ phải ngồi trên đầu Gấu → CP1 (895)
  //  B  x 850–1810   Cầu niềm tin qua vực 680: nút trái HOẶC nút phải giữ cầu → CP2 (1745)
  //  C  x 1700–2660  Hai dải gai (nhảy qua) rồi Gấu nhảy lên bục, dậm công tắc mở cổng → CP3 (2595)
  //  D  x 2550–3510  Khe 160 dưới trần thấp: Hổ Dash qua, nhảy kép lên bục cao gạt cần hạ cầu cho Gấu (như W1-01 khu D) → CP4 (3445)
  //  E  x 3400–4360  Công tắc phối hợp: Gấu đứng GẤU GIỮ, Hổ đứng HỔ GIỮ trên bục: cửa mở, rời nút còn 6 giây → lửa trại (4220)
  adventure.push(
    { id: 'W1-05', group: 'adventure', name: 'Không ai bị bỏ lại', skills: ['slam', 'dj', 'dash'],
      hint: 'Nước nông: Hổ ngồi trên đầu Gấu, Gấu cõng Hổ qua.',
      hints: [
        'Nước nông: Hổ ngồi trên đầu Gấu, Gấu cõng Hổ qua.',
        'Cầu niềm tin: một người đứng giữ nút để hiện cầu, người kia đi qua; qua rồi thì giữ nút bên kia cho bạn.',
        'Nhảy qua hai dải gai. Gấu nhảy lên bục rồi dậm xuống công tắc (S/⬇) để mở cổng.',
        'Gấu không qua nổi khe dưới trần thấp. Hổ nhảy + Dash qua khe, nhảy kép lên bục cao gạt cần hạ cầu cho Gấu.',
        'Gấu đứng GẤU GIỮ, Hổ nhảy kép lên bục đứng HỔ GIỮ: cửa mở. Rời nút vẫn còn 6 giây, cùng chạy về lửa trại!',
      ],
      cp: cps(4), spawns: spw(4), cams: seg(4), goal: 4220,
      floors: [{ x: 0, w: 1010 }, { x: 1690, w: 1315 }, { x: 3165, w: 1195 }],
      water: { x: 250, w: 520 },
      spikes: [{ x: 1900, w: 50 }, { x: 2080, w: 50 }],
      walls: [GATE(2450, '!s0'), { x: 2975, y: -300, w: 220, h: 612 }],   // C: cổng mở bằng công tắc dậm · D: trần thấp trên khe
      plat: [{ x: 2250, y: 335, w: 130, h: 16 }, { x: 3225, y: 200, w: 100, h: 16 }, { x: 3800, y: 220, w: 90, h: 16 }],
      slamPads: [{ x: 2280, w: 70, y: 335 }],
      levers: [{ x: 3255, y: 161, w: 32, h: 39 }],
      bridges: [{ x: 1010, y: 400, w: 680, h: 14, show: 'p0|p1' }, { x: 3005, y: 400, w: 160, h: 14, show: 'l0' }],
      pads: [
        { x: 960, w: 40, who: 'any' }, { x: 1695, w: 40, who: 'any' },
        { x: 3720, w: 60, who: 'bear', label: 'GẤU GIỮ' }, { x: 3820, w: 50, y: 220, who: 'tiger', label: 'HỔ GIỮ' },
      ],
      obstacles: [{ type: 'tgate', x: 3950, y: -300, w: 26, h: 700, open: 'p2&p3', time: 6 }] },
  );
  // ---- Obstacle Lab (nội bộ, group 'lab'): mỗi màn thử MỘT cơ chế của Obstacle System (docs/OBSTACLES.md), một khung 960, mở đủ 3 kỹ năng
  // để kiểm tra không lách được bằng nhảy kép + Dash. Không nằm trong chuỗi Tutorial/Adventure; chỉ hiện trong menu khi mở trang với ?lab.
  const P = (x, w, label, y) => ({ x, w, who: 'any', label, ...(y === undefined ? {} : { y }) });   // nút giữ (ai đứng lên cũng được)
  const lab = [
    { id: 'L01', name: 'Thang máy lên xuống', hint: 'Đứng lên bệ một lúc để bệ chở lên đỉnh tường. Nút GỌI BỆ ở hai tầng gọi bệ về cho bạn.',
      floors: [{ x: 0, w: 300 }, { x: 410, w: 550 }], walls: [{ x: 410, y: 150, w: 140, h: 250 }],
      pads: [P(220, 50, 'GỌI BỆ'), P(470, 50, 'GỌI BỆ', 150)],
      obstacles: [{ type: 'mover', mode: 'call', a: [300, 400], b: [300, 150], w: 110, speed: 110, toA: 'p0', toB: 'p1', ride: .6 }], cp: 700 },
    { id: 'L02', name: 'Bệ ngang qua vực', hint: 'Đứng yên trên bệ để bệ chở qua vực. Nút GỌI BỆ ở hai bờ gọi bệ về, kể cả khi bệ trống.',
      floors: [{ x: 0, w: 220 }, { x: 640, w: 320 }], pads: [P(175, 40, 'GỌI BỆ'), P(665, 45, 'GỌI BỆ')],
      obstacles: [{ type: 'mover', mode: 'call', a: [220, 400], b: [520, 400], w: 120, speed: 110, toA: 'p0', toB: 'p1', ride: .6 }], cp: 760 },
    { id: 'L03', name: 'Bệ tự động', hint: 'Bệ tự chạy qua lại và dừng ở hai đầu. Canh lúc bệ đỗ để bước lên; lỡ chuyến thì đợi chuyến sau.',
      floors: [{ x: 0, w: 220 }, { x: 640, w: 320 }],
      obstacles: [{ type: 'mover', mode: 'auto', a: [220, 400], b: [520, 400], w: 120, speed: 100, dwell: 1.2 }], cp: 760 },
    { id: 'L04', name: 'Bệ giữ công tắc', hint: 'Giữ nút thì bệ chạy sang bờ phải; nhả thì bệ nhấp nháy rồi quay về. Nút bên phải giữ bệ cho người còn lại.',
      floors: [{ x: 0, w: 220 }, { x: 640, w: 320 }], pads: [P(175, 40, 'GIỮ NÚT'), P(665, 45, 'GIỮ NÚT')],
      obstacles: [{ type: 'mover', mode: 'hold', a: [220, 400], b: [520, 400], w: 120, speed: 100, on: 'p0|p1', release: 'return', warn: .3 }], cp: 760 },
    { id: 'L05', name: 'Chông bật/tắt', hint: 'Đứng trên nút thì chông thu xuống. Rời nút, chông rung báo trước rồi bật lại. Hai bờ đều có nút.',
      pads: [P(200, 60, 'HẠ CHÔNG'), P(650, 50, 'HẠ CHÔNG')],
      obstacles: [{ type: 'spikes', x: 300, w: 320, down: 'p0|p1', warn: .6 }], cp: 760 },
    { id: 'L06', name: 'Đá rơi', hint: 'Bóng đen và bụi báo chỗ đá sắp rơi. Tránh vùng bóng, hoặc trú dưới mái che.',
      plat: [{ x: 380, y: 262, w: 100, h: 16, kind: 'roof' }],
      obstacles: [{ type: 'rocks', lanes: [260, 340, 430, 520, 600], pattern: [[0, 2, 4], [1, 3]], size: 34, top: 18, warn: 1, rest: 1.2 }], cp: 760 },
    { id: 'L07', name: 'Sàn dễ vỡ', hint: 'Sàn gỗ nứt dần khi có người đứng: Gấu nặng làm nứt nhanh hơn Hổ, Gấu dậm là vỡ. Đi liền một mạch, đừng cõng nhau. Sàn mọc lại sau vài giây.',
      floors: [{ x: 0, w: 260 }, { x: 620, w: 340 }],
      obstacles: [0, 1, 2, 3, 4, 5].map((j) => ({ type: 'fragile', x: 260 + 60 * j, y: 400, w: 60, h: 16, bear: .85, tiger: 3, regrow: 3 })), cp: 760 },
    { id: 'L08', name: 'Cửa hẹn giờ', hint: 'Đứng lên nút để mở cửa; rời nút thì cửa còn mở 3 giây. Bên kia cũng có nút mở lại.',
      pads: [P(300, 60, 'MỞ CỬA'), P(640, 50, 'MỞ CỬA')],
      obstacles: [{ type: 'tgate', x: 560, w: 26, open: 'p0|p1', time: 3 }], cp: 760 },
    { id: 'L09', name: 'Thang máy đối trọng', hint: 'Gấu đứng lên bệ trái: bệ trái hạ, bệ trong giếng nâng Hổ lên tới cần gạt. Gạt cần là cổng mở cho Gấu.',
      start: [130, 100],
      walls: [{ x: 0, y: 0, w: 12, h: 400 }, { x: 64, y: 0, w: 16, h: 340 }, { x: 680, y: 0, w: 24, h: 400, on: '!l0' }],
      levers: [{ x: 22, y: 101, w: 32, h: 39 }],
      obstacles: [{ type: 'counter', a: { x: 200, w: 100, y: 330, d: 70 }, b: { x: 12, w: 52, y: 400, d: 260 }, min: 0, speed: 90, pulley: 60 }], cp: 770 },
    { id: 'L10', name: 'Bập bênh + Ground Slam', hint: 'Hổ chui vào giếng, đứng ở đầu phải bập bênh. Gấu nhảy lên đầu trái rồi dậm (S/⬇): Hổ được phóng lên bục có cần gạt, giếng mở cho Gấu.',
      walls: [{ x: 510, y: -300, w: 16, h: 616, on: '!l0' }, { x: 570, y: -300, w: 30, h: 700, on: '!l0' }],   // vách giếng chạm xuống y 316: Gấu không chui vào dưới giếng được (chặn cõng nhau + nhảy kép), Hổ thì vừa; kéo dài lên khỏi màn: không nhảy vượt đỉnh
      plat: [{ x: 526, y: 40, w: 44, h: 12 }], levers: [{ x: 530, y: 1, w: 32, h: 39 }],
      obstacles: [{ type: 'seesaw', x: 420, y: 370, len: 300, amp: 26, h: 10, launch: 840, drift: 1.5 }], cp: 760 },
    { id: 'L11', name: 'Quạt gió', hint: 'Gió thổi ngược làm Hổ bay lùi; Gấu nặng vẫn đi được. Hổ nấp sau lưng Gấu, ngồi trên đầu Gấu, hoặc một người giữ nút TẮT QUẠT.',
      pads: [P(190, 60, 'TẮT QUẠT')],
      obstacles: [{ type: 'wind', x: 300, y: 0, w: 340, h: 400, fx: -430, on: '!p0', bearK: .25, reach: 260 }], cp: 760 },
    { id: 'L12', name: 'Mực nước dâng', hint: 'Nút KÍCH HOẠT làm nước dâng và mở cửa thoát. Hổ ngồi trên đầu Gấu để qua; lên bục cao gặp nút VAN XẢ để rút nước.',
      plat: [{ x: 330, y: 330, w: 100, h: 16 }, { x: 470, y: 240, w: 100, h: 16 }],
      pads: [P(220, 50, 'KÍCH HOẠT'), P(490, 50, 'VAN XẢ', 240)],
      obstacles: [
        { type: 'flood', x: 200, w: 500, low: 400, high: 280, rise: 20, warn: 1.5, hold: 6, drain: 60, trigger: 'p0', valve: 'p1' },
        { type: 'tgate', x: 690, w: 26, open: 'o0', time: .6 },
      ], cp: 770 },
  ];
  // ---- Terrain Lab (nội bộ, group 'tlab'): R01–R06 thử 6 loại địa hình (docs/TERRAIN.md). Checkpoint và đích luôn nằm trên nền phẳng y = 400.
  const tlab = [
    { id: 'R01', name: 'Dốc lên', hint: 'Gấu đẩy hộp lên dốc, đặt vào nút ĐẶT HỘP trên đồi để mở cổng. Hộp rơi mất thì bấm nút RESET HỘP.',
      box: { x: 120, y: 350, w: 50, h: 50 }, boxReset: 'p1',
      terrain: [{ pts: [[200, 400], [380, 280], [560, 280]] }],
      pads: [P(440, 60, 'ĐẶT HỘP', 280), { x: 50, w: 50, who: 'any', label: 'RESET HỘP' }].map((q, i) => (i === 0 ? { ...q, who: 'box' } : q)),
      walls: [{ x: 650, y: 0, w: 24, h: 400, on: '!p0' }], cp: 770 },
    { id: 'R02', name: 'Dốc xuống', hint: 'Xuống dốc là tăng tốc, lên dốc thì chậm lại. Cuối dốc có vực: nhảy qua hoặc canh tốc độ.',
      start: [130, 50], floors: [{ x: 0, w: 640 }, { x: 740, w: 220 }],
      terrain: [{ pts: [[0, 240], [190, 240], [520, 400], [640, 400]], pull: 520, grip: 500, down: 1.1, vmax: 330 }], cp: 800 },
    { id: 'R03', name: 'Đồi nhấp nhô', hint: 'Ba ngọn đồi liền nhau. Đi, nhảy, cõng nhau qua các đỉnh; không bị giật hay lún.',
      terrain: [{ pts: [[130, 400], [210, 335], [290, 385], [350, 345], [430, 270], [510, 330], [590, 400]] }], cp: 760 },
    { id: 'R04', name: 'Dốc trơn', hint: 'Đá băng rất trơn: thả phím vẫn trượt. Nhảy khỏi băng trước khi hết sàn; đáp xuống đất thường là dừng ngay.',
      start: [130, 50], floors: [{ x: 0, w: 660 }, { x: 780, w: 180 }],
      terrain: [{ pts: [[0, 250], [200, 250]] }, { pts: [[200, 250], [440, 400], [660, 400]], kind: 'ice', grip: 120, pull: 380, vmax: 380 }], cp: 840 },
    { id: 'R05', name: 'Dốc cho hộp trượt', hint: 'Gấu đẩy hộp qua mép dốc: hộp trượt xuống nút ĐẶT HỘP ở chân dốc và mở cổng. Trượt lố hay kẹt thì bấm RESET HỘP trên đồi.',
      start: [130, 50], box: { x: 170, y: 200, w: 50, h: 50 }, boxReset: 'p1',
      terrain: [{ pts: [[0, 250], [260, 250], [520, 400]], box: 'slide', boxPull: 400 }],
      pads: [{ x: 540, w: 90, who: 'box', label: 'ĐẶT HỘP' }, { x: 50, w: 50, who: 'any', label: 'RESET HỘP', y: 250 }],
      walls: [{ x: 700, y: 0, w: 24, h: 400, on: '!p0' }], cp: 790 },
    { id: 'R06', name: 'Dốc đứng', hint: 'Dốc đứng không đi bộ lên được và không đứng lại trên đó được. Hổ nhảy kép lên đồi rồi bấm GỌI BỆ cho Gấu; hoặc Gấu cõng Hổ nhảy từ đầu.',
      floors: [{ x: 0, w: 250 }, { x: 360, w: 600 }],   // khe 250–360 là giếng của thang máy
      terrain: [{ pts: [[400, 400], [430, 190], [600, 190], [630, 400]], kind: 'steep' }],
      plat: [{ x: 352, y: 190, w: 40, h: 12, kind: 'step' }],
      pads: [P(430, 60, 'GỌI BỆ', 190)],
      obstacles: [{ type: 'mover', mode: 'call', a: [250, 400], b: [250, 190], w: 110, speed: 130, start: 1, toA: 'p0', ride: .6 }], cp: 770 },
  ];
  tlab.forEach((l) => { l.group = 'tlab'; l.skills = ['slam', 'dj', 'dash']; });
  lab.forEach((l) => { l.group = 'lab'; l.skills = ['slam', 'dj', 'dash']; });
  adventure.forEach((l) => { l.world = 1; });
  // ---- Adventure · World 2 "Hang động bí ẩn" (group 'w2'): 5 màn, xem docs/WORLD2.md. ----
  // ---- Coin Rush (mini game): đấu trường nằm ngoài đường chính (x ≥ RUSH_X), chỉ tới được khi cả hai vào ván.
  // Công bằng bằng địa hình và phân bổ xu: mỗi đợt 5 giây có 2 xu 🐻 trên đất (Hổ không nhặt được), 2 xu 🐯 trên bục cao (Gấu không với tới), 1 xu chung ở giữa.
  const RUSH_X = 1300, RUSH_PLAT = [[150, 280], [410, 230], [670, 280]];
  function rushPlat(ax = RUSH_X) { return RUSH_PLAT.map(([x, y]) => ({ x: ax + x, y, w: 140, h: 16 })); }
  function rushCoins() {
    const ground = [[160, 860], [300, 640], [200, 760], [420, 900], [170, 560], [340, 820]], a = [];
    for (let k = 0; k < 6; k++) {
      const t = k * 5, p1 = RUSH_PLAT[k % 3], p2 = RUSH_PLAT[(k + 1) % 3];
      a.push([ground[k][0], 372, t, 'bear'], [ground[k][1], 372, t, 'bear'], [p1[0] + 70, p1[1] - 22, t, 'tiger'], [p2[0] + 70, p2[1] - 22, t, 'tiger'], [k % 2 ? 520 : 440, 372, t]);
    }
    return a;
  }
  // ---- World 2 v2 "Hang động bí ẩn": 5 màn dài dựng theo KHU (docs/WORLD2.md). Mỗi khu là một khung nhìn 960; khu k bắt đầu ở 850·k (như World 1).
  // Cuối mỗi khu là một "trạm" ở x = 850·(k+1) + 45: checkpoint (z.cp: lưu, Retry về đây) hoặc cửa chuyển khu (z.pass: chỉ sang khung kế, không lưu).
  // Toạ độ trong hàm khu là TƯƠNG ĐỐI với mép trái khu (0–960); bộ dựng cộng 850·k và tự cấp chỉ số tín hiệu (l, p, z, o, g, c, s) nên các khu ghép với nhau không lệch.
  // Mini game của màn có đấu trường riêng sau khu cuối (ngoài mọi khung nhìn đường chính), dựng bằng miniArena().
  const ZW = 850;
  const sx = (q, o) => (q ? { ...q, x: q.x + o } : q);
  function shiftPz(q, o) {
    const r = { ...q };
    for (const k of ['clue', 'show', 'a', 'b']) if (r[k]) r[k] = sx(r[k], o);
    if (r.clues) r.clues = r.clues.map((c) => sx(c, o));
    if (r.pads) r.pads = r.pads.map((c) => sx(c, o));
    return r;
  }
  function shiftOb(q, o) {
    const r = { ...q };
    if (r.type === 'mover') { r.a = [r.a[0] + o, r.a[1]]; r.b = [r.b[0] + o, r.b[1]]; }
    else if (r.type === 'counter') { r.a = sx(r.a, o); r.b = sx(r.b, o); }
    else if (r.type === 'rocks') r.lanes = r.lanes.map((x) => x + o);
    else r.x += o;
    return r;
  }
  // Đấu trường mini game (toạ độ tương đối mép trái đấu trường). Đấu trí ghi nhớ và Trụ vững: hai nửa ngăn bằng vách giữa, mỗi người một nửa, cùng bố cục (công bằng).
  const MEM_STONE = { b: [60, 170, 280, 390], t: [530, 640, 750, 860], w: 44 };   // bục ký hiệu cách đều 110, khe 66 giữa hai bục: Gấu (62) và Hổ (40) đều xuống đất được giữa hai bục, không phải bước qua bục khác
  function miniArena(m, ax, L) {
    if ((m.type || 'coin') === 'coin') { L.plat.push(...rushPlat(ax)); return m; }
    L.walls.push({ x: ax + 470, y: -300, w: 20, h: 700 });   // vách giữa
    if (m.type === 'memory') {
      const sy = m.stoneY ?? 340, syms = m.syms;
      const pads = (xs) => xs.map((x, i) => ({ x, w: MEM_STONE.w, y: sy, sym: syms[i] }));
      for (const x of [...MEM_STONE.b, ...MEM_STONE.t]) L.plat.push({ x: ax + x, y: sy, w: MEM_STONE.w, h: 12, kind: 'stone' });
      return { spawn: [30, 500], padsB: pads(MEM_STONE.b), padsT: pads(MEM_STONE.t), ...m };
    }
    // survival: ghế ngoài ở hai mép (vách cao chặn quay lại), mỗi nửa 4 làn rộng 85
    L.walls.push({ x: ax + 108, y: -300, w: 12, h: 700 }, { x: ax + 840, y: -300, w: 12, h: 700 });
    return { spawn: [221, 602], bench: [30, 880], lanesB: [[125, 85], [210, 85], [295, 85], [380, 85]], lanesT: [[495, 85], [580, 85], [665, 85], [750, 85]], ...m };
  }
  function zoneLevel(meta, zones) {
    const L = { ...meta, cp: [], spawns: [], pass: [], passSpawns: [], cams: [], hints: [], zoneNames: [], floors: [], walls: [], plat: [], levers: [], pads: [], bridges: [],
      items: [], puzzles: [], obstacles: [], cracks: [], slamPads: [], terrain: [], boxes: [], water: [], spikes: [] };
    const n = zones.length;
    zones.forEach((f, k) => {
      const o = ZW * k, X = (x) => o + x, last = k === n - 1;
      const sig = (arr, ch, q) => { arr.push(q); return ch + (arr.length - 1); };
      let floorSet = false;
      L.cams.push(o);
      const z = {
        o, k, X,
        name(s) { L.zoneNames.push(s); },
        hint(s) { L.hints.push(s); },
        ground(...segs) { floorSet = true; for (const [x, w] of segs) L.floors.push({ x: X(x), w }); },
        wall(x, y, w, h, on) { L.walls.push({ x: X(x), y, w, h, ...(on ? { on } : {}) }); },
        gate(x, on, w = 24) { L.walls.push({ x: X(x), y: -300, w, h: 700, on }); },
        plat(x, y, w, h = 16, kind) { L.plat.push({ x: X(x), y, w, h, ...(kind ? { kind } : {}) }); },
        lever(x, y = 361, label) { return sig(L.levers, 'l', { x: X(x), y, w: 32, h: 39, ...(label ? { label } : {}) }); },
        pad(x, w, who = 'any', label, y) { return sig(L.pads, 'p', { x: X(x), w, who, ...(label ? { label } : {}), ...(y === undefined ? {} : { y }) }); },
        bridge(x, y, w, show, h = 14, kind) { L.bridges.push({ x: X(x), y, w, h, show, ...(kind ? { kind } : {}) }); },
        item(id, kind, x, y, who, score) { return sig(L.items, 'g', { id, kind, x: X(x), y, ...(who ? { who } : {}), ...(score ? { score } : {}) }); },
        crack(x, y, w, h = 16) { return sig(L.cracks, 'c', { x: X(x), y, w, h }); },
        slamPad(x, w, y) { return sig(L.slamPads, 's', { x: X(x), w, ...(y === undefined ? {} : { y }) }); },
        box(x, y = 350, reset) { L.boxes.push({ x: X(x), y, w: 50, h: 50, ...(reset ? { reset } : {}) }); return L.boxes.length - 1; },
        terrain(pts, opt = {}) { L.terrain.push({ pts: pts.map(([x, y]) => [X(x), y]), ...opt }); },
        water(x, w) { L.water.push({ x: X(x), w }); },
        spikes(x, w) { L.spikes.push({ x: X(x), w }); },
        puzzle(q) { return sig(L.puzzles, 'z', shiftPz(q, o)); },
        ob(q) { return sig(L.obstacles, 'o', shiftOb(q, o)); },
        mini(q) { L.mini = { ...q, x: X(q.x) }; },
        cp(sp = [865, 900]) { L.cp.push(X(895)); L.spawns.push(sp.map(X)); },
        pass(sp = [865, 900]) { L.pass.push(X(895)); L.passSpawns.push(sp.map(X)); },
        goal(x = 820) { L.goal = X(x); },
      };
      f(z);
      if (!floorSet) z.ground([0, last ? 960 : ZW]);
    });
    if (L.mini) { const ax = ZW * (n - 1) + 960 + 400; L.mini = miniArena({ ...L.mini, arena: ax }, ax, L); L.mini.arena = ax; }
    for (const k of Object.keys(L)) if (Array.isArray(L[k]) && !L[k].length) delete L[k];   // mảng rỗng: bỏ (engine coi như không có)
    if (!L.pass) delete L.passSpawns;
    return L;
  }
  //  W2-01 "Bí mật dưới lòng đất" (mở rộng từ vertical slice M5; giữ id màn, id vật phẩm và id puzzle cũ). 7 khu · 4 checkpoint · 2 cửa chuyển khu.
  //  A Đường vào mỏ      dốc, hộp (RESET HỘP), gờ đá; Hổ gạt cần trên bục mở cổng                          → CP1
  //  B Bia đá cổ         mật mã hai phòng (Gấu đọc, Hổ chui khe nhập); mảnh ghép → bậc đá → rương chung       → CP2
  //  C Giếng nâng        bệ nâng giữ nút hai đầu lên vách cao 270, xuống dốc đứng phía bên kia                  → CP3
  //  D Đường đá rơi      hai cụm đá có mái trú; cụm cuối dày: Hổ Dash qua trước, gạt cần TẮT ĐÁ cho Gấu         → cửa chuyển khu
  //  E Hốc cân đá        cân Gấu 3 | Hổ 1 + HỘP 2 (hộp thật) → mở khóa thang đối trọng nâng Hổ tới cần gạt giếng  → CP4
  //  F Phòng nghỉ mỏ     ghi nhớ 4 ký hiệu trên bục nổi mở cửa đá; Coin Rush tùy chọn                         → cửa chuyển khu
  //  G Cửa thoát hang    Hổ lên tầng trên gạt cần hiện bậc; Gấu dậm vỡ sàn nứt; Hổ chui khe dưới cổng cuối gạt cần → lửa trại
  const W2_01 = zoneLevel({ id: 'W2-01', name: 'Bí mật dưới lòng đất', start: [100, 40], hint: 'Gấu đẩy hộp sát gờ đá rồi đứng lên hộp để trèo lên. Hổ nhảy lên bục cao gạt cần mở cổng.' }, [
    (z) => {
      z.name('Đường vào mỏ');
      z.hint('Gấu đẩy hộp sát gờ đá rồi đứng lên hộp để trèo lên. Hổ nhảy lên bục cao gạt cần mở cổng. Hộp kẹt thì bước lên RESET HỘP.');
      z.terrain([[0, 250], [240, 250], [500, 400]]);
      z.plat(175, 205, 60, 12, 'stone'); const rs = z.pad(180, 50, 'any', 'RESET HỘP', 205);   // nút reset trên bệ đá nhỏ: phải nhảy lên mới bấm (đi ngang không đặt lại hộp)
      z.box(560, 350, rs);
      z.wall(650, 280, 140, 120);                       // gờ đá: Gấu cần hộp làm bậc
      const l = z.lever(719, 131); z.plat(700, 170, 70); z.gate(830, '!' + l);
      z.item('a-crys-t', 'crystal', 360, 130, 'tiger'); z.item('a-crys-b', 'crystal', 740, 255, 'bear');
      z.cp();
    },
    (z) => {
      z.name('Bia đá cổ');
      z.hint('Gấu đứng đá ĐỌC MÃ để bảng sáng. Hổ chui khe thấp sang phòng bên, bước lên nút ký hiệu đúng thứ tự trên bảng. Mảnh ghép trên cao hiện bậc đá tới rương chung.');
      const code = z.puzzle({ id: 'w2a-code', type: 'code', clue: { x: 160, w: 120, who: 'bear' }, input: 'tiger', seq: ['cir', 'sq', 'tri'], done: 'Mật mã đúng! Vách đá đã mở',
        pads: [{ x: 450, w: 60, sym: 'tri' }, { x: 540, w: 60, sym: 'sq' }, { x: 630, w: 60, sym: 'cir' }] });
      z.wall(380, -300, 30, 640, '!' + code);           // vách hai phòng, khe thấp 60 (chỉ Hổ chui), mở khi đúng mã
      z.plat(710, 250, 110);                            // gờ rương (đường phụ)
      z.item('b-crys-b', 'crystal', 270, 375, 'bear'); z.item('b-crys-t', 'crystal', 790, 200, 'tiger');
      const pc = z.item('b-piece', 'piece', 440, 160);
      z.item('b-chest', 'chest', 775, 228, 'both');
      z.bridge(630, 330, 70, pc);
      z.cp();
    },
    (z) => {
      z.name('Giếng nâng');
      z.hint('Gấu đứng lên bệ nâng, Hổ giữ nút GIỮ NÂNG: bệ đưa Gấu lên vách. Rồi Hổ rời nút cho bệ hạ xuống và bước lên bệ; Gấu đứng nút GIỮ NÂNG trên vách để nâng Hổ.');
      const p0 = z.pad(80, 60, 'any', 'GIỮ NÂNG'), p1 = z.pad(330, 60, 'any', 'GIỮ NÂNG', 130);
      z.ob({ type: 'mover', mode: 'hold', a: [180, 400], b: [180, 130], w: 110, speed: 110, on: p0 + '|' + p1, release: 'return', warn: .3 });
      z.terrain([[296, 400], [300, 130], [560, 130], [760, 400]], { kind: 'steep' });   // vách đá cao 270 (Gấu không nhảy lên, Hổ nhảy kép từ đất không tới); bên kia dốc đứng chỉ trượt xuống
      z.item('c2-crys-b', 'crystal', 470, 100, 'bear'); z.item('c2-crys-t', 'crystal', 235, 66, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Đường đá rơi');
      z.hint('Bóng đen báo đá sắp rơi: trú dưới mái đá. Cụm đá cuối dày quá cho Gấu: Hổ chạy nhanh (Dash) qua trước, gạt cần TẮT ĐÁ rồi Gấu mới qua.');
      z.plat(190, 262, 60, 16, 'roof'); z.plat(450, 262, 60, 16, 'roof');
      z.ob({ type: 'rocks', lanes: [150, 220, 290], pattern: [[0, 2], [1]], size: 34, top: 18, warn: 1, rest: 1.2 });
      z.ob({ type: 'rocks', lanes: [410, 480, 550], pattern: [[1], [0, 2]], size: 34, top: 18, warn: 1, rest: 1.2, delay: 2.2 });
      const off = z.lever(850, 361, 'TẮT ĐÁ');
      const lanes = [625, 659, 693, 727, 761, 795];   // cụm dày: không có chỗ trú; hai nhịp lệch nhau nửa chu kỳ → khoảng yên ≈ 1,1 s (Gấu cần ≈ 1,4 s, Hổ ≈ 0,8–1 s)
      z.ob({ type: 'rocks', lanes, size: 34, top: 18, warn: .8, rest: .5, stop: off });
      z.ob({ type: 'rocks', lanes, size: 34, top: 18, warn: .8, rest: .5, delay: 1.6, stop: off });
      z.item('d2-crys-b', 'crystal', 220, 375, 'bear'); z.item('d2-crys-t', 'crystal', 360, 150, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Hốc cân đá');
      z.hint('Gấu đẩy hộp lên bàn cân trái rồi trèo qua hộp sang bàn cân phải. Hổ đứng lên hộp: Gấu 3 = Hổ 1 + hộp 2. Rồi Gấu đứng bệ trái thang đối trọng; Hổ chui vào giếng để được nâng tới cần gạt.');
      z.plat(100, 345, 60, 12, 'stone'); const rs = z.pad(105, 50, 'any', 'RESET HỘP', 345);
      z.box(200, 350, rs);
      const sc = z.puzzle({ id: 'w2a-scale', type: 'scale', a: { x: 310, w: 90 }, b: { x: 420, w: 90 }, need: 3, done: 'Cân bằng! Thang đối trọng đã mở khóa' });
      const lv = z.lever(671, 34);                      // cần gạt trong giếng ở y 34–73: nhảy kép từ đáy giếng không tới, phải được bệ nâng
      z.wall(645, -300, 16, 640, '!' + lv); z.wall(713, -300, 24, 700, '!' + lv);   // vách giếng (khe thấp 60 bên trái: chỉ Hổ chui)
      z.ob({ type: 'counter', a: { x: 530, w: 100, y: 330, d: 70 }, b: { x: 661, w: 52, y: 400, d: 290 }, min: 0, speed: 90, pulley: 60, lock: '!' + sc });
      z.item('c-crys-b', 'crystal', 580, 300, 'bear'); z.item('c-crys-t', 'crystal', 687, 165, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Phòng nghỉ mỏ');
      z.hint('Bước lên đá XEM để hiện 4 ký hiệu, rồi nhảy lên các bục ký hiệu đúng thứ tự (đi dưới bục không tính). Coin Rush ở biển sau cửa: không bắt buộc.');
      const xs = [230, 320, 410, 500], syms = ['sun', 'flower', 'gem', 'moon'];
      xs.forEach((x) => z.plat(x, 340, 56, 12, 'stone'));
      const mem = z.puzzle({ id: 'w2a-mem', type: 'memory', show: { x: 120, w: 70 }, time: 4, input: 'any', seq: ['gem', 'moon', 'sun', 'flower'], done: 'Nhớ giỏi quá! Cửa đá đã mở',
        pads: xs.map((x, i) => ({ x, w: 56, y: 340, sym: syms[i] })) });
      z.gate(645, '!' + mem, 26);
      z.mini({ id: 'w2a-rush', x: 700, w: 90, time: 30, coin: 10, spawn: [300, 640], exit: { x: 20, w: 110 }, coins: rushCoins() });
      z.pass();
    },
    (z) => {
      z.name('Cửa thoát hang');
      z.hint('Hổ nhảy kép lên tầng trên gạt cần: bậc đá hiện cho Gấu. Gấu lên dậm (S/⬇) vỡ sàn nứt, cả hai xuống hầm. Hổ chui khe dưới cổng cuối, gạt cần mở cổng cho Gấu.');
      const up = z.lever(485, 221);
      z.plat(450, 260, 100);                            // tầng trên
      z.crack(550, 260, 120);                           // sàn nứt: Gấu dậm vỡ → lối xuống hầm
      z.wall(450, 276, 20, 124);                        // vách trái hầm, dưới tầng trên
      z.wall(670, -300, 20, 576);                       // vách treo cuối tầng trên: từ tầng trên không sang lửa trại, lối hầm đi dưới (cao 124)
      z.bridge(360, 330, 70, up, 14, 'step');
      const fin = z.lever(775, 361);
      z.wall(730, -300, 24, 640, '!' + fin);            // cổng cuối, khe thấp 60: chỉ Hổ chui
      z.item('d-crys-t', 'crystal', 500, 150, 'tiger'); z.item('d-crys-b', 'crystal', 600, 375, 'bear');
      z.item('g-chest', 'chest', 795, 380, 'both');
      z.goal(820);
    },
  ]);
  //  W2-02 "Mật mã trong bóng tối" · 7 khu · 4 checkpoint · 2 cửa chuyển khu · mini game Đấu trí ghi nhớ (tùy chọn).
  //  A Hai hành lang     kệ đá chia hai tầng: Hổ giữ nút trên kệ mở cửa hành lang dưới cho Gấu; Gấu giữ NÚT NẶNG mở vách hành lang trên cho Hổ   → cửa chuyển khu
  //  B Mật mã ghép đôi   bia 1 dưới đất chỉ Gấu đọc (số 1–2), bia 2 trên gờ cao chỉ Hổ đọc (số 3–4); nhập trên bốn bục ký hiệu                    → CP1
  //  C Hốc pha lê ẩn     bậc đá lên lối trên; nhánh Gấu: hộp vào ĐẶT HỘP mở hốc dưới (rương chung); nhánh Hổ: gờ cao; vực 170: Hổ nhảy qua giữ nút → CP2
  //  D Cầu cân trọng lượng hộp trên gờ; Gấu đẩy rơi rồi đẩy lên bàn cân trái; Gấu bàn phải, Hổ trên hộp (3 = 2 + 1) → cầu đá qua vực 300         → CP3
  //  E Hành lang đá rơi  năm làn đá, hai mái trú; Hổ chui khe dưới cửa đá gạt cần, cửa mở hẳn cho Gấu                                          → CP4
  //  F Bia ký ức         chuỗi 4 ký hiệu, bục thấp (ai cũng lên) và bục cao (chỉ Hổ); cửa đá; biển Đấu trí ghi nhớ sau cửa                        → cửa chuyển khu
  //  G Suối ngầm         suối rộng 650 (Hổ không vượt nổi kể cả nhảy kép + Dash): Hổ ngồi trên đầu Gấu, Gấu lội qua → lửa trại
  const W2_02 = zoneLevel({ id: 'W2-02', name: 'Mật mã trong bóng tối', start: [60, 20], hint: 'Kệ đá chia hai hành lang. Hổ nhảy kép lên kệ, đứng nút GIỮ CỬA cho Gấu đi hành lang dưới; Gấu đứng NÚT NẶNG mở vách cho Hổ.' }, [
    (z) => {
      z.name('Hai hành lang');
      z.hint('Kệ đá chia hai hành lang. Hổ nhảy kép lên kệ, đứng nút GIỮ CỬA cho Gấu đi hành lang dưới; Gấu đứng NÚT NẶNG mở vách cho Hổ.');
      z.wall(260, 260, 380, 40);                         // kệ đá: hành lang dưới cao 100 (Gấu lọt, không nhảy lên kệ được), mặt kệ y 260
      z.wall(330, -300, 310, 500);                       // trần hành lang trên: khe 60 trên mặt kệ (chỉ Hổ)
      const hold = z.pad(370, 60, 'any', 'GIỮ CỬA', 260);
      z.wall(470, 300, 20, 100, '!' + hold);             // cửa hành lang dưới
      const heavy = z.pad(530, 60, 'bear', 'NÚT NẶNG');
      z.wall(590, 200, 20, 60, '!' + heavy);             // vách hành lang trên
      z.item('w2b-a-crys-b', 'crystal', 420, 375, 'bear'); z.item('w2b-a-crys-t', 'crystal', 450, 235, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Mật mã ghép đôi');
      z.hint('Bia 1 dưới đất: Gấu đứng đọc ký hiệu số 1–2. Bia 2 trên gờ cao: Hổ đứng đọc số 3–4. Ghép lại rồi nhảy lên bục ký hiệu đúng thứ tự (xuống đất giữa hai bục). Sai thì nhập lại.');
      z.plat(300, 170, 120);                             // gờ cao của bia 2 (chỉ Hổ nhảy kép lên)
      const xs = [450, 555, 660, 765], syms = ['moon', 'tri', 'sq', 'cir'];
      xs.forEach((x) => z.plat(x, 340, 45, 12, 'stone'));
      const code = z.puzzle({ id: 'w2b-code', type: 'code', input: 'any', seq: ['tri', 'cir', 'moon', 'sq'], done: 'Ghép mã đúng! Cổng đá đã mở',
        clues: [{ x: 120, w: 120, who: 'bear', nums: [1, 2] }, { x: 310, w: 100, who: 'tiger', y: 170, nums: [3, 4] }],
        pads: xs.map((x, i) => ({ x, w: 45, y: 340, sym: syms[i] })) });
      z.gate(828, '!' + code, 20);
      z.item('w2b-b-crys-b', 'crystal', 180, 300, 'bear'); z.item('w2b-b-crys-t', 'crystal', 400, 95, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Hốc pha lê ẩn');
      z.hint('Leo bậc đá lên lối trên. Nhánh phụ: Gấu đẩy hộp vào ĐẶT HỘP mở hốc dưới; Hổ nhảy kép lên gờ cao. Vực: Hổ nhảy qua, đứng nút GIỮ CẦU cho Gấu.');
      z.ground([0, 620], [790, 60]);
      z.box(140, 350);
      const slot = z.pad(290, 70, 'box', 'ĐẶT HỘP');
      z.plat(200, 330, 70); z.plat(270, 270, 70);       // bậc đá lên lối trên
      z.plat(340, 260, 230);                             // lối trên = mái hốc dưới
      z.wall(380, 276, 16, 124, '!' + slot);             // cửa hốc dưới (mở khi hộp nằm trên ĐẶT HỘP)
      z.wall(545, 276, 16, 124);                         // vách phải hốc
      z.plat(430, 110, 100);                             // gờ cao nhánh Hổ
      const p0 = z.pad(575, 40, 'any', 'GIỮ CẦU'), p1 = z.pad(800, 40, 'any', 'GIỮ CẦU');
      z.bridge(620, 400, 170, p0 + '|' + p1);
      z.item('w2b-c-crys-b1', 'crystal', 430, 375, 'bear'); z.item('w2b-c-crys-b2', 'crystal', 520, 375, 'bear');
      z.item('w2b-c-crys-t1', 'crystal', 455, 80, 'tiger'); z.item('w2b-c-crys-t2', 'crystal', 505, 80, 'tiger');
      z.item('w2b-c-chest', 'chest', 475, 380, 'both');
      z.cp();
    },
    (z) => {
      z.name('Cầu cân trọng lượng');
      z.hint('Gấu nhảy lên gờ, đẩy hộp rơi xuống rồi vòng lại đẩy hộp lên bàn cân trái. Gấu sang bàn cân phải, Hổ đứng trên hộp: hai bên bằng nhau thì cầu đá hiện. Hộp kẹt: đứng bệ RESET HỘP.');
      z.ground([0, 520], [820, 30]);
      z.plat(90, 330, 130);                              // gờ có hộp (Gấu nhảy lên từ dưới)
      z.plat(440, 345, 60, 12, 'stone'); const rs = z.pad(445, 50, 'any', 'RESET HỘP', 345);
      z.box(160, 280, rs);
      const sc = z.puzzle({ id: 'w2b-scale', type: 'scale', a: { x: 260, w: 90 }, b: { x: 365, w: 70 }, need: 3, done: 'Cân bằng! Cầu đá đã hạ' });
      z.bridge(520, 400, 300, sc, 16);
      z.item('w2b-d-crys-b', 'crystal', 190, 290, 'bear'); z.item('w2b-d-crys-t', 'crystal', 670, 230, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Hành lang đá rơi');
      z.hint('Bóng đen báo đá sắp rơi: trú dưới mái đá, chạy khi đá vừa vỡ. Hổ chui khe dưới cửa đá, gạt cần: cửa mở hẳn cho Gấu.');
      z.plat(225, 262, 50, 16, 'roof'); z.plat(365, 262, 50, 16, 'roof');
      z.ob({ type: 'rocks', lanes: [180, 250, 320, 390, 460], pattern: [[0, 2, 4], [1, 3]], size: 34, top: 18, warn: 1, rest: 1.3 });
      const lv = z.lever(650, 361);
      z.wall(570, -300, 30, 640, '!' + lv);              // cửa đá, khe thấp 60 bên dưới (chỉ Hổ chui)
      z.item('w2b-e-crys-b', 'crystal', 250, 375, 'bear'); z.item('w2b-e-crys-t', 'crystal', 720, 290, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Bia ký ức');
      z.hint('Bước lên đá XEM: 4 ký hiệu hiện vài giây. Nhảy lên bục đúng thứ tự (bục cao chỉ Hổ với tới; xuống đất giữa hai bục). Biển Đấu trí ghi nhớ sau cửa: không bắt buộc.');
      const xs = [200, 310, 420, 530], ys = [340, 290, 340, 290], syms = ['moon', 'cir', 'sq', 'tri'];
      xs.forEach((x, i) => z.plat(x, ys[i], 50, 12, 'stone'));
      const mem = z.puzzle({ id: 'w2b-mem', type: 'memory', show: { x: 80, w: 70 }, time: 4, input: 'any', seq: ['cir', 'moon', 'tri', 'sq'], done: 'Nhớ giỏi quá! Cửa đá đã mở',
        pads: xs.map((x, i) => ({ x, w: 50, y: ys[i], sym: syms[i] })) });
      z.gate(640, '!' + mem, 26);
      z.mini({ id: 'w2b-memo', type: 'memory', x: 700, w: 90, show: 5, time: 20, pts: 50, syms: ['tri', 'cir', 'moon', 'sq'], seq: ['moon', 'tri', 'sq', 'cir'] });
      z.item('w2b-f-crys-b', 'crystal', 225, 300, 'bear'); z.item('w2b-f-crys-t', 'crystal', 555, 180, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Suối ngầm');
      z.hint('Suối quá rộng cho Hổ: Hổ nhảy lên đầu Gấu, Gấu lội qua. Pha lê trên cao: Hổ nhảy thẳng lên từ đầu Gấu (Gấu đứng yên) rồi rơi lại đúng đầu Gấu.');
      z.water(140, 650);
      z.item('w2b-g-crys-b', 'crystal', 300, 375, 'bear'); z.item('w2b-g-crys-t', 'crystal', 470, 200, 'tiger');
      z.goal(820);
    },
  ]);
  //  W2-03 "Ai nặng hơn?" · 7 khu · 5 checkpoint · 1 cửa chuyển khu · Coin Rush (tùy chọn). Hệ thống cơ khí nhiều tầng: trọng lượng Gấu 3, Hổ 1, hộp 2.
  //  A Kho hộp đá        dốc trượt: Gấu đẩy hộp, hộp tự trượt xuống ĐẶT HỘP; Hổ nhảy kép lên bục gạt cần; cổng mở khi đủ cả hai          → CP1
  //  B Cân đá cổ         hộp nằm sau bàn cân: Gấu nhảy qua, đẩy ngược hộp lên bàn trái; Gấu bàn phải, Hổ trên hộp (3 = 2 + 1)         → CP2
  //  C Giếng đối trọng   Gấu đứng bệ đối trọng trái nâng Hổ lên tầng trên (Hổ tự nhảy không tới); Hổ đứng nút GỌI BỆ đưa bệ nâng chở Gấu lên → CP3
  //  D Bập bênh trong mỏ Hổ đứng đầu phải, Gấu nhảy lên đầu trái và dậm: Hổ được phóng lên bục cần gạt; cần mở cổng cho Gấu              → CP4
  //  E Cầu vận tải       cổng hẹn giờ cần NÚT NẶNG (Gấu) và NÚT CAO (Hổ) cùng lúc; bệ chở qua vực 500, gọi bệ ở hai bờ                → cửa chuyển khu
  //  F Hòm kho báu       rương chung trên tảng đá, Coin Rush (tùy chọn)                                                              → CP5
  //  G Cửa cân cuối      Gấu đứng trong hốc thấp: đọc bia (■ ▲ ●) và giữ cửa buồng nút cho Hổ; Hổ nhập trên ba bục; rương chung trên đá → lửa trại
  const W2_03 = zoneLevel({ id: 'W2-03', name: 'Ai nặng hơn?', start: [80, 30], hint: 'Gấu đẩy hộp xuống dốc: hộp tự trượt vào ĐẶT HỘP. Hổ nhảy kép lên bục gạt cần. Hộp kẹt: đứng bệ RESET HỘP trên đỉnh dốc.' }, [
    (z) => {
      z.name('Kho hộp đá');
      z.hint('Gấu đẩy hộp xuống dốc: hộp tự trượt vào ĐẶT HỘP. Hổ nhảy kép lên bục gạt cần. Hộp kẹt: đứng bệ RESET HỘP trên đỉnh dốc.');
      z.terrain([[0, 250], [200, 250], [440, 400], [850, 400]], { box: 'slide' });
      z.plat(20, 195, 50, 12, 'stone'); const rs = z.pad(25, 40, 'any', 'RESET HỘP', 195);
      z.box(150, 200, rs);
      const slot = z.pad(470, 130, 'box', 'ĐẶT HỘP');
      z.plat(600, 200, 90);
      const lv = z.lever(640, 161);
      z.gate(720, '!' + slot + '|!' + lv);
      z.item('w2c-a-crys-b', 'crystal', 535, 290, 'bear'); z.item('w2c-a-crys-t', 'crystal', 655, 110, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cân đá cổ');
      z.hint('Hộp nằm sau bàn cân. Gấu nhảy qua hộp rồi đẩy ngược hộp lên bàn cân TRÁI. Gấu sang bàn PHẢI, Hổ đứng trên hộp: 3 = 2 + 1, cổng mở. Hộp kẹt: bệ RESET HỘP.');
      const sc = z.puzzle({ id: 'w2c-scale', type: 'scale', a: { x: 200, w: 90 }, b: { x: 430, w: 90 }, need: 3, done: 'Cân bằng! Cổng đá đã mở' });
      z.plat(715, 345, 50, 12, 'stone'); const rs = z.pad(720, 40, 'any', 'RESET HỘP', 345);
      z.box(640, 350, rs);
      z.gate(780, '!' + sc);
      z.item('w2c-b-crys-b', 'crystal', 475, 290, 'bear'); z.item('w2c-b-crys-t', 'crystal', 245, 190, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Giếng đối trọng');
      z.hint('Hổ đứng bệ phải, Gấu nhảy lên bệ đối trọng trái: Hổ được kéo lên tầng trên. Gấu đứng lên bệ nâng giữa, Hổ đứng nút GỌI BỆ trên vách: bệ chở Gấu lên. Nút dưới gọi bệ xuống.');
      z.ob({ type: 'counter', a: { x: 130, w: 100, y: 330, d: 70 }, b: { x: 430, w: 50, y: 400, d: 270 }, min: 0, speed: 90, pulley: 60 });
      const down = z.pad(240, 40, 'any', 'GỌI BỆ');
      z.plat(480, 130, 120);
      z.wall(600, 130, 40, 270);                         // vách chặn đường dưới, mặt vách = tầng trên
      const up = z.pad(605, 30, 'any', 'GỌI BỆ', 130);
      z.ob({ type: 'mover', mode: 'call', a: [310, 400], b: [310, 130], w: 120, speed: 110, toA: down, toB: up });
      z.item('w2c-c-crys-b', 'crystal', 720, 300, 'bear'); z.item('w2c-c-crys-t', 'crystal', 530, 50, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Bập bênh trong mỏ');
      z.hint('Hổ đứng đầu PHẢI bập bênh. Gấu đứng dưới đầu trái, nhảy lên rồi dậm (S/⬇) ngay: Hổ được phóng lên bục có cần gạt. Cần gạt mở cổng cho Gấu.');
      z.ob({ type: 'seesaw', x: 300, y: 370, len: 300, amp: 26, h: 10, launch: 840, drift: 1.5 });
      z.plat(400, 40, 100);
      const lv = z.lever(450, 1);
      z.gate(640, '!' + lv);
      z.item('w2c-d-crys-b', 'crystal', 720, 300, 'bear'); z.item('w2c-d-crys-t', 'crystal', 545, 20, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cầu vận tải');
      z.hint('Cổng hẹn giờ: Gấu đứng NÚT NẶNG, Hổ nhảy kép lên NÚT CAO, rồi cả hai chạy qua trước khi cổng đóng. Bệ đỗ ở mép vực: bước lên, bệ tự chở sang. Nút GỌI BỆ ở hai bờ.');
      z.ground([0, 300], [800, 50]);
      const pa = z.pad(20, 50, 'bear', 'NÚT NẶNG');
      z.plat(100, 230, 70); const pb = z.pad(105, 60, 'any', 'NÚT CAO', 230);
      z.ob({ type: 'tgate', x: 200, y: -300, w: 26, h: 700, open: pa + '&' + pb, time: 4 });
      const cl = z.pad(255, 30, 'any', 'GỌI BỆ'), cr = z.pad(810, 30, 'any', 'GỌI BỆ');
      z.ob({ type: 'mover', mode: 'call', a: [300, 400], b: [680, 400], w: 120, speed: 120, toA: cl, toB: cr, ride: .6 });
      z.item('w2c-e-crys-b', 'crystal', 520, 320, 'bear'); z.item('w2c-e-crys-t', 'crystal', 135, 150, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Hòm kho báu');
      z.hint('Rương chung trên tảng đá: cả hai cùng lên (Gấu nhảy sát mép). Biển Coin Rush: cả hai đứng vào để chơi 30 giây, không bắt buộc.');
      z.plat(380, 320, 90);
      z.plat(150, 330, 60, 12, 'stone'); z.plat(260, 200, 70);
      z.item('w2c-f-chest', 'chest', 425, 300, 'both');
      z.item('w2c-f-crys-b', 'crystal', 180, 270, 'bear'); z.item('w2c-f-crys-t', 'crystal', 295, 130, 'tiger');
      z.mini({ id: 'w2c-rush', x: 620, w: 90, time: 30, coin: 10, spawn: [300, 640], exit: { x: 20, w: 110 }, coins: rushCoins() });
      z.cp();
    },
    (z) => {
      z.name('Cửa cân cuối');
      z.hint('Gấu chui vào hốc thấp: đọc bia (■ ▲ ●) và đứng NÚT GIỮ CỬA cho Hổ vào buồng. Hổ nhảy lên bục ký hiệu đúng thứ tự (xuống đất giữa hai bục). Rương chung trên tảng đá trong buồng.');
      z.wall(80, -300, 170, 600);                        // trần hốc thấp: cao 100, Gấu vừa lọt
      const hold = z.pad(170, 60, 'bear', 'GIỮ CỬA');
      const xs = [360, 465, 570], syms = ['tri', 'cir', 'sq'];
      xs.forEach((x) => z.plat(x, 340, 45, 12, 'stone'));
      const code = z.puzzle({ id: 'w2c-code', type: 'code', input: 'tiger', seq: ['sq', 'tri', 'cir'], done: 'Mở khóa! Cổng cuối đã mở',
        clue: { x: 100, w: 140, who: 'bear' }, pads: xs.map((x, i) => ({ x, w: 45, y: 340, sym: syms[i] })) });
      z.wall(300, -300, 16, 700, '!' + hold + '&!' + code);   // cửa buồng nút
      z.plat(625, 300, 60);
      z.gate(720, '!' + code);
      z.item('w2c-g-chest', 'chest', 655, 280, 'both');
      z.item('w2c-g-crys-b', 'crystal', 130, 330, 'bear'); z.item('w2c-g-crys-t', 'crystal', 487, 260, 'tiger');
      z.goal(820);
    },
  ]);
  //  W2-04 "Hang động sụp đổ" · 7 khu · 5 checkpoint · 1 cửa chuyển khu · Trụ vững (mini game tùy chọn).
  //  A Vòm hang nứt          hai đoạn sàn dễ vỡ qua vực (Gấu nặng: nứt nhanh, phải đi liền một mạch; mọc lại sau 3 giây), đá nghỉ giữa; Gấu dậm ô ĐÁNH DẤU mở vách → CP1
  //  B Ba nhịp đá rơi        hai cụm đá có mái trú, cụm thứ ba dày: chỉ dừng khi có người giữ nút TẮT ĐÁ ở một trong hai đầu cụm        → CP2
  //  C Cửa thoát hiểm        bia tách hai tầng: số 1 dưới đất (Gấu đọc), số 2–3 trên gờ cao (Hổ đọc); Gấu nhập trên ba bục nặng; rương chung → CP3
  //  D Sàn nâng khẩn cấp     hai bệ nâng nối tiếp (đáy → tầng giữa → tầng trên), bệ chỉ đi lên khi có người giữ nút, thả là hạ   → cửa chuyển khu
  //  E Hốc thử thách đá      chông thò thụt theo nhịp (có báo trước); biển Trụ vững (tùy chọn)                                     → CP4
  //  F Nước tràn vào hang    Hổ lên bục cao gạt cần MỞ CỬA (có VAN XẢ); đá KÍCH HOẠT: nước dâng thì cửa thoát mở; Hổ ngồi đầu Gấu lội qua → CP5
  //  G Cầu cuối cùng         vực 640 (Hổ không tự vượt): cầu hiện khi có người giữ nút ở một bờ; rương chung trên cao               → lửa trại
  const W2_04 = zoneLevel({ id: 'W2-04', name: 'Hang động sụp đổ', start: [60, 15], hint: 'Sàn nứt vỡ nhanh dưới sức nặng của Gấu: đi liền một mạch, nghỉ trên đá giữa. Gấu dậm (S/⬇) vào ô ĐÁNH DẤU để mở vách.' }, [
    (z) => {
      z.name('Vòm hang nứt');
      z.hint('Sàn nứt vỡ nhanh dưới sức nặng của Gấu: đi liền một mạch, nghỉ trên đá giữa. Sàn vỡ sẽ mọc lại. Gấu dậm (S/⬇) vào ô ĐÁNH DẤU để mở vách.');
      z.ground([0, 150], [390, 80], [710, 140]);
      for (const x0 of [150, 470]) for (let j = 0; j < 4; j++) z.ob({ type: 'fragile', x: x0 + 60 * j, y: 400, w: 60, h: 16, bear: .85, tiger: 3, regrow: 3 });
      const sp = z.slamPad(720, 50);
      z.wall(780, -300, 24, 700, '!' + sp);
      z.item('w2d-a-crys-b', 'crystal', 430, 300, 'bear'); z.item('w2d-a-crys-t', 'crystal', 430, 150, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Ba nhịp đá rơi');
      z.hint('Bóng đen báo đá: trú dưới mái, chạy khi đá vừa vỡ. Cụm đá dày cuối chỉ dừng khi có người đứng nút TẮT ĐÁ (một nút mỗi đầu): giữ cho bạn qua, rồi bạn giữ lại cho mình.');
      z.plat(195, 262, 50, 16, 'roof'); z.plat(435, 262, 50, 16, 'roof');
      z.ob({ type: 'rocks', lanes: [150, 220, 290], pattern: [[0, 2], [1]], size: 34, top: 18, warn: 1, rest: 1.2 });
      z.ob({ type: 'rocks', lanes: [390, 460, 530], pattern: [[1], [0, 2]], size: 34, top: 18, warn: 1, rest: 1.2, delay: 2.2 });
      const pa = z.pad(565, 30, 'any', 'TẮT ĐÁ'), pb = z.pad(800, 40, 'any', 'TẮT ĐÁ');
      z.ob({ type: 'rocks', lanes: [625, 659, 693, 727, 761], pattern: [[0, 2, 4], [1, 3]], size: 34, top: 18, warn: .8, rest: .5, stop: pa + '|' + pb });
      z.item('w2d-b-crys-b', 'crystal', 220, 375, 'bear'); z.item('w2d-b-crys-t', 'crystal', 340, 180, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cửa thoát hiểm');
      z.hint('Bia bị tách đôi: Gấu đọc ký hiệu số 1 ở tầng dưới, Hổ nhảy kép lên gờ đọc số 2–3. Gấu nhảy lên ba bục nặng theo đúng thứ tự (xuống đất giữa hai bục). Sai thì nhập lại.');
      z.plat(330, 170, 110);
      const xs = [470, 580, 690], syms = ['sq', 'tri', 'cir'];
      xs.forEach((x) => z.plat(x, 340, 44, 12, 'stone'));
      const code = z.puzzle({ id: 'w2d-code', type: 'code', input: 'bear', seq: ['cir', 'sq', 'tri'], done: 'Cửa thoát hiểm đã mở!',
        clues: [{ x: 120, w: 110, who: 'bear', nums: [1] }, { x: 340, w: 90, who: 'tiger', y: 170, nums: [2, 3] }],
        pads: xs.map((x, i) => ({ x, w: 44, y: 340, sym: syms[i] })) });
      z.gate(780, '!' + code);
      z.item('w2d-c-chest', 'chest', 712, 300, 'both');
      z.item('w2d-c-crys-b', 'crystal', 525, 300, 'bear'); z.item('w2d-c-crys-t', 'crystal', 385, 100, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Sàn nâng khẩn cấp');
      z.hint('Bệ nâng chỉ đi lên khi có người giữ nút GIỮ NÂNG, thả là hạ. Bệ 1: đáy → tầng giữa; bệ 2: tầng giữa → tầng trên. Người lên trước giữ nút cho bạn.');
      const p0 = z.pad(240, 50, 'any', 'GIỮ NÂNG'), p1 = z.pad(230, 40, 'any', 'GIỮ NÂNG', 260), p2 = z.pad(365, 40, 'any', 'GIỮ NÂNG', 260), p3 = z.pad(530, 40, 'any', 'GIỮ NÂNG', 120);
      z.ob({ type: 'mover', mode: 'hold', a: [110, 400], b: [110, 260], w: 100, speed: 100, on: p0 + '|' + p1, release: 'return' });
      z.plat(210, 260, 210);
      z.ob({ type: 'mover', mode: 'hold', a: [420, 260], b: [420, 120], w: 100, speed: 100, on: p2 + '|' + p3, release: 'return' });
      z.plat(520, 120, 140);
      z.wall(660, 120, 40, 280);                         // vách chặn đường dưới, mặt vách = tầng trên
      z.item('w2d-d-crys-b', 'crystal', 330, 320, 'bear'); z.item('w2d-d-crys-t', 'crystal', 600, 40, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Hốc thử thách đá');
      z.hint('Chông thò thụt theo nhịp, rung trước khi bật: đi khi chông vừa thụt. Biển Trụ vững: né đá rơi, ai trụ lâu hơn thắng — không bắt buộc.');
      z.ob({ type: 'spikes', x: 200, w: 180, cycle: [1.4, 2], warn: .6 });
      z.plat(250, 250, 80);
      z.item('w2d-e-crys-b', 'crystal', 520, 300, 'bear'); z.item('w2d-e-crys-t', 'crystal', 290, 170, 'tiger');
      z.mini({ id: 'w2d-surv', type: 'survival', x: 620, w: 90, time: 40, pts: 5, rest: .6, warn: .9, fall: .45,
        waves: [[0, 2], [1, 3], [0, 1], [2, 3], [1, 2], [0, 3], [0, 2, 3], [1, 2, 3], [0, 1, 3], [0, 1, 2]] });
      z.cp();
    },
    (z) => {
      z.name('Nước tràn vào hang');
      z.hint('Hổ nhảy kép lên bục cao gạt cần MỞ CỬA. Nhảy lên đá KÍCH HOẠT làm nước dâng: cửa thoát chỉ mở khi nước dâng. Hổ ngồi trên đầu Gấu, Gấu lội qua. Nút VAN XẢ trên bục cao rút nước ngay.');
      z.plat(90, 345, 50, 12, 'stone'); const trig = z.pad(95, 40, 'any', 'KÍCH HOẠT', 345);
      z.plat(300, 330, 80); z.plat(430, 220, 100);
      const lv = z.lever(440, 181, 'MỞ CỬA');
      const valve = z.pad(495, 30, 'any', 'VAN XẢ', 220);
      const fl = z.ob({ type: 'flood', x: 150, w: 570, low: 400, high: 345, rise: 25, warn: 1.5, hold: 10, drain: 60, trigger: trig, valve });
      z.ob({ type: 'tgate', x: 740, y: -300, w: 26, h: 700, open: fl + '&' + lv, time: .6 });
      z.item('w2d-f-crys-b', 'crystal', 340, 300, 'bear'); z.item('w2d-f-crys-t', 'crystal', 480, 140, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cầu cuối cùng');
      z.hint('Vực rộng: cầu chỉ hiện khi có người đứng nút GIỮ CẦU. Một người giữ cho bạn qua, bạn giữ nút bờ bên kia cho mình. Rương chung trên cao: Hổ ngồi đầu Gấu, Gấu nhảy.');
      z.ground([0, 120], [760, 200]);
      const p0 = z.pad(40, 60, 'any', 'GIỮ CẦU'), p1 = z.pad(770, 40, 'any', 'GIỮ CẦU');
      z.bridge(120, 400, 640, p0 + '|' + p1);
      z.item('w2d-g-chest', 'chest', 60, 260, 'both');
      z.item('w2d-g-crys-b', 'crystal', 440, 320, 'bear'); z.item('w2d-g-crys-t', 'crystal', 440, 300, 'tiger');
      z.goal(830);
    },
  ]);
  //  W2-05 "Kho báu dưới lòng đất" · 8 khu · 6 checkpoint · 1 cửa chuyển khu · Coin Rush (tùy chọn). Hành trình tổng hợp của World 2.
  //  A Ngã ba mỏ          lối thấp (Gấu đẩy hộp vào ĐẶT HỘP) và lối cao (Hổ chui khe, gạt cần); mỗi lối mở đường cho lối kia             → CP1
  //  B Cổng ba bia        bia 1 (Gấu, số 1 và 3), bia 2 trên gờ (Hổ, số 2), bia 3 bên kia vực (số 4); Hổ nhập ☾ ▲ ■ ● → cầu hạ cho Gấu → CP2
  //  C Cơ cấu mỏ cổ       đối trọng đưa Hổ lên tầng giữa, Hổ gạt cần KHÓA giữ bệ; bệ gọi chở Gấu lên; Hổ lên tầng trên mở cổng       → CP3
  //  D Đường pha lê       Gấu dậm bập bênh phóng Hổ lên đường trên; Hổ gạt cần mở cửa lối dưới cho Gấu; rương chung ở chỗ hội tụ      → CP4
  //  E Phòng kho báu      đường phụ pha lê; Coin Rush (tùy chọn)                                                                   → cửa chuyển khu
  //  F Bia ký ức cuối     chuỗi 5 ký hiệu ▲ ■ ☾ ● ▲ (Gấu nhớ nửa đầu, Hổ nửa sau), nhập trên bốn bục                                  → CP5
  //  G Hầm ngập           Hổ ngồi đầu Gấu qua suối; nhảy lên đá KÍCH HOẠT: nước dâng đẩy bệ nổi đưa cả hai lên lối thoát (có VAN XẢ) → CP6
  //  H Cầu kho báu        hai vực, hai cầu giữ nút đổi lượt; cổng hẹn giờ cần NÚT NẶNG + NÚT CAO; kho báu lớn trước lửa trại          → lửa trại
  const W2_05 = zoneLevel({ id: 'W2-05', name: 'Kho báu dưới lòng đất', start: [60, 20], hint: 'Ngã ba: Gấu đẩy hộp vào ĐẶT HỘP mở lối thấp; Hổ nhảy kép lên lối cao, chui khe, gạt cần. Mỗi lối mở đường cho lối kia.' }, [
    (z) => {
      z.name('Ngã ba mỏ');
      z.hint('Ngã ba: Gấu đẩy hộp vào ĐẶT HỘP mở vách lối cao; Hổ nhảy kép lên lối cao, chui khe, gạt cần mở cửa lối thấp. Hộp kẹt: đứng bệ RESET HỘP.');
      z.plat(150, 230, 500);                             // lối cao (mái lối thấp)
      z.wall(300, -300, 20, 470);                        // khe lối cao: cao 60, chỉ Hổ chui
      z.plat(40, 345, 50, 12, 'stone'); const rs = z.pad(45, 40, 'any', 'RESET HỘP', 345);
      z.box(240, 350, rs);
      const slot = z.pad(390, 90, 'box', 'ĐẶT HỘP');
      const lv = z.lever(600, 191);
      z.wall(520, 246, 20, 154, '!' + lv);               // cửa lối thấp
      z.wall(470, -300, 20, 530, '!' + slot);            // vách lối cao (cao tới trần: không nhảy qua)
      z.item('w2e-a-crys-b', 'crystal', 600, 330, 'bear'); z.item('w2e-a-crys-t', 'crystal', 220, 200, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cổng ba bia');
      z.hint('Ba bia đánh số: Gấu đọc bia 1 (số 1 và 3), Hổ đọc bia 2 trên gờ (số 2) và bia 3 bên kia vực (số 4). Hổ nhảy lên bục ký hiệu theo thứ tự 1-2-3-4: cầu hạ cho Gấu.');
      z.ground([0, 130], [330, 520]);
      z.plat(380, 170, 90);
      const xs = [500, 600, 700, 800], syms = ['cir', 'tri', 'moon', 'sq'];
      xs.forEach((x) => z.plat(x, 340, 36, 12, 'stone'));
      const code = z.puzzle({ id: 'w2e-code', type: 'code', input: 'tiger', seq: ['moon', 'tri', 'sq', 'cir'], done: 'Đúng mật mã ba bia! Cầu đá đã hạ',
        clues: [{ x: 20, w: 100, who: 'bear', nums: [1, 3] }, { x: 390, w: 70, who: 'tiger', y: 170, nums: [2] }, { x: 340, w: 90, nums: [4] }],
        pads: xs.map((x, i) => ({ x, w: 36, y: 340, sym: syms[i] })) });
      z.bridge(130, 400, 200, code, 16);
      z.item('w2e-b-crys-b', 'crystal', 70, 300, 'bear'); z.item('w2e-b-crys-t', 'crystal', 425, 100, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cơ cấu mỏ cổ');
      z.hint('Hổ đứng bệ phải, Gấu nhảy lên bệ đối trọng trái: Hổ lên tầng giữa, gạt cần KHÓA giữ bệ. Gấu đứng bệ nâng, Hổ đứng nút GỌI BỆ. Hổ nhảy lên tầng trên gạt cần mở cổng.');
      const lk = z.lever(500, 211, 'KHÓA');
      z.ob({ type: 'counter', a: { x: 120, w: 100, y: 330, d: 70 }, b: { x: 420, w: 60, y: 400, d: 150 }, min: 0, speed: 90, pulley: 60, lock: lk });
      const down = z.pad(240, 40, 'any', 'GỌI BỆ');
      z.plat(480, 250, 160);
      const up = z.pad(560, 30, 'any', 'GỌI BỆ', 250);
      z.ob({ type: 'mover', mode: 'call', a: [300, 400], b: [300, 250], w: 120, speed: 110, toA: down, toB: up });
      z.plat(500, 120, 100);
      const lv = z.lever(560, 81);
      z.wall(640, 250, 30, 150);                         // vách chặn đường dưới, mặt vách = tầng giữa
      z.gate(700, '!' + lv);
      z.item('w2e-c-crys-b', 'crystal', 560, 220, 'bear'); z.item('w2e-c-crys-t', 'crystal', 530, 50, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Đường pha lê');
      z.hint('Hổ đứng đầu PHẢI bập bênh, Gấu nhảy lên đầu trái rồi dậm: Hổ bay lên đường trên. Hổ gạt cần ở cuối đường trên: cửa lối dưới mở cho Gấu. Rương chung ở chỗ hội tụ.');
      z.ob({ type: 'seesaw', x: 250, y: 370, len: 300, amp: 26, h: 10, launch: 840, drift: 1.5 });
      z.plat(330, 40, 280);
      const lv = z.lever(570, 1);
      z.wall(640, -300, 26, 700, '!' + lv);
      z.plat(700, 330, 80);
      z.item('w2e-d-chest', 'chest', 740, 310, 'both');
      z.item('w2e-d-crys-b', 'crystal', 560, 300, 'bear'); z.item('w2e-d-crys-t', 'crystal', 470, 10, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Phòng kho báu');
      z.hint('Phòng kho báu: pha lê trên các bục. Biển Coin Rush: cả hai đứng vào để chơi 30 giây, không bắt buộc.');
      z.plat(140, 330, 70); z.plat(300, 210, 70);
      z.item('w2e-e-crys-b', 'crystal', 175, 270, 'bear'); z.item('w2e-e-crys-t', 'crystal', 335, 140, 'tiger');
      z.mini({ id: 'w2e-rush', x: 600, w: 90, time: 30, coin: 10, spawn: [300, 640], exit: { x: 20, w: 110 }, coins: rushCoins() });
      z.pass();
    },
    (z) => {
      z.name('Bia ký ức cuối');
      z.hint('Bước lên đá XEM: chuỗi 5 ký hiệu hiện vài giây. Gấu nhớ nửa đầu, Hổ nửa sau. Nhảy lên bục đúng thứ tự (xuống đất giữa hai bục; ký hiệu lặp lại thì nhảy lại bục đó).');
      const xs = [200, 310, 420, 530], syms = ['moon', 'tri', 'cir', 'sq'];
      xs.forEach((x) => z.plat(x, 340, 44, 12, 'stone'));
      const mem = z.puzzle({ id: 'w2e-mem', type: 'memory', show: { x: 70, w: 70 }, time: 5, input: 'any', seq: ['tri', 'sq', 'moon', 'cir', 'tri'], done: 'Nhớ trọn chuỗi cuối! Cửa đá đã mở',
        pads: xs.map((x, i) => ({ x, w: 44, y: 340, sym: syms[i] })) });
      z.gate(680, '!' + mem, 26);
      z.item('w2e-f-crys-b', 'crystal', 760, 300, 'bear'); z.item('w2e-f-crys-t', 'crystal', 760, 230, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Hầm ngập');
      z.hint('Suối: Hổ ngồi trên đầu Gấu. Lên bệ nổi, nhảy lên đá KÍCH HOẠT rồi về bệ: nước dâng đẩy bệ lên lối thoát. Nước rút thì bệ hạ; VAN XẢ trên lối thoát rút nước ngay.');
      z.water(100, 250);
      z.plat(380, 345, 40, 12, 'stone'); const trig = z.pad(382, 36, 'any', 'KÍCH HOẠT', 345);
      z.plat(530, 150, 110); const valve = z.pad(600, 30, 'any', 'VAN XẢ', 150);
      const fl = z.ob({ type: 'flood', x: 360, w: 280, low: 400, high: 280, rise: 22, warn: 1.5, hold: 8, drain: 60, trigger: trig, valve });
      z.ob({ type: 'mover', mode: 'hold', a: [430, 400], b: [430, 150], w: 100, speed: 60, on: fl, release: 'return', warn: .3 });
      z.wall(640, 150, 30, 250);
      z.item('w2e-g-crys-b', 'crystal', 225, 320, 'bear'); z.item('w2e-g-crys-t', 'crystal', 610, 110, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cầu kho báu');
      z.hint('Hai vực: cầu 1 hiện khi có người giữ nút bờ trái, cầu 2 khi có người giữ nút trên đảo hoặc bờ phải. Cổng hẹn giờ: Gấu đứng NÚT NẶNG, Hổ lên NÚT CAO, rồi cùng chạy qua. Kho báu lớn trước lửa trại!');
      z.ground([0, 120], [300, 120], [600, 360]);
      const p0 = z.pad(40, 60, 'any', 'GIỮ CẦU 1'), p1 = z.pad(320, 50, 'any', 'GIỮ CẦU 2'), p2 = z.pad(610, 40, 'any', 'GIỮ CẦU 2');
      z.bridge(120, 400, 180, p0, 16); z.bridge(420, 400, 180, p1 + '|' + p2, 16);
      const pa = z.pad(625, 50, 'bear', 'NÚT NẶNG');
      z.plat(680, 240, 60); const pb = z.pad(685, 50, 'any', 'NÚT CAO', 240);
      z.ob({ type: 'tgate', x: 760, y: -300, w: 26, h: 700, open: pa + '&' + pb, time: 4 });
      z.item('w2e-h-treasure', 'chest', 795, 380, 'both', 500);   // kho báu lớn: 500 điểm đội
      z.item('w2e-h-crys-b', 'crystal', 210, 320, 'bear'); z.item('w2e-h-crys-t', 'crystal', 395, 300, 'tiger');
      z.goal(830);
    },
  ]);
  const world2 = [W2_01, W2_02, W2_03, W2_04, W2_05];
  world2.forEach((l) => { l.group = 'w2'; l.world = 2; l.skills = l.skills || ['slam', 'dj', 'dash']; });
  // ---- 8 World của Adventure (roadmap 8 × 5 màn). `group`: nhóm màn trong `levels` (W1 giữ group 'adventure' để không đổi tiến trình cũ).
  // World chưa có màn nào trong `levels` là "Sắp ra mắt": hiện trên bản đồ nhưng không chơi được, không tự mở khóa.
  // theme: bảng màu cảnh (bầu trời, đồi xa, đồi gần, đất, mép cỏ/rêu, ngọn cỏ, mặt trời/đèn, vực). W1 = đúng màu cảnh từ trước tới nay.
  const WORLDS = [
    { n: 1, group: 'adventure', name: 'Khu rừng tinh nghịch', item: 'Quả rừng', puzzle: 'Công tắc · Xếp hộp', mini: 'Coin Rush',
      theme: { sky: '#e7efdf', far: '#d0dfc7', near: '#bcd1b1', ground: '#a78b6f', grass: '#779a69', blade: '#88a976', sun: '#f7df9f', pit: '#5c6d65' } },
    { n: 2, group: 'w2', name: 'Hang động bí ẩn', item: 'Pha lê', puzzle: 'Mật mã · Cân trọng lượng · Ghi nhớ', mini: 'Coin Rush · Đấu trí ghi nhớ · Trụ vững',
      theme: { sky: '#d5dce2', far: '#aab6c0', near: '#93a1ad', ground: '#8d8679', grass: '#7f919a', blade: '#97a8af', sun: '#f3d98f', pit: '#4d5763', plat: '#8f887b', cave: true } },
    { n: 3, group: 'w3', name: 'Thung lũng băng giá', item: 'Bông tuyết', puzzle: 'Ghi nhớ · Đường trượt', mini: 'Đua trượt',
      theme: { sky: '#e3eef4', far: '#bfd3df', near: '#a3bfcf', ground: '#9db5c3', grass: '#e6f1f6', blade: '#cfe2ec', sun: '#f5e3a8', pit: '#5f7482' } },
    { n: 4, group: 'w4', name: 'Đầm lầy ngập nước', item: 'Ngọc trai', puzzle: 'Van nước · Nối ống', mini: 'Nhặt đồ nổi',
      theme: { sky: '#d9e6dd', far: '#a9c3b5', near: '#8fb1a2', ground: '#7f8d70', grass: '#6fa9a4', blade: '#86b9b0', sun: '#f4dfa0', pit: '#47625c' } },
    { n: 5, group: 'w5', name: 'Sa mạc gió cát', item: 'Hóa thạch', puzzle: 'Mê cung · Gương', mini: 'Săn kho báu',
      theme: { sky: '#f3e5c6', far: '#e3c896', near: '#d6b780', ground: '#c39b69', grass: '#dcc08b', blade: '#e6cf9e', sun: '#f7d98c', pit: '#7d6447' } },
    { n: 6, group: 'w6', name: 'Vương quốc trên mây', item: 'Sao nhỏ', puzzle: 'Hướng gió · Bố trí bệ', mini: 'Thi nhảy',
      theme: { sky: '#e3edf6', far: '#c4d5e7', near: '#aac0d7', ground: '#a1b1c0', grass: '#f4f7fb', blade: '#dde7f1', sun: '#f6e2a6', pit: '#6c7d90' } },
    { n: 7, group: 'w7', name: 'Núi lửa ngủ quên', item: 'Đá lửa', puzzle: 'Hẹn giờ · Nối mạch', mini: 'Survival',
      theme: { sky: '#ecd6c6', far: '#cc9e8a', near: '#ba8778', ground: '#8e6e63', grass: '#e8965b', blade: '#efad7c', sun: '#f6d38e', pit: '#5b4440' } },
    { n: 8, group: 'w8', name: 'Khu rừng ánh trăng', item: 'Mảnh trăng', puzzle: 'Puzzle tổng hợp', mini: 'Thử thách tổng hợp',
      theme: { sky: '#4a5571', far: '#5f6e8b', near: '#71819b', ground: '#7d8a89', grass: '#95a59c', blade: '#a9b8ae', sun: '#f6e8b2', pit: '#333b4e', night: true } },
  ];
  // ---- Gameplay Lab v2 (nội bộ, group 'vlab', chỉ hiện với ?lab): thử riêng từng hệ thống mới (vật phẩm, puzzle, mini game) trước khi đưa vào W2-01.
  // Không nằm trong chuỗi Tutorial/Adventure, không lưu tiến trình.
  const vlab = [
    { id: 'V01', name: 'Lab vật phẩm', hint: 'Quả rừng, xu: ai chạm trước người đó nhận. Mật ong 🐻 chỉ Gấu, pha lê 🐯 chỉ Hổ (bục cao). Rương GẤU + HỔ: cùng đứng sát mới mở, điểm vào quỹ đội. Mảnh ghép ? hiện cầu tới xu bí mật.',
      plat: [{ x: 470, y: 250, w: 120, h: 16 }],
      items: [
        { id: 'berry1', kind: 'berry', x: 230, y: 380 }, { id: 'coin1', kind: 'coin', x: 300, y: 380 },
        { id: 'honey1', kind: 'honey', x: 410, y: 380, who: 'bear' }, { id: 'crys1', kind: 'crystal', x: 530, y: 222, who: 'tiger' },
        { id: 'chest1', kind: 'chest', x: 690, y: 380, who: 'both' }, { id: 'piece1', kind: 'piece', x: 560, y: 120 },
        { id: 'coin2', kind: 'coin', x: 760, y: 150 },
      ],
      bridges: [{ x: 600, y: 180, w: 200, h: 14, show: 'g5' }], cp: 790 },
    { id: 'V02', name: 'Lab mật mã', hint: 'Gấu đứng trên bệ đá để bảng mã sáng lên. Hổ bước lên nút ký hiệu đúng thứ tự trên bảng. Sai thì nhập lại từ đầu.',
      puzzles: [{ id: 'code1', type: 'code', clue: { x: 290, w: 120, who: 'bear' }, input: 'tiger', seq: ['tri', 'cir', 'sq'], done: 'Mật mã đúng! Cửa đá đã mở',
        pads: [{ x: 470, w: 60, sym: 'sq' }, { x: 580, w: 60, sym: 'tri' }, { x: 690, w: 60, sym: 'cir' }] }],
      walls: [{ x: 790, y: 0, w: 26, h: 400, on: '!z0' }], cp: 880 },
    { id: 'V03', name: 'Lab cân đá', hint: 'Cân chỉ mở khi HAI bên cùng nặng 3: Gấu = 3, Hổ = 1, hộp = 2. Gấu đẩy hộp sang bệ phải rồi quay về bệ trái.',
      box: { x: 410, y: 350, w: 50, h: 50 },
      puzzles: [{ id: 'scale1', type: 'scale', a: { x: 230, w: 140 }, b: { x: 500, w: 150 }, need: 3, done: 'Cân bằng! Cửa đá đã mở' }],
      walls: [{ x: 760, y: 0, w: 26, h: 400, on: '!z0' }], cp: 880 },
    { id: 'V04', name: 'Lab ghi nhớ', hint: 'Bước lên đá XEM để hiện chuỗi 4 ký hiệu trong vài giây. Nhớ rồi bước lên các nút đúng thứ tự (nhảy qua nút không cần). Xem lại bao nhiêu lần cũng được.',
      puzzles: [{ id: 'mem1', type: 'memory', show: { x: 250, w: 80 }, time: 4, input: 'any', seq: ['moon', 'sun', 'flower', 'gem'], done: 'Nhớ giỏi quá! Cửa đá đã mở',
        pads: [{ x: 400, w: 60, sym: 'sun' }, { x: 500, w: 60, sym: 'gem' }, { x: 600, w: 60, sym: 'moon' }, { x: 700, w: 60, sym: 'flower' }] }],
      walls: [{ x: 790, y: 0, w: 26, h: 400, on: '!z0' }], cp: 880 },
  ];
  vlab.forEach((l) => { l.group = 'vlab'; l.skills = ['slam', 'dj', 'dash']; });
  // Lab mini game (nhóm riêng để tạo phòng Online thẳng vào Coin Rush khi thử; cũng chỉ hiện với ?lab).
  const mlab = [
    { id: 'V05', name: 'Lab Coin Rush', hint: 'Mini game không bắt buộc: cả hai đứng ở biển COIN RUSH để vào đấu trường 30 giây. Xu 🐻 trên đất cho Gấu, xu 🐯 trên bục cho Hổ, xu vàng ở giữa ai nhanh người đó lấy. Muốn thoát: cả hai đứng ô THOÁT.',
      mini: { id: 'rush1', x: 470, w: 200, arena: RUSH_X, time: 30, coin: 10, spawn: [300, 640], exit: { x: 20, w: 110 }, coins: rushCoins() },
      plat: rushPlat(), cp: [250, 880] },
  ];
  mlab.forEach((l) => { l.group = 'mlab'; l.skills = ['slam', 'dj', 'dash']; });
  const levels = tutorial.concat(adventure, world2, lab, tlab, vlab, mlab);
  levels.worlds = WORLDS;   // thuộc tính của mảng (không phải một màn): engine/server chỉ duyệt phần tử nên không bị ảnh hưởng
  if (typeof module !== 'undefined' && module.exports) module.exports = levels;
  else root.TWO_PAWS_LEVELS = levels;
})(typeof self !== 'undefined' ? self : this);
