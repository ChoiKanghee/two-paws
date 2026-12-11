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
  // ---- Adventure · World 2 "Hang động bí ẩn" (group 'w2'): W2-01 là vertical slice của Gameplay v2 (docs/GAMEPLAY-V2.md). ----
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
  //  W2-01 "Bí mật dưới lòng đất" (vertical slice: vật phẩm + 3 puzzle + mini game tùy chọn). Nền liền một dải y = 400; vực không có.
  //  A  x 0–960      Dốc vào hang. Gấu đẩy hộp sát gờ đá rồi đứng lên hộp để trèo gờ; Hổ nhảy lên bục gạt cần mở cổng → CP1 (895)
  //  B  x 850–1810   Mật mã hai khu: Gấu đọc bảng mã ở phòng trái; Hổ chui khe thấp sang phòng phải bước nút ký hiệu. Đúng mã: vách mở (giữ luôn).
  //                  Đường phụ: Hổ nhặt mảnh ghép trên cao → hiện bậc đá cho Gấu lên gờ có rương chung (cả hai cùng mở) → CP2 (1745)
  //  C  x 1700–2660  Đá rơi (trú dưới mái đá) → cân: Gấu 3 một bên, Hổ 1 + đá 2 bên kia → mở khóa thang đối trọng: Gấu đứng bệ trái, Hổ trong giếng
  //                  được nâng lên gạt cần → giếng mở cho Gấu. Coin Rush tùy chọn ở khu an toàn trước cờ → CP3 (2620)
  //  D  x 2550–3510  Ghi nhớ 4 ký hiệu mở cửa đá → Hổ nhảy kép lên tầng trên gạt cần hiện bậc đá cho Gấu → Gấu dậm vỡ sàn nứt,
  //                  cả hai xuống hầm, đi dưới vách treo về lửa trại (3430; từ tầng trên không tới được)
  const W2_ARENA = 3700;   // đấu trường Coin Rush của W2-01: sau đích, ngoài mọi khung nhìn của đường chính
  const world2 = [
    { id: 'W2-01', name: 'Bí mật dưới lòng đất', skills: ['slam', 'dj', 'dash'],
      hint: 'Gấu đẩy hộp sát gờ đá rồi đứng lên hộp để trèo lên. Hổ nhảy lên bục cao gạt cần mở cổng.',
      hints: [
        'Gấu đẩy hộp sát gờ đá rồi đứng lên hộp để trèo lên. Hổ nhảy lên bục cao gạt cần mở cổng.',
        'Gấu đứng đá ĐỌC MÃ để bảng sáng. Hổ chui khe thấp sang phòng bên, bước lên nút ký hiệu đúng thứ tự trên bảng. Sai thì nhập lại.',
        'Trú dưới mái đá khi bóng đá hiện. Cân: Gấu một bên, Hổ đứng cạnh tảng đá bên kia. Rồi Gấu đứng bệ trái, Hổ chui vào giếng để được nâng lên gạt cần. Coin Rush ở biển trước cờ: không bắt buộc.',
        'Bước lên đá XEM để nhớ 4 ký hiệu, rồi bước lên nút đúng thứ tự. Hổ nhảy kép lên tầng trên gạt cần hiện bậc đá; Gấu lên dậm (S/⬇) vỡ sàn nứt.',
      ],
      start: [100, 40], cp: [895, 1745, 2620], spawns: [[865, 900], [1715, 1750], [2575, 2600]], cams: [0, 850, 1700, 2550], goal: 3430,
      floors: [{ x: 0, w: 3510 }],
      terrain: [{ pts: [[0, 250], [240, 250], [500, 400]] }],                                             // A: dốc vào hang
      box: { x: 560, y: 350, w: 50, h: 50 },
      walls: [
        { x: 650, y: 280, w: 140, h: 120 },                                                              // A: gờ đá (Gấu cần hộp làm bậc)
        GATE(830, '!l0'),                                                                                // A: cổng, cần gạt trên bục
        { x: 1230, y: -300, w: 30, h: 640, on: '!z0' },                                                  // B: vách hai phòng, khe thấp 60 (chỉ Hổ chui), mở khi đúng mã
        { x: 2345, y: -300, w: 16, h: 640, on: '!l1' }, { x: 2413, y: -300, w: 24, h: 700, on: '!l1' },  // C: vách giếng thang đối trọng
        { x: 3060, y: -300, w: 26, h: 700, on: '!z2' },                                                  // D: cửa đá ghi nhớ
        { x: 3200, y: 276, w: 20, h: 124 },                                                              // D: vách trái hầm, dưới tầng trên
        { x: 3420, y: -300, w: 20, h: 576 },                                                             // D: vách treo cuối tầng trên (lối hầm đi dưới, cao 124)
      ],
      plat: [
        { x: 700, y: 170, w: 70, h: 16 },                                                                // A: bục cần gạt
        { x: 1560, y: 250, w: 110, h: 16 },                                                              // B: gờ rương (đường phụ)
        { x: 1870, y: 262, w: 60, h: 16, kind: 'roof' },                                                 // C: mái trú đá
        { x: 3200, y: 260, w: 100, h: 16 },                                                              // D: tầng trên (bên phải là sàn nứt)
      ],
      cracks: [{ x: 3300, y: 260, w: 120, h: 16 }],
      levers: [{ x: 719, y: 131, w: 32, h: 39 }, { x: 2371, y: 34, w: 32, h: 39 }, { x: 3250, y: 221, w: 32, h: 39 }],
      bridges: [{ x: 1480, y: 330, w: 70, h: 14, show: 'g4' }, { x: 3110, y: 330, w: 70, h: 14, show: 'l2' }],
      items: [
        { id: 'a-crys-t', kind: 'crystal', x: 360, y: 130, who: 'tiger' }, { id: 'a-crys-b', kind: 'crystal', x: 740, y: 255, who: 'bear' },   // 0, 1
        { id: 'b-crys-b', kind: 'crystal', x: 1120, y: 375, who: 'bear' }, { id: 'b-crys-t', kind: 'crystal', x: 1640, y: 200, who: 'tiger' }, // 2, 3
        { id: 'b-piece', kind: 'piece', x: 1290, y: 160 },                                                                                    // 4 → cầu g4
        { id: 'b-chest', kind: 'chest', x: 1625, y: 228, who: 'both' },                                                                       // 5
        { id: 'c-crys-b', kind: 'crystal', x: 2280, y: 300, who: 'bear' }, { id: 'c-crys-t', kind: 'crystal', x: 2387, y: 165, who: 'tiger' }, // 6, 7
        { id: 'd-crys-t', kind: 'crystal', x: 3250, y: 150, who: 'tiger' }, { id: 'd-crys-b', kind: 'crystal', x: 3300, y: 375, who: 'bear' }, // 8, 9
      ],
      puzzles: [
        { id: 'w2a-code', type: 'code', clue: { x: 1010, w: 120, who: 'bear' }, input: 'tiger', seq: ['cir', 'sq', 'tri'], done: 'Mật mã đúng! Vách đá đã mở',
          pads: [{ x: 1300, w: 60, sym: 'tri' }, { x: 1390, w: 60, sym: 'sq' }, { x: 1480, w: 60, sym: 'cir' }] },
        { id: 'w2a-scale', type: 'scale', a: { x: 2010, w: 90 }, b: { x: 2120, w: 90, base: 2 }, need: 3, done: 'Cân bằng! Thang đối trọng đã mở khóa' },
        { id: 'w2a-mem', type: 'memory', show: { x: 2680, w: 70 }, time: 4, input: 'any', seq: ['gem', 'moon', 'sun', 'flower'], done: 'Nhớ giỏi quá! Cửa đá đã mở',
          pads: [{ x: 2780, w: 50, sym: 'sun' }, { x: 2850, w: 50, sym: 'flower' }, { x: 2920, w: 50, sym: 'gem' }, { x: 2990, w: 50, sym: 'moon' }] },
      ],
      mini: { id: 'w2a-rush', x: 2468, w: 86, arena: W2_ARENA, time: 30, coin: 10, spawn: [300, 640], exit: { x: 20, w: 110 }, coins: rushCoins() },
      obstacles: [
        { type: 'rocks', lanes: [1830, 1900, 1970], pattern: [[0, 2], [1]], size: 34, top: 18, warn: 1, rest: 1.2 },                       // o0: lane 1 rơi lên mái
        // o1: cần gạt giếng ở y 34–73: nhảy kép từ đáy giếng chỉ chạm tới y ≈ 96, phải được bệ nâng (đỉnh bệ y 110) mới với tới
        { type: 'counter', a: { x: 2230, w: 100, y: 330, d: 70 }, b: { x: 2361, w: 52, y: 400, d: 290 }, min: 0, speed: 90, pulley: 60, lock: '!z1' }, // o1
      ] },
  ];
  world2.forEach((l) => { l.plat = (l.plat || []).concat(rushPlat(W2_ARENA)); });   // bục đấu trường Coin Rush
  world2.forEach((l) => { l.group = 'w2'; l.world = 2; l.skills = l.skills || ['slam', 'dj', 'dash']; });
  // ---- 8 World của Adventure (roadmap 8 × 5 màn). `group`: nhóm màn trong `levels` (W1 giữ group 'adventure' để không đổi tiến trình cũ).
  // World chưa có màn nào trong `levels` là "Sắp ra mắt": hiện trên bản đồ nhưng không chơi được, không tự mở khóa.
  // theme: bảng màu cảnh (bầu trời, đồi xa, đồi gần, đất, mép cỏ/rêu, ngọn cỏ, mặt trời/đèn, vực). W1 = đúng màu cảnh từ trước tới nay.
  const WORLDS = [
    { n: 1, group: 'adventure', name: 'Khu rừng tinh nghịch', item: 'Quả rừng', puzzle: 'Công tắc · Xếp hộp', mini: 'Coin Rush',
      theme: { sky: '#e7efdf', far: '#d0dfc7', near: '#bcd1b1', ground: '#a78b6f', grass: '#779a69', blade: '#88a976', sun: '#f7df9f', pit: '#5c6d65' } },
    { n: 2, group: 'w2', name: 'Hang động bí ẩn', item: 'Pha lê', puzzle: 'Mật mã · Cân trọng lượng', mini: 'Coin Rush',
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
