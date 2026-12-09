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
//   start: [xGấu, xHổ] chỗ xuất phát (mặc định 130, 50) · pads/levers có thể có `label` (chữ hiển thị)
// Biểu thức tín hiệu (on/show): 'p0' nút giữ 0 · 'l0' cần gạt 0 · 's0' công tắc dậm 0 · 'c0' sàn nứt 0 · 'o0' tín hiệu ra của obstacle 0 · '!x' phủ định · 'a|b' hoặc · 'a&b' và.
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
  const levels = tutorial.concat(adventure, lab, tlab);
  if (typeof module !== 'undefined' && module.exports) module.exports = levels;
  else root.TWO_PAWS_LEVELS = levels;
})(typeof self !== 'undefined' ? self : this);
