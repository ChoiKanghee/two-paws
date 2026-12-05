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
// Biểu thức tín hiệu (on/show): 'p0' nút giữ 0 · 'l0' cần gạt 0 · 's0' công tắc dậm 0 · 'c0' sàn nứt 0 · '!x' phủ định · 'a|b' hoặc · 'a&b' và.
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
  const levels = tutorial.concat(adventure);
  if (typeof module !== 'undefined' && module.exports) module.exports = levels;
  else root.TWO_PAWS_LEVELS = levels;
})(typeof self !== 'undefined' ? self : this);
