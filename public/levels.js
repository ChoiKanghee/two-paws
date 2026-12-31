'use strict';
// Dữ liệu các màn — MỘT nguồn cho cả server (game-core.js) và client (script này được nạp trước engine.js).
// Tutorial V2 (T01–T08): mỗi màn dạy một bài. Adventure: World 1.
// Trường của một màn (mọi trường đều tùy chọn trừ name/hint/cp):
//   id, group ('tutorial' | 'adventure'), name, hint, skills ['slam' | 'dj' | 'dash'] (kỹ năng được mở ở màn này)
//   cp: x checkpoint (số hoặc mảng số, bắt buộc mở hết mới qua màn) · spawns: [[xGấu, xHổ], …] chỗ hồi sinh của từng checkpoint
//   cams: mép trái khung nhìn sau khi mở 0, 1, 2… checkpoint (có = màn dài, camera chia đoạn) · goal: x vùng lửa trại (mặc định 830)
//   floors: các đoạn nền [{x,w}] (khoảng trống = vực) · plat: bục · walls: tường/cửa {x,y,w,h,on} · water, spikes: vùng (một hoặc mảng)
//   levers: cần gạt (chỉ Hổ) · pads: nút giữ {x,w,who,y?} · bridges: cầu giữ nút {x,y,w,show} · cracks: sàn nứt {x,y,w,h}
//   slamPads: công tắc dậm {x,w,y?} · launch: Slam làm Hổ nảy lên · box · lever/plate/gate/pit/tunnel: cơ cấu cũ, chỉ Tutorial dùng
//   terrain: [{ pts: [[x, y], …], steep?, up?, down?, grip?, pull?, vmax?, box?, boxPull?, kind? }] — mặt đất gấp khúc / dốc, xem docs/TERRAIN.md · boxReset: biểu thức đưa hộp về chỗ cũ · pads có `who: 'box'`
//   obstacles: [{ type: 'mover' | 'counter' | 'seesaw' | 'fragile' | 'spikes' | 'rocks' | 'tgate' | 'wind' | 'flood', ... }] — Obstacle System, xem docs/OBSTACLES.md
//   mini: Coin Rush { id, x, w, arena, time, coin, spawn, exit, coins } — xem phần Mini Game trong engine.js
//   items: vật phẩm [{id, kind, x, y, who?, score?}] · puzzles: [{ id, type: 'code' | 'memory' | 'scale', ... }] — Gameplay v2, xem phần Puzzle System trong engine.js · bonus: {cp?, win?}
//   start: [xGấu, xHổ] chỗ xuất phát (mặc định 130, 50) · pads/levers có thể có `label` (chữ hiển thị)
// Biểu thức tín hiệu (on/show): 'p0' nút giữ 0 · 'l0' cần gạt 0 · 's0' công tắc dậm 0 · 'c0' sàn nứt 0 · 'o0' tín hiệu ra của obstacle 0 · 'g0' vật phẩm 0 đã nhặt · 'z0' puzzle 0 đã giải · '!x' phủ định · 'a|b' hoặc · 'a&b' và.
(function (root) {
  // Tutorial V2 (docs/TUTORIAL-V2.md): mỗi màn một bài, hướng dẫn từng bước nằm ở public/tutorial.js. Tầm nhảy: Hổ cao 138 (từ đầu Gấu 226), nhảy kép 252; xa 247 (kèm coyote 274), nhảy + Dash 348.
  const tutorial = [
    { id: 'T01', name: 'Những bước chân đầu tiên', hint: 'Đi sang phải, nhảy qua bậc đá, rồi cả hai cùng về lửa trại.', skills: [],
      walls: [{ x: 410, y: 365, w: 68, h: 35 }], cp: 658 },
    { id: 'T02', name: 'Cõng nhau qua sông', hint: 'Gấu đi được dưới nước. Hổ phải ngồi trên đầu Gấu để qua sông.', skills: [],
      water: { x: 300, w: 330 }, cp: 690 },
    // Chốt gỗ chặn hộp tới khi Hổ nhảy qua gạt cần (cả hai cùng có việc). Gờ đá ở x = 60: hộp không bao giờ sát mép trái, Gấu luôn vòng ra sau để đẩy lại được.
    { id: 'T03', name: 'Gấu khỏe quá', hint: 'Hổ nhảy qua hộp gạt cần mở chốt. Gấu đẩy hộp lên nút vàng để mở cổng.', skills: [], start: [170, 105],
      box: { x: 300, y: 350, w: 50, h: 50 }, plate: { x: 510, w: 66, kind: 'box' }, gate: 690, cp: 740,
      walls: [{ x: 60, y: 370, w: 20, h: 30 }, { x: 356, y: 362, w: 14, h: 38, on: '!l0' }], levers: [{ x: 620, y: 361, w: 32, h: 39 }] },
    { id: 'T04', name: 'Hổ đi trước nhé', hint: 'Hổ chui qua khe hẹp và chạm cần gạt để mở đường cho Gấu.', skills: [],
      tunnel: { x: 345, y: 80, w: 140, h: 260 }, lever: { x: 535, y: 361, w: 32, h: 39 }, cp: 650 },
    { id: 'T05', name: 'Cú dậm của Kuma', hint: 'Gấu nhảy lên bục, rồi nhảy và nhấn S (nút ⬇) để dậm xuống công tắc. Cổng sẽ mở cho cả hai.', skills: ['slam'],
      plat: [{ x: 360, y: 335, w: 150, h: 16 }], slamPads: [{ x: 400, w: 70, y: 335 }], walls: [{ x: 700, y: 0, w: 24, h: 400, on: '!s0' }], cp: 640 },
    // Khe thấp giữ Gấu ở ngoài chỗ tập: đứng lên đầu Gấu là với tới bục 195 mà không cần nhảy kép.
    { id: 'T06', name: 'Tora bay lên nào', hint: 'Hổ chui qua khe, nhảy rồi nhấn nhảy lần nữa khi đang bay để lên bục cao và gạt cần.', skills: ['dj'],
      walls: [{ x: 230, y: -300, w: 100, h: 640, on: '!l0' }], plat: [{ x: 480, y: 205, w: 150, h: 16 }], levers: [{ x: 585, y: 166, w: 32, h: 39 }], cp: 720 },
    // Vách treo (đáy 176) chặn cú bật từ đầu Gấu mà không chạm cú nhảy từ mặt đất; khe 320 rộng hơn nhảy + coyote (274 + thân 40) nên phải Dash.
    { id: 'T07', name: 'Nhanh như chớp', hint: 'Khe quá rộng để nhảy. Hổ nhảy rồi nhấn Dash (S hoặc ⬇) khi đang bay, sang bên kia gạt cần để bắc cầu cho Gấu.', skills: ['dash'],
      floors: [{ x: 0, w: 350 }, { x: 670, w: 290 }], walls: [{ x: 200, y: -300, w: 340, h: 476 }], bridges: [{ x: 350, y: 400, w: 320, h: 14, show: 'l0' }], levers: [{ x: 725, y: 361, w: 32, h: 39 }], cp: 780 },
    { id: 'T08', name: 'Không bỏ ai lại phía sau', hint: 'Hổ bật từ đầu Gấu lên cần gạt để bắc cầu. Cùng nhảy qua gai rồi đứng chung lên nút đôi.', skills: [],
      plat: [{ x: 180, y: 214, w: 120, h: 19 }], lever: { x: 245, y: 175, w: 32, h: 39 }, pit: { x: 350, w: 250 }, spikes: { x: 704, w: 26 }, plate: { x: 760, w: 118, kind: 'both' }, cp: 615 },
  ].map((l) => ({ ...l, group: 'tutorial' }));
  // ---- Adventure · World 1. Số đo từ engine (node tools/measure.js): Gấu nhảy cao 82, xa 145; Hổ nhảy cao 137, xa 244; nhảy kép cao 252, xa 470; nhảy kép + Dash xa 619; Dash trên đất ≈ 103.
  const adventure = [
    { id: 'W1-01', group: 'adventure', name: 'Hành trình xuyên rừng', skills: ['slam', 'dj', 'dash'] },   // 14 khu, dựng bằng w1Rooms bên dưới
  ];
  // ---- W1-02 … W1-05: các khu đầu: mỗi đoạn rộng một khung nhìn 960, đoạn k bắt đầu ở 850·k (cams), checkpoint k ở 850·(k+1) + 45,
  // sau khu cuối ở đây là 10 khu nối thêm (w1More). Cổng/tường chặn đường đều cao từ y = −300 (không bay qua được kể cả đứng trên đầu Gấu + nhảy kép).
  // Vực/nước mà Hổ không được tự qua rộng ≥ 680 (> nhảy kép + Dash ≈ 619) hoặc nằm dưới trần thấp.
  const seg = (n) => Array.from({ length: n + 1 }, (_, k) => 850 * k);
  const cps = (n) => Array.from({ length: n }, (_, k) => 850 * (k + 1) + 45);
  const spw = (n) => Array.from({ length: n }, (_, k) => [850 * (k + 1) + 15, 850 * (k + 1) + 50]);
  const GATE = (x, on, w = 24) => ({ x, y: -300, w, h: 700, on });
  // ---- Replayability (World 1–3): biến thể puzzle ĐÃ KIỂM CHỨNG, chọn theo seed của lượt (engine: Randomized Puzzle Engine). ----
  // Mã thứ tự: mọi hoán vị ký hiệu của các bục, BỎ thứ tự trái→phải và phải→trái (đi một mạch qua dãy bục là tự giải → không phải puzzle).
  const perms = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])));
  const orderSeqs = (pads) => {
    const lr = [...pads].sort((a, b) => a.x - b.x).map((q) => q.sym), k = (q) => q.join(','), ban = [k(lr), k([...lr].reverse())];
    return perms(lr).filter((q) => !ban.includes(k(q)));
  };
  // Gắn danh sách đáp án vào puzzle: đáp án 0 là `seq` gốc, các đáp án sau là `vary` (engine ghép, không sửa object này).
  const varySeq = (q, seqs) => ({ ...q, seq: seqs[0], vary: seqs.slice(1).map((seq) => ({ seq })) });
  const STONES = (xs, w, y = 340) => xs.map((x) => ({ x, y, w, h: 12, kind: 'stump' }));   // gốc cây làm bục nhập ký hiệu (World 1)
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
        'Bệ chở người qua vực khi bạn giữ nút bên kia. Đừng rời nút khi bạn đang trên bệ!',
        'Trần thấp, không nhảy qua chông. Giữ nút HẠ CHÔNG cho nhau qua. Gốc cây "?": tìm gốc mở cổng.',
        'Hổ lên bục gạt cần mở cổng. Gấu đẩy hộp vào ĐẶT HỘP rồi đứng lên GẤU NẶNG: cửa mở, rời nút vẫn còn 4 giây.',
      ],
      cp: cps(3), spawns: spw(3), cams: seg(3), goal: 3370,
      floors: [{ x: 0, w: 1010 }, { x: 1690, w: 1820 }],
      walls: [
        { x: 330, y: -300, w: 160, h: 640, on: '!l0' },           // A: khe hẹp (đáy 340: Hổ cao 48 chui lọt, Gấu cao 88 thì không)
        { x: 1880, y: -300, w: 400, h: 612 },                     // C: trần thấp 312 trên dải chông (Gấu vừa lọt, không ai nhảy cao được)
        CURB(2790), GATE(3000, '!l1'), CURB(3170),                // D: gờ chặn hộp, cổng cần gạt, gờ dừng hộp đúng chỗ ĐẶT HỘP
        GATE(2535, '!z0'),                                        // C: cổng của công tắc bí ẩn (Replayability)
      ],
      levers: [{ x: 600, y: 361, w: 32, h: 39 }, { x: 2715, y: 211, w: 32, h: 39 }],
      plat: [{ x: 2680, y: 250, w: 100, h: 16 }, ...STONES([2300, 2390, 2480], 40)],
      spikes: { x: 720, w: 50 },
      // C: Công tắc bí ẩn — một trong ba gốc cây mở cổng; gốc nào là ngẫu nhiên theo lượt (3 biến thể, mỗi lượt mới khác lượt trước).
      // Gốc cao 60: phải NHẢY lên mới nhập (đi dưới đất không tính). Sai: báo nhẹ, thử gốc khác, không phạt.
      puzzles: [varySeq({ id: 'w1b-myst', type: 'code', input: 'any', hide: true, reward: 50, done: 'Đúng gốc cây rồi! Cổng đã mở', wrong: 'Không phải gốc này, thử gốc khác!',
        pads: [{ x: 2300, w: 40, y: 340, sym: 'sun' }, { x: 2390, w: 40, y: 340, sym: 'flower' }, { x: 2480, w: 40, y: 340, sym: 'moon' }] }, [['sun'], ['flower'], ['moon']])],
      box: { x: 2900, y: 350, w: 50, h: 50 },
      pads: [
        { x: 940, w: 50, who: 'tiger', label: 'HỔ GIỮ' }, { x: 1700, w: 40, who: 'bear', label: 'GẤU GIỮ' },
        { x: 1805, w: 50, who: 'any', label: 'HẠ CHÔNG' }, { x: 2300, w: 50, who: 'any', label: 'HẠ CHÔNG' },
        { x: 3060, w: 110, who: 'box', label: 'ĐẶT HỘP' }, { x: 3210, w: 60, who: 'bear', label: 'GẤU NẶNG' },
        { x: 3330, w: 50, who: 'any', label: 'MỞ LẠI' },   // sau cửa: người qua trước mở lại cho bạn
      ],
      obstacles: [
        { type: 'mover', mode: 'hold', a: [1010, 400], b: [1570, 400], w: 120, speed: 130, on: 'p0|p1', release: 'return', warn: .3 },
        { type: 'spikes', x: 1900, w: 360, down: 'p2|p3', warn: .6 },
        { type: 'tgate', x: 3290, y: -300, w: 26, h: 700, open: 'p4&p5|p6', time: 4 },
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
        'Bập bênh: Gấu dậm (S/⬇) đầu trái phóng Hổ lên bục cần gạt. Rồi nhập mã trên gốc cây theo bảng.',
        'Hổ ngồi trên đầu Gấu. KÍCH HOẠT làm nước dâng và mở cửa thoát; VAN XẢ trên bục cao rút nước.',
        'Bệ tự chạy qua vực và đỗ ở hai đầu. Canh lúc bệ đỗ để bước lên; lỡ chuyến thì đợi chuyến sau.',
      ],
      cp: cps(3), spawns: spw(3), cams: seg(3), goal: 3370,
      floors: [{ x: 0, w: 360 }, { x: 720, w: 1930 }, { x: 3330, w: 180 }],
      walls: [
        GATE(800, '!l0'),                                                          // A: cổng, mở bằng cần gạt trên bục
        { x: 1360, y: -300, w: 16, h: 616, on: '!l1' }, { x: 1420, y: -300, w: 30, h: 700, on: '!l1' },   // B: vách giếng (như L10)
        GATE(1690, '!z0'),                                                         // B: cổng mã thứ tự (Replayability)
      ],
      levers: [{ x: 748, y: 191, w: 32, h: 39 }, { x: 1380, y: 1, w: 32, h: 39 }],
      plat: [{ x: 735, y: 230, w: 60, h: 16 }, { x: 1376, y: 40, w: 44, h: 12 }, { x: 2030, y: 330, w: 100, h: 16 }, { x: 2170, y: 240, w: 100, h: 16 }, ...STONES([1460, 1545, 1630], 40)],
      // B: Công tắc theo thứ tự biểu tượng — bảng gỗ (ai đứng cũng đọc được) chỉ thứ tự; Hổ nhảy lên ba gốc cây đúng thứ tự (khe giữa hai gốc 45 > thân Hổ 40: xuống đất được).
      // 4 biến thể = mọi thứ tự trừ trái→phải / phải→trái; sai thì xóa và nhập lại, không phạt.
      puzzles: [varySeq({ id: 'w1c-code', type: 'code', input: 'tiger', reward: 50, done: 'Đúng thứ tự! Cổng gỗ đã mở', clue: { x: 1455, w: 225, who: 'any' }, board: { x: 1565, y: 240 },
        pads: [{ x: 1460, w: 40, y: 340, sym: 'tri' }, { x: 1545, w: 40, y: 340, sym: 'cir' }, { x: 1630, w: 40, y: 340, sym: 'sq' }] },
        orderSeqs([{ x: 1460, sym: 'tri' }, { x: 1545, sym: 'cir' }, { x: 1630, sym: 'sq' }]))],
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
        'Thang nâng khi có người giữ nút, nhả là hạ. Người lên trước giữ nút trên đỉnh cho bạn.',
        'Mỗi cầu chỉ hiện khi có người đứng trên nút của nó: người này giữ nút, người kia qua, rồi đổi lại.',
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
        { x: 3340, w: 50, who: 'any', label: 'MỞ LẠI' },   // sau cửa: người qua trước mở lại cho bạn
      ],
      obstacles: [
        { type: 'mover', mode: 'hold', a: [1150, 400], b: [1150, 100], w: 110, speed: 110, on: 'p0|p1', release: 'return', warn: .3 },
        { type: 'tgate', x: 3300, y: -300, w: 26, h: 700, open: 'p6&p7|p8', time: 5 },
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
        'Gấu đọc bảng mã, Hổ nhập trên gốc cây. Rồi Gấu đứng GẤU GIỮ, Hổ đứng HỔ GIỮ trên bục: cửa mở 6 giây.',
      ],
      cp: cps(4), spawns: spw(4), cams: seg(4), goal: 4220,
      floors: [{ x: 0, w: 1010 }, { x: 1690, w: 1315 }, { x: 3165, w: 1195 }],
      water: { x: 250, w: 520 },
      spikes: [{ x: 1900, w: 50 }, { x: 2080, w: 50 }],
      walls: [GATE(2450, '!s0'), { x: 2975, y: -300, w: 220, h: 612 }, GATE(3706, '!z0', 12)],   // C: cổng mở bằng công tắc dậm · D: trần thấp trên khe · E: cổng mã (Replayability)
      plat: [{ x: 2250, y: 335, w: 130, h: 16 }, { x: 3225, y: 200, w: 100, h: 16 }, { x: 3800, y: 220, w: 90, h: 16 }, ...STONES([3505, 3585, 3665], 36)],
      // E: Quan sát gợi ý và phối hợp — chỉ Gấu đọc được bảng (đứng ngay chỗ hồi sinh), chỉ Hổ nhập trên ba gốc cây. 4 biến thể thứ tự.
      puzzles: [varySeq({ id: 'w1e-code', type: 'code', input: 'tiger', reward: 50, done: 'Gấu đọc, Hổ nhập: đúng rồi! Cổng đã mở', clue: { x: 3415, w: 130, who: 'bear' }, board: { x: 3603, y: 240 },
        pads: [{ x: 3505, w: 36, y: 340, sym: 'sun' }, { x: 3585, w: 36, y: 340, sym: 'moon' }, { x: 3665, w: 36, y: 340, sym: 'flower' }] },
        orderSeqs([{ x: 3505, sym: 'sun' }, { x: 3585, sym: 'moon' }, { x: 3665, sym: 'flower' }]))],
      slamPads: [{ x: 2280, w: 70, y: 335 }],
      levers: [{ x: 3255, y: 161, w: 32, h: 39 }],
      bridges: [{ x: 1010, y: 400, w: 680, h: 14, show: 'p0|p1' }, { x: 3005, y: 400, w: 160, h: 14, show: 'l0' }],
      pads: [
        { x: 960, w: 40, who: 'any' }, { x: 1695, w: 40, who: 'any' },
        { x: 3720, w: 60, who: 'bear', label: 'GẤU GIỮ' }, { x: 3820, w: 50, y: 220, who: 'tiger', label: 'HỔ GIỮ' },
        { x: 4000, w: 50, who: 'any', label: 'MỞ LẠI' },   // sau cửa: người qua trước mở lại cho bạn
      ],
      obstacles: [{ type: 'tgate', x: 3950, y: -300, w: 26, h: 700, open: 'p2&p3|p4', time: 6 }] },
  );
  // ---- World 1 mở rộng (mockup V6 đã duyệt): W1-01 làm lại 14 khu; W1-02…W1-05 giữ các khu cũ và nối thêm 10 khu. ----
  // Mỗi khu mới rộng 890, trạm ở x + 35 của khu kế: khu chẵn là checkpoint (lưu), khu lẻ là cửa chuyển khu (không lưu). `follow`: camera bám nhân vật (xem updateCam trong game.js).
  // Số đo dùng lại từ đầu file: Gấu nhảy cao 82, Hổ 137, nhảy kép 252; cổng / trần bắt đầu từ y = −300 nên không bay qua được.
  const W1W = 890;
  function w1Rooms(m, sp, itemId) {
    const lists = 'cp spawns pass passSpawns cams hints nudges zoneNames floors walls levers slamPads pads plat bridges spikes water items obstacles puzzles'.split(' ');
    for (const k of lists) m[k] = [].concat(m[k] || []);
    const base = m.cams.length * 850, kind = m.id === 'W1-03' ? 'rock' : 'log';
    let j = 0, x = base;
    if (base) m.floors.at(-1).w = base - m.floors.at(-1).x;   // nền khu cuối cũ dừng đúng chỗ khu mới bắt đầu
    const add = (k, u, q) => m[k].push({ x: x + u, ...q }) - 1;
    const z = {
      // a, b: vực từ a tới b (bỏ qua = nền liền). `last`: khu lửa trại, đủ một khung 960.
      room(name, hint, nudge, { a, b, last } = {}) {
        x = base + W1W * j;
        if (x) { const save = j % 2 === 0; (save ? m.cp : m.pass).push(x + 35); (save ? m.spawns : m.passSpawns).push([x + sp[0], x + sp[1]]); }
        m.cams.push(x); m.zoneNames.push(name); m.hints.push(hint); m.nudges.push(nudge);
        const w = last ? 960 : W1W;
        if (a) m.floors.push({ x, w: a }, { x: x + b, w: w - b }); else m.floors.push({ x, w });
        j++;
      },
      add, ob: (q) => m.obstacles.push(q), goal(u) { m.goal = x + u; },
      log: (u, y, w = 125) => add('plat', u, { y, w, h: 16, kind }),
      gem: (u, y, who) => add('items', u, { y, who, kind: 'crystal', id: itemId(j, u) }),
      block: (u, y, w) => add('walls', u, { y, w, h: 400 - y, kind: 'stump' }),
      roof: (u, w, bottom) => add('walls', u, { y: -300, w, h: bottom + 300 }),
      gate: (u, on, w = 26, bottom = 400) => add('walls', u, { y: -300, w, h: bottom + 300, on }),
      lever: (u, y = 400) => 'l' + add('levers', u, { y: y - 39, w: 32, h: 39 }),
      stomp: (u, y = 400, w = 90) => 's' + add('slamPads', u, { w, y }),
      thorns: (u, w = 45) => add('spikes', u, { w }),
      water: (u, w) => add('water', u, { w }),
      pad: (u, who = 'any', y = 400) => 'p' + add('pads', u, { w: 80, y, who }),
      bridge: (u, w, show, y = 400) => add('bridges', u, { w, y, h: 15, show }),
      // back: nút phía sau cửa (khác mockup) — ai qua trước mở lại được cho bạn, không phải Retry khi cửa đóng giữa hai người
      clock(u, open, time) { const p = 'p' + add('pads', u + 34, { w: 60, y: 400, who: 'any' }); add('obstacles', u, { type: 'tgate', y: -300, w: 26, h: 700, open: open + '|' + p, time }); },
      ferry: (a, b, w, speed, dwell = 1.7) => m.obstacles.push({ type: 'mover', mode: 'auto', a: [x + a, 400], b: [x + b - w, 400], w, speed, dwell }),
      counter: (u, v) => m.obstacles.push({ type: 'counter', a: { x: x + u, w: 120, y: 335, d: 65 }, b: { x: x + v, w: 104, y: 400, d: 200 }, min: 0, speed: 102, pulley: 62 }),
      crumble(a, n) { for (let i = 0; i < n; i++) add('obstacles', a + i * 76, { type: 'fragile', y: 400, w: 76, h: 16, bear: .98, tiger: 2.5, regrow: 3 }); },
      stairs(a, n, step = 136) { for (let i = 0; i < n; i++) z.log(a + i * step, 342 - i * 56, 113); },
      timedSpikes: (a, w, down) => add('obstacles', a, { type: 'spikes', w, down, warn: .65 }),
      tunnel: (u, w, leverX) => z.gate(u, '!' + z.lever(leverX), w, 340),   // khe 60: chỉ Hổ chui lọt
      code(u, seq) {
        const i = m.puzzles.length;
        m.plat.push(...STONES([0, 1, 2].map((k) => x + u + 225 + k * 115), 44));   // khác mockup: mockup thiếu gốc cây nên nút ở độ cao 340 không ai đứng tới được
        m.puzzles.push({ type: 'code', id: m.id + '-grove', input: 'tiger', reward: 60, done: 'Khớp rồi! Cửa đang mở.', clue: { x: x + u, w: 142, who: 'bear' }, board: { x: x + u + 362, y: 210 },   // khác mockup: ở x + 110 bảng nhập che mất bảng mã
          pads: ['sun', 'flower', 'moon'].map((sym, k) => ({ sym, x: x + u + 225 + k * 115, y: 340, w: 44 })), seq });
        z.gate(776, '!z' + i);
      },
    };
    return z;
  }
  const w1 = (id) => adventure.find((l) => l.id === id);
  {   // W1-01 "Hành trình xuyên rừng"
    const m = w1('W1-01'), z = w1Rooms(m, [10, 73], (j, u) => 'trail-' + j + '-' + u);
    const { room, add, ob, gem, block, lever, gate } = z, log = (u, y, w = 120) => z.log(u, y, w), slam = (u, y) => z.stomp(u, y, 94), pad = (u) => 'p' + add('pads', u, { w: 78, who: 'any' });
    room('Bờ suối', 'Hai bạn nhảy qua gốc cây. Muốn lấy pha lê, trèo lên các cành bên trái rồi cùng tới biển chỉ đường.', 'Nhìn lên cành cao bên trái.');
    block(320, 345, 100); log(184, 335); log(334, 270); log(484, 205); gem(385, 230, 'bear'); gem(540, 162, 'tiger');
    room('Vách đá', 'Hổ nhảy từ vai Gấu hoặc nhảy kép lên vách. Chạm cần gạt để mở bậc cho Gấu.', 'Ai có thể nhảy hai lần?');
    block(450, 236, 155); const step = lever(510, 236);
    for (const [u, y] of [[240, 342], [345, 284]]) add('bridges', u, { y, w: 105, h: 16, kind: 'step', show: step });
    room('Cầu dây', 'Giữ nút bên trái cho bạn qua cầu. Bạn tới bờ phải đứng lên nút thứ hai cho đến khi cả hai qua.', 'Mỗi bờ đều có một nút giữ cầu.', { a: 180, b: 780 });
    add('bridges', 180, { y: 400, w: 600, h: 14, show: pad(101) + '|' + pad(780) });
    room('Rừng gai', 'Bật nhảy qua gai hoặc đi theo các cành cây. Đợi nhau trên bãi cỏ trước lá cờ.', 'Có đường khác phía trên gai.');
    z.thorns(272, 45); z.thorns(523, 48); z.thorns(730, 38); log(160, 340, 90); log(323, 282, 116); log(497, 237); log(661, 300);
    room('Suối cạn', 'Hổ nhảy lên vai Gấu trước mép nước. Gấu cõng bạn sang bờ, Hổ nhảy xuống khi tới biển.', 'Gấu có thể lội nước.');
    z.water(235, 525);
    room('Thân cây đổ', 'Leo lên thân cây, lấy đà rồi cùng nhảy qua khe. Hãy đáp xuống phần gỗ cao bên kia.', 'Lấy đà từ phần cao nhất.', { a: 430, b: 510 });
    block(186, 344, 115); block(301, 287, 129); block(510, 287, 153); block(663, 344, 80);
    room('Hang bí mật', 'Đường thấp đi xuyên thân cây. Đường trên có hai pha lê. Rẽ lên từ cành cây đầu tiên để lấy cả hai.', 'Trên nóc hang có gì sáng lên?');
    log(142, 339, 100); log(268, 278, 120); add('walls', 414, { y: 215, w: 250, h: 65, kind: 'log' }); gem(470, 173, 'bear'); gem(609, 174, 'tiger'); log(686, 295);
    room('Thang đối trọng', 'Hổ đứng trên đĩa phải. Gấu bước lên đĩa trái để nâng Hổ. Hổ nhảy sang bục cao gạt cần mở cổng.', 'Gấu nặng hơn Hổ.');
    { const x = m.cams.at(-1); ob({ type: 'counter', a: { x: x + 186, w: 130, y: 335, d: 65 }, b: { x: x + 419, w: 105, y: 400, d: 200 }, min: 0, speed: 100, pulley: 60 }); }
    log(589, 125, 132); gate(772, '!' + lever(638, 125));
    room('Tán cây', 'Leo từ cành thấp lên tán cây. Gấu dậm nút ở tầng ba bằng S khi đang trên không. Hổ lấy pha lê trên ngọn.', 'Tầng giữa có công tắc màu cam.');
    for (let i = 0; i < 5; i++) log(147 + 135 * i, 342 - i * 56, 114);
    gem(730, 79, 'tiger'); gem(335, 248, 'bear'); gate(823, '!' + slam(427, 230));
    room('Cầu gãy', 'Đợi bè ghé bờ. Hai bạn có thể đi cùng hoặc chờ lượt kế tiếp. Rời bè khi tới bờ phải.', 'Bè quay lại sau mỗi chuyến.', { a: 222, b: 730 });
    z.ferry(222, 730, 164, 105, 2);
    room('Ngã ba', 'Chia hai đường. Hổ nhảy kép lên cành trên gạt cần. Gấu đi dưới rồi dậm nút. Cả hai chốt phải mở.', 'Tìm một chốt trên cao và một chốt bên dưới.');
    log(235, 202, 170); log(454, 165, 145); log(520, 340, 145); gate(756, '!' + lever(502, 165) + '|!' + slam(548, 340));
    room('Thác nước', 'Gấu dậm công tắc ở bờ trái. Hổ lên vai Gấu, cùng vượt dòng nước tới lá cờ cuối.', 'Mở cửa trước khi cõng bạn.');
    gate(286, '!' + slam(157, 400)); z.water(340, 425);
    room('Đường về nhà', 'Gấu dậm nút trên bục. Hổ vượt khe bằng Dash, nhảy kép lên gạt cần hạ cầu. Cả hai tới biển mới sang khu cuối.', 'Trần thấp khiến cú nhảy ngắn hơn.', { a: 450, b: 620 });
    log(144, 338, 140); gate(331, '!' + slam(167, 338)); add('walls', 410, { y: -250, w: 230, h: 562 }); log(690, 196, 132); add('bridges', 450, { y: 400, w: 170, h: 14, show: lever(739, 196) });
    room('Lửa trại', 'Qua gốc cây cuối cùng rồi cùng ngồi bên lửa trại. Hai bạn đã đi hết khu rừng!', 'Đợi nhau bên ánh lửa.', { last: true });
    block(390, 350, 123); log(240, 338); log(422, 281); log(583, 228); z.goal(790);
    m.hint = m.hints[0];
  }
  const w1More = (id, names, build) => {
    const m = w1(id); m.zoneNames = names;   // tên các khu cũ
    const z = w1Rooms(m, [8, 76], (j, u) => id + '-' + j + '-' + u); build(z); z.goal(794);
  };
  w1More('W1-02', ['Khe rễ cây', 'Bè kéo tay', 'Đường gai', 'Chốt hành lý'], ({ room, log, gem, roof, gate, lever, stomp, pad, bridge, clock, ferry, stairs, timedSpikes, tunnel, code }) => {   // "Hổ đừng nhảy!"
    room('Đường rễ cong', 'Hổ đi dưới hai rễ cây, chạm cần gạt ở cuối để nâng cả hai cánh cửa.', 'Chỉ Hổ vừa khe hẹp.');
    let l = lever(709); gate(245, '!' + l, 143, 340); gate(507, '!' + l, 135, 340); log(440, 255, 59); gem(454, 213, 'tiger');   // chừa 52 px bên trái: Hổ (rộng 40) phải rơi xuống lại được khi hai cửa còn đóng
    room('Hốc gỗ', 'Leo các cành cây lấy pha lê hoặc đi thẳng bên dưới. Hổ gạt cần ở tầng giữa mở đường.', 'Tìm cần gạt ở cành thứ hai.');
    stairs(154, 4); gate(755, '!' + lever(324, 286)); gem(604, 132, 'tiger'); gem(462, 191, 'bear');
    room('Gai dưới mái', 'Giữ nút ở một trong hai bờ để thu gai. Đổi người giữ nút khi bạn qua hết mái.', 'Đừng nhảy dưới mái thấp.');
    roof(242, 460, 302); timedSpikes(260, 418, pad(153) + '|' + pad(707));
    room('Bến lá', 'Hai bạn bước lên bè. Hổ có thể nhảy lấy pha lê trên cành giữa suối rồi chờ bè quay lại.', 'Cành cây là điểm dừng tùy chọn.', { a: 210, b: 761 });
    ferry(210, 761, 165, 103); log(421, 218); gem(481, 178, 'tiger');
    room('Cửa so le', 'Gấu dậm nút dưới đất. Hổ đi qua khe bên phải rồi gạt cần để đón Gấu.', 'Gấu đi trước, Hổ về sau.');
    gate(323, '!' + stomp(174)); tunnel(485, 137, 709);
    room('Đường vòng', 'Hổ nhảy kép lên cần gạt. Gấu băng qua cầu dưới tán cây.', 'Công tắc trên cao điều khiển cầu.', { a: 362, b: 701 });
    log(236, 193); bridge(362, 339, lever(268, 193)); log(521, 148); gem(574, 106, 'tiger');
    room('Mật mã lá', 'Gấu đứng tại bảng. Hổ chạm đúng các biểu tượng theo thứ tự, nhảy qua ô không cần.', 'Một bạn đọc, một bạn nhập.');
    code(161, ['moon', 'sun', 'flower']);
    room('Hai bờ rêu', 'Gấu giữ nút cho Hổ đi trước. Hổ đứng trên nút bên phải đến khi Gấu qua.', 'Đổi người giữ cầu bên kia vực.', { a: 248, b: 726 });
    bridge(248, 478, pad(161, 'bear') + '|' + pad(734, 'tiger')); roof(313, 320, 299);
    room('Rễ cây cuối', 'Hổ chui qua cửa thấp. Gấu dậm nút trên bục để mở cổng thứ hai.', 'Có hai chốt khác nhau.');
    tunnel(205, 171, 420); log(528, 339, 142); gate(759, '!' + stomp(552, 339));
    room('Trại đom đóm', 'Cùng đứng đúng hai nút, sau đó đi qua trong 6 giây. Đợi nhau bên lửa trại.', 'Cửa giữ mở một lúc sau khi rời nút.', { last: true });
    clock(626, pad(198, 'bear') + '&' + pad(390, 'tiger'), 6);
  });
  w1More('W1-03', ['Ván nứt', 'Cú phóng', 'Nước dâng', 'Bến bè'], ({ room, log, gem, block, gate, lever, stomp, thorns, ferry, counter, crumble, stairs }) => {   // "Gấu dậm nhẹ thôi!"
    room('Bậc đá rung', 'Gấu leo lên ba bậc rồi nhảy và dậm ở tầng cao nhất. Hổ nhặt pha lê trên mỏm phải.', 'Công tắc nằm trên cao.');
    stairs(158, 3); gate(775, '!' + stomp(441, 230)); log(618, 164); gem(678, 126, 'tiger');
    room('Cầu ván mục', 'Qua từng người, chạy liên tục qua các tấm ván. Chờ ván mọc lại trước lượt sau.', 'Không đứng lâu trên ván.', { a: 219, b: 675 });
    crumble(219, 6);
    room('Giếng đá', 'Hổ đứng trên đĩa phải, Gấu nhảy lên đĩa trái. Hổ bật sang phải gạt cần trên cao.', 'Dùng sức nặng của Gấu để nâng Hổ.');
    counter(178, 411); log(581, 128, 135); gate(765, '!' + lever(628, 128));
    room('Vách bậc thang', 'Leo qua hai trụ đá, lấy đà nhảy qua khe. Lối cao có pha lê cho Gấu.', 'Đứng sát mép trước khi bật.', { a: 408, b: 505 });
    block(172, 346, 114); block(286, 288, 122); block(505, 300, 155); log(329, 222, 94); gem(373, 182, 'bear');
    room('Hai nhịp dậm', 'Gấu dậm nút đầu rồi leo hai bậc để dậm tiếp. Hổ chờ ở lối ra.', 'Mỗi lần dậm mở một cửa.');
    gate(300, '!' + stomp(159)); log(401, 342); log(557, 281); gate(747, '!' + stomp(574, 281));
    room('Bè đá', 'Đứng trên bè đến bờ phải. Hổ nhảy kép lên cành bên phải để mở cổng.', 'Chạm bờ rồi mới nhảy.', { a: 181, b: 637 });
    ferry(181, 637, 152, 132); log(638, 206, 126); gate(818, '!' + lever(678, 206));
    room('Lối pha lê', 'Leo bậc đá để lấy pha lê hoặc nhảy qua gai. Hai bạn tập trung dưới cờ.', 'Có thể vượt bãi gai theo hai đường.');
    stairs(147, 5); thorns(322); thorns(567); gem(471, 187, 'bear'); gem(737, 80, 'tiger');
    room('Ván và chốt', 'Gấu dậm nút mở cửa. Từng người chạy qua cầu ván, đợi ván hồi lại giữa hai lượt.', 'Vượt qua cổng trước khi lấy đà.', { a: 389, b: 693 });
    gate(289, '!' + stomp(156)); crumble(389, 4);
    room('Tháp đá', 'Hổ nhảy kép lên tầng cao, Gấu dậm tầng thấp. Cần cả hai chốt để mở cửa.', 'Chia nhau hai tầng.');
    log(214, 337, 147); log(455, 204); log(596, 150); gate(779, '!' + stomp(241, 337) + '|!' + lever(633, 150));
    room('Bếp lửa đá', 'Nhảy qua gốc cây rồi dậm nút trên bục cuối. Cả hai tới đống lửa.', 'Một cú dậm nữa là về trại.', { last: true });
    block(205, 347, 100); log(411, 338, 145); gate(642, '!' + stomp(435, 338));
  });
  w1More('W1-04', ['Khe đầu tiên', 'Thang nâng', 'Hai cầu', 'Gờ đá'], ({ room, add, log, gem, block, roof, gate, lever, stomp, water, pad, bridge, clock, ferry, counter, stairs, timedSpikes, tunnel }) => {   // "Đợi nhau một chút"
    room('Sân hẹn', 'Gấu đứng nút dưới, Hổ lên bục giữ nút trên. Cùng qua trong 6 giây.', 'Cửa có đồng hồ đếm ngược.');
    log(417, 285, 145); clock(705, pad(183, 'bear') + '&' + pad(446, 'tiger', 285), 6);
    room('Bến giữa', 'Sang đảo giữa, đợi bè thứ hai. Có thể tách chuyến và gặp lại bên kia.', 'Hai chiếc bè đi lệch nhịp.', { a: 185, b: 772 });
    add('floors', 399, { w: 148 }); ferry(185, 399, 111, 69, 1.4); ferry(547, 772, 120, 93, 1.6);
    room('Trạm chờ', 'Hổ đi qua khe để gạt cần. Gấu lên bục dậm nút mở cổng tiếp.', 'Giúp bạn cao hơn đi qua trước.');
    tunnel(181, 148, 384); log(497, 338, 130); gate(721, '!' + stomp(513, 338));
    room('Hai tầng lá', 'Gấu leo dần tới nút trên cành thứ ba. Hổ giữ nút dưới. Hai bạn có 7 giây xuống và qua cửa.', 'Cành trên dành cho Gấu.');
    stairs(155, 4); gem(607, 132, 'tiger'); clock(784, pad(442, 'bear', 230) + '&' + pad(270, 'tiger'), 7);
    room('Bờ im lặng', 'Hổ ngồi lên vai Gấu. Gấu đi hết suối mới để Hổ nhảy xuống lấy pha lê.', 'Thử đi cùng nhau.');
    water(212, 502); log(726, 285, 118); gem(783, 246, 'tiger');
    room('Cầu tiếp sức', 'Giữ nút trái cho bạn đi tới đảo. Đứng giữa đảo giữ cả hai cầu, đổi người ở nút cuối.', 'Nút giữa giữ cả hai nhịp cầu.', { a: 209, b: 747 });
    add('floors', 414, { w: 140 }); let mid = pad(444); bridge(209, 205, pad(123) + '|' + mid); bridge(554, 193, mid + '|' + pad(755));
    room('Vệt nắng', 'Đợi gai rút hẳn rồi đi dưới trần thấp. Người sang trước giữ nút phải.', 'Đừng nhả nút khi bạn còn trong hầm.');
    roof(263, 370, 300); timedSpikes(275, 346, pad(167) + '|' + pad(655));
    room('Đường chim', 'Hổ nhảy kép lấy cần trên cao. Gấu đi theo bậc để lấy pha lê rồi cả hai qua cầu.', 'Cầu gỗ cần tín hiệu từ trên.', { a: 478, b: 720 });
    stairs(145, 2); log(367, 173, 110); gem(326, 246, 'bear'); bridge(478, 242, lever(402, 173));
    room('Nhịp cuối', 'Gấu nâng Hổ bằng đối trọng. Hổ gạt cần rồi cả hai đi qua cửa.', 'Đĩa trái phải nặng hơn đĩa phải.');
    counter(192, 430); log(597, 140); gate(776, '!' + lever(637, 140));
    room('Điểm hẹn', 'Đứng lên hai nút mở cửa, nhảy qua gốc cây rồi tới lửa trại.', 'Đợi bạn trước khi rời nút.', { last: true });
    clock(514, pad(163, 'tiger') + '&' + pad(337, 'bear'), 5); block(635, 349, 76);
  });
  w1More('W1-05', ['Bến cạn', 'Cầu niềm tin', 'Hai vạt gai', 'Trần thấp', 'Mật mã'], ({ room, add, log, gem, roof, gate, lever, stomp, thorns, water, pad, bridge, clock, ferry, counter, crumble, stairs, timedSpikes, tunnel, code }) => {   // "Không ai bị bỏ lại"
    room('Bờ bên kia', 'Gấu dậm mở cổng. Đưa Hổ trên vai qua dòng nước, xuống ở bờ xa.', 'Tìm nút trước khi xuống nước.');
    gate(286, '!' + stomp(152)); water(353, 408);
    room('Vòm rừng', 'Hổ chui qua vòm, gạt cần đón Gấu. Nhảy qua gai hoặc leo lên hai cành bên phải.', 'Hổ trinh sát đường hẹp.');
    tunnel(194, 180, 433); log(513, 339); log(669, 278); gem(725, 238, 'bear'); thorns(630);
    room('Ván qua vực', 'Qua ván từng người. Hổ lên bậc cao gạt cần bên phải.', 'Đợi ván hồi đủ trước lượt sau.', { a: 191, b: 571 });
    crumble(191, 5); log(600, 198, 139); gate(795, '!' + lever(645, 198));
    room('Đỉnh đối trọng', 'Hổ đứng đĩa phải, Gấu bước lên đĩa trái. Hổ nhảy gạt cần, Gấu dậm nút dưới đất.', 'Cổng có hai chốt ở hai độ cao.');
    counter(165, 394); log(570, 125); gate(786, '!' + lever(609, 125) + '|!' + stomp(583));
    room('Bản đồ sao', 'Gấu đọc các biểu tượng trên bảng. Hổ bước lên các gốc cây theo thứ tự.', 'Bỏ qua các gốc chưa cần bằng cách nhảy.');
    code(169, ['flower', 'moon', 'sun']);
    room('Đảo nhỏ', 'Giữ nút trái mở cầu tới đảo. Dùng nút trên đảo để đón bạn rồi cùng lên bè sang phải.', 'Đảo giữa là chỗ đổi vai.', { a: 233, b: 776 });
    add('floors', 438, { w: 141 }); bridge(233, 205, pad(149) + '|' + pad(465)); ferry(579, 776, 125, 64);
    room('Lối trên mây', 'Gấu leo lên công tắc tầng ba. Hổ gạt cần trên ngọn. Cùng xuống phía phải.', 'Hai bạn cần chạm đủ hai chốt.');
    stairs(149, 5); gate(816, '!' + stomp(432, 230) + '|!' + lever(731, 118)); gem(604, 130, 'tiger');
    room('Cửa dưới thác', 'Giữ cho nhau qua bãi gai dưới mái. Gấu dậm nút sau khi sang bờ phải.', 'Đợi cả hai an toàn rồi mới rời nút.');
    roof(235, 308, 300); timedSpikes(248, 282, pad(150) + '|' + pad(558)); gate(815, '!' + stomp(684));
    room('Đường về', 'Gấu dậm trên bục. Hổ Dash qua khe rồi nhảy kép lên cần gạt để mở cầu.', 'Dưới mái chỉ đủ chỗ để lướt.', { a: 432, b: 596 });
    log(154, 339, 132); gate(326, '!' + stomp(174, 339)); roof(400, 220, 312); log(687, 192); bridge(432, 164, lever(728, 192));
    room('Cùng nhau về nhà', 'Đứng đúng hai nút. Khi cửa nâng lên, chạy qua và cùng chạm đích.', 'Chặng cuối cần cả hai.', { last: true });
    log(306, 292, 146); clock(593, pad(154, 'bear') + '&' + pad(342, 'tiger', 292), 7);
  });
  adventure.forEach((l) => {
    l.follow = true; if (!l.puzzles.length) delete l.puzzles;
    l.floors = l.floors.reduce((a, f) => { const b = a[a.length - 1]; if (b && b.x + b.w === f.x) b.w += f.w; else a.push({ ...f }); return a; }, []);   // đất liền nhau giữa hai khu = một dải (không lộ vệt nối khi camera cuộn)
  });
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
    for (const k of ['clue', 'show', 'a', 'b', 'board']) if (r[k]) r[k] = sx(r[k], o);
    if (r.clues) r.clues = r.clues.map((c) => sx(c, o));
    if (r.pads) r.pads = r.pads.map((c) => sx(c, o));
    return r;
  }
  function shiftOb(q, o) {
    const r = { ...q };
    if (r.type === 'mover') { r.a = [r.a[0] + o, r.a[1]]; r.b = [r.b[0] + o, r.b[1]]; }
    else if (r.type === 'counter') { r.a = sx(r.a, o); r.b = sx(r.b, o); }
    else if (r.type === 'rocks') r.lanes = r.lanes.map((x) => x + o);
    else if (r.type === 'beam') { r.src = [r.src[0] + o, r.src[1], r.src[2]]; r.mirrors = (r.mirrors || []).map((m) => sx(m, o)); r.recv = (r.recv || []).map((m) => sx(m, o)); }
    else if (r.type === 'shards') { r.items = r.items.map((m) => sx(m, o)); r.sockets = r.sockets.map((m) => sx(m, o)); }
    else if (r.type === 'snowball') { r.x += o; if (r.target) r.target = sx(r.target, o); }
    else if (r.type === 'avalanche') { r.x0 += o; r.x1 += o; if (r.target) r.target = sx(r.target, o); }
    else if (r.x !== undefined) r.x += o;   // latch chỉ có x khi được vẽ (trái tim con đập)
    // Replayability: bản vá biến thể mang toạ độ cũng dời theo khu (đầu nhận, ổ ghép, mảnh, x)
    if (r.vary) r.vary = r.vary.map((v) => {
      const t = { ...v };
      for (const k of ['recv', 'mirrors', 'sockets', 'items']) if (t[k]) t[k] = t[k].map((m) => sx(m, o));
      if (t.src) t.src = [t.src[0] + o, t.src[1], t.src[2]];
      if (t.x !== undefined) t.x += o;
      return t;
    });
    return r;
  }
  // Đấu trường mini game (toạ độ tương đối mép trái đấu trường). Đấu trí ghi nhớ và Trụ vững: hai nửa ngăn bằng vách giữa, mỗi người một nửa, cùng bố cục (công bằng).
  const MEM_STONE = { b: [60, 170, 280, 390], t: [530, 640, 750, 860], w: 44 };   // bục ký hiệu cách đều 110, khe 66 giữa hai bục: Gấu (62) và Hổ (40) đều xuống đất được giữa hai bục, không phải bước qua bục khác
  function miniArena(m, ax, L) {
    if ((m.type || 'coin') === 'coin') { L.plat.push(...rushPlat(ax)); return m; }
    if (m.type === 'race' && m.course === 'downhill') {
      // Ice Race v2 (World 3): đổ dốc MỘT CHIỀU, hai làn cùng bố cục (Gấu trái, Hổ phải), vách giữa. Mỗi làn (toạ độ trong làn 0…460):
      //   đỉnh phẳng 0–60 (y 320) → dốc băng trơn 60–240 (quán tính: grip thấp, lực kéo xuống dốc) → mặt tuyết nén phẳng 240–460 (y 400), cờ ở 415.
      //   Hai rào thấp cao 24 trên dốc (x 110, 195). Lối tắt: bục tuyết 320–410 ở y 350 (Gấu nhảy 82, Hổ 137: cả hai lên được).
      //   Vùng tăng tốc / tuyết dày (`zones`, engine spd) là phần ĐỔI theo biến thể: chọn đi bục tắt hay đi dưới tùy vùng nào nằm ở đâu.
      //   Công bằng: trong ván cả hai cùng tốc độ, cùng độ trơn; rào và bục vừa sức Gấu (vai nhảy thấp hơn).
      // World 4 Raft Race (skin 'raft'): cùng đường đua, chỉ đổi hình vẽ (dòng nước xiết, bờ đất, khúc gỗ) — luật và độ khó giữ nguyên
      const SK = m.skin === 'raft' ? { slope: 'flow', flat: 'bank', hurdle: 'log', plat: 'log' } : { slope: 'ice', flat: 'snow', hurdle: 'hurdle', plat: 'snow' };
      L.walls.push({ x: ax + 470, y: -300, w: 20, h: 700 });
      for (const o of [0, 490]) {
        L.terrain.push({ pts: [[ax + o, 320], [ax + o + 60, 320], [ax + o + 240, 400]], kind: SK.slope, grip: 380, pull: 260 });   // dốc băng: quán tính
        L.terrain.push({ pts: [[ax + o + 240, 400], [ax + o + 460, 400]], kind: SK.flat });   // chân dốc tuyết nén: điều khiển trực tiếp (vùng tăng tốc / tuyết dày có tác dụng ngay); không đặt vmax
        const ty = (x) => (x <= 60 ? 320 : x >= 240 ? 400 : 320 + ((x - 60) / 180) * 80);   // mặt dốc tại x (trong làn)
        for (const hx of [110, 195]) L.walls.push({ x: ax + o + hx, y: ty(hx) - 24, w: 12, h: 24, kind: SK.hurdle });
        L.plat.push({ x: ax + o + 320, y: 350, w: 90, h: 14, kind: SK.plat });
      }
      return { spawn: [30, 520], laps: 2, oneway: true, speed: 210, exits: [[282, 36], [772, 36]], ...m };   // ô THOÁT trên mặt phẳng giữa chân dốc và bục tắt: trước cờ (qua x 395 là về đích), không vùng nào của biến thể phủ lên
    }
    if (m.type === 'race') {   // Ice Race: hai làn băng dài bằng nhau, cùng bố cục (Gấu trái, Hổ phải), vách giữa; mỗi làn: dải băng trơn + hai rào thấp + dải tuyết phanh ở hai đầu
      L.walls.push({ x: ax + 470, y: -300, w: 20, h: 700 });
      for (const o of [0, 490]) {
        L.terrain.push({ pts: [[ax + o + 70, 400], [ax + o + 380, 400]], kind: 'ice', grip: 420 });
        for (const hx of [150, 290]) L.walls.push({ x: ax + o + hx, y: 372, w: 14, h: 28, kind: 'hurdle' });
      }
      return { spawn: [30, 520], laps: 2, speed: 210, exits: [[200, 60], [690, 60]], ...m };
    }
    if (m.type === 'floor') {   // Ice Floor: ghế chờ hai mép (vách cao chặn quay lại), vách giữa; nền giữa là 5 ô băng mỗi nửa (engine dựng theo lịch vỡ)
      L.walls.push({ x: ax + 470, y: -300, w: 20, h: 700 }, { x: ax + 108, y: -300, w: 12, h: 700 }, { x: ax + 840, y: -300, w: 12, h: 700 });
      return { spawn: [260, 630], bench: [30, 880], warn: 1.2, ...m };
    }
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
      items: [], puzzles: [], obstacles: [], cracks: [], slamPads: [], terrain: [], boxes: [], water: [], spikes: [], lakes: [], signs: [], mud: [], lamps: [], dust: [] };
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
        wall(x, y, w, h, on, kind) { L.walls.push({ x: X(x), y, w, h, ...(on ? { on } : {}), ...(kind ? { kind } : {}) }); },
        gate(x, on, w = 24, kind) { L.walls.push({ x: X(x), y: -300, w, h: 700, on, ...(kind ? { kind } : {}) }); },
        plat(x, y, w, h = 16, kind) { L.plat.push({ x: X(x), y, w, h, ...(kind ? { kind } : {}) }); },
        lever(x, y = 361, label) { return sig(L.levers, 'l', { x: X(x), y, w: 32, h: 39, ...(label ? { label } : {}) }); },
        scalePad(x, w, load, y) { return sig(L.pads, 'p', { x: X(x), w, who: 'any', load, label: '⚖ ' + load, ...(y === undefined ? {} : { y }) }); },   // chỉ bật khi tải đúng bằng `load`
        pad(x, w, who = 'any', label, y) { return sig(L.pads, 'p', { x: X(x), w, who, ...(label ? { label } : {}), ...(y === undefined ? {} : { y }) }); },
        bridge(x, y, w, show, h = 14, kind) { L.bridges.push({ x: X(x), y, w, h, show, ...(kind ? { kind } : {}) }); },
        item(id, kind, x, y, who, score) { return sig(L.items, 'g', { id, kind, x: X(x), y, ...(who ? { who } : {}), ...(score ? { score } : {}) }); },
        crack(x, y, w, h = 16, hold) { return sig(L.cracks, 'c', { x: X(x), y, w, h, ...(hold ? { hold: true } : {}) }); },
        slamPad(x, w, y) { return sig(L.slamPads, 's', { x: X(x), w, ...(y === undefined ? {} : { y }) }); },
        box(x, y = 350, reset, skin) { L.boxes.push({ x: X(x), y, w: 50, h: 50, ...(reset ? { reset } : {}), ...(skin ? { skin } : {}) }); return L.boxes.length - 1; },
        terrain(pts, opt = {}) { L.terrain.push({ pts: pts.map(([x, y]) => [X(x), y]), ...opt }); },
        lamp(x, y, on) { L.lamps.push({ x: X(x), y, on }); },   // đèn pha lê treo: chỉ để vẽ, sáng theo biểu thức tín hiệu
        snow(x, w) { (L.snow = L.snow || []).push({ x: X(x), w }); },   // tuyết bay vào cửa hang: chỉ để vẽ
        dust(x, w) { L.dust.push({ x: X(x), w }); },            // bụi đá rơi từ trần: chỉ để vẽ
        water(x, w) { L.water.push({ x: X(x), w }); },
        spikes(x, w) { L.spikes.push({ x: X(x), w }); },
        puzzle(q) { return sig(L.puzzles, 'z', shiftPz(q, o)); },
        ob(q) { return sig(L.obstacles, 'o', shiftOb(q, o)); },
        mini(q) { L.mini = Array.isArray(q) ? { id: q[0].id, alts: q.map((a) => ({ ...a, x: X(a.x) })) } : { ...q, x: X(q.x) }; },
        lake(x, w) { L.lakes.push({ x: X(x), w }); },
        mud(x, w, opt) { L.mud.push({ x: X(x), w, ...opt }); },   // World 4: bùn lầy trên mặt đất (engine mudK: chậm, Hổ không nhảy được)
        sign(q) { L.signs.push({ ...q, x: X(q.x), ...(q.bx !== undefined ? { bx: X(q.bx) } : {}) }); },
        // Cầu tuyết / tuyết lở có vách băng phá được: vách là tường có `on: '!o<k>'` (mất khi obstacle k đã phá vách), cùng hình chữ nhật với `target`.
        breaker(q) { const id = 'o' + L.obstacles.length; if (q.target) { const t = q.target; L.walls.push({ x: X(t.x), y: t.y, w: t.w, h: t.h, on: '!' + id, kind: 'icewall' }); } L.obstacles.push(shiftOb(q.once ? { ...q, stop: id } : q, o)); return id; },
        cp(sp = [865, 900]) { L.cp.push(X(895)); L.spawns.push(sp.map(X)); },
        pass(sp = [865, 900]) { L.pass.push(X(895)); L.passSpawns.push(sp.map(X)); },
        goal(x = 820) { L.goal = X(x); },
      };
      f(z);
      if (!floorSet) z.ground([0, last ? 960 : ZW]);
    });
    if (L.mini && L.mini.alts) L.mini.alts = L.mini.alts.map((a, j) => { const ax = ZW * (n - 1) + 960 + 400 + 1400 * j, r = miniArena({ ...a, arena: ax }, ax, L); r.arena = ax; return r; });
    else if (L.mini) { const ax = ZW * (n - 1) + 960 + 400; L.mini = miniArena({ ...L.mini, arena: ax }, ax, L); L.mini.arena = ax; }
    for (const k of Object.keys(L)) if (Array.isArray(L[k]) && !L[k].length) delete L[k];   // mảng rỗng: bỏ (engine coi như không có)
    if (!L.pass) delete L.passSpawns;
    return L;
  }
  //  W2-01 "Bí mật dưới lòng đất" (mở rộng từ vertical slice M5; giữ id màn, id vật phẩm và id puzzle cũ). 16 khu · 9 checkpoint · 6 cửa chuyển khu.
  //  A Đường vào mỏ      dốc, hộp (RESET HỘP), gờ đá; Hổ gạt cần trên bục mở cổng                          → CP1
  //  B Bia đá cổ         mật mã hai phòng (Gấu đọc, Hổ chui khe nhập); mảnh ghép → bậc đá → rương chung       → CP2
  //  C Giếng nâng        bệ nâng giữ nút hai đầu lên vách cao 270, xuống dốc đứng phía bên kia                  → CP3
  //  D Đường đá rơi      hai cụm đá có mái trú; cụm cuối dày: Hổ Dash qua trước, gạt cần TẮT ĐÁ cho Gấu         → cửa chuyển khu
  //  E Hốc cân đá        cân Gấu 3 | Hổ 1 + HỘP 2 (hộp thật) → mở khóa thang đối trọng nâng Hổ tới cần gạt giếng  → CP4
  //  F Phòng nghỉ mỏ     ghi nhớ 4 ký hiệu trên bục nổi mở cửa đá; Coin Rush tùy chọn                         → cửa chuyển khu
  //  G Cửa vào hầm mỏ    Hổ lên tầng trên gạt cần hiện bậc; Gấu dậm vỡ sàn nứt; Hổ chui khe dưới cổng cuối gạt cần → CP5
  const W2_01 = zoneLevel({ id: 'W2-01', name: 'Bí mật dưới lòng đất', start: [100, 40], hint: 'Gấu đẩy hộp sát gờ đá rồi đứng lên hộp để trèo lên. Hổ nhảy lên bục cao gạt cần mở cổng.' }, [
    (z) => {
      z.name('Đường vào mỏ');
      z.hint('Hộp giúp Gấu trèo lên gờ đá; cần gạt trên bục cao mở cổng. Hộp kẹt: RESET HỘP.');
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
      z.hint('Gấu đứng ĐỌC MÃ để bảng sáng; Hổ chui khe sang phòng bên nhập ký hiệu đúng thứ tự.');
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
      z.hint('Bệ nâng chỉ chạy khi có người giữ nút GIỮ NÂNG. Người lên trước giữ nút trên vách cho bạn.');
      const p0 = z.pad(80, 60, 'any', 'GIỮ NÂNG'), p1 = z.pad(330, 60, 'any', 'GIỮ NÂNG', 130);
      z.ob({ type: 'mover', mode: 'hold', a: [180, 400], b: [180, 130], w: 110, speed: 110, on: p0 + '|' + p1, release: 'return', warn: .3 });
      z.terrain([[296, 400], [300, 130], [560, 130], [760, 400]], { kind: 'steep' });   // vách đá cao 270 (Gấu không nhảy lên, Hổ nhảy kép từ đất không tới); bên kia dốc đứng chỉ trượt xuống
      z.item('c2-crys-b', 'crystal', 470, 100, 'bear'); z.item('c2-crys-t', 'crystal', 235, 66, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Đường đá rơi');
      z.hint('Bóng đen báo đá rơi: trú dưới mái. Cụm đá cuối quá dày cho Gấu: cần TẮT ĐÁ ở bên kia.');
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
      z.hint('Cân: xếp Gấu (3), Hổ (1), hộp (2) cho bằng số cần; đá ghi sẵn số. Thang đối trọng nâng Hổ tới cần gạt.');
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
      z.hint('Đá XEM hiện 4 ký hiệu, nhảy lên bục đúng thứ tự (đi dưới bục không tính). Coin Rush: không bắt buộc.');
      const xs = [230, 320, 410, 500], syms = ['sun', 'flower', 'gem', 'moon'];
      xs.forEach((x) => z.plat(x, 340, 56, 12, 'stone'));
      const mem = z.puzzle({ id: 'w2a-mem', type: 'memory', show: { x: 120, w: 70 }, time: 4, input: 'any', seq: ['gem', 'moon', 'sun', 'flower'], done: 'Nhớ giỏi quá! Cửa đá đã mở',
        pads: xs.map((x, i) => ({ x, w: 56, y: 340, sym: syms[i] })) });
      z.gate(645, '!' + mem, 26);
      z.mini({ id: 'w2a-rush', x: 700, w: 90, time: 30, coin: 10, spawn: [300, 640], exit: { x: 20, w: 110 }, coins: rushCoins() });
      z.pass();
    },
    (z) => {
      z.name('Cửa vào hầm mỏ');
      z.hint('Cần gạt tầng trên hiện bậc đá. Gấu dậm (S/⬇) vỡ sàn nứt xuống hầm; Hổ chui khe dưới cổng cuối.');
      const up = z.lever(485, 221);
      z.plat(450, 260, 100);                            // tầng trên
      z.crack(550, 260, 120);                           // sàn nứt: Gấu dậm vỡ → lối xuống hầm
      z.wall(450, 276, 20, 124);                        // vách trái hầm, dưới tầng trên
      z.wall(670, -300, 20, 576);                       // vách treo cuối tầng trên: từ tầng trên không sang trạm, lối hầm đi dưới (cao 124)
      z.bridge(360, 330, 70, up, 14, 'step');
      const fin = z.lever(775, 361);
      z.wall(730, -300, 24, 640, '!' + fin);            // cổng cuối, khe thấp 60: chỉ Hổ chui
      z.item('d-crys-t', 'crystal', 500, 150, 'tiger'); z.item('d-crys-b', 'crystal', 600, 375, 'bear');
      z.item('g-chest', 'chest', 795, 380, 'both');
      z.cp();
    },
    // H–P: hầm mỏ sau rương. Trạm chuyển khu xen kẽ cờ hồi sinh.
    (z) => {
      z.name('Vệt sáng trên vòm');
      z.hint('Hổ nhảy kép lên đèn pha lê để gạt cần. Gấu dậm lên dấu tròn dưới sàn.');
      z.plat(260, 245, 145);
      const lamp = z.lever(315, 206, 'BẬT ĐÈN'), seal = z.slamPad(530, 100);
      z.gate(745, '!' + lamp + '|!' + seal);
      z.item('w2a-vault-t', 'crystal', 330, 220, 'tiger');
      z.item('w2a-vault-b', 'crystal', 580, 375, 'bear');
      z.pass();
    },
    (z) => {
      z.name('Đường ray bỏ hoang');
      z.hint('Gấu đẩy hộp tới chân bậc, nhảy lên hộp rồi lên bậc dậm. Hổ chui qua khe bên phải.');
      z.box(285);
      z.wall(490, 275, 155, 125);
      const seal = z.slamPad(515, 100, 275);
      z.wall(732, -300, 20, 640, '!' + z.lever(770));
      z.gate(822, '!' + seal, 18);
      z.cp();
    },
    (z) => {
      z.name('Vực ngọc xanh');
      z.hint('Gấu dậm để bắc nửa cầu. Hổ nhảy kép qua vực, gạt cần nối nửa còn lại.');
      z.ground([0, 300], [570, 280]);
      z.bridge(300, 400, 120, z.slamPad(165, 90));
      z.bridge(420, 400, 150, z.lever(654));
      z.pass();
    },
    (z) => {
      z.name('Hai lớp đá');
      z.hint('Gấu giữ nút để Hổ qua cổng. Hổ gạt cần phía sau để đón Gấu rồi cả hai đi qua khe thứ hai.');
      const hold = z.pad(170, 90, 'bear', 'GIỮ CỬA'), latch = z.lever(490);
      z.gate(360, '!' + hold + '&!' + latch);
      z.wall(640, -300, 25, 640, '!' + z.lever(750));
      z.cp();
    },
    (z) => {
      z.name('Kho pha lê trên cao');
      z.hint('Hổ nhảy kép gạt cần trên cao để hiện bậc cho Gấu. Lên bệ đá dậm mở đường.');
      z.plat(190, 240, 130);
      const light = z.lever(240, 201, 'BẬT ĐÈN');
      z.bridge(370, 330, 105, light, 14, 'step');
      z.wall(555, 255, 145, 145);
      const seal = z.slamPad(575, 95, 255);
      z.gate(785, '!' + seal + '|!' + light);
      z.pass();
    },
    (z) => {
      z.name('Máng quặng');
      z.hint('Gấu đẩy hộp xuống dốc cho tới khi chạm chân tường. Hổ gạt cần trên bục bên kia.');
      z.terrain([[105, 400], [240, 300], [340, 300], [510, 400], [850, 400]], { box: 'slide' });
      z.box(285, 250);
      z.wall(600, 345, 45, 55);
      const slot = z.pad(530, 70, 'box', 'ĐẶT HỘP');
      z.plat(645, 245, 110);
      z.gate(805, '!' + slot + '|!' + z.lever(680, 206, 'BẬT ĐÈN'));
      z.cp();
    },
    (z) => {
      z.name('Hầm đèn đôi');
      z.hint('Hổ luồn qua khe bật đèn. Gấu vào trong dậm công tắc. Tìm đôi pha lê trên gờ nếu muốn thêm sao.');
      z.wall(245, -300, 24, 640, '!' + z.lever(355, 361, 'BẬT ĐÈN'));
      z.plat(470, 320, 100); z.plat(570, 240, 110);
      z.item('w2a-lamp-b', 'crystal', 518, 295, 'bear');
      z.item('w2a-lamp-t', 'crystal', 627, 215, 'tiger');
      z.gate(790, '!' + z.slamPad(660, 95));
      z.pass();
    },
    (z) => {
      z.name('Cầu đá vọng âm');
      z.hint('Hổ giữ nút để Gấu qua cầu. Gấu dậm bên kia để khóa cầu cho Hổ sang.');
      z.ground([0, 315], [590, 260]);
      const seal = z.slamPad(655, 100);
      z.bridge(315, 400, 275, z.pad(155, 85, 'tiger', 'GIỮ CẦU') + '|' + seal);
      z.gate(810, '!' + seal);
      z.cp();
    },
    (z) => {
      z.name('Bếp lửa cuối đường hầm');
      z.hint('Gấu dậm mở cửa đầu. Hổ nhảy kép lên bật đèn cuối cùng để cả hai về bên lửa.');
      z.gate(330, '!' + z.slamPad(160, 95));
      z.plat(460, 235, 130);
      z.gate(675, '!' + z.lever(505, 196, 'BẬT ĐÈN'));
      z.goal(820);
    },
  ]);
  //  W2-02 "Mật mã trong bóng tối" · 16 khu · 9 checkpoint · 6 cửa chuyển khu · mini game Đấu trí ghi nhớ (tùy chọn).
  //  A Hai hành lang     kệ đá chia hai tầng: Hổ giữ nút trên kệ mở cửa hành lang dưới cho Gấu; Gấu giữ NÚT NẶNG mở vách hành lang trên cho Hổ   → cửa chuyển khu
  //  B Mật mã ghép đôi   bia 1 dưới đất chỉ Gấu đọc (số 1–2), bia 2 trên gờ cao chỉ Hổ đọc (số 3–4); nhập trên bốn bục ký hiệu                    → CP1
  //  C Hốc pha lê ẩn     bậc đá lên lối trên; nhánh Gấu: hộp vào ĐẶT HỘP mở hốc dưới (rương chung); nhánh Hổ: gờ cao; vực 170: Hổ nhảy qua giữ nút → CP2
  //  D Cầu cân trọng lượng hộp trên gờ; Gấu đẩy rơi rồi đẩy lên bàn cân trái; Gấu bàn phải, Hổ trên hộp (3 = 2 + 1) → cầu đá qua vực 300         → CP3
  //  E Hành lang đá rơi  năm làn đá, hai mái trú; Hổ chui khe dưới cửa đá gạt cần, cửa mở hẳn cho Gấu                                          → CP4
  //  F Bia ký ức         chuỗi 4 ký hiệu, bục thấp (ai cũng lên) và bục cao (chỉ Hổ); cửa đá; biển Đấu trí ghi nhớ sau cửa                        → cửa chuyển khu
  //  G Suối ngầm         suối rộng 650 (Hổ không vượt nổi kể cả nhảy kép + Dash): Hổ ngồi trên đầu Gấu, Gấu lội qua                    → CP5
  //  Khu mở rộng (ánh sáng điều khiển thông tin: bia `on` chỉ sáng khi có người giữ / bật đèn):
  //  H Đèn soi bia       Gấu giữ đèn, Hổ đọc và nhập trên bục cao                                       → cửa chuyển khu
  //  I Hai phòng kín     hai hành lang chồng nhau: Gấu đọc cho Hổ nhập, rồi đổi vai                     → CP6
  //  J Khúc ca pha lê    chuỗi 5 pha lê sáng lần lượt, bục chia hai phòng                               → cửa chuyển khu
  //  K Bậc thang ánh sáng Hổ bật đèn hiện bậc cho Gấu; hốc phụ có rương chung                           → CP7
  //  L Lối chông pha lê  hai bãi chông thụt khi có người giữ đèn ở một đầu                              → cửa chuyển khu
  //  M Đèn cho nhau      mỗi người giữ đèn soi bia của người kia                                        → CP8
  //  N Suối đèn ngầm     nhảy kép từ đầu Gấu lên bục giữa suối, bật đèn mở cổng                         → cửa chuyển khu
  //  O Ký ức trong tối   Hổ xem trên gờ, Gấu nhập chuỗi 5 ký hiệu                                       → CP9
  //  P Đại sảnh ánh sáng ba bia, ba cách thắp đèn, mật mã 5 ký hiệu                                     → lửa trại
  const W2_02 = zoneLevel({ id: 'W2-02', name: 'Mật mã trong bóng tối', start: [60, 20], hint: 'Kệ đá chia hai hành lang: mỗi người mở đường cho người kia (GIỮ CỬA, NÚT NẶNG).' }, [
    (z) => {
      z.name('Hai hành lang');
      z.hint('Kệ đá chia hai hành lang: mỗi người mở đường cho người kia (GIỮ CỬA, NÚT NẶNG).');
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
      z.hint('Bia dưới đất (Gấu) và bia trên gờ (Hổ), mỗi bia giữ nửa mã. Ghép lại, nhảy lên bục đúng thứ tự.');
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
      z.hint('Leo bậc đá lên lối trên. Nhánh phụ: ĐẶT HỘP mở hốc dưới. Vực: người qua trước giữ GIỮ CẦU.');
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
      z.hint('Đưa hộp từ gờ xuống bàn cân trái, xếp Gấu, Hổ, hộp cho bằng số cần: cầu đá hiện. Hộp kẹt: RESET HỘP.');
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
      z.hint('Bóng đen báo đá rơi: trú dưới mái, chạy khi đá vừa vỡ. Khe dưới cửa đá dẫn tới cần gạt.');
      z.plat(225, 262, 50, 16, 'roof'); z.plat(365, 262, 50, 16, 'roof');
      z.ob({ type: 'rocks', lanes: [180, 250, 320, 390, 460], pattern: [[0, 2, 4], [1, 3]], size: 34, top: 18, warn: 1, rest: 1.3 });
      const lv = z.lever(650, 361);
      z.wall(570, -300, 30, 640, '!' + lv);              // cửa đá, khe thấp 60 bên dưới (chỉ Hổ chui)
      z.item('w2b-e-crys-b', 'crystal', 250, 375, 'bear'); z.item('w2b-e-crys-t', 'crystal', 720, 290, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Bia ký ức');
      z.hint('Đá XEM hiện 4 ký hiệu vài giây. Nhảy lên bục đúng thứ tự; bục cao chỉ Hổ với tới.');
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
      z.hint('Suối quá rộng cho Hổ: ngồi trên đầu Gấu. Pha lê trên cao: Hổ nhảy thẳng lên từ đầu Gấu.');
      z.water(140, 650);
      z.item('w2b-g-crys-b', 'crystal', 300, 375, 'bear'); z.item('w2b-g-crys-t', 'crystal', 470, 200, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Đèn soi bia');
      z.hint('Gấu đứng GIỮ ĐÈN thì bia của Hổ mới sáng. Hổ đọc ba ký hiệu rồi nhảy lên các bục cao theo đúng thứ tự.');
      const hold = z.pad(60, 60, 'bear', 'GIỮ ĐÈN'); z.lamp(170, 110, hold);
      const xs = [420, 510, 600, 690], syms = ['moon', 'tri', 'sq', 'cir'];
      xs.forEach((x) => z.plat(x, 290, 44, 12, 'stone'));
      const code = z.puzzle({ id: 'w2b-light', type: 'code', input: 'tiger', seq: ['sq', 'moon', 'cir'], done: 'Đọc đúng dưới ánh đèn! Cổng đá đã mở',
        clue: { x: 220, w: 110, who: 'tiger', on: hold }, pads: xs.map((x, i) => ({ x, w: 44, y: 290, sym: syms[i] })) });
      z.gate(790, '!' + code);
      z.item('w2b-h-crys-b', 'crystal', 122, 300, 'bear'); z.item('w2b-h-crys-t', 'crystal', 370, 215, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Hai phòng kín');
      z.hint('Gấu ở hành lang dưới đọc bia cho Hổ nhập ở trên. Cửa mở thì đổi vai: Hổ đọc bia trên, Gấu nhập ở dưới.');
      z.wall(150, 220, 610, 24);                         // vách ngăn hai hành lang: mặt trên y 220 (chỉ Hổ lên được), dưới cao 156
      const a = z.puzzle({ id: 'w2b-twin-a', type: 'code', input: 'tiger', seq: ['tri', 'sq', 'cir'], done: 'Hổ nhập đúng! Cửa hành lang dưới đã mở',
        clue: { x: 200, w: 90, who: 'bear', by: 250 }, board: { x: 500, y: 130 }, pads: [190, 270, 350].map((x, i) => ({ x, w: 44, y: 170, sym: ['cir', 'tri', 'sq'][i] })) });
      [190, 270, 350].forEach((x) => z.plat(x, 170, 44, 12, 'stone'));
      z.wall(330, 244, 20, 156, '!' + a);
      const b = z.puzzle({ id: 'w2b-twin-b', type: 'code', input: 'bear', seq: ['moon', 'flower', 'tri'], done: 'Gấu nhập đúng! Cổng cuối đã mở',
        clue: { x: 640, w: 80, y: 220, who: 'tiger' }, board: { x: 522, y: 270 }, pads: [390, 500, 610].map((x, i) => ({ x, w: 44, y: 372, sym: ['tri', 'moon', 'flower'][i] })) });
      [390, 500, 610].forEach((x) => z.plat(x, 372, 44, 12, 'stone'));
      z.gate(800, '!' + b);
      z.lamp(110, 90, a); z.lamp(800, 110, b);
      z.item('w2b-i-crys-b', 'crystal', 700, 330, 'bear'); z.item('w2b-i-crys-t', 'crystal', 590, 150, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Khúc ca pha lê');
      z.hint('Đá XEM làm pha lê sáng lần lượt. Hổ chui sang phòng phải, Gấu ở phòng trái: nhảy lên bục đúng thứ tự đó.');
      const xs = [240, 350, 530, 640], syms = ['sq', 'moon', 'cir', 'tri'];
      xs.forEach((x) => z.plat(x, 340, 50, 12, 'stone'));
      const mem = z.puzzle({ id: 'w2b-song', type: 'memory', glow: true, show: { x: 110, w: 60 }, time: 6, input: 'any', seq: ['moon', 'tri', 'sq', 'cir', 'moon'], done: 'Khúc ca vang lên! Vách và cổng đã mở',
        pads: xs.map((x, i) => ({ x, w: 50, y: 340, sym: syms[i] })) });
      z.wall(450, -300, 24, 640, '!' + mem);             // vách giữa hai phòng, khe thấp 60 (chỉ Hổ)
      z.gate(780, '!' + mem);
      z.item('w2b-j-crys-b', 'crystal', 200, 300, 'bear'); z.item('w2b-j-crys-t', 'crystal', 730, 235, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Bậc thang ánh sáng');
      z.hint('Hổ lên bục cao BẬT ĐÈN: bậc pha lê hiện ra cho Gấu leo lên gờ. Hốc dưới gờ là đường phụ, có rương chung.');
      const l = (z.plat(230, 190, 90), z.lever(258, 151, 'BẬT ĐÈN'));
      z.bridge(380, 330, 70, l, 12, 'step'); z.bridge(470, 262, 70, l, 12, 'step');
      z.wall(560, 195, 200, 24); z.wall(744, 219, 16, 181);   // gờ đá cao 205 chắn đường; bên dưới là hốc cụt
      z.lamp(652, 290, l);
      z.item('w2b-k-chest', 'chest', 705, 380, 'both');
      z.item('w2b-k-crys-b', 'crystal', 610, 375, 'bear'); z.item('w2b-k-crys-t', 'crystal', 660, 110, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Lối chông pha lê');
      z.hint('Chông thụt xuống khi có người đứng GIỮ ĐÈN ở một trong hai đầu. Người qua trước giữ đèn cho người sau.');
      const p0 = z.pad(100, 50, 'any', 'GIỮ ĐÈN'), p1 = z.pad(430, 50, 'any', 'GIỮ ĐÈN'), p2 = z.pad(750, 50, 'any', 'GIỮ ĐÈN');
      z.ob({ type: 'spikes', x: 190, w: 220, down: p0 + '|' + p1 }); z.ob({ type: 'spikes', x: 505, w: 220, down: p1 + '|' + p2 });
      z.lamp(125, 150, p0); z.lamp(455, 150, p1); z.lamp(775, 150, p2);
      z.item('w2b-l-crys-b', 'crystal', 455, 300, 'bear'); z.item('w2b-l-crys-t', 'crystal', 615, 230, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Đèn cho nhau');
      z.hint('Đèn của Gấu soi bia trên gờ cho Hổ, đèn của Hổ soi bia dưới đất cho Gấu. Giữ đèn rồi ghép bốn ký hiệu.');
      z.plat(290, 170, 150);
      const pb = z.pad(200, 60, 'bear', 'GIỮ ĐÈN'), pt = z.pad(390, 44, 'tiger', 'GIỮ ĐÈN', 170);
      const xs = [480, 570, 660, 750], syms = ['cir', 'sq', 'tri', 'flower'];
      xs.forEach((x) => z.plat(x, 340, 44, 12, 'stone'));
      const code = z.puzzle({ id: 'w2b-swap', type: 'code', input: 'any', seq: ['flower', 'cir', 'tri', 'sq'], done: 'Ghép mã đúng! Cổng đá đã mở',
        clues: [{ x: 60, w: 100, who: 'bear', nums: [1, 2], on: pt }, { x: 295, w: 80, who: 'tiger', y: 170, by: 74, nums: [3, 4], on: pb }],
        pads: xs.map((x, i) => ({ x, w: 44, y: 340, sym: syms[i] })) });
      z.gate(828, '!' + code, 20);
      z.lamp(230, 240, pb); z.lamp(450, 100, pt);
      z.item('w2b-m-crys-b', 'crystal', 230, 300, 'bear'); z.item('w2b-m-crys-t', 'crystal', 412, 62, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Suối đèn ngầm');
      z.hint('Hổ ngồi đầu Gấu lội ra giữa suối, nhảy kép từ đầu Gấu lên bục BẬT ĐÈN để mở cổng, rồi đáp lại đầu Gấu.');
      z.water(140, 580);
      z.plat(330, 105, 90); const l = z.lever(358, 66, 'BẬT ĐÈN');
      z.gate(500, '!' + l); z.lamp(600, 110, l);
      z.item('w2b-n-crys-b', 'crystal', 620, 375, 'bear'); z.item('w2b-n-crys-t', 'crystal', 660, 210, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Ký ức trong tối');
      z.hint('Chỉ Hổ lên được đá XEM trên gờ. Hổ nhớ thứ tự pha lê sáng rồi báo cho Gấu nhảy lên bốn bục dưới.');
      z.plat(80, 232, 110);
      const xs = [300, 410, 520, 630], syms = ['tri', 'cir', 'moon', 'sq'];
      xs.forEach((x) => z.plat(x, 340, 44, 12, 'stone'));
      const mem = z.puzzle({ id: 'w2b-dark', type: 'memory', glow: true, show: { x: 100, w: 60, y: 232 }, time: 6, input: 'bear', seq: ['cir', 'sq', 'moon', 'tri', 'cir'], done: 'Nhớ trọn khúc cuối! Cổng đá đã mở',
        pads: xs.map((x, i) => ({ x, w: 44, y: 340, sym: syms[i] })) });
      z.gate(760, '!' + mem);
      z.item('w2b-o-crys-b', 'crystal', 255, 310, 'bear'); z.item('w2b-o-crys-t', 'crystal', 270, 215, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Đại sảnh ánh sáng');
      z.hint('Ba đèn, ba bia: Hổ BẬT ĐÈN trên cao, Gấu dậm công tắc, một người GIỮ ĐÈN. Hổ nhập đủ năm ký hiệu.');
      z.plat(40, 200, 90); const l = z.lever(70, 161, 'BẬT ĐÈN');
      z.plat(290, 170, 90);
      const s = z.slamPad(240, 50), h = z.pad(315, 50, 'any', 'GIỮ ĐÈN');
      const xs = [495, 568, 641, 714], syms = ['sq', 'moon', 'tri', 'cir'];
      xs.forEach((x) => z.plat(x, 340, 44, 12, 'stone'));
      const code = z.puzzle({ id: 'w2b-final', type: 'code', input: 'tiger', seq: ['tri', 'sq', 'cir', 'moon', 'tri'], done: 'Đại sảnh bừng sáng! Lối ra đã mở',
        clues: [{ x: 150, w: 80, who: 'bear', nums: [1, 2], on: l }, { x: 295, w: 80, who: 'tiger', y: 170, by: 74, nums: [3, 4], on: s }, { x: 410, w: 80, by: 155, nums: [5], on: h }],
        pads: xs.map((x, i) => ({ x, w: 44, y: 340, sym: syms[i] })) });
      z.gate(776, '!' + code, 20);
      z.lamp(265, 250, s); z.lamp(395, 250, h); z.lamp(870, 130, code);
      z.item('w2b-p-crys-b', 'crystal', 450, 300, 'bear'); z.item('w2b-p-crys-t', 'crystal', 335, 45, 'tiger');
      z.goal(820);
    },
  ]);
  //  W2-03 "Ai nặng hơn?" · 16 khu · 9 checkpoint · 6 cửa chuyển khu · Coin Rush (tùy chọn). Hệ thống cơ khí nhiều tầng: trọng lượng Gấu 3, Hổ 1, hộp 2.
  //  A Kho hộp đá        dốc trượt: Gấu đẩy hộp, hộp tự trượt xuống ĐẶT HỘP; Hổ nhảy kép lên bục gạt cần; cổng mở khi đủ cả hai          → CP1
  //  B Cân đá cổ         hộp nằm sau bàn cân: Gấu nhảy qua, đẩy ngược hộp lên bàn trái; Gấu bàn phải, Hổ trên hộp (3 = 2 + 1)         → CP2
  //  C Giếng đối trọng   Gấu đứng bệ đối trọng trái nâng Hổ lên tầng trên (Hổ tự nhảy không tới); Hổ đứng nút GỌI BỆ đưa bệ nâng chở Gấu lên → CP3
  //  D Bập bênh trong mỏ Hổ đứng đầu phải, Gấu nhảy lên đầu trái và dậm: Hổ được phóng lên bục cần gạt; cần mở cổng cho Gấu              → CP4
  //  E Cầu vận tải       cổng hẹn giờ cần NÚT NẶNG (Gấu) và NÚT CAO (Hổ) cùng lúc; bệ chở qua vực 500, gọi bệ ở hai bờ                → cửa chuyển khu
  //  F Hòm kho báu       rương chung trên tảng đá, Coin Rush (tùy chọn)                                                              → CP5
  //  G Cửa cân cuối      Gấu đứng trong hốc thấp: đọc bia (■ ▲ ●) và giữ cửa buồng nút cho Hổ; Hổ nhập trên ba bục; rương chung trên đá → cửa chuyển khu
  //  Khu mở rộng (công tắc ⚖ n: chỉ bật khi tải ĐÚNG bằng n; chốt latch giữ cửa mở; mọi hộp đều có RESET):
  //  H Cân đúng số       ⚖ 5 (Gấu + hộp) và ⚖ 1 (Hổ) cùng lúc                                            → CP6
  //  I Thang chở hộp     Hổ giữ nâng, bệ chở Gấu và hộp lên tầng trên                                     → cửa chuyển khu
  //  J Cầu thăng bằng    bập bênh dài qua vực: Hổ làm nghiêng trước, Gấu chạy qua kịp lúc                → CP7
  //  K Cửa đá nặng bốn   đẩy hộp rơi trúng ⚖ 2; Gấu cõng Hổ lên ⚖ 4                                      → cửa chuyển khu
  //  L Kho hai hộp       một hộp làm bậc, một hộp giữ cửa                                               → CP8
  //  M Phóng lên vách    dậm bập bênh phóng Hổ lên đỉnh vách giữ cửa cho Gấu                             → cửa chuyển khu
  //  N Kho cân bí mật    hai ⚖ 3; đường phụ ⚖ 6 hiện bậc tới rương chung                                 → cửa chuyển khu
  //  O Thang đối trọng sâu hộp làm đối trọng nâng Hổ, Gấu giữ NÚT NẶNG mở vách trên                       → CP9
  //  P Đại cân cổ        ⚖ 5 và ⚖ 3 cùng lúc với hai hộp                                                 → lửa trại
  const W2_03 = zoneLevel({ id: 'W2-03', name: 'Ai nặng hơn?', start: [80, 30], hint: 'Đẩy hộp xuống dốc, hộp tự trượt vào ĐẶT HỘP. Cần gạt trên bục cao. Hộp kẹt: RESET HỘP trên đỉnh dốc.' }, [
    (z) => {
      z.name('Kho hộp đá');
      z.hint('Đẩy hộp xuống dốc, hộp tự trượt vào ĐẶT HỘP. Cần gạt trên bục cao. Hộp kẹt: RESET HỘP trên đỉnh dốc.');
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
      z.hint('Đưa hộp lên bàn cân trái, rồi xếp hai bàn cho bằng số cần (Gấu 3, Hổ 1, hộp 2). Hộp kẹt: RESET HỘP.');
      const sc = z.puzzle({ id: 'w2c-scale', type: 'scale', a: { x: 200, w: 90 }, b: { x: 430, w: 90 }, need: 3, done: 'Cân bằng! Cổng đá đã mở' });
      z.plat(715, 345, 50, 12, 'stone'); const rs = z.pad(720, 40, 'any', 'RESET HỘP', 345);
      z.box(640, 350, rs);
      z.gate(780, '!' + sc);
      z.item('w2c-b-crys-b', 'crystal', 475, 290, 'bear'); z.item('w2c-b-crys-t', 'crystal', 245, 190, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Giếng đối trọng');
      z.hint('Bệ đối trọng: một bên nặng thì bên kia lên. Bệ nâng giữa chạy khi có người đứng nút GỌI BỆ.');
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
      z.hint('Bập bênh: Gấu dậm (S/⬇) đầu trái phóng Hổ lên bục cần gạt; cần gạt mở cổng cho Gấu.');
      z.ob({ type: 'seesaw', x: 300, y: 370, len: 300, amp: 26, h: 10, launch: 840, drift: 1.5 });
      z.plat(400, 40, 100);
      const lv = z.lever(450, 1);
      z.gate(640, '!' + lv);
      z.item('w2c-d-crys-b', 'crystal', 720, 300, 'bear'); z.item('w2c-d-crys-t', 'crystal', 545, 20, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cầu vận tải');
      z.hint('Cổng hẹn giờ: NÚT NẶNG + NÚT CAO cùng lúc, rồi chạy qua. Bệ ở mép vực tự chở sang; GỌI BỆ ở hai bờ.');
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
      z.hint('Rương chung trên tảng đá: cả hai cùng lên. Coin Rush: đứng vào biển để chơi, không bắt buộc.');
      z.plat(380, 320, 90);
      z.plat(150, 330, 60, 12, 'stone'); z.plat(260, 200, 70);
      z.item('w2c-f-chest', 'chest', 425, 300, 'both');
      z.item('w2c-f-crys-b', 'crystal', 180, 270, 'bear'); z.item('w2c-f-crys-t', 'crystal', 295, 130, 'tiger');
      z.mini({ id: 'w2c-rush', x: 620, w: 90, time: 30, coin: 10, spawn: [300, 640], exit: { x: 20, w: 110 }, coins: rushCoins() });
      z.cp();
    },
    (z) => {
      z.name('Buồng khóa đôi');
      z.hint('Hốc thấp chỉ Gấu chui vừa: đọc bia, giữ NÚT GIỮ CỬA. Hổ nhập ký hiệu trên bục đúng thứ tự.');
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
      z.pass();
    },
    (z) => {
      z.name('Cân đúng số');
      z.hint('Công tắc ⚖ chỉ bật khi tải ĐÚNG bằng số ghi: Gấu 3, Hổ 1, hộp 2. Bật cả hai cùng lúc thì cửa đá mở hẳn.');
      const a = z.scalePad(330, 110, 5), b = z.scalePad(560, 60, 1);
      z.plat(690, 345, 50, 12, 'stone'); z.box(180, 350, z.pad(695, 40, 'any', 'RESET HỘP', 345));
      const k = z.ob({ type: 'latch', on: a + '&' + b }); z.gate(770, '!' + k);
      z.item('w2c-h-crys-b', 'crystal', 385, 225, 'bear'); z.item('w2c-h-crys-t', 'crystal', 590, 215, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Thang chở hộp');
      z.hint('Gấu đẩy hộp lên bệ rồi đứng sau hộp; Hổ GIỮ NÂNG cho cả hai lên tầng trên. Đẩy hộp vào ĐẶT HỘP để mở cổng.');
      const h = z.pad(110, 50, 'tiger', 'GIỮ NÂNG');
      z.ob({ type: 'mover', mode: 'hold', a: [330, 400], b: [330, 260], w: 130, speed: 90, on: h, release: 'return', cargo: true });
      z.plat(460, 260, 240); const slot = z.pad(590, 80, 'box', 'ĐẶT HỘP', 260);
      z.plat(165, 330, 50, 12, 'stone'); z.box(220, 350, z.pad(170, 40, 'any', 'RESET HỘP', 330));
      z.gate(775, '!' + z.ob({ type: 'latch', on: slot }));
      z.item('w2c-i-crys-b', 'crystal', 500, 130, 'bear'); z.item('w2c-i-crys-t', 'crystal', 140, 200, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Cầu thăng bằng');
      z.hint('Cầu nghiêng dần về phía nặng, đừng đứng lâu. Hổ ra nửa xa trước để Gấu có thêm thời gian chạy qua.');
      z.ground([0, 180], [700, 150]);                    // khe 65 px mỗi bờ: không ai đứng gác cả bờ lẫn cầu đang hạ
      z.ob({ type: 'seesaw', x: 440, y: 400, len: 390, amp: 50, h: 12, launch: 600, drift: 1.2 });
      z.item('w2c-j-crys-b', 'crystal', 765, 300, 'bear'); z.item('w2c-j-crys-t', 'crystal', 555, 270, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cửa đá nặng bốn');
      z.hint('Đẩy hộp trên gờ rơi đúng xuống công tắc ⚖ 2. Công tắc ⚖ 4 cần Gấu cõng Hổ. Đủ cả hai thì cửa đá nâng lên.');
      const a = z.scalePad(260, 90, 4), b = z.scalePad(675, 75, 2);
      z.plat(430, 325, 70); z.plat(540, 250, 130); z.plat(120, 345, 50, 12, 'stone'); z.box(580, 200, z.pad(125, 40, 'any', 'RESET HỘP', 345));
      const k = z.ob({ type: 'latch', on: a + '&' + b }); z.gate(790, '!' + k);
      z.item('w2c-k-crys-b', 'crystal', 465, 210, 'bear'); z.item('w2c-k-crys-t', 'crystal', 605, 115, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Kho hai hộp');
      z.hint('Hổ GIỮ CỬA trên cao cho Gấu đẩy hộp thứ nhất tới chân gờ làm bậc. Hộp thứ hai vào ĐẶT HỘP giữ cửa cho Hổ.');
      z.plat(165, 195, 155); const h = z.pad(245, 60, 'tiger', 'GIỮ CỬA', 195), slot = z.pad(400, 70, 'box', 'ĐẶT HỘP');
      const rs = z.pad(170, 40, 'tiger', 'RESET HỘP', 195);
      z.box(150, 350, rs); z.box(300, 350, rs);
      z.gate(500, '!' + h + '&!' + slot, 20);
      z.wall(650, 285, 100, 115);
      z.item('w2c-l-crys-b', 'crystal', 700, 160, 'bear'); z.item('w2c-l-crys-t', 'crystal', 275, 70, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Phóng lên vách');
      z.hint('Gấu dậm đầu trái bập bênh phóng Hổ lên đỉnh vách. Hổ đứng GIỮ CỬA trên đó cho Gấu chui qua chân vách.');
      z.ob({ type: 'seesaw', x: 230, y: 370, len: 260, amp: 26, h: 10, launch: 840, drift: 1.5 });
      z.wall(460, 40, 90, 250); const h = z.pad(475, 60, 'any', 'GIỮ CỬA', 40);
      z.wall(495, 290, 20, 110, '!' + h);
      z.item('w2c-m-crys-b', 'crystal', 640, 300, 'bear'); z.item('w2c-m-crys-t', 'crystal', 700, 200, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Kho cân bí mật');
      z.hint('Hai công tắc ⚖ 3: Gấu một bên, Hổ cùng hộp một bên. Đường phụ ⚖ 6: cả hai và hộp lên một chỗ để tới rương.');
      const s6 = z.scalePad(160, 80, 6), a = z.scalePad(300, 70, 3), b = z.scalePad(470, 80, 3);
      z.plat(385, 200, 50, 12, 'stone'); z.box(175, 350, z.pad(390, 40, 'tiger', 'RESET HỘP', 200));
      const k = z.ob({ type: 'latch', on: a + '&' + b }), v = z.ob({ type: 'latch', on: s6 }); z.gate(590, '!' + k);
      z.bridge(630, 325, 60, v, 12, 'step'); z.plat(705, 250, 100); z.lamp(755, 90, v);
      z.item('w2c-n-chest', 'chest', 755, 230, 'both');
      z.item('w2c-n-crys-b', 'crystal', 420, 300, 'bear'); z.item('w2c-n-crys-t', 'crystal', 755, 140, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Thang đối trọng sâu');
      z.hint('Hổ vào giếng đứng lên bệ trước. Gấu đẩy hộp lên bệ kia, rồi đứng NÚT NẶNG mở vách trên cho Hổ gạt cần.');
      z.plat(60, 330, 80); z.plat(150, 260, 150); z.plat(460, 300, 50, 12, 'stone'); z.box(215, 210, z.pad(465, 40, 'any', 'RESET HỘP', 300));
      z.ob({ type: 'counter', a: { x: 300, w: 80, y: 260, d: 140 }, b: { x: 562, w: 58, y: 400, d: 270 }, min: 0, speed: 90, pulley: 50, cargo: true });
      const heavy = z.pad(440, 70, 'bear', 'NÚT NẶNG');
      z.plat(620, 130, 130); const l = z.lever(705, 91);
      z.wall(540, -300, 20, 640, '!' + l); z.wall(665, -300, 20, 430, '!' + heavy + '&!' + l);
      z.item('w2c-o-crys-b', 'crystal', 100, 230, 'bear'); z.item('w2c-o-crys-t', 'crystal', 720, 250, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Đại cân cổ');
      z.hint('Hai công tắc, hai hộp, hai người: ⚖ 5 và ⚖ 3 phải cùng đúng. Một hộp nằm trên gờ, đẩy nó rơi xuống trước.');
      const a = z.scalePad(250, 100, 5), b = z.scalePad(590, 90, 3);
      z.plat(110, 225, 50, 12, 'stone'); const rs = z.pad(115, 40, 'tiger', 'RESET HỘP', 225);
      z.box(150, 350, rs); z.plat(410, 330, 100); z.box(445, 280, rs);
      const k = z.ob({ type: 'latch', on: a + '&' + b }); z.gate(776, '!' + k, 20); z.lamp(300, 120, a); z.lamp(635, 120, b);
      z.item('w2c-p-crys-b', 'crystal', 300, 220, 'bear'); z.item('w2c-p-crys-t', 'crystal', 520, 200, 'tiger');
      z.goal(820);
    },
  ]);
  //  W2-04 "Hang động sụp đổ" · 17 khu · 10 checkpoint · 6 cửa chuyển khu · Trụ vững (mini game tùy chọn).
  //  A Vòm hang nứt          hai đoạn sàn dễ vỡ qua vực (Gấu nặng: nứt nhanh, phải đi liền một mạch; mọc lại sau 3 giây), đá nghỉ giữa; Gấu dậm ô ĐÁNH DẤU mở vách → CP1
  //  B Ba nhịp đá rơi        hai cụm đá có mái trú, cụm thứ ba dày: chỉ dừng khi có người giữ nút TẮT ĐÁ ở một trong hai đầu cụm        → CP2
  //  C Cửa thoát hiểm        bia tách hai tầng: số 1 dưới đất (Gấu đọc), số 2–3 trên gờ cao (Hổ đọc); Gấu nhập trên ba bục nặng; rương chung → CP3
  //  D Sàn nâng khẩn cấp     hai bệ nâng nối tiếp (đáy → tầng giữa → tầng trên), bệ chỉ đi lên khi có người giữ nút, thả là hạ   → cửa chuyển khu
  //  E Hốc thử thách đá      chông thò thụt theo nhịp (có báo trước); biển Trụ vững (tùy chọn)                                     → CP4
  //  F Nước tràn vào hang    Hổ lên bục cao gạt cần MỞ CỬA (có VAN XẢ); đá KÍCH HOẠT: nước dâng thì cửa thoát mở; Hổ ngồi đầu Gấu lội qua → CP5
  //  G Cầu cuối cùng         vực 640 (Hổ không tự vượt): cầu hiện khi có người giữ nút ở một bờ; rương chung trên cao               → cửa chuyển khu
  //  Khu mở rộng (mọi nguy hiểm có báo trước; chỗ hồi sinh nằm ngoài tầm mọi vật rơi / lăn):
  //  H Hầm rung chuyển       hai cụm đá, mái trú; Hổ gạt CHỐT TRẦN ngừng đá và mở cửa                       → CP6
  //  I Cầu rụng từng nhịp    chín nhịp cầu cao thấp, rụng dưới Gấu, đá nghỉ giữa                              → cửa chuyển khu
  //  J Đường đá lăn          tảng đá lăn theo chu kỳ, ba bệ trú cao                                         → CP7
  //  K Hốc trú ẩn            nghỉ: Gấu dậm phá vách, rương chung                                          → cửa chuyển khu
  //  L Sàn mỏng              chỉ Hổ đi được; Hổ hạ cầu đá cho Gấu                                         → CP8
  //  M Chông và đá           chông theo nhịp + cụm đá + mái trú                                          → cửa chuyển khu
  //  N Thang sập             ba bậc mục lên đỉnh vách                                                    → CP9
  //  O Bức vách kép          Hổ giữ TẮT ĐÁ, Gấu dậm vỡ hai lớp vách                                       → cửa chuyển khu
  //  P Đường chạy thoát      đá đổ sau lưng, vừa chạy vừa nhảy khe                                       → CP10
  //  Q Lối thoát cuối cùng   cầu rụng + CHỐT TRẦN + dậm vách + đá lăn                                     → lửa trại
  const W2_04 = zoneLevel({ id: 'W2-04', name: 'Hang động sụp đổ', start: [60, 15], hint: 'Sàn nứt vỡ nhanh dưới Gấu: đi một mạch, nghỉ trên đá giữa. Dậm (S/⬇) ô ĐÁNH DẤU để mở vách.' }, [
    (z) => {
      z.name('Vòm hang nứt');
      z.hint('Sàn nứt vỡ nhanh dưới Gấu: đi một mạch, nghỉ trên đá giữa. Dậm (S/⬇) ô ĐÁNH DẤU để mở vách.');
      z.ground([0, 150], [390, 80], [710, 140]);
      for (const x0 of [150, 470]) for (let j = 0; j < 4; j++) z.ob({ type: 'fragile', x: x0 + 60 * j, y: 400, w: 60, h: 16, bear: .85, tiger: 3, regrow: 3 });
      const sp = z.slamPad(720, 50);
      z.wall(780, -300, 24, 700, '!' + sp);
      z.item('w2d-a-crys-b', 'crystal', 430, 300, 'bear'); z.item('w2d-a-crys-t', 'crystal', 430, 150, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Ba nhịp đá rơi');
      z.hint('Bóng đen báo đá rơi: trú dưới mái. Cụm đá cuối chỉ dừng khi có người giữ nút TẮT ĐÁ.');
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
      z.hint('Bia tách đôi: Gấu đọc số 1 ở tầng dưới, Hổ đọc số 2–3 trên gờ. Gấu nhập trên ba bục nặng.');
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
      z.hint('Bệ nâng chỉ đi lên khi có người giữ GIỮ NÂNG, thả là hạ. Người lên trước giữ nút cho bạn.');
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
      z.hint('Chông thò thụt theo nhịp, rung trước khi bật: đi lúc chông vừa thụt. Trụ vững: không bắt buộc.');
      z.ob({ type: 'spikes', x: 200, w: 180, cycle: [1.4, 2], warn: .6 });
      z.plat(250, 250, 80);
      z.item('w2d-e-crys-b', 'crystal', 520, 300, 'bear'); z.item('w2d-e-crys-t', 'crystal', 290, 170, 'tiger');
      z.mini({ id: 'w2d-surv', type: 'survival', x: 620, w: 90, time: 40, pts: 5, rest: .6, warn: .9, fall: .45,
        waves: [[0, 2], [1, 3], [0, 1], [2, 3], [1, 2], [0, 3], [0, 2, 3], [1, 2, 3], [0, 1, 3], [0, 1, 2]] });
      z.cp();
    },
    (z) => {
      z.name('Nước tràn vào hang');
      z.hint('Đá KÍCH HOẠT làm nước dâng; cửa thoát chỉ mở khi nước dâng. Hổ ngồi đầu Gấu để qua. VAN XẢ rút nước.');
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
      z.name('Cầu vực sâu');
      z.hint('Cầu chỉ hiện khi có người đứng GIỮ CẦU: giữ cho nhau qua. Rương trên cao: Hổ ngồi đầu Gấu, Gấu nhảy.');
      z.ground([0, 120], [760, 90]);
      const p0 = z.pad(40, 60, 'any', 'GIỮ CẦU'), p1 = z.pad(770, 40, 'any', 'GIỮ CẦU');
      z.bridge(120, 400, 640, p0 + '|' + p1);
      z.item('w2d-g-chest', 'chest', 60, 260, 'both');
      z.item('w2d-g-crys-b', 'crystal', 440, 320, 'bear'); z.item('w2d-g-crys-t', 'crystal', 440, 300, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Hầm rung chuyển');
      z.hint('Trú dưới mái, đi ngay khi đá vừa rơi xong. Hổ chạy trước gạt CHỐT TRẦN: đá ngừng rơi, cửa mở cho Gấu.');
      z.plat(200, 262, 60, 16, 'roof'); z.plat(430, 262, 60, 16, 'roof');
      z.plat(660, 210, 100); const l = z.lever(700, 171, 'CHỐT TRẦN');
      z.ob({ type: 'rocks', lanes: [285, 335, 385], pattern: [[0, 2], [1], [0, 1, 2]], size: 34, top: 18, warn: 1, rest: 1, stop: l });
      z.ob({ type: 'rocks', lanes: [515, 550, 585, 620], pattern: [[0, 1, 2, 3], [1, 2]], size: 34, top: 18, warn: 1, rest: .9, delay: 2, stop: l });
      z.gate(795, '!' + l); z.dust(270, 130); z.dust(500, 140);
      z.item('w2d-h-crys-b', 'crystal', 460, 370, 'bear'); z.item('w2d-h-crys-t', 'crystal', 710, 90, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cầu rụng từng nhịp');
      z.hint('Mỗi nhịp cầu chỉ chịu Gấu một thoáng rồi rụng. Đi từng người, nhảy từng nhịp, nghỉ trên đá giữa.');
      z.ground([0, 130], [370, 90], [760, 90]);
      const seg = (x, y) => z.ob({ type: 'fragile', x, y, w: 60, h: 16, bear: .8, tiger: 2, regrow: 2.5 });
      seg(130, 400); seg(190, 375); seg(250, 350); seg(310, 375);
      seg(460, 400); seg(520, 370); seg(580, 340); seg(640, 370); seg(700, 400);
      z.dust(130, 240); z.dust(460, 300);
      z.item('w2d-i-crys-b', 'crystal', 415, 295, 'bear'); z.item('w2d-i-crys-t', 'crystal', 610, 170, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Đường đá lăn');
      z.hint('Đá lăn từ bên phải sau tiếng ⚠. Nhảy lên bệ đá cao cho nó lăn qua bên dưới, rồi chạy sang bệ kế tiếp.');
      z.plat(210, 330, 80); z.plat(400, 330, 80); z.plat(590, 330, 80);
      z.ob({ type: 'avalanche', kind: 'boulder', x0: 770, x1: 170, y: 400, r: 28, v: 260, rest: 1.5, warn: 1.1, alert: '', hit: 'Đá lăn trúng!' });
      z.item('w2d-j-crys-b', 'crystal', 440, 212, 'bear'); z.item('w2d-j-crys-t', 'crystal', 630, 150, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Hốc trú ẩn');
      z.hint('Chỗ nghỉ an toàn. Vách sau rất dày: Gấu lên gờ, dậm ô ĐÁNH DẤU để phá vách; phía sau có rương chung.');
      z.plat(120, 200, 130); z.plat(290, 325, 110);
      const sp = z.slamPad(320, 50, 325); z.wall(520, -300, 24, 700, '!' + sp);
      z.plat(620, 325, 110); z.lamp(675, 130, sp);
      z.item('w2d-k-chest', 'chest', 675, 305, 'both');
      z.item('w2d-k-crys-b', 'crystal', 385, 205, 'bear'); z.item('w2d-k-crys-t', 'crystal', 185, 80, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Sàn mỏng');
      z.hint('Sàn mỏng chịu được Hổ, Gấu chạm vào là vỡ. Hổ chạy trước gạt HẠ CẦU ĐÁ cho Gấu.');
      z.ground([0, 140], [560, 290]);
      for (let j = 0; j < 7; j++) z.ob({ type: 'fragile', light: true, x: 140 + 60 * j, y: 400, w: 60, h: 14, bear: .06, regrow: 2.5 });
      const l = z.lever(610, 361, 'HẠ CẦU ĐÁ'); z.bridge(140, 400, 420, l); z.gate(720, '!' + l);
      z.dust(200, 300);
      z.item('w2d-l-crys-b', 'crystal', 420, 290, 'bear'); z.item('w2d-l-crys-t', 'crystal', 290, 270, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Chông và đá');
      z.hint('Chông thụt theo nhịp, đá rơi theo cụm. Mái đá giữa hai thử thách là chỗ dừng an toàn.');
      z.ob({ type: 'spikes', x: 160, w: 120, cycle: [1.4, 1.8], warn: .7 });
      z.plat(320, 262, 80, 16, 'roof'); z.plat(585, 262, 70, 16, 'roof');
      z.ob({ type: 'rocks', lanes: [435, 490, 545], pattern: [[0, 2], [1], [0, 1, 2]], size: 34, top: 18, warn: 1, rest: 1 });
      z.ob({ type: 'spikes', x: 685, w: 120, cycle: [1.4, 1.8], warn: .7, delay: .6 }); z.dust(420, 140);
      z.item('w2d-m-crys-b', 'crystal', 360, 375, 'bear'); z.item('w2d-m-crys-t', 'crystal', 620, 160, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Thang sập');
      z.hint('Ba bậc thang mục dẫn lên đỉnh vách: Gấu đứng lâu là sập. Nhảy liền ba nhịp; bậc mọc lại sau ba giây.');
      const st = (x, y) => z.ob({ type: 'fragile', x, y, w: 90, h: 16, bear: 1, tiger: 3, regrow: 3 });
      st(140, 332); st(250, 266); st(360, 200);
      z.wall(470, 136, 130, 264); z.dust(140, 300);
      z.item('w2d-n-crys-b', 'crystal', 545, 28, 'bear'); z.item('w2d-n-crys-t', 'crystal', 700, 200, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Bức vách kép');
      z.hint('Đá rơi dày trên hai ô ĐÁNH DẤU. Hổ đứng TẮT ĐÁ che cho Gấu dậm vỡ từng lớp vách.');
      const p1 = z.pad(130, 50, 'tiger', 'TẮT ĐÁ'), s1 = z.slamPad(315, 50);
      z.ob({ type: 'rocks', lanes: [265, 299, 333, 367, 401], size: 34, top: 18, warn: .5, rest: .2, stop: p1 + '|' + s1 });
      z.wall(440, -300, 24, 700, '!' + s1);
      const p2 = z.pad(490, 50, 'tiger', 'TẮT ĐÁ'), s2 = z.slamPad(645, 50);
      z.ob({ type: 'rocks', lanes: [600, 634, 668, 702], size: 34, top: 18, warn: .5, rest: .2, stop: p2 + '|' + s2 });
      z.wall(750, -300, 24, 700, '!' + s2); z.dust(250, 160); z.dust(590, 130);
      z.item('w2d-o-crys-b', 'crystal', 220, 300, 'bear'); z.item('w2d-o-crys-t', 'crystal', 545, 220, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Đường chạy thoát');
      z.hint('Bước lên phiến ⚠ là đá đổ sau lưng! Nhảy qua hai khe tới đá an toàn. Ai chậm thì đợi đá lăn hết rồi chạy.');
      z.ground([0, 360], [445, 165], [695, 155]);
      const t = z.pad(200, 60, 'any', '⚠ ĐÁ ĐỔ');
      z.ob({ type: 'avalanche', kind: 'boulder', x0: 176, x1: 710, y: 400, r: 28, v: 168, trig: t, warn: 1.1, alert: 'Đá đổ! Chạy sang phải!', hit: 'Đá lăn trúng!' });
      z.dust(150, 150); z.dust(445, 160);
      z.item('w2d-p-crys-b', 'crystal', 402, 285, 'bear'); z.item('w2d-p-crys-t', 'crystal', 645, 250, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Lối thoát cuối cùng');
      z.hint('Hổ gạt CHỐT TRẦN cho đá ngừng rơi. Gấu qua cầu rụng, dậm vỡ vách, rồi cả hai né tảng đá cuối tới lửa trại.');
      z.ground([0, 130], [370, 590]);
      for (let j = 0; j < 4; j++) z.ob({ type: 'fragile', x: 130 + 60 * j, y: 400, w: 60, h: 16, bear: .8, tiger: 3, regrow: 2.5 });
      z.plat(200, 200, 100); const l = z.lever(240, 161, 'CHỐT TRẦN');
      const sp = z.slamPad(430, 50);
      z.ob({ type: 'rocks', lanes: [400, 434, 468], size: 34, top: 18, warn: .6, rest: .2, stop: l });
      z.wall(500, -300, 24, 700, '!' + sp);
      z.plat(590, 330, 80);
      z.ob({ type: 'avalanche', kind: 'boulder', x0: 735, x1: 600, y: 400, r: 28, v: 200, rest: 2.4, warn: 1.2, alert: '', hit: 'Đá lăn trúng!' });
      z.dust(380, 110); z.dust(560, 180);
      z.item('w2d-q-crys-b', 'crystal', 630, 212, 'bear'); z.item('w2d-q-crys-t', 'crystal', 250, 96, 'tiger');
      z.goal(820);
    },
  ]);
  //  W2-05 "Kho báu dưới lòng đất" · 18 khu · 10 checkpoint · 7 cửa chuyển khu · Coin Rush (tùy chọn). Hành trình tổng hợp của World 2, năm phần.
  //  Phần 1 · Khám phá: Ngã ba mỏ (CP1) → Lối mật ba mảnh (ba mảnh chìa mở cửa) → Sàn mục trên cao (dậm sàn thả hộp, CP2)
  //  Phần 2 · Mật mã: Cổng ba bia (CP3) → Hai hành lang ánh sáng (đèn người này mở lối người kia) → Bia ký ức cuối (CP4)
  //  Phần 3 · Cơ khí: Cơ cấu mỏ cổ (CP5) → Đường pha lê (bập bênh, rương chung) → Thang cân khổng lồ (hai hộp nâng Gấu, CP6) → Búa đá
  //  Phần 4 · Kho báu: Phòng kho báu (Coin Rush, CP7) → Cửa kho báu ba lớp (mã, cân, hai nút) → Cầu kho báu (kho báu 500, CP8)
  //  Phần 5 · Thoát hiểm: Hang bắt đầu rung → Hầm ngập (CP9) → Cầu sụp → Chạy đua với tảng đá (CP10) → Lối ra ánh sáng (lửa trại, tuyết báo trước World 3)
  const W2_05 = zoneLevel({ id: 'W2-05', name: 'Kho báu dưới lòng đất', start: [60, 20], hint: 'Ngã ba: mỗi lối mở đường cho lối kia (ĐẶT HỘP ở lối thấp, cần gạt ở lối cao).' }, [
    (z) => {
      z.name('Ngã ba mỏ');
      z.hint('Ngã ba: ĐẶT HỘP mở vách lối cao; lối cao dẫn tới cần gạt mở lối thấp. Hộp kẹt: RESET HỘP.');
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
      z.name('Lối mật ba mảnh');
      z.hint('Cửa cần đủ ba mảnh chìa. Gấu leo tảng đá, Hổ chui khe dưới đá, mảnh cuối nằm trên gờ cao.');
      z.plat(115, 328, 65); z.wall(200, 256, 230, 84);   // tảng đá: khe dưới cao 60 (chỉ Hổ), mặt trên y 256 (Gấu leo hai nhịp)
      z.plat(560, 180, 90);
      const g1 = z.item('w2e-i-key1', 'piece', 330, 222, 'bear'), g2 = z.item('w2e-i-key2', 'piece', 315, 376, 'tiger'), g3 = z.item('w2e-i-key3', 'piece', 605, 152);
      z.gate(790, '!' + g1 + '|!' + g2 + '|!' + g3); z.lamp(605, 80, g3);
      z.item('w2e-i-crys-b', 'crystal', 270, 130, 'bear'); z.item('w2e-i-crys-t', 'crystal', 370, 376, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Sàn mục trên cao');
      z.hint('Hộp nằm trên sàn nứt: Gấu dậm cho sàn sập, rồi đẩy hộp vào ĐẶT HỘP. Hổ gạt cần trên cao thì cửa mở.');
      z.plat(85, 325, 70); z.plat(170, 250, 80); z.crack(250, 250, 120, 16, true); z.plat(370, 250, 50);
      z.box(318, 200, z.pad(375, 40, 'tiger', 'RESET HỘP', 250));
      const slot = z.pad(470, 70, 'box', 'ĐẶT HỘP'); z.wall(552, 382, 14, 18); z.plat(560, 180, 90); const l = z.lever(595, 141);
      z.gate(720, '!' + z.ob({ type: 'latch', on: slot + '&' + l })); z.dust(250, 120);
      z.item('w2e-j-crys-b', 'crystal', 200, 135, 'bear'); z.item('w2e-j-crys-t', 'crystal', 605, 72, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cổng ba bia');
      z.hint('Ba bia đánh số, mỗi bia giữ một phần mã: bia 2 trên gờ, bia 3 bên kia vực. Nhập đủ thì cầu hạ.');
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
      z.name('Hai hành lang ánh sáng');
      z.hint('Hổ đi trên, Gấu đi dưới. Đèn của người này mở lối cho người kia: giữ đèn, chờ bạn qua, rồi đổi lượt.');
      z.wall(150, 220, 640, 24);   // dài tới tận cổng: Hổ đi vòng dưới đất không nhảy lên cần gạt từ bên phải được
      const u1 = z.pad(190, 50, 'tiger', 'GIỮ ĐÈN', 220), b1 = z.pad(370, 50, 'bear', 'GIỮ ĐÈN'), u2 = z.pad(430, 50, 'tiger', 'GIỮ ĐÈN', 220), b2 = z.pad(620, 60, 'bear', 'GIỮ ĐÈN');
      z.ob({ type: 'spikes', x: 225, w: 130, down: u1 }); z.ob({ type: 'spikes', x: 470, w: 130, down: u2 });
      z.wall(330, -300, 20, 520, '!' + b1); z.wall(580, -300, 20, 520, '!' + b2);
      const l = z.lever(670, 181); z.gate(790, '!' + l);
      z.lamp(215, 110, u1); z.lamp(395, 290, b1); z.lamp(455, 110, u2); z.lamp(650, 290, b2);
      z.item('w2e-k-crys-b', 'crystal', 420, 330, 'bear'); z.item('w2e-k-crys-t', 'crystal', 520, 110, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Bia ký ức cuối');
      z.hint('Đá XEM hiện chuỗi 5 ký hiệu: chia nhau nhớ. Nhảy lên bục đúng thứ tự; ký hiệu lặp thì nhảy lại bục đó.');
      const xs = [200, 310, 420, 530], syms = ['moon', 'tri', 'cir', 'sq'];
      xs.forEach((x) => z.plat(x, 340, 44, 12, 'stone'));
      const mem = z.puzzle({ id: 'w2e-mem', type: 'memory', show: { x: 70, w: 70 }, time: 5, input: 'any', seq: ['tri', 'sq', 'moon', 'cir', 'tri'], done: 'Nhớ trọn chuỗi cuối! Cửa đá đã mở',
        pads: xs.map((x, i) => ({ x, w: 44, y: 340, sym: syms[i] })) });
      z.gate(680, '!' + mem, 26);
      z.item('w2e-f-crys-b', 'crystal', 760, 300, 'bear'); z.item('w2e-f-crys-t', 'crystal', 760, 230, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cơ cấu mỏ cổ');
      z.hint('Bệ đối trọng đưa Hổ lên tầng giữa; cần KHÓA giữ bệ. GỌI BỆ chở Gấu lên. Cần gạt tầng trên mở cổng.');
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
      z.hint('Bập bênh: Gấu dậm đầu trái phóng Hổ lên đường trên. Cần gạt cuối đường trên mở lối dưới cho Gấu.');
      z.ob({ type: 'seesaw', x: 250, y: 370, len: 300, amp: 26, h: 10, launch: 840, drift: 1.5 });
      z.plat(330, 40, 280);
      const lv = z.lever(570, 1);
      z.wall(640, -300, 26, 700, '!' + lv);
      z.plat(700, 330, 80);
      z.item('w2e-d-chest', 'chest', 740, 310, 'both');
      z.item('w2e-d-crys-b', 'crystal', 560, 300, 'bear'); z.item('w2e-d-crys-t', 'crystal', 470, 10, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Thang cân khổng lồ');
      z.hint('Hổ giữ CHỐT CÂN. Gấu đẩy cả hai hộp lên bệ trái rồi sang bệ phải. Thả chốt: hai hộp nặng hơn Gấu!');
      z.plat(95, 330, 60); z.plat(130, 258, 260);
      z.plat(215, 335, 50, 12, 'stone');
      const rs = z.pad(220, 40, 'tiger', 'RESET HỘP', 335), hold = z.pad(290, 50, 'tiger', 'CHỐT CÂN');
      z.box(195, 208, rs); z.box(312, 208, rs);
      z.ob({ type: 'counter', a: { x: 390, w: 130, y: 258, d: 142 }, b: { x: 560, w: 88, y: 400, d: 200 }, min: 0, speed: 80, pulley: 40, lock: hold, cargo: true });
      z.wall(650, 200, 40, 200);
      z.item('w2e-l-crys-b', 'crystal', 670, 80, 'bear'); z.item('w2e-l-crys-t', 'crystal', 760, 210, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Búa đá');
      z.hint('Hổ giữ nút nâng Gấu lên gờ dậm vỡ vách đầu, rồi GIỮ CHÔNG thụt xuống để Gấu dậm vỡ vách sau.');
      const h = z.pad(110, 50, 'tiger', 'GIỮ NÂNG');
      z.ob({ type: 'mover', mode: 'hold', a: [190, 400], b: [190, 250], w: 110, speed: 100, on: h, release: 'return' });
      z.plat(300, 250, 130); const s1 = z.slamPad(345, 50, 250); z.wall(470, -300, 24, 700, '!' + s1);
      const g = z.pad(510, 44, 'tiger', 'GIỮ CHÔNG'), s2 = z.slamPad(630, 50);
      z.ob({ type: 'spikes', x: 575, w: 150, down: g + '|' + s2 }); z.wall(750, -300, 24, 700, '!' + s2); z.dust(560, 170);
      z.item('w2e-m-crys-b', 'crystal', 405, 130, 'bear'); z.item('w2e-m-crys-t', 'crystal', 535, 215, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Phòng kho báu');
      z.hint('Phòng kho báu: pha lê trên các bục. Biển Coin Rush: cả hai đứng vào để chơi 30 giây, không bắt buộc.');
      z.plat(140, 330, 70); z.plat(300, 210, 70);
      z.item('w2e-e-crys-b', 'crystal', 175, 270, 'bear'); z.item('w2e-e-crys-t', 'crystal', 335, 140, 'tiger');
      z.mini({ id: 'w2e-rush', x: 600, w: 90, time: 30, coin: 10, spawn: [300, 640], exit: { x: 20, w: 110 }, coins: rushCoins() });
      z.cp();
    },
    (z) => {
      z.name('Cửa kho báu ba lớp');
      z.hint('Lớp 1: Gấu đọc bia, Hổ nhập. Lớp 2: công tắc ⚖ 3 cần Hổ đứng trên hộp. Lớp 3: hai nút cùng lúc.');
      const xs = [130, 195, 260], syms = ['flower', 'sq', 'moon'];
      xs.forEach((x) => z.plat(x, 340, 36, 12, 'stone'));
      const code = z.puzzle({ id: 'w2e-vault', type: 'code', input: 'tiger', seq: ['sq', 'moon', 'flower'], done: 'Lớp cửa thứ nhất đã mở!',
        clue: { x: 20, w: 90, who: 'bear' }, board: { x: 245, y: 150 }, pads: xs.map((x, i) => ({ x, w: 36, y: 340, sym: syms[i] })) });
      z.wall(320, -300, 22, 700, '!' + code);
      const w = z.scalePad(490, 80, 3); z.plat(355, 200, 50, 12, 'stone'); z.box(420, 350, z.pad(360, 40, 'tiger', 'RESET HỘP', 200));
      const k2 = z.ob({ type: 'latch', on: w }); z.wall(590, -300, 22, 700, '!' + k2);
      const pb = z.pad(640, 60, 'bear', 'NÚT NẶNG'); z.plat(705, 200, 70); const pt = z.pad(715, 50, 'tiger', 'NÚT CAO', 200);
      const k3 = z.ob({ type: 'latch', on: pb + '&' + pt }); z.gate(790, '!' + k3);
      z.lamp(331, 60, code); z.lamp(601, 60, k2); z.lamp(801, 60, k3);
      z.item('w2e-n-crys-b', 'crystal', 670, 300, 'bear'); z.item('w2e-n-crys-t', 'crystal', 740, 95, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Cầu kho báu');
      z.hint('Mỗi cầu cần một người giữ nút. Cổng hẹn giờ: NÚT NẶNG + NÚT CAO cùng lúc, rồi chạy. Kho báu lớn ngay sau cổng!');
      z.ground([0, 110], [350, 80], [670, 180]);        // hai vực 240: Gấu nhảy sát mép nhất cũng không qua (tới 230), cầu phải có người giữ
      const p0 = z.pad(20, 40, 'any', 'GIỮ CẦU 1'), p1 = z.pad(360, 50, 'any', 'GIỮ CẦU 2'), p2 = z.pad(670, 25, 'any', 'GIỮ CẦU 2');
      z.bridge(110, 400, 240, p0, 16); z.bridge(430, 400, 240, p1 + '|' + p2, 16);
      const pa = z.pad(696, 44, 'bear', 'NÚT NẶNG');
      z.plat(690, 230, 60); const pb = z.pad(695, 50, 'any', 'NÚT CAO', 230);
      z.ob({ type: 'tgate', x: 768, y: -300, w: 24, h: 700, open: pa + '&' + pb, time: 4 });
      z.item('w2e-h-treasure', 'chest', 820, 380, 'both', 500);   // kho báu lớn: 500 điểm chung
      z.item('w2e-h-crys-b', 'crystal', 220, 320, 'bear'); z.item('w2e-h-crys-t', 'crystal', 405, 300, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Hang bắt đầu rung');
      z.hint('Hang bắt đầu sập! Đá rơi lan dần từ trái sang phải: chạy ngay sau đợt đá, nhảy qua hai khe.');
      z.ground([0, 310], [400, 180], [670, 180]);
      const wave = (lanes, delay) => z.ob({ type: 'rocks', lanes, size: 34, top: 18, warn: 1, rest: 2.6, delay });
      wave([170, 220, 270], 1); wave([430, 485, 540], 2.2); wave([700, 750], 3.4);
      z.dust(150, 150); z.dust(400, 180); z.dust(670, 110);
      z.item('w2e-o-crys-b', 'crystal', 355, 290, 'bear'); z.item('w2e-o-crys-t', 'crystal', 625, 240, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Hầm ngập');
      z.hint('Hổ ngồi đầu Gấu qua suối. Đá KÍCH HOẠT làm nước dâng đẩy bệ nổi lên lối thoát; VAN XẢ rút nước.');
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
      z.name('Cầu sụp');
      z.hint('Nhịp cầu mục rụng sau lưng, giữa vực chỉ có một bệ treo chạy qua lại. Đợi bệ tới gần rồi hãy bước lên cầu.');
      z.ground([0, 130], [740, 110]);
      for (const x of [130, 190, 570, 630, 690]) z.ob({ type: 'fragile', x, y: 400, w: x === 690 ? 50 : 60, h: 16, bear: .9, tiger: 2.5, regrow: 2.5 });
      z.ob({ type: 'mover', mode: 'auto', a: [252, 400], b: [448, 400], w: 120, speed: 90, dwell: 1.6 });
      z.dust(130, 120); z.dust(570, 170);
      z.item('w2e-p-crys-b', 'crystal', 508, 295, 'bear'); z.item('w2e-p-crys-t', 'crystal', 285, 190, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Chạy đua với tảng đá');
      z.hint('Phiến ⚠ làm tảng đá lớn đổ sau lưng! Chạy, nhảy qua chông, qua khe, rồi chông nữa. Tới đá an toàn là thoát.');
      z.ground([0, 460], [545, 305]);
      const t = z.pad(180, 50, 'any', '⚠ ĐÁ ĐỔ');
      z.ob({ type: 'avalanche', kind: 'boulder', x0: 160, x1: 740, y: 400, r: 30, v: 168, trig: t, warn: 1.2, alert: 'Tảng đá lớn đổ xuống! Chạy!', hit: 'Đá lăn trúng!' });
      z.ob({ type: 'spikes', x: 320, w: 56 }); z.ob({ type: 'spikes', x: 650, w: 56 });
      z.dust(130, 200); z.dust(545, 200);
      z.item('w2e-q-crys-b', 'crystal', 502, 285, 'bear'); z.item('w2e-q-crys-t', 'crystal', 350, 250, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Lối ra ánh sáng');
      z.hint('Cửa hang cuối: Gấu đứng NÚT NẶNG, Hổ đứng NÚT CAO. Ngoài kia gió lạnh thổi về từ Thung lũng băng giá…');
      z.ob({ type: 'spikes', x: 160, w: 110, cycle: [1.3, 1.9], warn: .7 }); z.dust(120, 200);
      const pb = z.pad(330, 60, 'bear', 'NÚT NẶNG'); z.plat(420, 190, 90); const pt = z.pad(435, 60, 'tiger', 'NÚT CAO', 190);
      const k = z.ob({ type: 'latch', on: pb + '&' + pt }); z.gate(540, '!' + k);
      z.lamp(360, 120, pb); z.lamp(465, 40, pt); z.lamp(640, 110, k); z.lamp(740, 90, k); z.snow(570, 390);
      z.item('w2e-r-crys-b', 'crystal', 660, 300, 'bear'); z.item('w2e-r-crys-t', 'crystal', 700, 200, 'tiger');
      z.goal(820);
    },
  ]);
  const world2 = [W2_01, W2_02, W2_03, W2_04, W2_05];
  world2.forEach((l) => { l.group = 'w2'; l.world = 2; l.skills = l.skills || ['slam', 'dj', 'dash']; });

  // ---- Replayability · World 2: biến thể ĐÃ KIỂM CHỨNG cho 5 mật mã, 3 ghi nhớ, Memory Battle và 3 cân (Randomized Puzzle Engine trong engine.js). ----
  // Mật mã / ghi nhớ: đổi ĐỒNG BỘ ký hiệu trên từng nút (vị trí nút giữ nguyên hình học) và chuỗi đáp án; bia (kể cả bia nhiều phần `nums`) vẽ từ chính chuỗi đó.
  // `ans` = thứ tự VỊ TRÍ nút phải bước (đáp án thực tế): các biến thể khác nhau ở `ans`, không chỉ ở ký hiệu. Loại thứ tự đi một mạch trái→phải / phải→trái.
  // Sinh bằng PRNG cố định theo id (không Math.random): danh mục biến thể là dữ liệu cố định, test kiểm từng cái bằng input thật.
  const rngOf = (id) => { let a = [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const shuf = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // pads: danh sách nút (vị trí cố định); len: độ dài chuỗi; rep: cho phép ký hiệu lặp (không lặp liền nhau, dùng đủ mọi ký hiệu). Trả về [{ seq, syms (ký hiệu theo chỉ số nút), ans }].
  function symSets(id, pads, len, rep, K) {
    const r = rngOf(id), syms = pads.map((p) => p.sym), byX = pads.map((p, k) => k).sort((a, b) => pads[a].x - pads[b].x), out = [], seen = new Set();
    for (let n = 0; out.length < K && n < 20000; n++) {
      const perm = shuf(syms, r); let seq;
      if (!rep) seq = shuf(syms, r).slice(0, len);
      else { seq = []; while (seq.length < len) { const x = syms[Math.floor(r() * syms.length)]; if (seq[seq.length - 1] !== x) seq.push(x); } if (new Set(seq).size < syms.length) continue; }
      const pos = seq.map((x) => byX.indexOf(perm.indexOf(x)));
      if (len >= 3 && (pos.every((p, j) => !j || p > pos[j - 1]) || pos.every((p, j) => !j || p < pos[j - 1]))) continue;
      const ans = pos.join('');
      if (seen.has(ans)) continue;
      seen.add(ans); out.push({ seq, syms: perm, ans });
    }
    return out;
  }
  const withSyms = (pads, syms) => pads.map((p, k) => ({ ...p, sym: syms[k] }));
  function varyCode(q, K = 8) {
    const v = symSets(q.id, q.pads, q.seq.length, new Set(q.seq).size < q.seq.length, K).map((o) => ({ seq: o.seq, pads: withSyms(q.pads, o.syms), ans: o.ans }));
    return { ...q, ...v[0], vary: v.slice(1) };
  }
  function varyMemoBattle(m, K = 8) {
    const v = symSets(m.id, m.padsB, m.seq.length, false, K).map((o) => ({ seq: o.seq, padsB: withSyms(m.padsB, o.syms), padsT: withSyms(m.padsT, o.syms), ans: o.ans }));
    return { ...m, ...v[0], vary: v.slice(1) };
  }
  // Cân: mẫu HỢP LỆ dùng đúng vị trí hộp hiện tại (hộp luôn lên bàn A). Khối lượng vật lý toàn hệ thống không đổi (Gấu 3, Hổ 1, hộp 2); chỉ đổi số cần và đá đặt sẵn.
  //   0: A = hộp 2 + Hổ 1      | B = Gấu 3           (cần 3)
  //   1: A = hộp 2 + đá 1      | B = Gấu 3           (cần 3, Hổ KHÔNG lên)
  //   2: A = hộp 2 + đá 2      | B = Gấu 3 + Hổ 1 (Hổ ngồi trên đầu Gấu)   (cần 4)
  //   3: A = hộp 2 + Gấu 3 (Gấu đứng trên hộp) | B = đá 4 + Hổ 1   (cần 5)
  const SCALE_PATTERNS = [{ need: 3 }, { need: 3, ba: 1 }, { need: 4, ba: 2 }, { need: 5, bb: 4 }];
  function varyScale(q) {
    const v = SCALE_PATTERNS.map((p, k) => ({ need: p.need, a: { ...q.a, ...(p.ba ? { base: p.ba } : {}) }, b: { ...q.b, ...(p.bb ? { base: p.bb } : {}) }, ans: 'cân-' + k }));
    return { ...q, ...v[0], vary: v.slice(1) };
  }
  world2.forEach((l) => {
    l.puzzles = (l.puzzles || []).map((q) => (q.type === 'scale' ? varyScale(q) : varyCode(q)));
    if (l.mini && l.mini.type === 'memory') l.mini = varyMemoBattle(l.mini);
  });
  // ---- Adventure · World 3 "Thung lũng băng giá" (group 'w3'): 5 màn dựng theo KHU như World 2, xem docs/WORLD3.md. ----
  // Vật lý mới chỉ có ở dữ liệu World 3: băng trơn (terrain kind 'ice' + grip / gripB / gripT), băng chịu tải (fragile `light`), nút xoay (dial), gương (beam),
  // mảnh tinh thể (shards), cầu tuyết (snowball), tuyết lở (avalanche), nhũ băng (icicle), bệ nổi (mover `max`), chốt (latch). Bông tuyết: 100 điểm, chia đều hai vai.
  const ICE = { kind: 'ice', gripB: 380, gripT: 520, pull: 260 }, SNOW = { kind: 'snow' };
  //  W3-01 "Những bước chân trên tuyết" · 17 khu · 9 checkpoint · 7 cửa chuyển khu · Ice Race (tùy chọn). Khu 8–16: docs/WORLD3-EXPANSION.md.
  //  A Đồi tuyết          đồi tuyết → dốc băng; Gấu đẩy hộp sát gờ làm bậc; Hổ lên bục cao gạt cần mở cổng; GỌI HỘP ở chân dốc        → CP1
  //  B Dốc băng           dốc băng + mặt băng trơn, bãi tuyết phanh trước vực; Hổ nhảy qua vực gạt cần bắc cầu cho Gấu                → cửa chuyển khu
  //  C Công tắc cuối dốc  vực 680 (Hổ không tự vượt): Gấu giữ NÚT CẦU, Hổ qua cầu gạt CHỐT CẦU ở bờ xa → cầu ở lại cho Gấu           → CP2
  //  D Cầu băng nứt       ba tấm băng mỏng (Hổ đi thoải mái, Gấu nứt sau 1,1 s), đảo đá xen giữa; Hổ qua trước gạt cần hiện cầu đá  → CP3
  //  E Quả cầu tuyết      Hổ xoay hai nút (CẦU GỖ phủ rãnh, THANH CHẮN mở); Gấu đẩy cầu tuyết lăn phá vách băng; GỌI CẦU             → CP4
  //  F Giải đố dẫn đường  ba đoạn băng hai tầng trên hồ; Hổ đứng đài quan sát đọc bản đồ (DƯỚI · TRÊN · DƯỚI), Gấu đi đúng tầng       → CP5
  //  G Đua trượt băng     biển Ice Race (tùy chọn), rương chung trên gờ tuyết                                                       → cửa chuyển khu
  //  H Lửa trại (khu 17)  trạm nghỉ nhỏ giữa tuyết                                                                                → lửa trại

  // Ice Race v2: biến thể = vị trí vùng tăng tốc (k 1,45) và tuyết dày (k 0,55) trên cùng đường đua (toạ độ trong làn). Mỗi biến thể có một tuyến nhanh khác:
  //   Tuyến nhanh nhất đổi theo biến thể: vùng tuyết dày nằm dưới bục → lên bục tắt; vùng tăng tốc nằm dưới bục → đi dưới.
  const RACE_ZONES = [
    // vùng không bao giờ phủ 278–322 (ô THOÁT 282–318)
    [{ x: 160, w: 115, k: 1.5 }, { x: 322, w: 93, k: 0.45 }],    // tuyết dày dưới bục → lên bục tắt
    [{ x: 170, w: 105, k: 0.45 }, { x: 322, w: 93, k: 1.6 }],    // tăng tốc dưới bục → đi dưới; tuyết dày cuối dốc → nhảy xa qua
    [{ x: 322, w: 93, k: 1.6 }, { x: 236, w: 42, k: 0.45 }],     // tuyết dày ngắn ngay chân dốc, tăng tốc dưới bục
    [{ x: 60, w: 70, k: 1.5 }, { x: 322, w: 93, k: 0.45 }],      // tăng tốc đầu dốc, tuyết dày dưới bục → lên bục
  ];
  const raceVary = (m) => ({ ...m, course: 'downhill', zones: RACE_ZONES[0], ans: 'tuyến-0', vary: RACE_ZONES.slice(1).map((zones, k) => ({ zones, ans: 'tuyến-' + (k + 1) })) });

  // Replayability · World 3: ô băng hai tầng (bản đồ / dò băng). Mỗi đoạn đúng MỘT tầng chắc; biến thể = mẫu tầng chắc của 3 đoạn (2³ = 8 mẫu, mẫu gốc là biến thể 0).
  // Mọi ô và bản đồ cùng khóa `key` → luôn cùng biến thể (bản đồ ghi đúng mẫu ô). ans: chuỗi D/T (dưới/trên) — đáp án thực tế.
  // n đoạn → 2ⁿ mẫu (World 3: 3 đoạn = 8 mẫu, thứ tự giữ nguyên như trước; World 4 đường chìm: 4 đoạn = 16 mẫu)
  const tilePats = (n) => Array.from({ length: 1 << n }, (_, m) => Array.from({ length: n }, (_, k) => ((m >> (n - 1 - k)) & 1 ? 'T' : 'D')).join(''));
  const tileOrder = (orig) => [orig, ...tilePats(orig.length).filter((p) => p !== orig)];
  const patOf = (safe) => safe.map(([lo]) => (lo ? 'D' : 'T')).join('');
  function tileVar(key, safe) {   // → { pats, tile(k, upper) → { vkey, safe?, vary }, lines → [dòng bản đồ] }
    const pats = tileOrder(patOf(safe));
    const safeAt = (pat, k, up) => pat[k] === (up ? 'T' : 'D');
    return {
      pats,
      tile: (k, up) => ({ vkey: key, ...(safeAt(pats[0], k, up) ? { safe: true } : {}), ans: pats[0], vary: pats.slice(1).map((pat) => ({ safe: safeAt(pat, k, up), ans: pat })) }),
      // a, b: chỉ ghi các đoạn [a, b) (World 4: bản đồ chia đôi, mỗi người giữ một nửa)
      sign: (q, a = 0, b = safe.length) => { const ln = (pat) => [...pat].map((c, k) => (k + 1) + ' · ' + (c === 'D' ? 'DƯỚI' : 'TRÊN')).slice(a, b);
        return { ...q, vkey: key, lines: ln(pats[0]), ans: pats[0], vary: pats.slice(1).map((pat) => ({ lines: ln(pat), ans: pat })) }; },
    };
  }
  // Khối dùng chung cho các khu mở rộng World 3 (toạ độ theo khu).
  const callBox = (z, label = 'GỌI KHỐI') => { z.plat(95, 345, 50, 12, 'stone'); return z.pad(100, 40, 'any', label, 345); };   // nút đưa khối về chỗ cũ, trên bệ đá: phải nhảy lên mới bấm
  const thinIce = (z, x, w, bear = 1.18, regrow = 2.6) => z.ob({ type: 'fragile', x, y: 400, w, light: true, bear, regrow, skin: 'ice' });   // Hổ đứng bao lâu cũng được; Gấu `bear` giây là vỡ
  const W3_01 = zoneLevel({ id: 'W3-01', name: 'Những bước chân trên tuyết', start: [100, 40], hint: 'Đồi tuyết dẫn xuống dốc băng trơn. Gấu đẩy hộp sát gờ đá rồi trèo lên; Hổ nhảy lên bục cao gạt cần mở cổng.' }, [
    (z) => {
      z.name('Đồi tuyết');
      z.hint('Dốc băng trơn: thả nút sớm, tuyết chân dốc giúp phanh. Hộp giúp Gấu lên gờ; cần gạt trên bục cao.');
      z.terrain([[150, 400], [260, 330], [380, 330]], SNOW);
      z.terrain([[380, 330], [560, 400]], ICE);
      z.plat(575, 345, 50, 12, 'stone'); const rs = z.pad(580, 40, 'any', 'GỌI HỘP', 345);
      z.box(640, 350, rs);
      z.wall(700, 290, 100, 110);                        // gờ tuyết cao 110: Gấu cần hộp làm bậc
      z.plat(730, 180, 70); const l = z.lever(749, 141); // bục cao của Hổ
      z.gate(830, '!' + l, 24, 'ice');
      z.item('w3a-a-fl-b', 'flake', 320, 220, 'bear'); z.item('w3a-a-fl-t', 'flake', 280, 120, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Dốc băng');
      z.hint('Trượt xuống mặt băng: bãi tuyết trước vực luôn giữ chân lại. Cần gạt bên kia vực bắc cầu cho Gấu.');
      z.ground([0, 560], [800, 160]); z.lake(560, 240);
      z.terrain([[90, 400], [190, 330], [230, 330]], SNOW);
      z.terrain([[230, 330], [420, 400], [520, 400]], ICE);
      const l = z.lever(818, 361, 'BẮC CẦU');
      z.bridge(560, 400, 240, l, 14, 'ice');
      z.item('w3a-b-fl-b', 'flake', 210, 220, 'bear'); z.item('w3a-b-fl-t', 'flake', 680, 230, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Công tắc cuối dốc');
      z.hint('Hồ quá rộng cho Hổ. NÚT CẦU giữ cầu băng; CHỐT CẦU ở bờ xa giữ cầu lại. Cầu nhấp nháy là sắp thu.');
      z.ground([0, 150], [830, 130]); z.lake(150, 680);
      const p = z.pad(100, 50, 'bear', 'NÚT CẦU'), l = z.lever(845, 361, 'CHỐT CẦU');
      z.bridge(150, 400, 680, p + '|' + l, 14, 'ice');
      z.item('w3a-c-fl-b', 'flake', 875, 285, 'bear'); z.item('w3a-c-fl-t', 'flake', 490, 225, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cầu băng nứt');
      z.hint('Băng mỏng chịu được Hổ nhưng nứt dưới Gấu sau khoảng một giây. Cần gạt bên kia hiện cầu đá.');
      z.ground([0, 200], [360, 60], [580, 60], [760, 200]); z.lake(200, 160); z.lake(420, 160); z.lake(640, 120);
      for (const [x, w] of [[200, 160], [420, 160], [640, 120]]) z.ob({ type: 'fragile', x, y: 400, w, light: true, bear: 1.1, regrow: 3, skin: 'ice' });
      const l = z.lever(800, 361, 'CẦU ĐÁ');
      z.bridge(200, 400, 560, l, 16, 'stone');
      z.item('w3a-d-fl-b', 'flake', 390, 285, 'bear'); z.item('w3a-d-fl-t', 'flake', 500, 230, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Quả cầu tuyết');
      z.hint('Hai đá xoay điều khiển CẦU GỖ và THANH CHẮN (nấc đầu đổi mỗi lượt). Gấu đẩy cầu tuyết phá vách băng.');
      z.ground([0, 430], [500, 460]);
      z.plat(430, 456, 70, 14, 'snow'); z.wall(420, 400, 10, 70); z.wall(500, 400, 10, 70);   // rãnh nông (đáy 456, vách hai bên): rơi xuống thì nhảy lên lại được; quả cầu lọt rãnh thì nằm ngang mặt đất
      z.plat(640, 345, 60, 12, 'stone'); const rs = z.pad(645, 50, 'any', 'GỌI CẦU', 345);   // nút gọi lại cầu: trên bệ đá, phải nhảy lên mới bấm
      z.plat(285, 300, 60, 12, 'stone'); const d1 = z.ob({ type: 'dial', x: 290, w: 50, y: 300, who: 'tiger', n: 2, start: 0, ok: 1, names: ['RÃNH HỞ', 'CẦU GỖ'], vkey: 'w3a-ball', ans: 'xoay cả hai', vary: [{ start: 1, ans: 'chỉ thanh chắn' }, { start: 0, ans: 'chỉ cầu gỗ' }] });
      z.plat(525, 300, 60, 12, 'stone'); const d2 = z.ob({ type: 'dial', x: 530, w: 50, y: 300, who: 'tiger', n: 2, start: 1, ok: 1, names: ['MỞ', 'CHẮN'], vkey: 'w3a-ball', ans: 'xoay cả hai', vary: [{ start: 1, ans: 'chỉ thanh chắn' }, { start: 0, ans: 'chỉ cầu gỗ' }] });   // Replayability: trạng thái đầu của hai đá xoay đổi theo lượt (không bao giờ cả hai đã đúng)
      z.bridge(430, 400, 70, d1, 14, 'plank');
      z.wall(610, 290, 18, 110, d2, 'bar');
      z.breaker({ type: 'snowball', id: 'w3a-ball', reward: 100, x: 170, y: 400, r: 28, v: 260, reset: rs, target: { x: 720, y: -300, w: 30, h: 700 } });
      z.item('w3a-e-fl-b', 'flake', 465, 425, 'bear'); z.item('w3a-e-fl-t', 'flake', 660, 190, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Giải đố dẫn đường');
      z.hint('Mỗi đoạn hồ hai tầng băng, chỉ một tầng chịu được Gấu. Bản đồ ở trên đài quan sát (Hổ lên đọc).');
      z.ground([0, 240], [760, 200]); z.lake(240, 520);
      z.plat(90, 170, 90, 16, 'snow');
      const safe = [[1, 0], [0, 1], [1, 0]], tv = tileVar('w3a-map', safe);   // mẫu gốc DƯỚI · TRÊN · DƯỚI; mỗi lượt một mẫu trong 8
      z.sign(tv.sign({ x: 100, w: 70, y: 170, who: 'tiger', title: 'BẢN ĐỒ BĂNG', bx: 330, by: 120 }));
      z.wall(190, 360, 50, 40);                          // bậc lên tầng trên
      z.wall(380, 360, 50, 110); z.wall(570, 360, 50, 110);   // hai trụ băng giữa hồ
      [240, 430, 620].forEach((x, k) => {
        z.ob({ type: 'fragile', x, y: 400, w: 140, light: true, bear: .12, regrow: 3, skin: 'tile', n: k + 1, ...tv.tile(k, false) });
        z.ob({ type: 'fragile', x, y: 290, w: 140, light: true, bear: .12, regrow: 3, skin: 'tile', n: k + 1, ...tv.tile(k, true) });
      });
      z.item('w3a-f-fl-b', 'flake', 405, 320, 'bear'); z.item('w3a-f-fl-t', 'flake', 135, 110, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Đua trượt băng');
      z.hint('Ice Race ở biển phía trước: không bắt buộc. Rương chung trên gờ tuyết: Gấu nhảy lên trước, Hổ nhảy theo.');
      z.terrain([[120, 400], [220, 350]], ICE); z.terrain([[220, 350], [300, 350]], SNOW); z.terrain([[300, 350], [420, 400]], ICE);
      z.plat(700, 330, 120, 16, 'snow');
      z.mini(raceVary({ id: 'w3a-race', type: 'race', x: 500, w: 90, time: 45, laps: 2, speed: 210, pts: 10, fin: 20 }));
      z.item('w3a-g-fl-b', 'flake', 260, 240, 'bear'); z.item('w3a-g-fl-t', 'flake', 285, 200, 'tiger');
      z.item('w3a-g-chest', 'chest', 760, 310, 'both');
      z.pass();
    },
    (z) => {
      z.name('Hai con dốc');
      z.hint('Trượt qua hai dốc. Gấu dậm trên dấu tròn ở bãi tuyết cuối, Hổ bật cần trên cao.');
      z.terrain([[110, 400], [220, 330], [265, 330]], SNOW);
      z.terrain([[265, 330], [410, 400], [505, 345], [620, 400]], ICE);
      z.plat(415, 228, 155, 16, 'snow');
      const l = z.lever(470, 189), s = z.slamPad(655, 100);   // bãi tuyết phẳng sau dốc hai: chỗ giảm tốc trước cổng
      z.gate(805, '!' + l + '|!' + s, 22, 'ice');
      z.item('w3a-h-fl-b', 'flake', 638, 365, 'bear'); z.item('w3a-h-fl-t', 'flake', 545, 200, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Đường hầm xanh');
      z.hint('Hổ chui qua khe băng để mở đường. Gấu giữ nút phía sau cho Hổ trượt qua cửa thứ hai.');
      z.wall(225, -300, 28, 640, '!' + z.lever(316), 'ice');
      const p = z.pad(405, 90, 'bear', 'GIỮ CỬA'), l = z.lever(743, 361, 'CHỐT');
      z.terrain([[520, 400], [610, 400], [710, 400]], ICE);
      z.gate(626, '!' + p + '&!' + l, 24, 'ice');
      z.pass();
    },
    (z) => {
      z.name('Bậc thềm tinh thể');
      z.hint('Gấu đẩy khối tinh thể sát vách làm bậc rồi leo lên dậm. Hổ nhảy kép vượt gờ. Khối kẹt: GỌI KHỐI.');
      z.box(270, 350, callBox(z), 'crystal');
      z.wall(500, 275, 152, 125, null, 'ice');
      z.gate(790, '!' + z.slamPad(522, 104, 275), 24, 'ice');
      z.cp();
    },
    (z) => {
      z.name('Những mảnh hồ');
      z.hint('Hổ đi trước tìm chốt. Gấu chạy liền mạch trên băng nứt, chỉ nghỉ ở hai đảo tuyết.');
      z.ground([0, 160], [350, 70], [570, 80], [800, 50]);
      for (const [x, w] of [[160, 190], [420, 150], [650, 150]]) { z.lake(x, w); thinIce(z, x, w, 1.25, 3); }
      z.gate(822, '!' + z.lever(594), 18, 'ice');
      z.pass();
    },
    (z) => {
      z.name('Giữa hai bờ');
      z.hint('Hổ giữ cầu bên trái. Gấu sang đảo giữa dậm chốt rồi đợi Hổ nhảy kép nối đoạn còn lại.');
      z.ground([0, 220], [455, 90], [785, 65]); z.lake(220, 235); z.lake(545, 240);   // hai hồ ≥ 235: Gấu nhảy xa nhất 208
      const s = z.slamPad(460, 80), l = z.lever(797);
      z.bridge(220, 400, 235, z.pad(125, 80, 'tiger', 'GIỮ CẦU') + '|' + s, 14, 'ice');
      z.bridge(545, 400, 240, l, 14, 'ice');
      z.gate(839, '!' + s + '|!' + l, 10, 'ice');
      z.cp();
    },
    (z) => {
      z.name('Gờ sao phương Bắc');
      z.hint('Hổ bật cần trên tầng cao để hiện bậc cho Gấu. Trên gờ còn có rương cần cả hai cùng tới.');
      z.plat(180, 240, 140, 16, 'snow');
      const l = z.lever(230, 201);
      z.bridge(375, 330, 115, l, 14, 'ice'); z.wall(545, 255, 188, 145, null, 'ice');
      z.item('w3a-m-chest', 'chest', 610, 229, 'both');
      z.gate(802, '!' + l + '|!' + z.slamPad(645, 80, 255), 20, 'ice');
      z.pass();
    },
    (z) => {
      z.name('Dốc tiếp sức');
      z.hint('Gấu giữ cửa ở chân dốc. Hổ qua cửa, nhảy kép lên bệ tuyết để chốt rồi đón Gấu.');
      z.terrain([[105, 400], [200, 325], [230, 325]], SNOW);
      z.terrain([[230, 325], [420, 400]], ICE);
      z.plat(648, 245, 130, 16, 'snow');
      z.gate(565, '!' + z.pad(435, 95, 'bear', 'GIỮ CỬA') + '&!' + z.lever(695, 206, 'CHỐT'), 22, 'ice');
      z.cp();
    },
    (z) => {
      z.name('Nhịp cầu cuối');
      z.hint('Gấu dậm bên trái mở lối. Hổ chạy qua băng, chui khe rồi mở vách cho Gấu.');
      z.ground([0, 300], [510, 60], [745, 105]); z.lake(300, 210); z.lake(570, 175);
      z.bridge(300, 400, 210, z.slamPad(160, 95), 14, 'ice');
      thinIce(z, 570, 175, 1.15, 3);
      z.wall(753, -300, 18, 640, '!' + z.lever(798), 'ice');
      z.pass();
    },
    (z) => {
      z.name('Trượt về thung lũng');
      z.hint('Lấy đà trên đỉnh tuyết. Trượt cùng nhau xuống thung lũng và gặp lại ở cổng cuối.');
      z.terrain([[110, 400], [330, 265], [385, 265]], SNOW);
      z.terrain([[385, 265], [670, 400], [780, 400]], ICE);
      z.item('w3a-p-fl-b', 'flake', 355, 243, 'bear'); z.item('w3a-p-fl-t', 'flake', 728, 375, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Lửa trại');
      z.hint('Trạm nghỉ nhỏ giữa tuyết. Cả hai cùng tới lửa trại nhé!');
      z.goal(820);
    },
  ]);
  //  W3-02 "Hang băng tinh thể" — 17 khu · 9 checkpoint · 7 cửa chuyển khu. Nền hang băng (L.cave = 'ice', chỉ hình vẽ). Khu 8–16: docs/WORLD3-EXPANSION.md.
  //  A Cổng băng          Gấu dậm vỡ nắp băng, đứng NÚT DƯỚI BĂNG (cổng băng mở khi giữ); Hổ chui khe dưới cổng gạt CHỐT CỔNG → cổng mở mãi → CP1
  //  B Tìm tinh thể       Gấu đẩy tinh thể lớn vào bệ; Hổ lấy mảnh tinh thể nhỏ trên gờ cao đặt vào ổ                     → cửa chuyển khu
  //  C Xoay ánh sáng      nguồn sáng → 3 gương hai hướng → đầu nhận trên cao; Gấu xoay 2 gương dưới, Hổ xoay gương trên      → CP2
  //  D Hai đường đi riêng Gấu đẩy hộp vào bệ (tường băng tan); Hổ chui khe, gọi thang băng lên gờ cao gạt cần cổng ra         → CP3
  //  E Nhũ băng rơi       Hổ trên gờ dẫm RUNG BĂNG: nhũ báo trước rồi rơi; nhũ bậc thành cột cho Gấu leo gờ; Gấu trú dưới mái  → CP4
  //  F Ghép tinh thể      3 mảnh (vuông / tròn / tam giác) vào 3 ổ; sai hình thì mảnh tự về chỗ cũ                             → cửa chuyển khu
  //  G Cổng ánh sáng      hai mạng gương nối tiếp: mạng 1 sáng thì nguồn 2 mới phát; mạng 2 sáng → cổng chốt mở                → CP5
  //  H Lửa trại
  // Gương xoay và tia sáng của các khu mở rộng: gương trên bục (y < 400) có bục băng riêng; nhãn ghi hướng gương (/ hoặc \), không chỉ dựa vào màu.
  const prismDial = (z, x, who, y = 400) => { if (y < 400) z.plat(x - 60, y, 120, 16, 'ice'); return z.ob({ type: 'dial', x: x - 30, w: 60, who, ...(y < 400 ? { y } : {}), start: 0, ok: -1, names: ['GƯƠNG /', 'GƯƠNG \\'] }); };
  const prismRay = (z, id, src, mirrors, recv, on) => z.ob({ type: 'beam', id, src, mirrors: mirrors.map(([x, y, dial]) => ({ x, y, dial })), recv: [{ x: recv[0], y: recv[1] }], ...(on ? { on } : {}), done: 'Pha lê đã sáng!' });
  const W3_02 = zoneLevel({ id: 'W3-02', name: 'Hang băng tinh thể', start: [100, 40], hint: 'Hang băng lấp lánh. Nắp băng nứt giấu một nút; khe hẹp dưới vách dẫn tới CHỐT CỔNG.' }, [
    (z) => {
      z.name('Cổng băng');
      z.hint('Nắp băng nứt: DẬM (S) cho vỡ, NÚT DƯỚI BĂNG giữ cổng. Khe dưới vách dẫn tới CHỐT CỔNG.');
      z.wall(200, 330, 12, 70); z.wall(328, 330, 12, 70);   // thành hốc
      z.crack(200, 330, 140, 16);
      const p = z.pad(240, 60, 'bear', 'NÚT DƯỚI BĂNG');
      const l = z.lever(700, 361, 'CHỐT CỔNG');
      const lt = z.ob({ type: 'latch', on: p + '&' + l });
      z.wall(450, -300, 40, 640, '!' + p + '&!' + lt, 'ice');   // cổng băng có khe hẹp 60 px dưới chân: Hổ chui qua, Gấu chờ cổng mở
      z.item('w3b-a-fl-b', 'flake', 270, 250, 'bear'); z.item('w3b-a-fl-t', 'flake', 600, 230, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Tìm tinh thể');
      z.hint('KHỐI TINH THỂ vào bệ ĐẶT TINH THỂ; mảnh nhỏ trên gờ cao vào ổ tam giác. Khối kẹt: GỌI KHỐI.');
      z.plat(95, 345, 50, 12, 'stone'); const rs = z.pad(100, 40, 'any', 'GỌI KHỐI', 345);
      z.box(160, 350, rs, 'crystal');
      const p = z.pad(470, 60, 'box', 'ĐẶT TINH THỂ');
      z.plat(250, 180, 100, 16, 'ice');
      const sh = z.ob({ type: 'shards', items: [{ x: 300, y: 150, shape: 'tri', who: 'tiger' }], sockets: [{ x: 640, w: 50, y: 345, shape: 'tri' }], done: 'Mảnh tinh thể đã vào ổ!' });
      z.plat(635, 345, 60, 12, 'stone');                  // bệ ổ: nhảy lên mới đặt mảnh (đi ngang dưới chân không đặt nhầm)
      z.gate(780, '!' + p + '|!' + sh, 24, 'ice');
      z.item('w3b-b-fl-b', 'flake', 560, 300, 'bear'); z.item('w3b-b-fl-t', 'flake', 120, 230, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Xoay ánh sáng');
      z.hint('Dẫn tia sáng tới đầu nhận (vị trí đổi mỗi lượt). Đá xoay đổi hướng gương: / hoặc \\.');
      z.plat(120, 230, 100, 16, 'ice');
      // Replayability: pha lê (đầu nhận) ở một trong 3 chỗ → hướng gương cần đặt khác nhau thật: trên cao (\ \ /), sát đất (\ \ \), bên trái (\ /).
      // Nút xoay gương không tô xanh "hướng đúng" (ok −1): người chơi nhìn tia sáng mà xoay. Trạng thái đầu không bao giờ là đáp án.
      const K1 = { vkey: 'w3b-light1' };
      const d1 = z.ob({ type: 'dial', x: 145, w: 50, y: 230, who: 'tiger', start: 0, ok: -1, names: ['GƯƠNG /', 'GƯƠNG \\'] });
      const d2 = z.ob({ type: 'dial', x: 360, w: 50, who: 'bear', start: 0, ok: -1, names: ['GƯƠNG /', 'GƯƠNG \\'], ...K1, ans: 'cao', vary: [{ start: 0, ans: 'sát đất' }, { start: 1, ans: 'bên trái' }] });
      const d3 = z.ob({ type: 'dial', x: 680, w: 50, who: 'bear', start: 1, ok: -1, names: ['GƯƠNG /', 'GƯƠNG \\'], ...K1, ans: 'cao', vary: [{ start: 0, ans: 'sát đất' }, { start: 1, ans: 'bên trái' }] });
      const b = z.ob({ type: 'beam', id: 'w3b-light1', ...K1, ans: 'cao', vary: [{ recv: [{ x: 620, y: 385 }], ans: 'sát đất' }, { recv: [{ x: 150, y: 330 }], ans: 'bên trái' }], src: [40, 140, 0], mirrors: [{ x: 300, y: 140, dial: d1 }, { x: 300, y: 330, dial: d2 }, { x: 620, y: 330, dial: d3 }], recv: [{ x: 620, y: 110 }], done: 'Tia sáng tới pha lê! Cổng băng đã mở' });
      z.gate(830, '!' + b, 24, 'ice');
      z.item('w3b-c-fl-b', 'flake', 470, 300, 'bear'); z.item('w3b-c-fl-t', 'flake', 170, 120, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Hai đường đi riêng');
      z.hint('ĐẶT HỘP làm tường băng tan. Khe dưới tường vừa Hổ: GỌI THANG rồi gạt CỔNG RA. Hộp kẹt: GỌI HỘP.');
      z.plat(95, 345, 50, 12, 'stone'); const rs = z.pad(100, 40, 'any', 'GỌI HỘP', 345);
      z.box(160, 350, rs);
      const p = z.pad(310, 60, 'box', 'ĐẶT HỘP');
      z.wall(470, -300, 40, 640, '!' + p, 'ice');        // tường băng có khe hẹp: Hổ chui được, Gấu chờ hộp vào bệ
      const pa = z.pad(530, 50, 'any', 'GỌI THANG');
      z.plat(690, 130, 130, 16, 'ice');
      const pb = z.pad(740, 50, 'any', 'GỌI THANG', 130);
      z.ob({ type: 'mover', mode: 'call', a: [600, 386], b: [600, 130], w: 80, speed: 110, toA: pa, toB: pb, ride: .5 });
      const l = z.lever(790, 91, 'CỔNG RA');
      z.gate(830, '!' + l, 24, 'ice');
      z.item('w3b-d-fl-b', 'flake', 400, 300, 'bear'); z.item('w3b-d-fl-t', 'flake', 640, 60, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Nhũ băng rơi');
      z.hint('RUNG BĂNG trên gờ làm nhũ băng rơi; nhũ chữ BẬC cắm xuống thành cột để leo. Tránh nhũ dưới mái băng.');
      z.plat(60, 240, 110, 16, 'ice');
      const t = z.pad(85, 60, 'tiger', 'RUNG BĂNG', 240);
      z.plat(300, 290, 110, 14, 'ice');                     // mái trú
      z.ob({ type: 'icicle', x: 355, top: 30, len: 70, w: 34, trig: t, warn: 1, regrow: 2.5 });   // rơi xuống mái
      z.ob({ type: 'icicle', x: 470, top: 30, len: 70, w: 34, trig: t, warn: 1, regrow: 2.5 });   // nhũ nguy hiểm trên đường
      z.ob({ type: 'icicle', x: 540, top: 30, len: 75, w: 44, trig: t, warn: 1, step: true });     // nhũ bậc → cột cao 75
      z.wall(565, 250, 200, 150);                        // vách cao 150: Gấu cần cột băng làm bậc
      z.item('w3b-e-fl-b', 'flake', 640, 200, 'bear'); z.item('w3b-e-fl-t', 'flake', 115, 150, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Ghép tinh thể');
      z.hint('Ba mảnh tinh thể: vuông trên gờ (Hổ), tròn (Gấu), tam giác (ai cũng được). Đặt vào ổ đúng hình.');
      z.plat(200, 200, 90, 16, 'ice');
      const SP = [['tri', 'sq', 'cir'], ['tri', 'cir', 'sq'], ['sq', 'tri', 'cir'], ['sq', 'cir', 'tri'], ['cir', 'tri', 'sq'], ['cir', 'sq', 'tri']];   // hình của 3 ổ (trái → phải): 6 hoán vị
      const sockAt = (shp) => [540, 630, 720].map((x, k) => ({ x, w: 50, y: 345, shape: shp[k] }));
      const sh = z.ob({ type: 'shards', id: 'w3b-shards', reward: 100, ans: SP[0].join(','), vary: SP.slice(1).map((shp) => ({ sockets: sockAt(shp), ans: shp.join(',') })),
        items: [{ x: 245, y: 170, shape: 'sq', who: 'tiger' }, { x: 120, y: 370, shape: 'cir', who: 'bear' }, { x: 400, y: 370, shape: 'tri' }],
        sockets: [{ x: 540, w: 50, y: 345, shape: 'tri' }, { x: 630, w: 50, y: 345, shape: 'sq' }, { x: 720, w: 50, y: 345, shape: 'cir' }], done: 'Ghép đủ ba tinh thể! Cửa băng đã mở' });
      for (const x of [535, 625, 715]) z.plat(x, 345, 60, 12, 'stone');   // bệ ổ: nhảy lên mới đặt mảnh
      z.gate(820, '!' + sh, 24, 'ice');
      z.item('w3b-f-fl-b', 'flake', 330, 300, 'bear'); z.item('w3b-f-fl-t', 'flake', 245, 110, 'tiger');
      z.item('w3b-f-chest', 'chest', 470, 380, 'both');
      z.pass();
    },
    (z) => {
      z.name('Cổng ánh sáng nhiều bước');
      z.hint('Hai mạng gương nối tiếp: mạng 1 sáng thì đèn thứ hai mới bật. Cả hai đầu nhận sáng thì cổng mở.');
      z.plat(110, 230, 100, 16, 'ice');
      z.plat(600, 250, 100, 16, 'ice');
      // Replayability: pha lê mạng 1 (phải / trái gương thấp) × pha lê mạng 2 (phải / trái gương cao) = 4 biến thể; gương cần đặt khác nhau theo biến thể.
      const K2 = { vkey: 'w3b-light23' }, A = ['phải-phải', 'trái-phải', 'phải-trái', 'trái-trái'];
      const d1 = z.ob({ type: 'dial', x: 135, w: 50, y: 230, who: 'tiger', start: 0, ok: -1, names: ['GƯƠNG /', 'GƯƠNG \\'] });
      const d2 = z.ob({ type: 'dial', x: 330, w: 50, who: 'bear', start: 0, ok: -1, names: ['GƯƠNG /', 'GƯƠNG \\'], ...K2, ans: A[0], vary: [{ start: 1, ans: A[1] }, { start: 0, ans: A[2] }, { start: 1, ans: A[3] }] });
      const d3 = z.ob({ type: 'dial', x: 625, w: 50, y: 250, who: 'tiger', start: 0, ok: -1, names: ['GƯƠNG /', 'GƯƠNG \\'], ...K2, ans: A[0], vary: [{ start: 0, ans: A[1] }, { start: 1, ans: A[2] }, { start: 1, ans: A[3] }] });
      const R1 = [{ x: 100, y: 330 }], R2 = [{ x: 330, y: 200 }];
      const b1 = z.ob({ type: 'beam', id: 'w3b-light2', ...K2, ans: A[0], vary: [{ recv: R1, ans: A[1] }, { ans: A[2] }, { recv: R1, ans: A[3] }], src: [40, 120, 0], mirrors: [{ x: 260, y: 120, dial: d1 }, { x: 260, y: 330, dial: d2 }], recv: [{ x: 480, y: 330 }], done: 'Mạng 1 sáng! Đèn thứ hai đã bật' });
      const b2 = z.ob({ type: 'beam', id: 'w3b-light3', ...K2, ans: A[0], vary: [{ ans: A[1] }, { recv: R2, ans: A[2] }, { recv: R2, ans: A[3] }], on: b1, src: [480, 60, 1], mirrors: [{ x: 480, y: 200, dial: d3 }], recv: [{ x: 790, y: 200 }], done: 'Cả hai mạng sáng! Cổng ánh sáng chốt mở' });
      z.gate(830, '!' + b2, 24, 'ice');
      z.item('w3b-g-fl-b', 'flake', 400, 300, 'bear'); z.item('w3b-g-fl-t', 'flake', 650, 160, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Vệt sáng tím');
      z.hint('Hổ nhảy kép lên đĩa trên cao, Gấu bước lên đĩa dưới đất. Nhảy tại chỗ để xoay lại gương.');
      const a = prismDial(z, 225, 'tiger', 239), b = prismDial(z, 495, 'bear');
      const ray = prismRay(z, 'w3b-prism-h', [65, 120, 0], [[340, 120, a], [340, 295, b]], [715, 295]);
      z.gate(805, '!' + ray, 24, 'ice');
      z.item('w3b-h-fl-b', 'flake', 495, 290, 'bear'); z.item('w3b-h-fl-t', 'flake', 225, 130, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Cầu quang phổ');
      z.hint('Hổ bật tia sáng trên bệ. Gấu xoay gương để dựng cầu rồi qua bờ bên kia dậm mở cổng.');
      z.ground([0, 365], [660, 190]); z.lake(365, 295);
      z.plat(130, 235, 105, 16, 'ice');
      const a = prismDial(z, 305, 'bear'), ray = prismRay(z, 'w3b-prism-i', [65, 105, 0], [[505, 105, a]], [505, 333], z.lever(165, 196, 'BẬT TIA'));
      z.bridge(365, 400, 295, ray, 14, 'ice');
      z.gate(807, '!' + z.slamPad(685, 90), 22, 'ice');
      z.cp();
    },
    (z) => {
      z.name('Trụ pha lê');
      z.hint('Gấu kê khối tinh thể, leo lên gờ dậm để cấp sáng. Hổ chỉnh gương từ bục bên trái. Khối kẹt: GỌI KHỐI.');
      z.box(300, 350, callBox(z), 'crystal'); z.wall(510, 275, 165, 125, null, 'ice');
      const a = prismDial(z, 210, 'tiger', 236), s = z.slamPad(535, 110, 275);
      z.gate(797, '!' + prismRay(z, 'w3b-prism-j', [90, 110, 0], [[475, 110, a]], [475, 237], s), 24, 'ice');
      z.pass();
    },
    (z) => {
      z.name('Đường hầm song song');
      z.hint('Gấu giữ cửa ở lối dưới. Hổ nhảy lên kệ băng, chạy đến cần gạt cuối kệ để mở lối cho cả hai.');
      z.wall(275, 253, 380, 36, null, 'ice');
      const p = z.pad(340, 90, 'bear', 'GIỮ CỬA'), l = z.lever(590, 214, 'CHỐT');
      z.wall(475, -300, 22, 553, '!' + p + '&!' + l, 'ice'); z.wall(480, 289, 24, 111, '!' + l, 'ice');
      z.gate(802, '!' + l, 22, 'ice');
      z.cp();
    },
    (z) => {
      z.name('Đôi sao ngược chiều');
      z.hint('Tia trái chiếu xuống sẽ đánh thức tia phải. Gấu xoay gương phải để tia thứ hai hướng lên.');
      const a = prismDial(z, 200, 'tiger', 235), b = prismDial(z, 620, 'bear');
      const r = prismRay(z, 'w3b-prism-l1', [55, 105, 0], [[345, 105, a]], [345, 310]);
      z.gate(801, '!' + prismRay(z, 'w3b-prism-l2', [755, 315, 2], [[490, 315, b]], [490, 105], r), 24, 'ice');
      z.pass();
    },
    (z) => {
      z.name('Mặt hồ pha lê');
      z.hint('Hổ giữ cầu từ bờ trái. Gấu dậm trên đảo giữa để chốt cầu, rồi chạy qua băng mỏng đến bờ phải.');
      z.ground([0, 240], [500, 105], [780, 70]); z.lake(240, 260); z.lake(605, 175);
      const s = z.slamPad(513, 80);
      z.bridge(240, 400, 260, z.pad(130, 85, 'tiger', 'GIỮ CẦU') + '|' + s, 14, 'ice');
      thinIce(z, 605, 175, 1.25, 3);
      z.gate(818, '!' + s, 18, 'ice');
      z.cp();
    },
    (z) => {
      z.name('Rương trên tháp băng');
      z.hint('Hổ xoay gương gọi bậc sáng. Gấu nhảy lên đỉnh tháp rồi dậm. Cả hai đứng cạnh rương để nhận thưởng.');
      const a = prismDial(z, 218, 'tiger', 240), r = prismRay(z, 'w3b-prism-n', [45, 105, 0], [[425, 105, a]], [425, 267]);
      z.bridge(363, 330, 123, r, 14, 'ice'); z.wall(540, 255, 195, 145, null, 'ice');
      z.item('w3b-n-chest', 'chest', 610, 230, 'both');
      z.gate(807, '!' + r + '|!' + z.slamPad(640, 83, 255), 23, 'ice');
      z.pass();
    },
    (z) => {
      z.name('Tấm gương đảo chiều');
      z.hint('Tia sáng đi từ phải sang trái. Hổ xoay gương để tia đi lên. Gấu bẻ tia sang trái tới viên pha lê.');
      const a = prismDial(z, 630, 'tiger', 245), b = prismDial(z, 280, 'bear');
      z.gate(812, '!' + prismRay(z, 'w3b-prism-o', [765, 320, 2], [[450, 320, a], [450, 125, b]], [130, 125]), 22, 'ice');
      z.pass();
    },
    (z) => {
      z.name('Trái tim hang băng');
      z.hint('Gấu dậm thắp nguồn. Hai bạn chỉnh cặp gương đầu, rồi Hổ lên bục bên phải thắp viên cuối.');
      const s = z.slamPad(105, 85), a = prismDial(z, 255, 'tiger', 248), b = prismDial(z, 465, 'bear'), c = prismDial(z, 677, 'tiger', 235);
      const r = prismRay(z, 'w3b-prism-p1', [60, 110, 0], [[360, 110, a], [360, 300, b]], [530, 300], s);
      z.gate(820, '!' + prismRay(z, 'w3b-prism-p2', [555, 98, 0], [[770, 98, c]], [770, 320], r), 22, 'ice');
      z.cp();
    },
    (z) => {
      z.name('Lửa trại trong hang');
      z.hint('Ánh lửa ấm giữa hang băng. Cả hai cùng tới lửa trại nhé!');
      z.goal(820);
    },
  ]);
  W3_02.cave = 'ice';
  //  W3-03 "Hồ băng" — 18 khu · 10 checkpoint · 7 cửa chuyển khu. Khu 8–17: docs/WORLD3-EXPANSION.md.
  //  A Hồ băng mỏng           hai tầng băng giống nhau; Hổ đứng lên ô nào thì lộ ô đó CHẮC / MỎNG (Hổ không làm vỡ); Gấu đi ô chắc   → CP1
  //  B Đọc bản đồ an toàn     Hổ lên đài cao đọc bản đồ, Gấu đi đúng tầng; hồ cuối: Hổ nhảy qua gạt CẦU CHUNG cho Gấu               → CP2
  //  C Băng chịu trọng lượng  Gấu dậm vỡ lớp băng trên: hộp rơi xuống; Hổ giữ cổng dưới; Gấu đẩy hộp vào ĐẶT HỘP mở cổng ra         → CP3
  //  D Tảng băng nổi          hai bè băng chở người (gọi được từ hai bờ); quá tải (Gấu + Hổ) thì chìm, rơi hồ lạnh về chỗ hồi sinh → CP4
  //  E Cầu băng có công tắc   cầu hiện khi Gấu giữ nút bờ này HOẶC Hổ giữ NÚT CỨU bờ kia: lần lượt giữ cho nhau qua                 → cửa chuyển khu
  //  F Kho báu dưới lớp băng  đường chính đi trên mái băng; nhánh phụ: Gấu dậm vỡ mái, cùng mở rương lớn, Hổ gạt cần mở cửa ra        → CP5
  //  G Sống sót trên băng     biển Ice Floor (tùy chọn)                                                                             → cửa chuyển khu
  //  H Lửa trại
  const tilesW303 = (z, xs, tv, opt = {}) => xs.forEach((x, k) => {
    z.ob({ type: 'fragile', x, y: 400, w: opt.w || 140, light: true, bear: .12, regrow: 3, skin: 'tile', n: k + 1, ...(opt.probe ? { probe: true } : {}), ...tv.tile(k, false) });
    z.ob({ type: 'fragile', x, y: 290, w: opt.w || 140, light: true, bear: .12, regrow: 3, skin: 'tile', n: k + 1, ...(opt.probe ? { probe: true } : {}), ...tv.tile(k, true) });
  });
  // Khối dùng chung W3-03 → W3-05: hồ giữa hai bờ (pool), hai hồ có đảo giữa (isle), cần gạt trên bệ cao (lampUp), cửa cần một / hai tín hiệu (lockIce),
  // Gấu giữ cửa cho Hổ chốt (relay), Gấu kê khối leo gờ (vaultUp), bậc băng dẫn lên gờ (shelfUp).
  const pool = (z, a, b) => { z.ground([0, a], [b, ZW - b]); z.lake(a, b - a); };
  const isle = (z, a, b, c, d) => { z.ground([0, a], [b, c - b], [d, ZW - d]); z.lake(a, b - a); z.lake(c, d - c); };
  const lampUp = (z, x, y) => { z.plat(x - 60, y, 120, 16, 'snow'); return z.lever(x - 16, y - 39, 'BẬT ĐÈN'); };
  const lockIce = (z, a, b, x = 805) => z.gate(x, '!' + a + (b ? '|!' + b : ''), 22, 'ice');
  const relay = (z, x, end) => { const p = z.pad(x - 40, 80, 'bear', 'GIỮ CỬA'), l = z.lever(end - 16, 361, 'CHỐT'); z.gate((x + end) / 2, '!' + p + '&!' + l, 20, 'ice'); };
  const vaultUp = (z, x) => { z.box(x - 225, 350, callBox(z), 'crystal'); z.wall(x, 275, 150, 125, null, 'ice'); return z.slamPad(x + 20, 110, 275); };
  const shelfUp = (z, x, l) => { z.bridge(x - 165, 330, 120, l, 14, 'ice'); z.wall(x, 255, 180, 145, null, 'ice'); return z.slamPad(x + 88, 85, 255); };
  const W3_03 = zoneLevel({ id: 'W3-03', name: 'Hồ băng', start: [100, 40], bg: 'lake', hint: 'Mặt hồ đóng băng mỏng. Hổ nhẹ, đứng lên ô băng nào cũng được và biết ô đó chắc hay mỏng; Gấu chỉ đi ô CHẮC.' }, [
    (z) => {
      z.name('Hồ băng mỏng');
      z.hint('Mỗi đoạn hai tầng băng. Hổ đứng lên ô là lộ ✓ CHẮC / ✗ MỎNG. Gấu chỉ bước ô CHẮC.');
      z.ground([0, 240], [760, 200]); z.lake(240, 520);
      z.wall(190, 360, 50, 40);                          // bậc lên tầng trên
      z.wall(380, 360, 50, 110); z.wall(570, 360, 50, 110);
      tilesW303(z, [240, 430, 620], tileVar('w3c-probe', [[0, 1], [1, 0], [0, 1]]), { probe: true });   // mẫu gốc TRÊN · DƯỚI · TRÊN
      z.item('w3c-a-fl-b', 'flake', 405, 300, 'bear'); z.item('w3c-a-fl-t', 'flake', 500, 180, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Đọc bản đồ an toàn');
      z.hint('BẢN ĐỒ AN TOÀN trên đài cao chỉ tầng chắc cho Gấu. Hồ cuối quá rộng cho Gấu: cần CẦU CHUNG.');
      z.ground([0, 180], [620, 80], [860, 100]); z.lake(180, 440); z.lake(700, 160);
      z.plat(40, 170, 90, 16, 'snow');
      const tv = tileVar('w3c-map', [[0, 1], [0, 1], [1, 0]]);   // mẫu gốc TRÊN · TRÊN · DƯỚI
      z.sign(tv.sign({ x: 50, w: 70, y: 170, who: 'tiger', title: 'BẢN ĐỒ AN TOÀN', bx: 400, by: 110 }));
      z.wall(130, 360, 50, 40);
      z.wall(300, 360, 40, 110); z.wall(460, 360, 40, 110);
      tilesW303(z, [180, 340, 500], tv, { w: 120 });
      const l = z.lever(870, 361, 'CẦU CHUNG');           // Hổ nhảy qua hồ cuối, gạt cần: cầu chung hiện mãi cho Gấu
      z.bridge(700, 400, 160, l, 14, 'ice');
      z.item('w3c-b-fl-b', 'flake', 655, 300, 'bear'); z.item('w3c-b-fl-t', 'flake', 85, 110, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Băng chịu trọng lượng');
      z.hint('DẬM (S) vỡ lớp băng trên cho hộp rơi xuống. GIỮ CỔNG trên gờ cho hộp qua tới ĐẶT HỘP.');
      z.plat(90, 345, 50, 12, 'stone'); const rs = z.pad(95, 40, 'any', 'GỌI HỘP', 345);
      z.wall(150, 340, 60, 60); z.wall(210, 280, 60, 120);   // hai bậc lên lớp băng trên
      z.crack(270, 280, 150, 16, true);                 // lớp băng chịu hộp
      z.box(350, 230, rs);
      z.plat(470, 240, 90, 16, 'ice'); const pt = z.pad(485, 60, 'tiger', 'GIỮ CỔNG', 240);
      z.wall(580, 120, 24, 280, '!' + pt, 'ice');        // cổng dưới: Hổ nhảy kép qua đỉnh, hộp và Gấu chỉ qua khi Hổ giữ cổng
      const pb = z.pad(680, 60, 'box', 'ĐẶT HỘP');
      z.gate(830, '!' + pb, 24, 'ice');
      z.item('w3c-c-fl-b', 'flake', 240, 190, 'bear'); z.item('w3c-c-fl-t', 'flake', 515, 150, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Tảng băng nổi');
      z.hint('Bè băng chỉ chở một người, hai người là chìm! GỌI BÈ ở hai bờ. Cần gạt trên gờ cao mở cổng ra.');
      z.ground([0, 150], [750, 210]); z.lake(150, 600);
      const pl = z.pad(95, 50, 'any', 'GỌI BÈ'), pr = z.pad(770, 50, 'any', 'GỌI BÈ');
      z.ob({ type: 'mover', mode: 'call', a: [150, 400], b: [350, 400], w: 100, speed: 100, toA: pl, ride: .6, max: 3, kind: 'floe' });
      z.ob({ type: 'mover', mode: 'call', a: [450, 400], b: [650, 400], w: 100, speed: 100, toB: pr, ride: .6, max: 3, kind: 'floe' });
      z.plat(690, 170, 80, 16, 'ice'); const l = z.lever(714, 131, 'CỔNG RA');
      z.gate(830, '!' + l, 24, 'ice');
      z.item('w3c-d-fl-b', 'flake', 300, 300, 'bear'); z.item('w3c-d-fl-t', 'flake', 730, 90, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cầu băng có công tắc');
      z.hint('Cầu băng hiện khi có người giữ nút ở một bờ: giữ cho nhau qua. Cầu nhấp nháy là sắp thu.');
      z.ground([0, 150], [790, 170]); z.lake(150, 640);
      const pb = z.pad(100, 50, 'bear', 'NÚT CẦU'), pt = z.pad(800, 50, 'tiger', 'NÚT CỨU');
      z.bridge(150, 400, 640, pb + '|' + pt, 14, 'ice');
      z.item('w3c-e-fl-b', 'flake', 470, 300, 'bear'); z.item('w3c-e-fl-t', 'flake', 300, 240, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Kho báu dưới lớp băng');
      z.hint('Đường chính trên mái băng. Kho báu ở hầm dưới (DẬM vỡ mái); MỞ CỬA BĂNG để ra.');
      z.wall(330, 350, 50, 50);                          // bậc lên mái
      const l = z.lever(430, 361, 'MỞ CỬA BĂNG');       // trong hầm: chỉ tới được khi mái đã vỡ
      z.wall(400, 300, 14, 100); z.wall(600, 300, 14, 100, '!' + l, 'ice');   // vách hầm (cao 100: Gấu không tự nhảy ra), cửa băng bên phải
      z.crack(400, 300, 214, 16);
      z.item('w3c-f-fl-b', 'flake', 720, 300, 'bear'); z.item('w3c-f-fl-t', 'flake', 680, 220, 'tiger');
      z.item('w3c-f-treasure', 'chest', 540, 380, 'both', 500);
      z.cp();
    },
    (z) => {
      z.name('Sống sót trên băng');
      z.hint('Ice Floor ở biển phía trước: không bắt buộc. Ô băng nhấp nháy đỏ sắp vỡ, nhảy sang ô khác; trụ lâu hơn thắng.');
      z.mini({ id: 'w3c-floor', type: 'floor', x: 420, w: 90, time: 30, pts: 5, warn: 1.2,
        sched: [[0, 6, 30], [4, 9, 30], [2, 12, 16], [1, 15, 30], [3, 18, 30], [2, 24, 30]] });
      z.item('w3c-g-fl-b', 'flake', 250, 300, 'bear'); z.item('w3c-g-fl-t', 'flake', 700, 230, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Bờ hồ lấp lánh');
      z.hint('Hổ lên bệ bật đèn gọi cầu. Gấu đi qua rồi dậm chốt ở bờ đối diện.');
      pool(z, 330, 650); z.bridge(330, 400, 320, lampUp(z, 195, 235), 14, 'ice');
      lockIce(z, z.slamPad(672, 96));
      z.item('w3c-h-fl-b', 'flake', 720, 300, 'bear'); z.item('w3c-h-fl-t', 'flake', 238, 205, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Ba vết nứt');
      z.hint('Gấu chạy qua từng dải băng và dừng trên đảo. Hổ nhẹ hơn, hãy đi trước bật cần ở đảo thứ hai.');
      z.ground([0, 155], [330, 90], [570, 95], [790, 60]);
      for (const [x, w] of [[155, 175], [420, 150], [665, 125]]) { z.lake(x, w); thinIce(z, x, w, 1.16); }
      lockIce(z, z.lever(600), null, 823);
      z.pass();
    },
    (z) => {
      z.name('Hai bờ đổi vai');
      z.hint('Gấu giữ nút: cửa băng mở và cầu hiện. Hổ chạy qua bật chốt rồi đợi Gấu dậm mở cổng.');
      pool(z, 245, 635); const p = z.pad(137, 80, 'bear', 'GIỮ CẦU'), l = z.lever(647, 361, 'CHỐT');
      z.gate(229, '!' + p + '&!' + l, 16, 'ice');            // hồ 390 Hổ nhảy kép + Dash qua được: cửa ở mép bờ buộc phải có người giữ cầu
      z.bridge(245, 400, 390, p + '|' + l, 14, 'ice');
      lockIce(z, l, z.slamPad(692, 84));
      z.cp();
    },
    (z) => {
      z.name('Khối băng mắc cạn');
      z.hint('Đẩy khối băng vào chân vách, leo lên dậm. Hổ nhảy kép qua vách đến cần gạt. Khối kẹt: GỌI KHỐI.');
      lockIce(z, vaultUp(z, 490), z.lever(740));
      z.item('w3c-k-fl-b', 'flake', 560, 190, 'bear'); z.item('w3c-k-fl-t', 'flake', 690, 375, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Đảo hải đăng');
      z.hint('Hổ giữ cầu trái. Gấu dậm trên đảo để chốt cầu và thắp lối qua hồ phía phải.');
      isle(z, 210, 455, 590, 765); const s = z.slamPad(474, 96);
      z.bridge(210, 400, 245, z.pad(115, 76, 'tiger', 'GIỮ CẦU') + '|' + s, 14, 'ice'); z.bridge(590, 400, 175, s, 14, 'ice');
      z.lamp(522, 120, s);
      lockIce(z, s);
      z.cp();
    },
    (z) => {
      z.name('Dưới vòm băng');
      z.hint('Hổ chui khe thấp bật chốt. Gấu giữ cửa tiếp theo rồi chờ Hổ mở từ bên kia.');
      z.wall(205, -300, 22, 640, '!' + z.lever(300), 'ice'); relay(z, 431, 737);
      z.pass();
    },
    (z) => {
      z.name('Đèn dẫn đường');
      z.hint('Gấu chỉnh gương dưới đất, Hổ xoay gương trên cao. Khi tia chạm pha lê, cầu băng hiện ra.');
      pool(z, 483, 774); const a = prismDial(z, 188, 'tiger', 237), b = prismDial(z, 385, 'bear');
      const r = prismRay(z, 'w3c-prism-n', [62, 105, 0], [[313, 105, a], [313, 297, b]], [665, 297]);
      z.bridge(483, 400, 291, r, 14, 'ice'); lockIce(z, r, null, 820);
      z.cp();
    },
    (z) => {
      z.name('Bến nổi');
      z.hint('Hổ đi qua các tảng băng, bật đèn trên bờ xa. Gấu chạy qua khi băng đã hồi lại.');
      isle(z, 175, 385, 485, 672); thinIce(z, 175, 210, 1.3); thinIce(z, 485, 187, 1.2);
      lockIce(z, lampUp(z, 733, 245));
      z.pass();
    },
    (z) => {
      z.name('Kho báu dưới tuyết');
      z.hint('Hổ lên gờ trái bật bậc băng. Gấu leo lên dậm. Hai bạn gặp nhau cạnh rương để nhận thêm sao.');
      const l = lampUp(z, 215, 242); lockIce(z, l, shelfUp(z, 537, l));
      z.item('w3c-p-chest', 'chest', 580, 230, 'both');
      z.cp();
    },
    (z) => {
      z.name('Lối về bên hồ');
      z.hint('Gấu dậm ở bờ trái để mở cầu. Hổ vượt đoạn băng nứt và mở lối về lửa trại.');
      isle(z, 275, 493, 574, 742); const s = z.slamPad(145, 91);
      z.bridge(275, 400, 218, s, 14, 'ice'); thinIce(z, 574, 168);
      lockIce(z, s, z.lever(756), 822);
      z.pass();
    },
    (z) => {
      z.name('Lửa trại bên hồ');
      z.hint('Lửa trại nhỏ bên hồ băng. Cả hai cùng tới lửa trại nhé!');
      z.goal(820);
    },
  ]);
  //  W3-04 "Đỉnh núi gió" — 18 khu · 10 checkpoint · 7 cửa chuyển khu (khu 9–17: docs/WORLD3-EXPANSION.md). Gió có cờ báo (bật / lặng theo nhịp), Gấu nặng gần như không bị gió đẩy.
  //  A Gió đầu núi          gió giật theo nhịp trên vực; Hổ nhảy qua lúc lặng gió, gạt CẦU ĐÁ cho Gấu                                → CP1
  //  B Gấu chắn gió         gió ngược rất mạnh: Hổ đứng sau lưng Gấu (hoặc ngồi trên đầu) mới tiến được; Hổ gạt cần cổng cuối      → CP2
  //  C Bệ nâng trong bão    Gấu đứng bệ nâng, Hổ nhảy kép lên vách giữ GIỮ THANG: bệ đưa Gấu lên                                → CP3
  //  D Hẻm nhũ băng         nhũ băng rơi theo nhịp trên mặt băng trơn; Hổ vượt qua gạt DỪNG NHŨ (cũng mở cổng)                     → cửa chuyển khu
  //  E Điều hướng gió       bè trên vực: Hổ ở bờ xa đứng GIÓ ĐẨY đưa bè (chở Gấu) sang, GIÓ NGƯỢC gọi bè về; bè tới bờ → cổng chốt   → CP4
  //  F Tuyết lở             Gấu trên gờ thả tuyết lở; Hổ xoay thanh chắn sang MỞ; quả cầu lớn lăn phá vách băng; trú trên gờ cao     → CP5
  //  G Avalanche Survival   biển mini game (tùy chọn)                                                                             → cửa chuyển khu
  //  H Vượt đỉnh núi        dốc băng lên đỉnh, gió giật; Gấu bật CÔNG TẮC 1 trên đỉnh, Hổ gạt CÔNG TẮC 2 trên gờ: cổng chốt mở       → CP6
  //  I Lửa trại trên đỉnh
  const gust = (z, x, w, fx) => z.ob({ type: 'wind', x, y: 0, w, h: 400, fx, cycle: [2.1, 2.6], bearK: .23, reach: 220, skin: 'flag' });   // gió theo nhịp, có cờ báo hướng và lúc lặng
  const slide = (z, a, h) => { z.terrain([[110, 400], [a, h], [a + 55, h]], SNOW); z.terrain([[a + 55, h], [a + 295, 400]], ICE); };
  // Tuyết lở phá vách ở x 740: `stop` là chính tín hiệu "vách đã vỡ" nên phá xong thì không bao giờ lăn nữa. Quả cầu hiện ra từ x0 − 76.
  const blast = (z, id, trig, x0) => z.breaker({ type: 'avalanche', id, reward: 100, x0, x1: 837, y: 400, r: 38, v: 280, trig, warn: 1.45, once: true, target: { x: 740, y: -300, w: 28, h: 700 } });
  const W3_04 = zoneLevel({ id: 'W3-04', name: 'Đỉnh núi gió', start: [100, 40], bg: 'storm', hint: 'Gió núi giật theo nhịp: cờ bay phần phật là gió đang thổi. Chờ lặng gió rồi mới nhảy.' }, [
    (z) => {
      z.name('Gió đầu núi');
      z.hint('Cờ bay phần phật = gió đang thổi. Chờ cờ rủ (lặng gió) rồi nhảy qua vực. Gấu nặng, gió đẩy nhẹ.');
      z.ground([0, 300], [500, 460]);
      z.ob({ type: 'wind', x: 150, y: 0, w: 350, h: 400, fx: -320, cycle: [2.5, 2.2], bearK: .25, skin: 'flag' });
      const l = z.lever(700, 361, 'CẦU ĐÁ');
      z.bridge(300, 400, 200, l, 14, 'stone');
      z.item('w3d-a-fl-b', 'flake', 600, 300, 'bear'); z.item('w3d-a-fl-t', 'flake', 400, 260, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Gấu chắn gió');
      z.hint('Gió ngược quá mạnh cho Hổ: đứng sau lưng hoặc ngồi trên đầu Gấu để Gấu chắn gió.');
      z.ob({ type: 'wind', x: 150, y: 0, w: 610, h: 400, fx: -560, bearK: .2, reach: 220, skin: 'flag' });
      z.plat(770, 200, 90, 16, 'ice'); const l = z.lever(790, 161, 'CỔNG GIÓ');
      z.gate(830, '!' + l, 24, 'ice');
      z.item('w3d-b-fl-b', 'flake', 450, 300, 'bear'); z.item('w3d-b-fl-t', 'flake', 815, 110, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Bệ nâng trong bão');
      z.hint('Gấu nhảy lên bệ nâng. Hổ nhảy kép lên vách, đứng GIỮ THANG: bệ đưa Gấu lên. Hổ rời nút là bệ hạ xuống.');
      z.wall(560, 160, 240, 240);                        // vách cao 240
      z.ob({ type: 'wind', x: 380, y: 0, w: 180, h: 400, fx: 150, cycle: [2, 2], bearK: .25, skin: 'flag' });   // gió bão thổi vào vách (không đẩy ai rơi)
      const pt = z.pad(640, 60, 'tiger', 'GIỮ THANG', 160);
      z.ob({ type: 'mover', mode: 'hold', on: pt, a: [480, 386], b: [480, 160], w: 80, speed: 100, warn: .4 });
      z.item('w3d-c-fl-b', 'flake', 700, 80, 'bear'); z.item('w3d-c-fl-t', 'flake', 300, 260, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Hẻm nhũ băng');
      z.hint('Nhũ băng rơi theo nhịp, rung báo trước; băng dưới nhũ rất trơn. Cần DỪNG NHŨ làm nhũ ngừng rơi.');
      // băng trơn ngay dưới mỗi nhũ, dải tuyết bám chân ở chỗ đứng chờ (không trượt vào nhũ khi dừng lại)
      let gx = 120; for (const ix of [215, 375, 535]) { z.terrain([[gx, 400], [ix, 400]], SNOW); z.terrain([[ix, 400], [ix + 90, 400]], ICE); gx = ix + 90; }
      z.terrain([[gx, 400], [850, 400]], SNOW);
      const l = z.lever(700, 191, 'DỪNG NHŨ'); z.plat(680, 230, 90, 16, 'ice');
      [[260, 0], [420, .9], [580, 1.8]].forEach(([x, dl]) => z.ob({ type: 'icicle', x, top: 30, len: 70, w: 34, cycle: 1.4, delay: 1 + dl, warn: .8, regrow: .6, stop: l }));
      z.gate(830, '!' + l, 24, 'ice');
      z.item('w3d-d-fl-b', 'flake', 340, 300, 'bear'); z.item('w3d-d-fl-t', 'flake', 725, 140, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Điều hướng gió');
      z.hint('Bè cần gió: nút GIÓ ĐẨY bên kia vực đưa bè sang, GIÓ NGƯỢC gọi bè về.');
      z.ground([0, 250], [650, 310]);
      const pb = z.pad(150, 50, 'any', 'GIÓ NGƯỢC ⟵'), pf = z.pad(700, 50, 'any', 'GIÓ ĐẨY ⟶');   // bờ gần gọi bè về, bờ xa đẩy bè sang
      const m = z.ob({ type: 'mover', mode: 'call', a: [250, 400], b: [550, 400], w: 100, speed: 90, toA: pb, toB: pf, kind: 'floe' });
      const lt = z.ob({ type: 'latch', on: m });
      z.gate(830, '!' + lt, 24, 'ice');
      z.item('w3d-e-fl-b', 'flake', 450, 300, 'bear'); z.item('w3d-e-fl-t', 'flake', 725, 230, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Tuyết lở');
      z.hint('THẢ TUYẾT trên gờ trái lăn cầu tuyết; thanh chắn trên gờ giữa phải MỞ. Lúc tuyết lở, đứng trên gờ cao!');
      z.plat(60, 310, 110, 16, 'snow'); z.wall(170, 350, 40, 50);
      const p = z.pad(85, 60, 'bear', 'THẢ TUYẾT', 310);
      z.plat(480, 250, 90, 16, 'snow');
      const dl = z.ob({ type: 'dial', x: 525, w: 45, y: 250, who: 'tiger', start: 0, ok: 1, names: ['CHẮN', 'MỞ'] });
      z.wall(440, 280, 18, 120, '!' + dl, 'bar');
      z.breaker({ type: 'avalanche', id: 'w3d-aval', reward: 100, x0: 300, x1: 840, y: 400, r: 40, v: 300, trig: p, warn: 1.2, target: { x: 700, y: -300, w: 30, h: 700 } });
      z.item('w3d-f-fl-b', 'flake', 115, 220, 'bear'); z.item('w3d-f-fl-t', 'flake', 498, 160, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Avalanche Survival');
      z.hint('Avalanche Survival ở biển phía trước: không bắt buộc. Làn có dấu ! sắp có tuyết lở, né sang làn khác.');
      z.mini({ id: 'w3d-aval-mini', type: 'survival', skin: 'snow', title: 'Avalanche Survival', x: 450, w: 90, time: 40, pts: 5, rest: .6, warn: .9, fall: .45,
        waves: [[0, 2], [1, 3], [0, 1], [2, 3], [1, 2], [0, 3], [0, 2, 3], [1, 2, 3], [0, 1, 3], [0, 1, 2]] });
      z.item('w3d-g-fl-b', 'flake', 250, 300, 'bear'); z.item('w3d-g-fl-t', 'flake', 700, 240, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Vượt đỉnh núi');
      z.hint('Leo dốc băng (gió giật theo nhịp). CÔNG TẮC 1 và CÔNG TẮC 2 cùng bật thì cổng chốt mở.');
      z.terrain([[150, 400], [400, 300]], ICE); z.terrain([[400, 300], [560, 300]], SNOW);   // dốc băng trơn, đỉnh tuyết bám chân
      z.ob({ type: 'wind', x: 580, y: 0, w: 220, h: 400, fx: -240, cycle: [2, 2.5], bearK: .25, skin: 'flag' });
      const p = z.pad(470, 60, 'bear', 'CÔNG TẮC 1', 300);
      z.plat(610, 170, 90, 16, 'ice'); const l = z.lever(634, 131, 'CÔNG TẮC 2');
      const lt = z.ob({ type: 'latch', on: p + '&' + l });
      z.gate(830, '!' + lt, 24, 'ice');
      z.item('w3d-h-fl-b', 'flake', 300, 240, 'bear'); z.item('w3d-h-fl-t', 'flake', 655, 80, 'tiger');
      z.item('w3d-h-chest', 'chest', 520, 230, 'both');   // rương treo trên đỉnh: Gấu đứng dưới, Hổ nhảy lên cùng lúc mới mở
      z.cp();
    },
    (z) => {
      z.name('Cờ đầu gió');
      z.hint('Quan sát cờ. Gấu giữ công tắc bên kia luồng gió cho Hổ qua chốt.');
      gust(z, 130, 248, -185); relay(z, 461, 747);
      z.item('w3d-i-fl-b', 'flake', 410, 300, 'bear'); z.item('w3d-i-fl-t', 'flake', 685, 375, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Hốc trú tuyết');
      z.hint('Đứng bên trái, Gấu bước lên THẢ TUYẾT. Đợi quả cầu tuyết phá vách băng rồi hãy đi.');
      blast(z, 'w3d-blast-j', z.pad(145, 87, 'bear', 'THẢ TUYẾT'), 400);
      z.cp();
    },
    (z) => {
      z.name('Đèn trong mây');
      z.hint('Hổ bật đèn trên cao khi gió lặng. Gấu dậm phía bên kia để mở cửa.');
      gust(z, 310, 274, 155); lockIce(z, lampUp(z, 195, 232), z.slamPad(645, 103));
      z.pass();
    },
    (z) => {
      z.name('Sườn núi nứt');
      z.hint('Hổ băng qua trước, gạt cần gọi cầu từ bờ bên kia. Gấu có thể chạy qua khi gió thuận.');
      pool(z, 259, 615); gust(z, 230, 348, 126); thinIce(z, 259, 356, 1.95);
      const l = z.lever(703); z.bridge(259, 400, 356, l, 14, 'ice'); lockIce(z, l);
      z.cp();
    },
    (z) => {
      z.name('Cánh cửa lưng trời');
      z.hint('Hổ lên tầng tuyết, Gấu giữ nút bên dưới. Hổ gạt cần trên kệ để giải phóng đường hầm.');
      z.wall(270, 253, 395, 36, null, 'ice');
      const p = z.pad(330, 100, 'bear', 'GIỮ CỬA'), l = z.lever(590, 214, 'CHỐT');
      z.wall(475, -300, 22, 553, '!' + p + '&!' + l, 'ice'); z.wall(480, 289, 24, 111, '!' + l, 'ice');
      gust(z, 685, 110, -125); lockIce(z, l);
      z.pass();
    },
    (z) => {
      z.name('Tiếng vọng sườn đông');
      z.hint('Hổ lên bệ trái bật chốt an toàn. Gấu dậm dưới chân bệ gọi tuyết lở. Cả hai trú bên trái.');
      const l = lampUp(z, 196, 235), s = z.slamPad(155, 92);
      blast(z, 'w3d-blast-n', z.ob({ type: 'latch', on: l + '&' + s }), 420);
      z.cp();
    },
    (z) => {
      z.name('Đường trượt ngược gió');
      z.hint('Trượt xuống đồi, qua luồng gió ngược rồi chui khe băng mở cổng cho Gấu.');
      slide(z, 244, 306); gust(z, 530, 124, -190);
      z.wall(684, -300, 22, 640, '!' + z.lever(738), 'ice');
      z.item('w3d-o-fl-b', 'flake', 272, 282, 'bear'); z.item('w3d-o-fl-t', 'flake', 805, 375, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Gác chuông bão tuyết');
      z.hint('Gấu kê khối pha lê, leo lên gờ và dậm. Hổ nhảy kép lên bật chuông. Khối kẹt: GỌI KHỐI.');
      gust(z, 668, 118, -129); lockIce(z, vaultUp(z, 488), lampUp(z, 198, 227));
      z.cp();
    },
    (z) => {
      z.name('Đón bình minh');
      z.hint('Gấu dậm ở chân núi, Hổ lên bệ cao bật đèn. Cùng qua cầu khi cờ đổi hướng.');
      pool(z, 388, 743); const l = lampUp(z, 202, 240), s = z.slamPad(264, 94);
      gust(z, 416, 278, -158); z.bridge(388, 400, 355, l + '&' + s, 14, 'ice'); lockIce(z, l, s);
      z.pass();
    },
    (z) => {
      z.name('Lửa trại trên đỉnh');
      z.hint('Lửa trại trên đỉnh núi, gió đã lặng. Cả hai cùng tới lửa trại nhé!');
      z.goal(820);
    },
  ]);
  //  W3-05 "Hành trình qua đỉnh tuyết" — 20 khu · 11 checkpoint · 8 cửa chuyển khu. Tổng hợp cả World 3, kết thúc ở lều tuyết dưới cực quang (khu 10–19: docs/WORLD3-EXPANSION.md).
  //  A Thung lũng tuyết       Gấu đẩy hộp sát bậc đá rồi trèo lên; Hổ nhảy kép lên gờ cao gạt cần mở cổng                         → CP1
  //  B Đường trượt phân nhánh biển báo chỉ đường dưới; Hổ xoay thanh chắn MỞ; Gấu đẩy hộp vào ĐẶT HỘP. Nhánh trên là ngõ cụt có bậc về → CP2
  //  C Mê cung băng           Hổ đứng đài cao đọc sơ đồ; Gấu bước đúng nút ở hai ngã (cổng chốt mãi); Hổ đi lối trên gạt THANG NỐI  → CP3
  //  D Cổng tinh thể          Gấu đẩy tinh thể vào ổ (bật nguồn sáng); Hổ xoay gương cao, Gấu xoay gương thấp                       → CP4
  //  E Hồ băng nổi            bè chở Gấu ra đảo giữa (Hổ nhảy kép); hai người cùng đứng hai nút trên đảo: cầu chốt sang bờ xa          → CP5
  //  F Tuyết lở trên sườn     Hổ xoay thanh chắn MỞ; Gấu trên gờ đẩy cầu tuyết; cầu tuyết lăn phá vách băng                        → cửa chuyển khu
  //  G Kho báu bí mật         hai mảnh tinh thể (Gấu: mảnh nặng dưới đất, Hổ: mảnh trên gờ cao) mở cửa hốc; rương chung trên gờ (tùy chọn) → CP6
  //  H Đua xuống núi          HAI biển: Ice Race hoặc Snowflake Rush (chọn một, thưởng một lần cho khu)                                → cửa chuyển khu
  //  I Thử thách cuối         Gấu xoay HƯỚNG GIÓ: bệ nâng đưa Hổ lên gờ cao (chốt 1); Hổ xoay gương (chốt 2); Gấu bật NÚT CUỐI (chốt 3) → CP7
  //  J Lều tuyết              lửa trại đặc biệt cuối World 3
  function flakeCoins() {   // Snowflake Rush: cùng bố cục Coin Rush; mỗi đợt thêm một bông hiếm (giá trị 3) ở giữa, ai tới trước nhặt
    return rushCoins().map((c) => (c[3] ? c : [c[0], c[1], c[2], undefined, 3]));
  }
  const W3_05 = zoneLevel({ id: 'W3-05', name: 'Hành trình qua đỉnh tuyết', start: [100, 40], bg: 'summit', hint: 'Chặng cuối World 3: dùng mọi kỹ năng đã học. Hộp giúp Gấu lên bậc đá cao.' }, [
    (z) => {
      z.name('Thung lũng tuyết');
      z.hint('Bậc đá quá cao cho Gấu: dùng hộp làm bậc. Cần gạt CỔNG THUNG LŨNG trên gờ cao. Hộp kẹt: GỌI HỘP.');
      z.plat(90, 345, 50, 12, 'stone'); const rs = z.pad(95, 40, 'any', 'GỌI HỘP', 345);
      z.box(250, 350, rs);
      z.wall(520, 310, 120, 90);
      z.plat(700, 200, 90, 16, 'snow'); const l = z.lever(720, 161, 'CỔNG THUNG LŨNG');
      z.gate(830, '!' + l, 24, 'ice');
      z.item('w3e-a-fl-b', 'flake', 600, 260, 'bear'); z.item('w3e-a-fl-t', 'flake', 745, 110, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Đường trượt phân nhánh');
      z.hint('Biển báo chỉ ĐƯỜNG DƯỚI. Thanh chắn phải MỞ để Gấu đẩy hộp vào ĐẶT HỘP. Nhánh trên là ngõ cụt.');
      z.plat(90, 345, 50, 12, 'stone'); const rs = z.pad(95, 40, 'any', 'GỌI HỘP', 345);
      z.box(160, 350, rs);
      z.sign({ x: 0, w: 0, title: 'BIỂN BÁO', lines: ['DƯỚI ⟶ CỔNG', 'TRÊN ⟶ NGÕ CỤT'], bx: 250, by: 120 });
      z.plat(300, 240, 80, 16, 'snow');
      const dl = z.ob({ type: 'dial', x: 315, w: 50, y: 240, who: 'tiger', start: 0, ok: 1, names: ['CHẮN', 'MỞ'] });
      z.wall(440, 250, 18, 150, '!' + dl, 'bar');
      z.plat(470, 330, 80, 16, 'snow'); z.plat(560, 260, 130, 16, 'snow');   // nhánh trên: bậc lên, ngõ cụt (vách chặn), nhảy xuống là về
      z.wall(690, 100, 16, 160);
      const p = z.pad(720, 80, 'box', 'ĐẶT HỘP'); z.wall(800, 370, 30, 30);   // gờ chặn: hộp đẩy quá đà dừng trên nút, không kẹt vào cổng
      z.gate(830, '!' + p, 24, 'ice');
      z.item('w3e-b-fl-b', 'flake', 600, 370, 'bear'); z.item('w3e-b-fl-t', 'flake', 660, 228, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Mê cung băng');
      z.hint('SƠ ĐỒ MÊ CUNG trên đài cao chỉ nút đúng ở mỗi ngã. Lối băng phía trên dẫn tới THANG NỐI.');
      z.plat(40, 170, 90, 16, 'snow');
      // Replayability: nút đúng ở mỗi ngã (● / ◆) × 2 ngã = 4 biến thể; sơ đồ và hai chốt cùng khóa.
      const MZ = [['●', '◆'], ['◆', '◆'], ['●', '●'], ['◆', '●']], mzLines = (m) => ['NGÃ 1 · ' + m[0], 'NGÃ 2 · ' + m[1]];
      z.sign({ x: 50, w: 70, y: 170, who: 'tiger', title: 'SƠ ĐỒ MÊ CUNG', lines: mzLines(MZ[0]), bx: 400, by: 100, vkey: 'w3e-maze', ans: MZ[0].join(''), vary: MZ.slice(1).map((m) => ({ lines: mzLines(m), ans: m.join('') })) });
      z.plat(150, 230, 560, 16, 'ice');                   // lối trên của Hổ
      const a1 = z.pad(170, 50, 'bear', '◆'), b1 = z.pad(235, 50, 'bear', '●');
      const l1 = z.ob({ type: 'latch', on: b1, vkey: 'w3e-maze', ans: MZ[0].join(''), vary: MZ.slice(1).map((m) => ({ on: m[0] === '●' ? b1 : a1, ans: m.join('') })) });
      z.wall(300, 246, 24, 154, '!' + l1, 'ice');
      const a2 = z.pad(410, 50, 'bear', '◆'), b2 = z.pad(475, 50, 'bear', '●');
      const l2 = z.ob({ type: 'latch', on: a2 + '&' + l1, vkey: 'w3e-maze', ans: MZ[0].join(''), vary: MZ.slice(1).map((m) => ({ on: (m[1] === '●' ? b2 : a2) + '&' + l1, ans: m.join('') })) });
      z.wall(560, 246, 24, 154, '!' + l2, 'ice');
      const l = z.lever(670, 191, 'THANG NỐI');
      z.gate(830, '!' + l + '|!' + l2, 24, 'ice');
      z.item('w3e-c-fl-b', 'flake', 640, 330, 'bear'); z.item('w3e-c-fl-t', 'flake', 85, 110, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Cổng tinh thể');
      z.hint('Nguồn sáng khóa: KHỐI TINH THỂ vào ổ để mở. Xoay hai gương cho tia sáng tới pha lê.');
      z.plat(90, 345, 50, 12, 'stone'); const rs = z.pad(95, 40, 'any', 'GỌI KHỐI', 345);
      z.box(160, 350, rs, 'crystal');
      const p = z.pad(230, 60, 'box', 'Ổ TINH THỂ'); z.wall(290, 370, 30, 30);   // gờ chặn sau ổ: khối không bị đẩy quá ổ
      z.plat(420, 230, 100, 16, 'ice');
      // Replayability: pha lê ở phải (\ \), trái (\ /) hoặc trên cao (/): 3 biến thể, trạng thái đầu không phải đáp án.
      const K3 = { vkey: 'w3e-crystal' };
      const d1 = z.ob({ type: 'dial', x: 425, w: 45, y: 230, who: 'tiger', start: 0, ok: -1, names: ['GƯƠNG /', 'GƯƠNG \\'], ...K3, ans: 'phải', vary: [{ start: 0, ans: 'trái' }, { start: 1, ans: 'trên cao' }] });
      const d2 = z.ob({ type: 'dial', x: 600, w: 50, who: 'bear', start: 0, ok: -1, names: ['GƯƠNG /', 'GƯƠNG \\'], ...K3, ans: 'phải', vary: [{ start: 1, ans: 'trái' }, { start: 0, ans: 'trên cao' }] });
      const b = z.ob({ type: 'beam', id: 'w3e-crystal', ...K3, ans: 'phải', vary: [{ recv: [{ x: 250, y: 320 }], ans: 'trái' }, { recv: [{ x: 360, y: 40 }], ans: 'trên cao' }], on: p, src: [40, 140, 0], mirrors: [{ x: 360, y: 140, dial: d1 }, { x: 360, y: 320, dial: d2 }], recv: [{ x: 780, y: 320 }], done: 'Tinh thể sáng rực! Cổng tinh thể đã mở' });
      z.gate(830, '!' + b, 24, 'ice');
      z.item('w3e-d-fl-b', 'flake', 520, 300, 'bear'); z.item('w3e-d-fl-t', 'flake', 502, 140, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Hồ băng nổi');
      z.hint('Bè tự chở ra đảo giữa (GỌI BÈ ở bờ). Hai nút trên đảo cần hai người cùng đứng: cầu băng bật và chốt.');
      z.ground([0, 150], [450, 120], [770, 80]); z.lake(150, 300); z.lake(570, 200);
      const pl = z.pad(95, 50, 'any', 'GỌI BÈ');
      z.ob({ type: 'mover', mode: 'call', a: [150, 400], b: [350, 400], w: 100, speed: 100, toA: pl, ride: .6, max: 3, kind: 'floe' });
      const pb = z.pad(455, 50, 'bear', 'CHỐT 🐻'), pt = z.pad(515, 50, 'tiger', 'CHỐT 🐯');
      const lt = z.ob({ type: 'latch', on: pb + '&' + pt });
      z.bridge(570, 400, 200, lt, 14, 'ice');
      z.item('w3e-e-fl-b', 'flake', 250, 322, 'bear'); z.item('w3e-e-fl-t', 'flake', 670, 250, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Tuyết lở trên sườn');
      z.hint('Thanh chắn giữa sườn phải MỞ trước khi đẩy CẦU TUYẾT. Lúc tuyết lở, đứng trên gờ cao!');
      z.plat(60, 310, 110, 16, 'snow'); z.wall(170, 350, 40, 50);
      const p = z.pad(85, 60, 'bear', 'ĐẨY CẦU TUYẾT', 310);
      z.plat(480, 250, 90, 16, 'snow');
      const dl = z.ob({ type: 'dial', x: 525, w: 45, y: 250, who: 'tiger', start: 0, ok: 1, names: ['CHẮN', 'MỞ'] });
      z.wall(440, 280, 18, 120, '!' + dl, 'bar');
      z.breaker({ type: 'avalanche', id: 'w3e-aval', reward: 100, x0: 300, x1: 840, y: 400, r: 40, v: 300, trig: p, warn: 1.2, target: { x: 700, y: -300, w: 30, h: 700 } });
      z.item('w3e-f-fl-b', 'flake', 115, 220, 'bear'); z.item('w3e-f-fl-t', 'flake', 498, 160, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Kho báu bí mật');
      z.hint('Kho báu (tùy chọn): mảnh ● nặng cho Gấu, ▲ trên gờ cho Hổ; đặt đúng ổ để mở hốc. Đường chính luôn mở.');
      z.plat(200, 200, 90, 16, 'ice');
      const sh = z.ob({ type: 'shards',
        items: [{ x: 245, y: 170, shape: 'tri', who: 'tiger' }, { x: 120, y: 370, shape: 'cir', who: 'bear' }],
        sockets: [{ x: 380, w: 50, y: 345, shape: 'tri' }, { x: 470, w: 50, y: 345, shape: 'cir' }], done: 'Đủ hai mảnh! Cửa hốc kho báu đã mở' });
      for (const x of [375, 465]) z.plat(x, 345, 60, 12, 'stone');
      z.plat(530, 330, 70, 16, 'snow'); z.plat(640, 270, 150, 16, 'snow');   // bậc lên hốc trên cao (đi dưới gầm là đường chính)
      z.wall(655, 170, 14, 100, '!' + sh, 'ice');           // cửa hốc
      z.wall(790, 130, 14, 140);
      z.item('w3e-g-treasure', 'chest', 735, 250, 'both', 500);
      z.item('w3e-g-fl-b', 'flake', 300, 300, 'bear'); z.item('w3e-g-fl-t', 'flake', 245, 110, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Đua xuống núi');
      z.hint('Hai biển phía trước: Ice Race hoặc Snowflake Rush. Chọn một ván (không bắt buộc); khu này chỉ thưởng một lần.');
      z.mini([
        raceVary({ id: 'w3e-downhill', vkey: 'w3e-race', type: 'race', title: 'Ice Race', x: 260, w: 90, time: 45, laps: 2, speed: 210, pts: 10, fin: 20 }),
        { id: 'w3e-downhill', type: 'coin', skin: 'flake', title: 'Snowflake Rush', x: 560, w: 90, time: 30, coin: 10, spawn: [300, 640], exit: { x: 20, w: 110 }, coins: flakeCoins() },
      ]);
      z.item('w3e-h-fl-b', 'flake', 150, 300, 'bear'); z.item('w3e-h-fl-t', 'flake', 760, 240, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Thử thách phối hợp cuối');
      z.hint('Ba chốt cuối: HƯỚNG GIÓ đưa bệ lên gờ, gương chỉ xoay được khi lặng gió, rồi NÚT CUỐI.');
      const dw = z.ob({ type: 'dial', x: 150, w: 50, who: 'bear', start: 0, ok: 1, names: ['GIÓ ↓', 'GIÓ ↑'] });
      const lift = z.ob({ type: 'mover', mode: 'hold', on: dw, a: [300, 386], b: [300, 130], w: 80, speed: 110, warn: .4 });
      const c1 = z.ob({ type: 'latch', on: lift });
      z.plat(380, 130, 220, 16, 'ice');
      z.ob({ type: 'wind', x: 480, y: 0, w: 120, h: 300, fx: -260, cycle: [2, 2.5], bearK: .25, skin: 'flag', flagY: 66, poleTo: 130 });   // cờ cắm trên gờ cao
      const K4 = { vkey: 'w3e-final' };   // Replayability: pha lê dưới gờ (\) hoặc treo trên cao (/)
      const dm = z.ob({ type: 'dial', x: 545, w: 50, y: 130, who: 'tiger', start: 0, ok: -1, names: ['GƯƠNG /', 'GƯƠNG \\'], ...K4, ans: 'dưới', vary: [{ start: 1, ans: 'trên' }] });
      const b = z.ob({ type: 'beam', id: 'w3e-final', ...K4, ans: 'dưới', vary: [{ recv: [{ x: 650, y: 22 }], ans: 'trên' }], on: c1, src: [380, 60, 0], mirrors: [{ x: 650, y: 60, dial: dm }], recv: [{ x: 650, y: 300 }], done: 'Tia sáng tới pha lê! Chốt thứ hai đã mở' });
      const c2 = z.ob({ type: 'latch', on: b });
      const pf = z.pad(720, 60, 'bear', 'NÚT CUỐI');
      const c3 = z.ob({ type: 'latch', on: pf + '&' + c2 });
      z.gate(830, '!' + c3, 24, 'ice');
      z.item('w3e-i-fl-b', 'flake', 450, 300, 'bear'); z.item('w3e-i-fl-t', 'flake', 420, 80, 'tiger');
      z.cp();
    },
    (z) => {
      z.name('Dốc vào biển mây');
      z.hint('Trượt xuống bãi tuyết. Gấu giữ cửa để Hổ chạy qua bật cần ở cuối dốc.');
      slide(z, 212, 321); relay(z, 566, 764);
      z.item('w3e-j-fl-b', 'flake', 240, 297, 'bear'); z.item('w3e-j-fl-t', 'flake', 712, 375, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Mật mã trên đỉnh');
      z.hint('Hổ xoay gương bên phải. Gấu chỉnh gương dưới thấp để tia quay ngược về phía bông tuyết.');
      const a = prismDial(z, 618, 'tiger', 235), b = prismDial(z, 272, 'bear');
      lockIce(z, prismRay(z, 'w3e-prism-k', [752, 316, 2], [[437, 316, a], [437, 113, b]], [120, 113]));
      z.pass();
    },
    (z) => {
      z.name('Hồ treo');
      z.hint('Hổ giữ cầu. Gấu sang đảo dậm chốt, rồi cả hai chạy qua băng nứt khi gió lặng.');
      isle(z, 225, 462, 575, 780); const s = z.slamPad(468, 100);
      z.bridge(225, 400, 237, z.pad(117, 80, 'tiger', 'GIỮ CẦU') + '|' + s, 14, 'ice');
      thinIce(z, 575, 205, 1.4); gust(z, 590, 141, 116); lockIce(z, s, null, 826);
      z.cp();
    },
    (z) => {
      z.name('Thắp sao phương Bắc');
      z.hint('Hổ bật bậc bên trái rồi xoay gương giữa. Gấu dậm trên tháp để cấp nguồn. Rương cần cả hai.');
      const l = lampUp(z, 202, 239), s = shelfUp(z, 549, l);
      z.item('w3e-m-chest', 'chest', 592, 230, 'both');
      const a = prismDial(z, 453, 'tiger', 175);
      lockIce(z, prismRay(z, 'w3e-prism-m', [60, 88, 0], [[675, 88, a]], [675, 201], s));
      z.cp();
    },
    (z) => {
      z.name('Chắn gió cho nhau');
      z.hint('Gió quá mạnh cho Hổ: ngồi lên đầu Gấu mà đi. Gấu giữ cầu, Hổ vượt hồ bật chốt.');
      z.ob({ type: 'wind', x: 126, y: 0, w: 219, h: 400, fx: -560, bearK: .2, reach: 220, skin: 'flag' });   // gió liên tục: Hổ không tự đi ngược được, phải nhờ Gấu chắn
      pool(z, 465, 746); const p = z.pad(355, 80, 'bear', 'GIỮ CẦU'), l = z.lever(764, 361, 'CHỐT');
      z.gate(449, '!' + p + '&!' + l, 16, 'ice');
      z.bridge(465, 400, 281, p + '|' + l, 14, 'ice'); lockIce(z, l, null, 827);
      z.pass();
    },
    (z) => {
      z.name('Cú dậm phá núi');
      z.hint('Gấu kê khối tinh thể và dậm trên đỉnh gờ. Hổ đứng bên trái chờ tuyết phá bức tường cuối.');
      blast(z, 'w3e-blast-o', vaultUp(z, 385), 645);
      z.cp();
    },
    (z) => {
      z.name('Hẻm băng đôi');
      z.hint('Hổ chạy qua dải băng thứ nhất, bật chốt trên đảo. Gấu theo sau dậm để mở cửa cuối.');
      isle(z, 160, 361, 483, 721); thinIce(z, 160, 201, 1.4);
      z.bridge(483, 400, 238, z.lever(399, 361, 'GỌI CẦU'), 14, 'ice'); lockIce(z, z.slamPad(727, 77), null, 826);
      z.pass();
    },
    (z) => {
      z.name('Gió nâng cánh');
      z.hint('Hổ lên bệ đầu núi để gọi cầu. Gấu sang bờ bên kia dậm mở lối đi tiếp.');
      pool(z, 285, 632); gust(z, 330, 237, 176); const l = lampUp(z, 186, 225);
      z.bridge(285, 400, 347, l, 14, 'ice'); lockIce(z, l, z.slamPad(667, 111));
      z.pass();
    },
    (z) => {
      z.name('Ba vì sao');
      z.hint('Gấu dậm cấp nguồn. Hổ chỉnh gương trái, Gấu gương giữa. Hổ bật gương cuối trên tầng cao.');
      const s = z.slamPad(102, 90), a = prismDial(z, 247, 'tiger', 230), b = prismDial(z, 475, 'bear'), c = prismDial(z, 665, 'tiger', 244);
      const r = prismRay(z, 'w3e-prism-r1', [40, 108, 0], [[344, 108, a], [344, 305, b]], [534, 305], s);
      lockIce(z, prismRay(z, 'w3e-prism-r2', [544, 90, 0], [[766, 90, c]], [766, 318], r));
      z.cp();
    },
    (z) => {
      z.name('Đường về dưới cực quang');
      z.hint('Trượt xuống sườn núi, nhặt những bông tuyết cuối và cùng về lều.');
      slide(z, 344, 251); gust(z, 473, 213, 143);
      z.item('w3e-s-fl-b', 'flake', 372, 225, 'bear'); z.item('w3e-s-fl-t', 'flake', 751, 375, 'tiger');
      z.pass();
    },
    (z) => {
      z.name('Lều tuyết');
      z.hint('Lều tuyết cuối World 3: đèn vàng, chăn ấm và cacao nóng. Cả hai cùng tới lều nhé!');
      z.goal(820);
    },
  ]);
  const world3 = [W3_01, W3_02, W3_03, W3_04, W3_05];
  world3.forEach((l) => { l.group = 'w3'; l.world = 3; l.skills = l.skills || ['slam', 'dj', 'dash']; });
  // ---- World 4 "Đầm lầy ngập nước" (group 'w4'): 5 màn dựng theo KHU như World 2–3, xem docs/WORLD4.md.
  // Mọi khu dùng lại engine sẵn có: bùn (L.mud), bè (mover kind 'raft', `max` tải, `cargo` chở thùng), mực nước (tank: van, giếng nâng, cống, nước dâng),
  // dòng nước xiết (wind skin 'current'), dòng chảy qua ống (beam skin 'flow'), đường chìm hai tầng (fragile skin 'tile'), van (dial + latch).
  // Mẫu khu là hàm (z, id, o): id là tiền tố vật phẩm / khóa biến thể của khu (vd. 'w4a-d'); o đổi vị trí / nhãn để các màn không lặp y hệt.
  const lotus = (z, id, b, t) => { z.item(id + '-lo-b', 'lotus', b[0], b[1], 'bear'); z.item(id + '-lo-t', 'lotus', t[0], t[1], 'tiger'); };
  // Bùn lầy: Hổ trong bùn không nhảy được và đi rất chậm; bờ đá cao 30 cuối bùn chặn Hổ → Hổ ngồi trên đầu Gấu qua bùn.
  // Cành cây cao y 110 chỉ tới được khi Hổ nhảy kép từ đầu Gấu (mặt đất: chân Hổ lên tới 148; bờ đá 370 → 118).
  function w4Mud(z, id, o = {}) {
    z.name(o.name || 'Lối mòn trong đầm');
    z.hint(o.hint || 'Bùn lầy: Hổ không nhảy được, đi rất chậm. Hổ ngồi trên đầu Gấu qua bùn rồi nhảy lên cành cao.');
    z.mud(110, 650);
    z.wall(760, 370, 40, 30, null, 'bank');
    z.plat(330, 110, 490, 16, 'log');
    const l = z.lever(o.lx ?? 560, 71, 'CỔNG ĐẦM');
    z.gate(830, '!' + l, 24, 'reed');
    lotus(z, id, o.b || [430, 372], o.t || [720, 80]);
    z.cp();
  }
  // Cầu gỗ nổi: hồ 680 (Hổ nhảy kép + Dash không qua). Gấu giữ NÚT CẦU bờ này, Hổ qua gạt CHỐT CẦU bờ kia → cầu ở lại.
  function w4Bridge(z, id, o = {}) {
    z.name(o.name || 'Cầu gỗ nổi');
    z.hint('Hồ quá rộng. NÚT CẦU giữ cầu gỗ nổi; CHỐT CẦU ở bờ xa giữ cầu lại. Cầu nhấp nháy là sắp chìm.');
    z.ground([0, 150], [830, 130]); z.lake(150, 680);
    const p = z.pad(100, 50, 'bear', 'NÚT CẦU'), l = z.lever(845, 361, 'CHỐT CẦU');
    z.bridge(150, 400, 680, p + '|' + l, 14, 'plank');
    lotus(z, id, [875, 285], [490, 225]);
    z.pass();
  }
  // Thùng hàng qua bùn: Gấu đẩy thùng qua dải bùn vào ĐẶT THÙNG; Hổ gạt cần trên bục cao. optional: thùng chỉ mở hốc kho báu (đường chính luôn mở).
  function w4Cargo(z, id, o = {}) {
    z.name(o.name || 'Thùng hàng qua bùn');
    z.plat(90, 345, 50, 12, 'stone'); const rs = z.pad(95, 40, 'any', 'GỌI THÙNG', 345);
    if (!o.optional) {
      z.hint('Gấu đẩy thùng qua bùn vào ĐẶT THÙNG; Hổ nhảy lên bục cao gạt CỔNG ĐẦM. Thùng kẹt: GỌI THÙNG.');
      z.box(200, 350, rs, 'crate');
      z.mud(300, 200);
      const p = z.pad(560, 80, 'box', 'ĐẶT THÙNG'); z.wall(640, 370, 30, 30, null, 'bank');
      z.plat(720, 190, 90, 16, 'log'); const l = z.lever(740, 151, 'CỔNG ĐẦM');
      z.gate(830, '!' + p + '|!' + l, 24, 'reed');
      lotus(z, id, [400, 372], [765, 120]);
      if (o.pass) z.pass(); else z.cp();
      return;
    }
    z.hint('Kho báu (tùy chọn): thùng vào ĐẶT THÙNG mở cửa hốc trên cao. Đường chính đi dưới gầm, luôn mở.');
    z.box(150, 350, rs, 'crate');
    z.mud(230, 170);
    const p = z.pad(430, 80, 'box', 'ĐẶT THÙNG'); z.wall(510, 370, 30, 30, null, 'bank');
    z.plat(560, 330, 60, 16, 'log'); z.plat(660, 270, 140, 16, 'log');   // bậc lên hốc (đi dưới gầm là đường chính)
    z.wall(675, 170, 14, 100, '!' + p, 'reed');                          // cửa hốc
    z.wall(800, 130, 14, 140);
    z.item(id + '-treasure', 'chest', 745, 250, 'both', o.treasure);
    lotus(z, id, [320, 372], [590, 230]);
    z.pass();
  }
  // Đường chìm: 4 đoạn hai tầng ván trên hồ, mỗi đoạn đúng MỘT tầng chịu được Gấu (16 mẫu, đổi mỗi lượt). Hổ nhẹ đi tầng nào cũng được.
  // map: bản đồ trên chòi (Hổ đọc) · split: bản đồ chia đôi (Gấu đọc đoạn 1–2 dưới đất, Hổ đọc đoạn 3–4 trên chòi) · probe: không bản đồ, Hổ dò.
  function w4Sunken(z, id, o) {
    z.name(o.name || 'Đường chìm');
    z.ground([0, 180], [795, 165]); z.lake(180, 615);
    const tv = tileVar(id + '-map', o.safe);
    if (o.probe) z.hint('Không có bản đồ: Hổ đứng lên ván là lộ ✓ CHẮC / ✗ MỎNG (Hổ không làm chìm). Gấu chỉ bước ván CHẮC.');
    else {
      z.plat(40, 170, 90, 16, 'log');
      if (o.split) {
        z.hint('Bản đồ chia đôi: Gấu đọc đoạn 1–2 dưới gốc cây, Hổ đọc đoạn 3–4 trên chòi. Mỗi đoạn chỉ một tầng chắc.');
        z.sign(tv.sign({ x: 95, w: 35, who: 'bear', title: 'BẢN ĐỒ · ĐOẠN 1–2', bx: 300, by: 120 }, 0, 2));
        z.sign(tv.sign({ x: 50, w: 70, y: 170, who: 'tiger', title: 'BẢN ĐỒ · ĐOẠN 3–4', bx: 560, by: 120 }, 2, 4));
      } else {
        z.hint('Mỗi đoạn hai tầng ván, chỉ một tầng chịu được Gấu. BẢN ĐỒ ĐƯỜNG CHÌM trên chòi cao (Hổ lên đọc).');
        z.sign(tv.sign({ x: 50, w: 70, y: 170, who: 'tiger', title: 'BẢN ĐỒ ĐƯỜNG CHÌM', bx: 400, by: 110 }));
      }
    }
    z.wall(130, 360, 50, 40, null, 'bank');                // bậc lên tầng trên
    for (const x of [300, 465, 630]) z.wall(x, 360, 45, 110, null, 'stump');   // gốc cây giữa hồ
    // ván tầng trên hẹp hơn (80): khe giữa hai ván trên 85 > thân Gấu 62 (+ dư cho lúc rơi khỏi mép) → từ tầng trên bước xuống gốc cây / tầng dưới được mà không chạm ván kế
    [180, 345, 510, 675].forEach((x, k) => {
      for (const up of [false, true]) z.ob({ type: 'fragile', x: up ? x + 20 : x, y: up ? 290 : 400, w: up ? 80 : 120, light: true, bear: .12, regrow: 3, skin: 'tile', sink: true, sinkMsg: 'Ván chìm xuống đầm!', n: k + 1, ...(o.probe ? { probe: true } : {}), ...tv.tile(k, up) });
    });
    lotus(z, id, [322, 280], o.probe ? [487, 330] : [85, 110]);
    z.cp();
  }
  // Van điều tiết: ba van A, B (Gấu, trên bệ đá) và C (Hổ, trên bục cao); BẢNG VAN (Gấu đọc) ghi van nào MỞ / ĐÓNG. Đúng cả ba → cửa cống chốt mở.
  // 5 mẫu, đổi mỗi lượt; v0: mẫu gốc của màn. Van C (Hổ) luôn bắt đầu NGƯỢC với bảng → Hổ luôn phải xoay (Gấu một mình không mở được);
  // A, B (Gấu) bắt đầu ĐÓNG và mẫu nào cũng có ít nhất một van của Gấu MỞ (bỏ ĐĐM, ĐĐĐ) → Hổ một mình không mở được.
  const VALVE_PATS = ['MĐM', 'ĐMM', 'MMĐ', 'MĐĐ', 'ĐMĐ'];
  function w4Valve(z, id, o = {}) {
    z.name(o.name || 'Van điều tiết');
    z.hint('BẢNG VAN (Gấu đứng đọc) ghi van nào MỞ. Nhảy lên van để xoay. Van C trên bục cao chỉ Hổ xoay được.');
    const v0 = o.v0 || 0, pats = [...VALVE_PATS.slice(v0), ...VALVE_PATS.slice(0, v0)], K = { vkey: id + '-valve' };
    const lines = (p) => [...p].map((c, k) => 'VAN ' + 'ABC'[k] + ' · ' + (c === 'M' ? 'MỞ' : 'ĐÓNG'));
    z.sign({ x: 100, w: 50, who: 'bear', title: 'BẢNG VAN', lines: lines(pats[0]), bx: 330, by: 110, ...K, ans: pats[0], vary: pats.slice(1).map((p) => ({ lines: lines(p), ans: p })) });
    const dial = (x, y, who, n, more) => z.ob({ type: 'dial', x, w: 50, y, who, n: 2, start: 0, ok: 1, names: ['VAN ' + n + ' · ĐÓNG', 'VAN ' + n + ' · MỞ'], ...more });
    const cStart = (p) => (p[2] === 'M' ? 0 : 1);
    z.plat(190, 345, 60, 12, 'stone'); const a = dial(195, 345, 'bear', 'A');
    z.plat(330, 345, 60, 12, 'stone'); const b = dial(335, 345, 'bear', 'B');
    z.plat(560, 210, 90, 16, 'log'); const c = dial(580, 210, 'tiger', 'C', { ...K, start: cStart(pats[0]), ans: pats[0], vary: pats.slice(1).map((p) => ({ start: cStart(p), ans: p })) });
    const on = (p) => [a, b, c].map((d, k) => (p[k] === 'M' ? d : '!' + d)).join('&');
    const lt = z.ob({ type: 'latch', on: on(pats[0]), ...K, ans: pats[0], vary: pats.slice(1).map((p) => ({ on: on(p), ans: p })) });
    z.gate(830, '!' + lt, 24, 'sluice');
    lotus(z, id, [460, 300], [720, 150]);
    z.cp();
  }
  // Dòng chảy: nước từ ống nguồn → ngã ba ống (Gấu xoay ngã dưới đất) → hai ngã trên / dưới (Hổ xoay, chung một nút) → bánh xe nước.
  // Bánh xe ở một trong 4 chỗ (trên-phải, trên-trái, dưới-trái, dưới-phải), đổi mỗi lượt; trạng thái đầu không bao giờ là đáp án.
  const FLOW_ANS = ['trên-phải', 'trên-trái', 'dưới-trái', 'dưới-phải'], FLOW_RECV = [[700, 120], [250, 120], [250, 340], [700, 340]];
  function w4Flow(z, id, o = {}) {
    z.name(o.name || 'Dòng chảy');
    z.hint(o.hint || 'Dẫn nước tới bánh xe (vị trí đổi mỗi lượt). Gấu xoay ngã ống dưới đất, Hổ xoay ngã ống trên bục.');
    z.plat(520, 200, 90, 16, 'log');
    const v0 = o.v0 || 0, rot = (a) => [...a.slice(v0), ...a.slice(0, v0)], A = rot(FLOW_ANS), R = rot(FLOW_RECV).map(([x, y]) => [{ x, y }]);
    const want = (ans) => { const k = FLOW_ANS.indexOf(ans); return [k >= 2 ? 1 : 0, k === 1 || k === 3 ? 1 : 0]; };   // nấc cần của hai nút (0 '/', 1 '\')
    const start = (ans) => want(ans).map((v) => 1 - v);   // cả hai nút đều lệch → Gấu (ngã dưới) và Hổ (ngã trên) đều phải xoay; một mình không mở được
    const K = { vkey: id + '-flow' }, names = ['NGÃ ỐNG /', 'NGÃ ỐNG \\'];
    const d1 = z.ob({ type: 'dial', x: 400, w: 50, who: 'bear', start: start(A[0])[0], ok: -1, names, ...K, ans: A[0], vary: A.slice(1).map((a) => ({ start: start(a)[0], ans: a })) });
    const d2 = z.ob({ type: 'dial', x: 540, w: 50, y: 200, who: 'tiger', start: start(A[0])[1], ok: -1, names, ...K, ans: A[0], vary: A.slice(1).map((a) => ({ start: start(a)[1], ans: a })) });
    const b = z.ob({ type: 'beam', id: id + '-flow', skin: 'flow', range: 350, ...K,   // range: dòng nước không chảy quá khu (xa nhất cần: ngã ống 360 → bánh xe 700 = 340)
      ans: A[0], vary: A.slice(1).map((a, k) => ({ recv: R[k + 1], ans: a })),
      src: [240, 230, 0], mirrors: [{ x: 360, y: 230, dial: d1 }, { x: 360, y: 120, dial: d2 }, { x: 360, y: 340, dial: d2 }], recv: R[0], done: 'Nước chảy tới bánh xe! Cửa cống đã mở' });
    z.gate(830, '!' + b, 24, 'sluice');
    lotus(z, id, [640, 300], [565, 130]);
    if (o.pass) z.pass(); else z.cp();
  }
  // Bè gỗ: chở tối đa 4 (Gấu 3 + Hổ 1); GỌI BÈ ở hai bờ; Hổ gạt CHỐT BẾN trên bục cao. drift: bè tự trôi qua lại (W4-03 "Chiếc bè trôi lạc").
  function w4Raft(z, id, o = {}) {
    z.name(o.name || 'Bè gỗ qua sông');
    z.ground([0, 150], [740, 220]); z.lake(150, 590);
    const raft = { type: 'mover', a: [150, 400], b: [630, 400], w: 110, max: 4, kind: 'raft' };
    if (o.drift) {
      z.hint('Bè tự trôi qua lại giữa hai bờ: chờ bè cập bến rồi bước lên. Bè chở được cả hai. CHỐT BẾN trên bục cao.');
      z.ob({ ...raft, mode: 'auto', speed: 95, dwell: 1.6 });
    } else {
      z.hint('Bè chở được cả Gấu và Hổ (bước lên là bè chạy). GỌI BÈ ở hai bờ. Hổ gạt CHỐT BẾN trên bục cao.');
      const pl = z.pad(95, 50, 'any', 'GỌI BÈ'), pr = z.pad(745, 40, 'any', 'GỌI BÈ');
      z.ob({ ...raft, mode: 'call', speed: 110, toA: pl, toB: pr, ride: .6 });
    }
    z.plat(720, 180, 90, 16, 'log'); const l = z.lever(740, 141, 'CHỐT BẾN');
    z.gate(830, '!' + l, 24, 'reed');
    lotus(z, id, [420, 330], [780, 110]);
    z.cp();
  }
  // Bè chở thùng: bè chịu 5 (Gấu 3 + thùng 2); cả ba lên là 6 → bè chìm. Bờ xa có vách cao 110: Gấu cần thùng làm bậc.
  // Bè neo tại bến tới khi Hổ (nhảy kép qua hồ 450) gạt NHỔ NEO ở bờ xa.
  function w4RaftCargo(z, id, o = {}) {
    z.name(o.name || 'Bè chở thùng');
    z.hint('Bè chịu tối đa Gấu + thùng; thêm Hổ là chìm! Hổ nhảy qua hồ gạt NHỔ NEO. Gấu chở thùng làm bậc lên bờ cao.');
    z.ground([0, 200], [650, 310]); z.lake(200, 450);
    z.plat(95, 345, 45, 12, 'stone'); const pl = z.pad(97, 40, 'any', 'GỌI BÈ', 345);
    z.box(150, 350, undefined, 'crate');
    const l = z.lever(680, 361, 'NHỔ NEO');
    z.ob({ type: 'mover', mode: 'call', a: [200, 400], b: [510, 400], w: 140, speed: 100, toA: pl, ride: .6, max: 5, cargo: true, kind: 'raft', lock: '!' + l });
    z.wall(800, 290, 40, 110, null, 'bank');
    lotus(z, id, [420, 330], [820, 260]);
    z.cp();
  }
  // Giếng nâng: phao nổi trên mặt nước giếng; BƠM NƯỚC (dưới đất hoặc trên bờ cao) giữ thì nước dâng, thả thì rút. Bờ cao 260 (quá tầm nhảy kép).
  function w4Lift(z, id, o = {}) {
    z.name(o.name || 'Giếng nâng bằng nước');
    z.hint('Đứng BƠM NƯỚC thì nước giếng dâng, phao nổi đưa người lên bờ cao; rời nút là nước rút. Bờ trên cũng có nút.');
    z.ground([0, 300], [420, 540]);
    z.wall(420, 140, 280, 260, null, 'bank');
    z.wall(290, 400, 10, 90, null, 'stone'); z.wall(420, 400, 10, 90, null, 'stone');   // thành giếng
    const pB = z.pad(190, 60, 'any', 'BƠM NƯỚC'), pT = z.pad(600, 60, 'any', 'BƠM NƯỚC', 140);
    z.ob({ type: 'tank', x: 300, w: 120, low: 460, high: 146, start: 'low', fill: pB + '|' + pT, rest: 'low', float: {}, speed: 75, safe: true });   // cột nước trong ống giếng: không đuối; phao chưa về mà bước vào giếng thì rơi
    lotus(z, id, [520, 110], [360, 60]);
    z.cp();
  }
  // Dòng nước xiết: dòng chảy ngược đẩy người về bờ (không rơi, không chết); Gấu nặng lội được chậm, Hổ nhảy theo các tảng đá.
  // cycle: dòng xiết theo nhịp (cờ lau báo) · hold: dòng xiết liên tục mạnh, chỉ yếu đi khi Hổ đứng CHẶN DÒNG trên tảng đá giữa.
  function w4Tide(z, id, o = {}) {
    z.name(o.name || 'Dòng nước xiết');
    const w = { type: 'wind', x: 150, y: 330, w: 560, h: 70, skin: 'current' };
    for (const x of [270, 430, 590]) z.plat(x, 320, 50, 12, 'rock');
    if (o.hold) {
      z.hint('Dòng xiết quá mạnh cho Gấu: Hổ đứng CHẶN DÒNG trên tảng đá giữa thì Gấu lội qua được. Hổ nhảy theo đá.');
      const p = z.pad(430, 50, 'tiger', 'CHẶN DÒNG', 320);
      z.ob({ ...w, fx: -420, bearK: .5, on: '!' + p });
    } else {
      z.hint('Lau rạp xuống là dòng đang xiết. Gấu nặng lội chậm qua được; Hổ nhảy theo tảng đá. CỬA ĐẬP trên bục cao.');
      z.ob({ ...w, fx: -330, bearK: .5, cycle: o.cycle || [2.2, 2.4] });
    }
    z.plat(730, 190, 80, 16, 'log'); const l = z.lever(750, 151, o.lever || 'CỬA ĐẬP');
    z.gate(830, '!' + l, 24, 'reed');
    lotus(z, id, [500, 372], [455, 290]);
    z.cp();
  }
  // Nước dâng (W4-04): mực nước tự dâng theo nhịp (báo trước), ngập quá đầu Hổ và quá ngực Gấu; gò đất cao là chỗ trú.
  // VAN XẢ ở hai bờ: có người đứng thì nước rút và không dâng — giữ cho nhau qua.
  function w4Rising(z, id, o = {}) {
    z.name(o.name || 'Nước dâng');
    z.hint('⚠ là nước sắp dâng: lên gò cao trú. Đứng VAN XẢ (hai bờ) thì nước rút, giữ cho bạn qua. CỬA ĐÊ trên bục.');
    const pa = z.pad(95, 50, 'any', 'VAN XẢ'), pb = z.pad(780, 45, 'any', 'VAN XẢ');
    z.ob({ type: 'tank', x: 150, w: 620, low: 400, high: 340, start: 'low', cycle: [3, 3], warn: 1.5, speed: 50, deep: .6, drain: pa + '|' + pb });
    z.wall(330, 330, 60, 70, null, 'mound'); z.wall(560, 330, 60, 70, null, 'mound');
    z.plat(700, 190, 70, 16, 'log'); const l = z.lever(715, 151, 'CỬA ĐÊ');
    z.gate(830, '!' + l, 24, 'reed');
    lotus(z, id, [470, 300], [590, 250]);
    z.cp();
  }
  // Cống nhiều tầng: Hổ ĐÓNG VAN VÀO → Gấu XẢ BUỒNG 1 (đóng van trước mới xả được) → Gấu xoay LIÊN KẾT theo SƠ ĐỒ CỐNG (Hổ đọc trên bục, TRÁI / PHẢI đổi mỗi lượt)
  // → Hổ NẠP BUỒNG 2 (liên kết sai thì không nạp) → phao buồng 2 nổi ngang mặt đất → hai vai cùng đứng CHỐT 🐻 + CHỐT 🐯 → cửa cống chốt mở.
  function w4Sluice(z, id, o = {}) {
    z.name(o.name || 'Cống nhiều tầng');
    z.hint('Đóng VAN VÀO → XẢ buồng 1 → xoay LIÊN KẾT theo SƠ ĐỒ CỐNG → NẠP buồng 2 → hai người cùng đứng hai CHỐT.');
    z.ground([0, 150], [330, 190], [700, 260]);
    z.plat(30, 190, 90, 16, 'log');
    const inlet = z.ob({ type: 'dial', x: 50, w: 50, y: 190, who: 'tiger', n: 2, start: 1, ok: 1, names: ['VAN VÀO · ĐÓNG', 'VAN VÀO · MỞ'] });
    const px = z.pad(95, 50, 'bear', 'XẢ BUỒNG 1');
    z.plat(150, 460, 180, 16, 'stone');                    // đáy buồng 1 (sâu 60: Gấu trèo ra được khi đã cạn)
    z.wall(140, 400, 10, 76, null, 'stone'); z.wall(330, 400, 10, 76, null, 'stone');   // thành buồng 1 (không đi lọt xuống dưới mặt đất)
    z.ob({ type: 'tank', x: 150, w: 180, low: 460, high: 400, start: 'high', fill: inlet, drain: px, need: '!' + inlet, needMsg: 'Đóng VAN VÀO trước đã!', deep: .5, speed: 55 });
    const K = { vkey: id + '-link' }, L0 = o.left ? 0 : 2, side = (k) => (k ? 'PHẢI' : 'TRÁI');
    z.plat(430, 200, 70, 16, 'log');
    z.sign({ x: 440, w: 50, y: 200, who: 'tiger', title: 'SƠ ĐỒ CỐNG', lines: ['LIÊN KẾT · ' + side(L0)], bx: 300, by: 100, ...K, ans: side(L0), vary: [{ lines: ['LIÊN KẾT · ' + side(2 - L0)], ans: side(2 - L0) }] });
    const link = z.ob({ type: 'dial', x: 360, w: 50, who: 'bear', n: 3, start: 1, ok: L0, names: ['LIÊN KẾT TRÁI', 'LIÊN KẾT GIỮA', 'LIÊN KẾT PHẢI'], ...K, ans: side(L0), vary: [{ ok: 2 - L0, ans: side(2 - L0) }] });
    const pn = z.pad(705, 40, 'tiger', 'NẠP 2');
    z.ob({ type: 'tank', x: 520, w: 180, low: 600, high: 406, start: 'low', fill: pn, fillNeed: link, fillMsg: 'LIÊN KẾT chưa đúng SƠ ĐỒ CỐNG!', float: {}, speed: 80 });
    const cb = z.pad(755, 50, 'bear', 'CHỐT 🐻');
    z.plat(760, 250, 60, 16, 'log'); const ct = z.pad(765, 50, 'tiger', 'CHỐT 🐯', 250);
    const lt = z.ob({ type: 'latch', on: cb + '&' + ct });
    z.gate(830, '!' + lt, 24, 'sluice');
    lotus(z, id, [240, 430], [465, 130]);
    z.cp();
  }
  // Raft Race: đường đua đổ dốc của Ice Race (skin 'raft'); 3 bố cục vùng nước xiết (k > 1) / nước đọng (k < 1), đổi mỗi lượt. Không phủ ô THOÁT 278–322.
  const RAFT_ZONES = [
    [{ x: 90, w: 120, k: 1.5 }, { x: 322, w: 93, k: 0.45 }],   // nước đọng dưới khúc gỗ → nhảy lên khúc gỗ
    [{ x: 200, w: 70, k: 0.45 }, { x: 322, w: 93, k: 1.6 }],   // nước xiết dưới khúc gỗ → đi dưới; nước đọng cuối dốc → nhảy qua
    [{ x: 60, w: 80, k: 0.45 }, { x: 330, w: 85, k: 1.5 }],    // nước đọng đầu dốc, nước xiết dưới khúc gỗ
  ];
  const raftVary = (m) => ({ type: 'race', skin: 'raft', title: 'Raft Race', time: 45, laps: 2, speed: 210, pts: 10, fin: 20, ...m, course: 'downhill', zones: RAFT_ZONES[0], ans: 'tuyến-0', vary: RAFT_ZONES.slice(1).map((zones, k) => ({ zones, ans: 'tuyến-' + (k + 1) })) });
  // Lotus Rush: bố cục Coin Rush; hoa sen thường (🐻 dưới đất / 🐯 trên lá sen cao) + hoa sen hiếm (giá trị 3) ở giữa; 3 mẫu thời điểm hiện, đổi mỗi lượt.
  const lotusCoins = (k) => rushCoins().map((c) => (c[3] ? [c[0], c[1], (c[2] + 10 * k) % 30, c[3]] : [[c[0], 480, 400][k], c[1], c[2], undefined, 3]));
  const lotusVary = (m) => ({ type: 'coin', skin: 'lotus', title: 'Lotus Rush', time: 30, coin: 10, spawn: [300, 640], exit: { x: 20, w: 110 }, ...m, coins: lotusCoins(0), ans: 'mẫu-0', vary: [1, 2].map((k) => ({ coins: lotusCoins(k), ans: 'mẫu-' + k })) });
  // Flood Survival: nước lũ tràn theo làn (báo trước bằng dấu ⚠ và màu làn); mỗi đợt luôn còn ít nhất một làn khô. 3 mẫu đợt, đổi mỗi lượt.
  const FLOOD_WAVES = [
    [[0, 2], [1, 3], [0, 1], [2, 3], [1, 2], [0, 3], [0, 2, 3], [1, 2, 3], [0, 1, 3], [0, 1, 2]],
    [[1, 3], [0, 2], [2, 3], [0, 1], [0, 3], [1, 2], [1, 2, 3], [0, 1, 3], [0, 2, 3], [0, 1, 2]],
    [[0, 1], [2, 3], [1, 2], [0, 3], [0, 2], [1, 3], [0, 1, 2], [0, 2, 3], [1, 2, 3], [0, 1, 3]],
  ];
  const floodVary = (m) => ({ type: 'survival', skin: 'flood', title: 'Flood Survival', time: 40, pts: 5, rest: .6, warn: .9, fall: .45, ...m, waves: FLOOD_WAVES[0], ans: 'đợt-0', vary: [1, 2].map((k) => ({ waves: FLOOD_WAVES[k], ans: 'đợt-' + k })) });
  const w4Camp = (z, name, hint) => { z.name(name); z.hint(hint); z.goal(820); };
  const W4_META = { start: [100, 40], lakeMsg: 'Rơi xuống nước!' };
  // Khối dùng chung cho các khu mở rộng World 4 (docs/WORLD4-EXPANSION.md): cổng lau, cần gạt trên cành, lá sen chỉ đỡ Hổ, nút GỌI THÙNG.
  const reedGate = (z, on, x = 805, kind = 'reed') => z.gate(x, on, 22, kind);
  const branch = (z, x, y, label) => { z.plat(x - 55, y, 110, 16, 'log'); return z.lever(x - 16, y - 39, label); };
  const lily = (z, x, w = 70) => z.ob({ type: 'fragile', x, y: 412, w, light: true, bear: .008, regrow: 2, sink: true, slam: false, sinkMsg: 'Lá sen chỉ đỡ nổi Hổ!', skin: 'lily' });   // bear < 1 tick: Gấu chạm là chìm, không nhảy chuyền qua lá được; lá thấp hơn mặt cầu 12 px nên đi trên cầu không chạm lá
  const callCrate = (z) => callBox(z, 'GỌI THÙNG');

  //  W4-01 "Lối mòn trong đầm" — 8 khu · 5 checkpoint · 2 cửa chuyển khu. Làm quen bùn, cầu gỗ nổi, thùng hàng, đường chìm, van, bè.
  //  A bùn (Hổ cưỡi Gấu) → CP1 · B cầu gỗ nổi → cửa · C thùng hàng qua bùn → CP2 · D đường chìm (bản đồ) → CP3 · E van điều tiết → CP4
  //  F bè gỗ (gọi bè) → CP5 · G Raft Race (tùy chọn) + rương chung → cửa · H bến nghỉ
  const W4_01 = zoneLevel({ id: 'W4-01', name: 'Lối mòn trong đầm', bg: 'lotus', ...W4_META, hint: 'Đầm sen buổi sớm. Bùn lầy làm Hổ không nhảy được: ngồi trên đầu Gấu mà qua.' }, [
    (z) => w4Mud(z, 'w4a-a'),
    (z) => w4Bridge(z, 'w4a-b'),
    (z) => w4Cargo(z, 'w4a-c'),
    (z) => w4Sunken(z, 'w4a-d', { safe: [[1, 0], [0, 1], [0, 1], [1, 0]] }),
    (z) => w4Valve(z, 'w4a-e'),
    (z) => w4Raft(z, 'w4a-f'),
    (z) => {
      z.name('Đua bè');
      z.hint('Raft Race ở biển phía trước: không bắt buộc. Rương chung trên bè gỗ cao: Gấu nhảy lên trước, Hổ theo sau.');
      z.plat(700, 330, 120, 16, 'log');
      z.mini(raftVary({ id: 'w4a-race', x: 450, w: 90 }));
      lotus(z, 'w4a-g', [250, 300], [260, 220]);
      z.item('w4a-g-chest', 'chest', 760, 310, 'both');
      z.pass();
    },
    (z) => {
      z.name('Cầu sen hai đầu');
      z.hint('Lá sen chỉ đỡ nổi Hổ. Hổ nhảy theo lá sang bờ kia; hai bạn cùng đứng hai ĐẦU SEN thì cầu sen nở.');
      pool(z, 190, 740); for (const x of [265, 420, 575]) lily(z, x);
      const a = z.pad(110, 60, 'bear', 'ĐẦU SEN'), b = z.pad(765, 60, 'tiger', 'ĐẦU SEN');
      z.bridge(190, 400, 550, z.ob({ type: 'latch', on: a + '&' + b }), 14, 'plank');
      lotus(z, 'w4a-h', [470, 372], [455, 250]);
      z.cp();
    },
    (z) => {
      z.name('Bến đò lá súng');
      z.hint('Đò nhỏ, mỗi chuyến chỉ chở được một bạn; hai bạn cùng lên là chìm. Bạn còn lại GỌI ĐÒ quay về.');
      pool(z, 180, 780); const a = z.pad(100, 60, 'any', 'GỌI ĐÒ'), b = z.pad(785, 45, 'any', 'GỌI ĐÒ');
      z.ob({ type: 'mover', mode: 'call', a: [180, 400], b: [670, 400], w: 110, speed: 130, toA: a, toB: b, ride: .7, max: 3, kind: 'raft' });
      lotus(z, 'w4a-i', [560, 330], [390, 368]);
      z.pass();
    },
    (z) => {
      z.name('Đường dưới rễ cây');
      z.hint('Hổ chui đường hầm rễ thả BẬC RỄ cho Gấu leo. Gấu dậm trên gò thì nút rễ cuối hầm bung ra.');
      z.wall(240, 270, 400, 70, null, 'mound'); const l = z.lever(440, 361, 'BẬC RỄ'); z.bridge(125, 335, 100, l, 14, 'log');
      const s = z.slamPad(530, 80, 270); z.wall(616, 340, 24, 60, '!' + s, 'reed'); reedGate(z, '!' + s);
      lotus(z, 'w4a-j', [380, 225], [540, 372]);
      z.cp();
    },
    (z) => {
      z.name('Kiện hàng mắc cạn');
      z.hint('Gấu trèo qua kiện hàng rồi đẩy NGƯỢC về bệ ĐẶT THÙNG: bậc gỗ hiện ra cho Hổ lên cành cao. Kẹt: GỌI THÙNG.');
      z.box(560, 350, callCrate(z), 'crate'); z.mud(310, 220);
      const p = z.pad(195, 90, 'box', 'ĐẶT THÙNG'); z.bridge(560, 250, 100, p, 14, 'log');
      reedGate(z, '!' + branch(z, 720, 85, 'CỔNG ĐẦM'));
      lotus(z, 'w4a-k', [420, 372], [690, 55]);
      z.pass();
    },
    (z) => {
      z.name('Chuyến hàng đầu tiên');
      z.hint('Bè lớn đậu bờ kia: Hổ nhảy lên gốc cây GỌI BÈ. Bè này chở được Gấu cùng thùng. Thùng kẹt: GỌI THÙNG.');
      pool(z, 330, 735); z.box(272, 350, callCrate(z), 'crate');
      z.plat(165, 200, 90, 16, 'log'); const c = z.pad(175, 70, 'tiger', 'GỌI BÈ', 200);
      z.ob({ type: 'mover', mode: 'call', start: 1, a: [330, 400], b: [605, 400], w: 130, speed: 80, toA: c, ride: 1.1, max: 6, cargo: true, kind: 'raft' });
      reedGate(z, '!' + z.pad(742, 62, 'box', 'ĐẶT THÙNG'));
      lotus(z, 'w4a-l', [480, 330], [210, 165]);
      z.cp();
    },
    (z) => {
      z.name('Tổ chim trên cao');
      z.hint('Gấu giữ NÂNG CÀNH cho Hổ nhảy lên tổ chim. Bậc gỗ hiện ra: cùng leo lên mở rương chung nếu thích.');
      z.bridge(510, 180, 110, z.pad(190, 70, 'bear', 'NÂNG CÀNH'), 14, 'log');
      z.plat(330, 50, 120, 16, 'log'); const l = z.lever(360, 11, 'TỔ CHIM');   /* từ đầu Gấu ở đầu khu Hổ chỉ tới 60 */
      z.bridge(590, 330, 90, l, 14, 'log'); z.bridge(690, 255, 110, l, 14, 'log'); reedGate(z, '!' + l, 815);
      lotus(z, 'w4a-m', [560, 372], [425, 22]); z.item('w4a-m-chest', 'chest', 755, 235, 'both');
      z.pass();
    },
    (z) => {
      z.name('Lạch nước ngầm');
      z.hint('Nước ngầm đẩy Hổ ngược ra. Gấu nhảy từ gốc cây lên gò, đứng CHẶN MẠCH cho Hổ chui vào gạt cần cuối lạch.');
      z.wall(212, 350, 45, 50, null, 'stump'); z.wall(300, 300, 340, 40, null, 'mound'); z.wall(616, 340, 24, 60, null, 'mound');
      const p = z.pad(450, 80, 'bear', 'CHẶN MẠCH', 300), l = z.lever(572, 361, 'CỔNG LẠCH');
      z.ob({ type: 'wind', x: 262, y: 340, w: 354, h: 60, skin: 'current', fx: -420, bearK: .5, on: '!' + p + '&!' + l });
      reedGate(z, '!' + l);
      lotus(z, 'w4a-n', [560, 260], [430, 372]);
      z.cp();
    },
    (z) => {
      z.name('Đảo sen đơn độc');
      z.hint('Hổ nhảy sang đảo sen một mình, đứng GIỮ CẦU cho Gấu qua. Sang bờ kia, Gấu dậm chốt để đón Hổ về cùng.');
      isle(z, 165, 415, 525, 775); const p = z.pad(435, 70, 'tiger', 'GIỮ CẦU'), s = z.slamPad(780, 66);
      z.bridge(165, 400, 250, p + '|' + s, 14, 'plank'); z.bridge(525, 400, 250, p + '|' + s, 14, 'plank');
      lotus(z, 'w4a-o', [650, 372], [470, 235]);
      z.pass();
    },
    (z) => {
      z.name('Cổng tre song sinh');
      z.hint('Hổ đi tầng trên, Gấu đi dưới. Nút của bạn mở cổng cho người kia: đứng giữ, đợi bạn qua rồi hãy đi tiếp.');
      z.wall(210, 240, 590, 16, null, 'log');
      z.wall(340, 256, 20, 144, '!' + z.pad(245, 70, 'tiger', 'MỞ DƯỚI', 240), 'reed'); z.wall(460, -300, 20, 540, '!' + z.pad(380, 70, 'bear', 'MỞ TRÊN'), 'reed');
      z.wall(620, 256, 20, 144, '!' + z.pad(520, 70, 'tiger', 'MỞ DƯỚI', 240), 'reed'); z.wall(745, -300, 20, 540, '!' + z.pad(660, 70, 'bear', 'MỞ TRÊN'), 'reed');
      lotus(z, 'w4a-p', [540, 372], [650, 205]);
      z.cp();
    },
    (z) => {
      z.name('Đom đóm gọi đường');
      z.hint('Gấu đứng ĐỌC MÃ: đom đóm vẽ ba ký hiệu. Hổ nhảy qua các khúc gỗ theo đúng thứ tự đó để mở lối về bến.');
      for (const x of [330, 480, 630]) z.plat(x, 290, 80, 16, 'log');
      const q = z.puzzle({ id: 'w4a-fly', type: 'code', clue: { x: 110, w: 100, who: 'bear' }, input: 'tiger', seq: ['flower', 'moon', 'gem'], done: 'Đom đóm sáng cả lối! Cổng lau đã mở',
        pads: [{ x: 340, w: 60, y: 290, sym: 'gem' }, { x: 490, w: 60, y: 290, sym: 'flower' }, { x: 640, w: 60, y: 290, sym: 'moon' }] });
      reedGate(z, '!' + q);
      lotus(z, 'w4a-q', [270, 300], [595, 215]);
      z.pass();
    },
    (z) => w4Camp(z, 'Bến nghỉ đầm sen', 'Bến gỗ nhỏ giữa đầm sen. Cả hai cùng tới bến nghỉ nhé!'),
  ]);
  //  W4-02 "Bí mật của những chiếc van" — 8 khu · 5 checkpoint · 2 cửa chuyển khu (rừng ngập nước).
  //  A van điều tiết → CP1 · B giếng nâng → CP2 · C dòng chảy → cửa · D bè chở thùng → CP3 · E cống nhiều tầng → CP4
  //  F Lotus Rush (tùy chọn) → cửa · G đường chìm (bản đồ chia đôi) → CP5 · H bến nghỉ
  const W4_02 = zoneLevel({ id: 'W4-02', name: 'Bí mật của những chiếc van', bg: 'forest', ...W4_META, hint: 'Rừng ngập nước đầy van cũ. BẢNG VAN chỉ cách mở; mỗi lượt chơi các van đổi đáp án.' }, [
    (z) => w4Valve(z, 'w4b-a', { name: 'Ba chiếc van', v0: 1 }),
    (z) => w4Lift(z, 'w4b-b'),
    (z) => w4Flow(z, 'w4b-c', { v0: 1, pass: true }),
    (z) => w4RaftCargo(z, 'w4b-d'),
    (z) => w4Sluice(z, 'w4b-e'),
    (z) => {
      z.name('Hồ sen');
      z.hint('Lotus Rush ở biển phía trước: không bắt buộc. Hoa sen 🐻 dưới nước nông, 🐯 trên lá cao, sen hiếm ở giữa.');
      z.mini(lotusVary({ id: 'w4b-lotus', x: 450, w: 90 }));
      lotus(z, 'w4b-f', [250, 300], [700, 230]);
      z.pass();
    },
    (z) => w4Sunken(z, 'w4b-g', { name: 'Bản đồ chia đôi', split: true, safe: [[0, 1], [1, 0], [0, 1], [0, 1]] }),
    (z) => {
      z.name('Khóa nước hai tầng');
      z.hint('Gấu đứng phao, Hổ mở VAN 1 cho phao lên. Gấu bước sang phao bên; Hổ theo lên bờ cao mở VAN 2.');
      z.ground([0, 250], [510, 340]); z.wall(240, 400, 10, 90, null, 'stone'); z.wall(510, 140, 220, 260, null, 'bank');
      const v = (x, n, y) => z.ob({ type: 'dial', x, w: 50, ...(y ? { y } : {}), who: 'tiger', n: 2, start: 0, ok: 1, names: [`VAN ${n} · ĐÓNG`, `VAN ${n} · MỞ`] }), v1 = v(150, 1), v2 = v(585, 2, 140);
      const a = z.ob({ type: 'tank', x: 250, w: 130, low: 460, high: 286, start: 'low', fill: v1, rest: 'low', float: {}, speed: 70, safe: true });
      z.ob({ type: 'tank', x: 380, w: 130, low: 286, high: 146, start: 'low', fill: v2, fillNeed: a, fillMsg: 'Tầng dưới chưa đầy: mở VAN 1 trước!', rest: 'low', float: {}, speed: 70, safe: true });
      lotus(z, 'w4b-h', [680, 100], [315, 250]);
      z.cp();
    },
    (z) => {
      z.name('Đường ống song song');
      z.hint('Nước chỉ chảy một trong hai ống. Hổ đi ống trên, xoay VAN cho nước đổi ống; Gấu chạy ống dưới rồi dậm mở lối.');
      z.wall(220, 250, 500, 16, null, 'stone'); const s = z.slamPad(735, 64); z.wall(700, -300, 20, 550, '!' + s, 'sluice');
      const v = z.ob({ type: 'dial', x: 600, w: 50, y: 250, who: 'tiger', n: 2, start: 0, ok: 1, names: ['NƯỚC · ỐNG DƯỚI', 'NƯỚC · ỐNG TRÊN'] });
      z.ob({ type: 'wind', x: 235, y: 330, w: 465, h: 70, skin: 'current', fx: -420, bearK: 1, on: '!' + v }); z.ob({ type: 'wind', x: 250, y: 190, w: 280, h: 60, skin: 'current', fx: -420, on: v });
      reedGate(z, '!' + s, 805, 'sluice');
      lotus(z, 'w4b-i', [450, 372], [555, 225]);
      z.pass();
    },
    (z) => {
      z.name('Hồ điều áp');
      z.hint('Hai hồ chung một dòng nước: hồ này đầy thì hồ kia cạn. Hổ xoay VAN cho từng phao nổi khi Gấu đi tới.');
      z.ground([0, 170], [415, 110], [770, 80]); z.plat(35, 190, 100, 16, 'log'); const s = z.slamPad(784, 60);
      const v = z.ob({ type: 'dial', x: 60, w: 50, y: 190, who: 'tiger', n: 2, start: 0, ok: 1, names: ['NƯỚC · HỒ PHẢI', 'NƯỚC · HỒ TRÁI'] });
      z.ob({ type: 'tank', x: 170, w: 245, low: 600, high: 406, start: 'low', fill: v + '|' + s, rest: 'low', float: {}, speed: 130 });
      z.ob({ type: 'tank', x: 525, w: 245, low: 600, high: 406, start: 'high', fill: '!' + v + '|' + s, rest: 'low', float: {}, speed: 130 });
      lotus(z, 'w4b-j', [650, 372], [470, 235]);
      z.cp();
    },
    (z) => {
      z.name('Van trên ngọn cây');
      z.hint('Gấu BƠM NƯỚC đưa phao và Hổ lên cao. Hổ nhảy lên ngọn cây xoay van: vũng ngập phía trước sẽ cạn.');
      z.ground([0, 250], [370, 480]); for (const x of [240, 370]) z.wall(x, 400, 10, 90, null, 'stone');
      z.ob({ type: 'tank', x: 250, w: 120, low: 460, high: 246, start: 'low', fill: z.pad(150, 65, 'bear', 'BƠM NƯỚC'), rest: 'low', float: {}, speed: 90, safe: true });
      z.plat(400, 80, 110, 16, 'log'); const v = z.ob({ type: 'dial', x: 430, w: 50, y: 80, who: 'tiger', n: 2, start: 0, ok: 1, names: ['VAN · ĐÓNG', 'VAN · XẢ VŨNG'] });
      for (const x of [500, 775]) z.wall(x, 330, 20, 70, null, 'bank');
      z.ob({ type: 'tank', x: 520, w: 255, low: 400, high: 342, start: 'high', drain: v, rest: 'high', deep: .5, speed: 45 });
      lotus(z, 'w4b-k', [650, 372], [487, 52]);
      z.pass();
    },
    (z) => {
      z.name('Cửa xả liên động');
      z.hint('Hai cửa không bao giờ cùng mở. Hổ mở CỬA 1 cho Gấu vào rồi đóng lại; Gấu mở CỬA 2, ra ngoài dậm mở hết.');
      z.plat(130, 190, 90, 16, 'log'); const s = z.slamPad(690, 90);
      const a = z.ob({ type: 'dial', x: 150, w: 50, y: 190, who: 'tiger', n: 2, start: 0, ok: 1, names: ['CỬA 1 · ĐÓNG', 'CỬA 1 · MỞ'] }), b = z.ob({ type: 'dial', x: 440, w: 50, who: 'bear', n: 2, start: 0, ok: 1, names: ['CỬA 2 · ĐÓNG', 'CỬA 2 · MỞ'] });
      reedGate(z, `!${a}&!${s}`, 300, 'sluice'); reedGate(z, `${a}&!${s}|!${b}&!${s}`, 620, 'sluice');
      z.ob({ type: 'tank', x: 322, w: 298, low: 400, high: 384, start: 'low', fill: a, rest: 'low', speed: 14, safe: true });   // nước nông trong buồng: chỉ báo cửa 1 đang mở
      lotus(z, 'w4b-l', [555, 372], [175, 128]);
      z.cp();
    },
    (z) => {
      z.name('Thùng gỗ bịt cống');
      z.hint('Gấu đẩy thùng BỊT CỐNG rồi đứng lên phao. Hổ xoay VAN trên cành: nước dâng, phao nâng Gấu. Kẹt: GỌI THÙNG.');
      z.ground([0, 520], [650, 200]); z.box(255, 350, callCrate(z), 'crate'); z.plat(160, 180, 100, 16, 'log');
      const l = z.ob({ type: 'dial', x: 185, w: 50, y: 180, who: 'tiger', n: 2, start: 0, ok: 1, names: ['VAN · ĐÓNG', 'VAN · MỞ'] });
      z.ob({ type: 'tank', x: 520, w: 130, low: 406, high: 246, start: 'low', fill: z.pad(395, 80, 'box', 'BỊT CỐNG'), fillNeed: l, fillMsg: 'Chưa có nước: Hổ xoay VAN trên cành nhé!', rest: 'low', float: {}, speed: 60, safe: true });
      z.wall(650, 240, 150, 160, null, 'bank');   // cao hơn tầm Gấu nhảy từ nóc thùng
      lotus(z, 'w4b-m', [720, 195], [235, 150]);
      z.pass();
    },
    (z) => {
      z.name('Bơm nước bằng sức nặng');
      z.hint('Bệ bơm cần đúng ⚖5: Gấu 3 cộng thùng 2. Nước nâng bè gỗ lên; Hổ qua trước gạt CHỐT BƠM. Kẹt: GỌI THÙNG.');
      z.ground([0, 440], [765, 85]); z.box(200, 350, callCrate(z), 'crate');
      const p = z.scalePad(280, 135, 5), l = z.lever(795, 361, 'CHỐT BƠM');
      z.ob({ type: 'tank', x: 440, w: 325, low: 600, high: 406, start: 'low', fill: p + '|' + z.ob({ type: 'latch', on: p + '&' + l }), rest: 'low', float: {}, speed: 130 });
      lotus(z, 'w4b-n', [600, 372], [600, 235]);
      z.cp();
    },
    (z) => {
      z.name('Dòng chảy sau van');
      z.hint('Bè trôi theo dòng nước. Hổ xoay VAN đưa Gấu sang, xoay lại cho bè về; Gấu GIỮ DÒNG ở bờ kia để đón Hổ.');
      pool(z, 180, 780); z.plat(35, 190, 100, 16, 'log'); const p = z.pad(788, 50, 'bear', 'GIỮ DÒNG');
      const v = z.ob({ type: 'dial', x: 60, w: 50, y: 190, who: 'tiger', n: 2, start: 0, ok: 1, names: ['DÒNG CHẢY ◀', 'DÒNG CHẢY ▶'] }), on = v + '|' + p;
      z.ob({ type: 'mover', mode: 'hold', a: [180, 400], b: [670, 400], w: 110, speed: 130, on, release: 'return', warn: .4, max: 4, kind: 'raft' });
      for (const [fx, q] of [[60, on], [-60, `!${v}&!${p}`]]) z.ob({ type: 'wind', x: 180, y: 415, w: 600, h: 55, skin: 'current', fx, on: q });   // chỉ để thấy hướng dòng nước (dưới mặt bè, không ai đứng trong vùng này)
      lotus(z, 'w4b-o', [560, 330], [400, 368]);
      z.pass();
    },
    (z) => {
      z.name('Ba chốt của người gác rừng');
      z.hint('Chốt 1: Hổ chui dưới rễ gạt cần. Chốt 2: Gấu leo gò, dậm. Chốt 3: Gấu cõng Hổ đứng bệ ⚖4. Đủ ba đèn là mở.');
      const l = z.lever(300, 361, 'CHỐT 1'); z.wall(215, -300, 22, 640, '!' + l, 'reed');
      z.bridge(385, 330, 90, l, 14, 'log'); z.wall(485, 255, 135, 145, null, 'mound'); const s = z.slamPad(520, 75, 255);
      const t = z.ob({ type: 'latch', on: z.scalePad(655, 100, 4) });
      [l, s, t].forEach((q, i) => z.lamp(650 + 55 * i, 90, q)); reedGate(z, `!${l}|!${s}|!${t}`);
      lotus(z, 'w4b-p', [585, 210], [350, 372]);
      z.cp();
    },
    (z) => {
      z.name('Nhà máy giữa rừng');
      z.hint('Gấu dậm mở nguồn nước. Hổ xoay ngã ống trên bục, Gấu xoay ngã ống dưới đất: bánh xe quay thì bè máy chạy.');
      z.ground([0, 430], [790, 60]); z.lake(430, 360); z.plat(305, 215, 90, 16, 'log'); const s = z.slamPad(110, 80), N = ['NGÃ ỐNG /', 'NGÃ ỐNG \\'];
      const a = z.ob({ type: 'dial', x: 325, w: 50, y: 215, who: 'tiger', start: 0, ok: -1, names: N }), b = z.ob({ type: 'dial', x: 320, w: 50, who: 'bear', start: 0, ok: -1, names: N });
      const w = z.ob({ type: 'beam', id: 'w4b-mill', skin: 'flow', range: 350, on: s, src: [60, 110, 0], mirrors: [{ x: 260, y: 110, dial: a }, { x: 260, y: 335, dial: b }], recv: [{ x: 405, y: 335 }], done: 'Bánh xe quay rồi! Bè máy bắt đầu chạy' });
      z.ob({ type: 'mover', mode: 'auto', a: [430, 400], b: [680, 400], w: 110, speed: 95, dwell: 1.4, lock: '!' + w, max: 4, kind: 'raft' });
      lotus(z, 'w4b-q', [600, 330], [350, 185]);
      z.pass();
    },
    (z) => w4Camp(z, 'Bến nghỉ trong rừng', 'Bến nghỉ dưới tán cây ngập nước. Cả hai cùng tới bến nhé!'),
  ]);
  //  W4-03 "Chiếc bè trôi lạc" — 9 khu · 6 checkpoint · 2 cửa chuyển khu (sông và bè gỗ).
  //  A bè trôi tự do → CP1 · B dòng chảy → CP2 · C đường chìm (Hổ dò) → CP3 · D thùng mở hốc kho báu (tùy chọn) → cửa · E dòng xiết theo nhịp → CP4
  //  F giếng nâng → CP5 · G Raft Race (tùy chọn) → cửa · H cống nhiều tầng → CP6 · I bến nghỉ
  const W4_03 = zoneLevel({ id: 'W4-03', name: 'Chiếc bè trôi lạc', bg: 'river', ...W4_META, hint: 'Con sông lớn, bè gỗ tự trôi qua lại. Chờ bè cập bến rồi hãy bước lên.' }, [
    (z) => w4Raft(z, 'w4c-a', { name: 'Bè trôi lạc', drift: true }),
    (z) => w4Flow(z, 'w4c-b', { v0: 2 }),
    (z) => w4Sunken(z, 'w4c-c', { name: 'Đường chìm không bản đồ', probe: true, safe: [[0, 1], [1, 0], [1, 0], [0, 1]] }),
    (z) => w4Cargo(z, 'w4c-d', { name: 'Kho hàng bên sông', optional: true }),
    (z) => w4Tide(z, 'w4c-e'),
    (z) => w4Lift(z, 'w4c-f', { name: 'Giếng nước cổ' }),
    (z) => {
      z.name('Đua bè xuôi dòng');
      z.hint('Raft Race ở biển phía trước: không bắt buộc. Vùng nước xiết / nước đọng đổi chỗ mỗi lượt.');
      z.mini(raftVary({ id: 'w4c-race', x: 450, w: 90 }));
      lotus(z, 'w4c-g', [250, 300], [700, 230]);
      z.pass();
    },
    (z) => w4Sluice(z, 'w4c-h', { left: true }),
    (z) => {
      z.name('Cọc neo gãy');
      z.hint('Bè mắc ở bờ kia. Gấu dậm ĐÓNG CỌC ở bờ này, Hổ nhảy theo cọc sang THẢ DÂY; đủ hai việc thì KÉO BÈ được.');
      pool(z, 235, 740); const s = z.slamPad(95, 62), p = z.pad(172, 55, 'any', 'KÉO BÈ'), q = z.pad(748, 42, 'any', 'KÉO BÈ'), l = z.lever(795, 361, 'THẢ DÂY');
      for (const x of [335, 480, 625]) z.plat(x, 300, 45, 100, 'stone');
      z.ob({ type: 'mover', mode: 'call', start: 1, a: [235, 400], b: [630, 400], w: 110, speed: 110, toA: p, toB: q, ride: .8, max: 4, kind: 'raft', lock: `!${s}|!${l}` });
      lotus(z, 'w4c-i', [440, 330], [502, 268]);
      z.cp();
    },
    (z) => {
      z.name('Thùng cứu hộ');
      z.hint('Gấu đẩy thùng lên bè rồi lùi lại THẢ BÈ. Hổ đứng trên thùng qua sông, nhảy lên bờ cao thả cầu. Kẹt: GỌI THÙNG.');
      pool(z, 335, 650); z.box(245, 350, callCrate(z), 'crate');
      z.ob({ type: 'mover', mode: 'hold', a: [335, 400], b: [540, 400], w: 110, speed: 80, on: z.pad(160, 65, 'bear', 'THẢ BÈ'), release: 'return', warn: .4, max: 3, sinkT: 1.4, cargo: true, kind: 'raft' });
      const l = z.lever(745, 361, 'THẢ CẦU'); z.wall(650, 120, 50, 280, '!' + l, 'sluice'); z.bridge(335, 400, 315, l, 14, 'plank');
      lotus(z, 'w4c-j', [590, 372], [715, 372]);
      z.pass();
    },
    (z) => {
      z.name('Bãi bồi ven sông');
      z.hint('Nút CỌC GỖ nằm giữa bãi bùn: Gấu lội ra đứng giữ. Hổ nhảy từ bờ khô lên cọc rồi lên cành cao gạt cần.');
      z.mud(150, 330); z.bridge(330, 290, 90, z.pad(225, 70, 'bear', 'CỌC GỖ'), 14, 'log');
      z.mud(575, 170); reedGate(z, '!' + branch(z, 535, 85, 'CỔNG BÃI'));
      lotus(z, 'w4c-k', [650, 372], [570, 55]);
      z.cp();
    },
    (z) => {
      z.name('Đổi lái giữa dòng');
      z.hint('Hổ nhảy theo cọc gạt THẢ NEO cho hai bè cùng trôi. Khi hai bè chạm nhau giữa sông thì bước sang bè kia.');
      pool(z, 170, 790); z.plat(320, 300, 90, 100, 'stone'); z.plat(560, 300, 60, 100, 'stone'); const l = z.lever(350, 261, 'THẢ NEO');
      const raft = { type: 'mover', mode: 'auto', w: 120, speed: 75, dwell: 1.8, max: 4, kind: 'raft', lock: '!' + l };
      z.ob({ ...raft, a: [170, 400], b: [360, 400] }); z.ob({ ...raft, start: 1, a: [480, 400], b: [670, 400] });
      lotus(z, 'w4c-l', [420, 330], [590, 268]);
      z.pass();
    },
    (z) => {
      z.name('Cảng bỏ hoang');
      z.hint('Gấu đẩy thùng vào bàn cẩu và đứng cùng. Hổ giữ CẦN CẨU nâng lên cầu cảng để Gấu xếp vào KHO. Kẹt: GỌI THÙNG.');
      z.box(215, 350, callCrate(z), 'crate'); z.plat(150, 190, 110, 16, 'log'); const c = z.pad(170, 70, 'tiger', 'CẦN CẨU', 190);
      z.ob({ type: 'mover', mode: 'hold', a: [300, 400], b: [300, 260], w: 130, speed: 60, on: c, release: 'return', warn: .4, cargo: true, crane: true });
      z.wall(430, 260, 200, 140, null, 'bank'); z.plat(430, 260, 200, 16, 'bank'); z.wall(618, 236, 12, 24, null, 'stone');   // thùng chỉ nằm được trên bục, không nằm trên tường; gờ đá giữ thùng khỏi rơi qua KHO
      reedGate(z, '!' + z.pad(545, 80, 'box', 'KHO', 260));
      lotus(z, 'w4c-m', [480, 225], [240, 160]); z.item('w4c-m-chest', 'chest', 705, 380, 'both');
      z.cp();
    },
    (z) => {
      z.name('Nhịp cầu dây');
      z.hint('Hai bàn treo chung một sợi dây. Gấu đứng bàn trái thì bàn phải kéo Hổ lên cao; Hổ gạt HẠ CẦU.');
      pool(z, 500, 790); z.ob({ type: 'counter', a: { x: 120, w: 105, y: 330, d: 70 }, b: { x: 285, w: 60, y: 400, d: 250 }, min: 0, speed: 100, pulley: 60 });
      z.bridge(500, 400, 290, branch(z, 430, 70, 'HẠ CẦU'), 14, 'plank');
      lotus(z, 'w4c-n', [650, 372], [315, 125]);
      z.pass();
    },
    (z) => {
      z.name('Gọi bè qua ghềnh');
      z.hint('Hổ nhảy qua các mỏm đá, chờ lúc gió lặng mới nhảy. Sang bờ kia GỌI BÈ về đón Gấu.');
      pool(z, 170, 770); for (const x of [280, 430, 580]) z.plat(x, 310, 55, 90, 'stone');
      z.ob({ type: 'wind', x: 170, y: 150, w: 600, h: 105, fx: -190, cycle: [1.8, 2.6] });   // gió chỉ thổi trên cao: đứng trên mỏm đá hay trên bè đều an toàn
      z.ob({ type: 'mover', mode: 'call', start: 1, a: [170, 400], b: [660, 400], w: 110, speed: 120, toA: z.pad(780, 55, 'tiger', 'GỌI BÈ'), ride: .8, max: 4, kind: 'raft' });
      lotus(z, 'w4c-o', [400, 330], [457, 278]);
      z.cp();
    },
    (z) => {
      z.name('Kho gỗ cuối sông');
      z.hint('Gấu kê thùng dưới leo lên kho. Hổ mở thanh chắn bên kia, Gấu đẩy thùng trên rơi trúng bệ. Kẹt: GỌI THÙNG.');
      const rs = callCrate(z); z.box(250, 350, rs, 'crate'); z.wall(430, 280, 170, 120, null, 'bank'); z.plat(430, 280, 170, 16, 'bank'); z.box(500, 230, rs, 'crate');
      z.wall(586, 200, 14, 80, '!' + z.lever(745, 361, 'THANH CHẮN'), 'reed'); reedGate(z, '!' + z.pad(592, 90, 'box', 'ĐẶT THÙNG'));
      lotus(z, 'w4c-p', [465, 215], [705, 372]);
      z.pass();
    },
    (z) => {
      z.name('Âu tàu ngập nước');
      z.hint('Gấu bước xuống thuyền trong âu. Hổ trên bờ cao ĐÓNG CỬA ÂU trước rồi mới NẠP ÂU cho thuyền nổi lên.');
      z.ground([0, 300], [440, 410]); z.wall(440, 250, 300, 150, null, 'bank');
      const d = z.ob({ type: 'dial', x: 540, w: 50, y: 250, who: 'tiger', n: 2, start: 0, ok: 1, names: ['CỬA ÂU · MỞ', 'CỬA ÂU · ĐÓNG'] });
      z.wall(284, 60, 16, 340, d, 'sluice');
      z.ob({ type: 'tank', x: 300, w: 140, low: 406, high: 256, start: 'low', fill: z.pad(650, 65, 'tiger', 'NẠP ÂU', 250), fillNeed: d, fillMsg: 'ĐÓNG CỬA ÂU trước, không thì nước tràn ra ngoài!', rest: 'low', float: {}, speed: 65, safe: true });
      lotus(z, 'w4c-q', [500, 215], [620, 220]);
      z.cp();
    },
    (z) => {
      z.name('Đưa bạn về bờ');
      z.hint('Cành thấp chắn giữa sông: trên bè hai bạn đứng cạnh nhau. Lên bờ, Gấu cõng Hổ qua bùn tới bệ ⚖4.');
      pool(z, 170, 600); z.ob({ type: 'mover', mode: 'auto', a: [170, 400], b: [470, 400], w: 130, speed: 80, dwell: 2.2, max: 4, kind: 'raft' });
      z.wall(385, -300, 26, 585, null, 'log'); z.mud(660, 80); reedGate(z, '!' + z.ob({ type: 'latch', on: z.scalePad(735, 65, 4) }));
      lotus(z, 'w4c-r', [330, 330], [500, 368]);
      z.pass();
    },
    (z) => w4Camp(z, 'Bến nghỉ ven sông', 'Bến gỗ ven sông, bè đã buộc chắc. Cả hai cùng tới bến nhé!'),
  ]);
  //  W4-04 "Khi cơn mưa kéo đến" — 9 khu · 6 checkpoint · 2 cửa chuyển khu (đầm lầy trong mưa).
  //  A bùn → CP1 · B nước dâng theo nhịp → CP2 · C thùng hàng → cửa · D van → CP3 · E dòng chảy → CP4 · F giếng nâng → CP5
  //  G Flood Survival (tùy chọn) → cửa · H cống nhiều tầng → CP6 · I bến nghỉ
  const W4_04 = zoneLevel({ id: 'W4-04', name: 'Khi cơn mưa kéo đến', bg: 'rain', ...W4_META, hint: 'Mưa lớn trên đầm: nước dâng theo đợt, có cảnh báo trước. Tìm gò cao hoặc giữ VAN XẢ cho nhau.' }, [
    (z) => w4Mud(z, 'w4d-a', { name: 'Bùn sau mưa', lx: 640, b: [300, 372], t: [480, 80] }),
    (z) => w4Rising(z, 'w4d-b'),
    (z) => w4Cargo(z, 'w4d-c', { name: 'Thùng hàng trong mưa', pass: true }),
    (z) => w4Valve(z, 'w4d-d', { name: 'Van chống lũ', v0: 3 }),
    (z) => w4Flow(z, 'w4d-e', { name: 'Kênh thoát nước', v0: 3 }),
    (z) => w4Lift(z, 'w4d-f', { name: 'Giếng nước mưa' }),
    (z) => {
      z.name('Cơn lũ');
      z.hint('Flood Survival ở biển phía trước: không bắt buộc. Làn có ⚠ sắp ngập: nhảy sang làn khô.');
      z.mini(floodVary({ id: 'w4d-flood', x: 450, w: 90 }));
      lotus(z, 'w4d-g', [250, 300], [700, 230]);
      z.pass();
    },
    (z) => w4Sluice(z, 'w4d-h', { name: 'Cống chống lũ' }),
    (z) => {
      z.name('Vũng nước đầu mùa');
      z.hint('Vũng nông: Gấu lội được, Hổ thì không. Gấu dậm NÚT THOÁT giữa vũng cho nước rút, Hổ qua trèo cành gạt cần.');
      const s = z.slamPad(420, 80); z.ob({ type: 'tank', x: 150, w: 620, low: 400, high: 372, start: 'high', drain: s, rest: 'high', speed: 30 });
      for (const x of [142, 770]) z.wall(x, 368, 8, 32, null, 'bank');
      reedGate(z, '!' + s + '|!' + branch(z, 610, 180, 'CỔNG VŨNG'));
      lotus(z, 'w4d-i', [300, 330], [645, 150]);
      z.cp();
    },
    (z) => {
      z.name('Mái nhà tránh bão');
      z.hint('Hổ nấp sau lưng Gấu (hoặc ngồi trên đầu) để tới mái nhà. Hổ lên mái CHẮN GIÓ, Gấu qua dậm khóa cửa gió.');
      const p = z.pad(425, 80, 'tiger', 'CHẮN GIÓ', 200), s = z.slamPad(752, 50);
      z.plat(405, 200, 120, 16, 'log');
      z.ob({ type: 'wind', x: 130, y: 0, w: 260, h: 400, fx: -420, bearK: .2, reach: 220, skin: 'flag', on: '!' + s });
      z.ob({ type: 'wind', x: 535, y: 0, w: 205, h: 400, fx: -520, bearK: 1, reach: 220, skin: 'flag', on: `!${p}&!${s}` });
      reedGate(z, '!' + s);
      lotus(z, 'w4d-j', [640, 330], [505, 170]);
      z.pass();
    },
    (z) => {
      z.name('Mưa tạt ngang dòng');
      z.hint('Hồ rộng quá sức nhảy. Gấu GIƯƠNG BUỒM lá đón gió mưa, Hổ nhảy kép xuôi gió bay sang rồi gạt THẢ CẦU.');
      pool(z, 170, 790); const p = z.pad(95, 55, 'bear', 'GIƯƠNG BUỒM'), l = z.lever(800, 361, 'THẢ CẦU');
      z.ob({ type: 'wind', x: 170, y: 40, w: 625, h: 345, fx: 230, bearK: 0, skin: 'flag', on: `${p}&!${l}` });
      z.bridge(170, 400, 620, l, 14, 'plank');
      lotus(z, 'w4d-k', [500, 372], [360, 235]);
      z.cp();
    },
    (z) => {
      z.name('Hai bờ cùng xả');
      z.hint('Hai vũng thay nhau dâng, gò giữa là chỗ trú. Một bạn ở lại, một bạn sang bờ kia: cùng đứng XẢ một lúc.');
      z.wall(415, 325, 70, 75, null, 'mound');
      const t = z.ob({ type: 'latch', on: z.pad(95, 45, 'any', 'XẢ TRÁI') + '&' + z.pad(740, 50, 'any', 'XẢ PHẢI') });
      const w = { type: 'tank', w: 260, low: 400, high: 330, start: 'low', cycle: [2.4, 2.6], warn: 1.3, speed: 60, deep: .6, drain: t };
      z.ob({ ...w, x: 155 }); z.ob({ ...w, x: 465 + 20, w: 240, delay: 5.4 });
      reedGate(z, '!' + t, 805, 'sluice');
      lotus(z, 'w4d-l', [280, 372], [450, 200]);
      z.pass();
    },
    (z) => {
      z.name('Trôi qua rừng mưa');
      z.hint('Gấu cõng Hổ lội dòng. Tới cành thấp, Hổ nhảy lên cành còn Gấu chui dưới, rồi Hổ sang gạt CỔNG RỪNG.');
      z.ob({ type: 'tank', x: 150, w: 630, low: 400, high: 368, start: 'high', rest: 'high' });
      z.wall(500, 150, 90, 125, null, 'log');   // nóc 150: từ đất không với tới, chỉ từ đầu Gấu
      z.ob({ type: 'wind', x: 150, y: 366, w: 630, h: 34, skin: 'current', fx: -150, bearK: 0 });
      reedGate(z, '!' + branch(z, 670, 92, 'CỔNG RỪNG'));
      lotus(z, 'w4d-m', [300, 340], [545, 120]);
      z.cp();
    },
    (z) => {
      z.name('Hầm thoát hiểm');
      z.hint('Nước dồn về một ngăn hầm. Gấu xoay VAN đổi ngăn, Hổ chui qua ngăn cạn, nghỉ ở bệ khô, gạt CỬA HẦM.');
      const l = z.lever(690, 361, 'CỬA HẦM'), v = z.ob({ type: 'dial', x: 110, w: 50, who: 'bear', n: 2, start: 0, ok: 1, names: ['NƯỚC · NGĂN 1', 'NƯỚC · NGĂN 2'] });
      z.wall(200, -300, 24, 640, '!' + l, 'sluice'); z.wall(224, -300, 416, 540, null, 'stone'); z.wall(440, 240, 200, 95, '!' + l, 'stone');
      const w = { type: 'tank', low: 400, high: 362, rest: 'low', speed: 90 };
      z.ob({ ...w, x: 224, w: 176, start: 'high', fill: `!${v}&!${l}` }); z.ob({ ...w, x: 450, w: 190, start: 'low', fill: `${v}&!${l}` });
      lotus(z, 'w4d-n', [540, 372], [425, 372]);
      z.pass();
    },
    (z) => {
      z.name('Trạm bơm khẩn cấp');
      z.hint('Bùn dày, nước dâng nhanh hơn Gấu lội. Hổ lên tháp giữ BƠM KHẨN cho Gấu qua; Gấu dậm XẢ HẲN rồi tới lượt Hổ.');
      z.plat(120, 170, 110, 16, 'log'); const p = z.pad(135, 80, 'tiger', 'BƠM KHẨN', 170), s = z.slamPad(735, 62);
      z.mud(230, 450); z.ob({ type: 'tank', x: 230, w: 450, low: 400, high: 332, start: 'low', cycle: [.3, 3], warn: .9, speed: 90, deep: .6, drain: p + '|' + s });
      reedGate(z, '!' + s, 805, 'sluice');
      lotus(z, 'w4d-o', [460, 372], [212, 140]);
      z.cp();
    },
    (z) => {
      z.name('Cứu hàng trong lũ');
      z.hint('Nước dâng thì trú trên nóc thùng. Đẩy thùng tới BỊT LỖ RÒ, rồi Hổ kê thùng lên cành. Kẹt: GỌI THÙNG.');
      z.box(215, 350, callCrate(z), 'crate'); const p = z.pad(655, 80, 'box', 'BỊT LỖ RÒ'); z.wall(740, 370, 30, 30, null, 'bank');
      z.ob({ type: 'tank', x: 300, w: 320, low: 400, high: 335, start: 'low', cycle: [2.6, 2.4], warn: 1.4, speed: 60, deep: .6, drain: p });
      reedGate(z, `!${p}|!` + branch(z, 690, 130, 'CỔNG KHO'));
      lotus(z, 'w4d-p', [460, 372], [725, 100]); z.item('w4d-p-chest', 'chest', 560, 380, 'both');
      z.pass();
    },
    (z) => {
      z.name('Cửa đê cuối cùng');
      z.hint('Hổ NGĂN LŨ cho Gấu qua. Gấu leo gò dậm ĐÓNG ĐÊ. Sau cùng Hổ lên tháp, Gấu xuống bệ: hai bạn cùng giữ cửa đê.');
      z.plat(150, 180, 110, 16, 'log'); const p = z.pad(165, 80, 'tiger', 'NGĂN LŨ', 180); z.wall(570, 325, 110, 75, null, 'mound'); const s = z.slamPad(590, 70, 325);
      z.ob({ type: 'wind', x: 270, y: 300, w: 295, h: 100, skin: 'current', fx: -520, bearK: 1, on: `!${p}&!${s}` });
      z.plat(620, 105, 100, 16, 'log'); const a = z.pad(630, 80, 'tiger', 'GIỮ ĐÊ', 105), b = z.pad(715, 70, 'bear', 'GIỮ ĐÊ'), t = z.ob({ type: 'latch', on: `${s}&${a}&${b}` });
      [s, `${a}&${s}|${t}`, `${b}&${s}|${t}`].forEach((q, i) => z.lamp(745 + 28 * i, 170, q)); reedGate(z, '!' + t, 815, 'sluice');
      lotus(z, 'w4d-q', [420, 372], [240, 150]);
      z.cp();
    },
    (z) => {
      z.name('Sau cơn mưa');
      z.hint('Mưa ngớt rồi, không còn câu đố. Hoa sen và rương không bắt buộc, cứ thong thả đi tiếp nhé!');
      z.plat(180, 330, 110, 14, 'log'); z.plat(330, 265, 110, 14, 'log'); z.wall(480, 340, 170, 60, null, 'mound');
      lotus(z, 'w4d-r', [235, 300], [385, 235]); z.item('w4d-r-chest', 'chest', 565, 320, 'both');
      z.pass();
    },
    (z) => w4Camp(z, 'Bến nghỉ dưới mái lá', 'Mưa đã ngớt, mái lá che bến nghỉ. Cả hai cùng tới bến nhé!'),
  ]);
  //  W4-05 "Con đập cổ của đầm lầy" — 10 khu · 7 checkpoint · 3 cửa chuyển khu. Tổng hợp World 4, kết thúc ở lửa trại đặc biệt.
  //  A bùn → CP1 · B đường chìm (bản đồ chia đôi) → CP2 · C van → CP3 · D dòng chảy → CP4 · E thùng mở hốc kho báu (tùy chọn) → cửa
  //  F bè chở thùng → CP5 · G dòng xiết (Hổ CHẶN DÒNG) + CỬA ĐẬP → CP6 · H Raft Race hoặc Lotus Rush (chọn một) → cửa · I cống của đập → CP7 · J lửa trại
  const W4_05 = zoneLevel({ id: 'W4-05', name: 'Con đập cổ của đầm lầy', bg: 'dam', ...W4_META, hint: 'Chặng cuối World 4: con đập cổ giữ nước cả đầm. Dùng mọi điều đã học về nước và bè.' }, [
    (z) => w4Mud(z, 'w4e-a', { name: 'Chân đập lầy', lx: 420, b: [600, 372], t: [380, 80] }),
    (z) => w4Sunken(z, 'w4e-b', { name: 'Lối chìm dưới đập', split: true, safe: [[1, 0], [1, 0], [0, 1], [1, 0]] }),
    (z) => w4Valve(z, 'w4e-c', { name: 'Van chân đập', v0: 4 }),
    (z) => w4Flow(z, 'w4e-d', { name: 'Ống dẫn của đập', v0: 0 }),
    (z) => w4Cargo(z, 'w4e-e', { name: 'Kho báu của đập', optional: true, treasure: 500 }),
    (z) => w4RaftCargo(z, 'w4e-f', { name: 'Bè chở đá' }),
    (z) => w4Tide(z, 'w4e-g', { name: 'Cửa xả của đập', hold: true, lever: 'CỬA ĐẬP CHÍNH' }),
    (z) => {
      z.name('Hồ trên đập');
      z.hint('Hai biển phía trước: Raft Race hoặc Lotus Rush. Chọn một ván (không bắt buộc); khu này chỉ thưởng một lần.');
      z.mini([
        raftVary({ id: 'w4e-mini', vkey: 'w4e-race', x: 260, w: 90 }),
        lotusVary({ id: 'w4e-mini', vkey: 'w4e-lotus', x: 560, w: 90 }),
      ]);
      lotus(z, 'w4e-h', [150, 300], [760, 240]);
      z.pass();
    },
    (z) => w4Sluice(z, 'w4e-i', { name: 'Cống của con đập' }),
    (z) => {
      z.name('Bến tiếp tế');
      z.hint('Hổ nhảy qua mỏm đá sang GỌI BÈ HÀNG. Gấu lên bè sau thùng, qua bờ kia đẩy thùng vào DỠ HÀNG. Kẹt: GỌI THÙNG.');
      pool(z, 190, 700); z.plat(430, 300, 60, 100, 'stone'); z.plat(95, 345, 45, 12, 'stone'); const rs = z.pad(97, 40, 'any', 'GỌI THÙNG', 345);
      z.plat(735, 285, 60, 14, 'log'); z.box(635, 350, rs, 'crate');
      z.ob({ type: 'mover', mode: 'call', start: 1, a: [190, 400], b: [560, 400], w: 140, speed: 120, toA: z.pad(740, 50, 'tiger', 'GỌI BÈ HÀNG', 285), toB: rs, ride: .8, max: 6, cargo: true, kind: 'raft' });   // GỌI THÙNG gọi luôn bè về bờ kia: thùng luôn có chỗ nằm
      z.wall(784, 370, 14, 30, null, 'stone'); reedGate(z, '!' + z.pad(706, 78, 'box', 'DỠ HÀNG'), 812);
      lotus(z, 'w4e-j', [400, 330], [460, 268]);
      z.cp();
    },
    (z) => {
      z.name('Hai van chân đập');
      z.hint('Bảng của Gấu chỉ mức van của Hổ, bảng của Hổ chỉ mức van của Gấu. Đọc cho nhau nghe rồi cùng xoay cho đúng.');
      const K = { vkey: 'w4e-twin' }, P = [[1, 2], [2, 1], [1, 1], [2, 2]], ans = (p) => p.join('-'), M = ['MỨC 1', 'MỨC 2', 'MỨC 3'], vy = (f) => ({ ...f(P[0]), ...K, ans: ans(P[0]), vary: P.slice(1).map((p) => ({ ...f(p), ans: ans(p) })) });
      z.plat(150, 185, 90, 16, 'log'); z.plat(560, 185, 110, 16, 'log');
      z.sign({ x: 170, w: 50, y: 185, who: 'tiger', title: 'BẢNG CỦA HỔ', bx: 130, by: 70, ...vy((p) => ({ lines: ['VAN GẤU · ' + M[p[0]]] })) }); z.sign({ x: 300, w: 60, y: 400, who: 'bear', title: 'BẢNG CỦA GẤU', bx: 270, by: 240, ...vy((p) => ({ lines: ['VAN HỔ · ' + M[p[1]]] })) });
      const a = z.ob({ type: 'dial', x: 430, w: 50, who: 'bear', n: 3, start: 0, names: M.map((t) => 'VAN GẤU · ' + t), ...vy((p) => ({ ok: p[0] })) }), b = z.ob({ type: 'dial', x: 590, w: 50, y: 185, who: 'tiger', n: 3, start: 0, names: M.map((t) => 'VAN HỔ · ' + t), ...vy((p) => ({ ok: p[1] })) });
      reedGate(z, '!' + z.ob({ type: 'latch', on: a + '&' + b }), 805, 'sluice');
      lotus(z, 'w4e-k', [530, 372], [655, 155]);
      z.pass();
    },
    (z) => {
      z.name('Buồng áp suất');
      z.hint('Hai buồng cần đúng ⚖3. Thùng 2 cộng Hổ 1 giữ buồng trái; Gấu qua cửa giữa sang buồng phải. Kẹt: GỌI THÙNG.');
      z.box(210, 350, callCrate(z), 'crate'); const a = z.scalePad(300, 130, 3), b = z.scalePad(610, 120, 3); z.wall(432, 370, 14, 30, null, 'stone'); const t = z.ob({ type: 'latch', on: a + '&' + b });
      z.wall(500, -300, 20, 700, `!${a}&!${t}`, 'sluice'); z.lamp(560, 200, a); z.lamp(760, 200, b); reedGate(z, '!' + t, 805, 'sluice');
      lotus(z, 'w4e-l', [560, 372], [455, 300]);
      z.cp();
    },
    (z) => {
      z.name('Ống dẫn bí mật');
      z.hint('Hổ chui trong ống, Gấu đi trên nóc. Mỗi nút trên nóc mở một cửa trong ống, không theo thứ tự: nhìn chấm màu.');
      z.plat(120, 325, 75, 14, 'log'); z.wall(210, 250, 480, 90, null, 'stone');
      const [p1, p2, p3] = [[430, 1], [250, 2], [590, 3]].map(([x, n]) => z.pad(x, 70, 'bear', 'CỬA ' + n, 250)), l = z.lever(640, 361, 'MỞ ĐẬP');
      z.wall(330, 340, 14, 60, '!' + p1, 'sluice'); z.wall(460, 340, 14, 60, '!' + p2, 'sluice'); z.wall(590, 340, 14, 60, '!' + p3, 'sluice'); z.wall(676, 340, 14, 60, '!' + l, 'sluice'); reedGate(z, '!' + l, 805, 'sluice');
      lotus(z, 'w4e-m', [540, 215], [400, 376]); z.item('w4e-m-chest', 'chest', 745, 380, 'both');
      z.pass();
    },
    (z) => {
      z.name('Vượt hồ chứa');
      z.hint('Bè nhỏ chỉ chở được một bạn. Từ đảo giữa hồ, Hổ BƠM cho phao nổi để Gấu qua; sang bờ kia Gấu BƠM lại cho Hổ.');
      z.ground([0, 170], [440, 110], [800, 50]); z.lake(170, 270);
      z.ob({ type: 'mover', mode: 'auto', a: [170, 400], b: [330, 400], w: 110, speed: 90, dwell: 1.6, max: 3, kind: 'raft' });
      const f = z.pad(455, 60, 'tiger', 'BƠM') + '|' + z.pad(803, 40, 'bear', 'BƠM');
      z.ob({ type: 'tank', x: 550, w: 250, low: 600, high: 406, start: 'low', fill: f, rest: 'low', float: {}, speed: 130 });
      lotus(z, 'w4e-n', [670, 372], [670, 240]);
      z.cp();
    },
    (z) => {
      z.name('Vọng gác trên đập');
      z.hint('Mật hiệu chỉ thấy từ vọng gác. Hổ nhảy từ đầu Gấu lên vọng gác ĐỌC MÃ, Gấu bước lên ba bậc đá đúng thứ tự.');
      z.plat(110, 125, 130, 16, 'log'); for (const x of [330, 490, 650]) z.plat(x, 325, 70, 14, 'stone');
      const q = z.puzzle({ id: 'w4e-watch', type: 'code', clue: { x: 125, w: 100, y: 125, by: 160, who: 'tiger' }, input: 'bear', seq: ['moon', 'sq', 'cir'], done: 'Đúng mật hiệu! Vọng gác mở cổng đập',
        pads: [{ x: 335, w: 60, y: 325, sym: 'cir' }, { x: 495, w: 60, y: 325, sym: 'moon' }, { x: 655, w: 60, y: 325, sym: 'sq' }] });
      reedGate(z, '!' + q, 805, 'sluice');
      lotus(z, 'w4e-o', [470, 372], [215, 95]);
      z.pass();
    },
    (z) => {
      z.name('Trạm giữa dòng');
      z.hint('Bè không dừng ở trạm. Đang trôi thì nhảy lên: Gấu dậm sàn dưới, Hổ gạt cần sàn trên, rồi đón bè đi tiếp.');
      pool(z, 170, 775); z.ob({ type: 'mover', mode: 'auto', a: [170, 400], b: [635, 400], w: 140, speed: 110, dwell: 1.6, max: 4, kind: 'raft' });
      z.plat(400, 325, 170, 14, 'stone'); z.plat(430, 160, 110, 16, 'log'); const s = z.slamPad(445, 80, 325), l = z.lever(455, 121, 'CỬA TRẠM');
      z.lamp(620, 150, s); z.lamp(660, 150, l); reedGate(z, `!${s}|!${l}`, 805, 'sluice');
      lotus(z, 'w4e-p', [300, 330], [515, 130]);
      z.cp();
    },
    (z) => {
      z.name('Khóa liên hoàn');
      z.hint('Bốn lớp cửa, mỗi việc mở lớp kế tiếp: Gấu dậm, Hổ gạt, Gấu dậm, rồi Hổ gạt cần cao từ đầu Gấu. Nhìn dãy đèn.');
      const s1 = z.slamPad(110, 80); z.plat(270, 190, 100, 16, 'log'); const l1 = z.lever(300, 151, 'KHÓA 2'), s2 = z.slamPad(450, 75), l2 = branch(z, 675, 105, 'KHÓA 4');
      z.wall(220, -300, 20, 700, '!' + s1, 'sluice'); z.wall(395, -300, 20, 700, '!' + l1, 'sluice'); z.wall(560, -300, 20, 700, '!' + s2, 'sluice'); reedGate(z, '!' + l2, 805, 'sluice');
      [s1, l1, s2, l2].forEach((q, i) => z.lamp(590 + 45 * i, 215, q));
      lotus(z, 'w4e-q', [500, 330], [345, 160]);
      z.pass();
    },
    (z) => {
      z.name('Chia dòng nước lũ');
      z.hint('Ba luồng nước xiết. Hổ nhảy qua từng mỏm đá, giữ luồng nào thì Gấu qua luồng đó. Gấu dậm ở cuối để chặn hẳn.');
      const s = z.slamPad(722, 72);
      for (const [x, n] of [[120, 1], [340, 2], [560, 3]]) { z.plat(x + 35, 290, 70, 14, 'rock'); const p = z.pad(x + 43, 54, 'tiger', 'LUỒNG ' + n, 290); z.ob({ type: 'wind', x, y: 310, w: 140, h: 90, skin: 'current', fx: -480, bearK: 1, on: `!${p}&!${s}` }); }
      reedGate(z, '!' + s, 812, 'sluice');
      lotus(z, 'w4e-r', [300, 372], [500, 200]);
      z.cp();
    },
    (z) => {
      z.name('Trái tim con đập');
      z.hint('Xoay hai ngã ống cho nước tới bánh xe. Gấu BƠM nâng Hổ lên gạt TIM ĐẬP. Rồi cả hai cùng giữ hai CHỐT.');
      z.ground([0, 540], [660, 190]); z.plat(190, 185, 90, 16, 'log'); const N = ['NGÃ ỐNG /', 'NGÃ ỐNG \\'];
      const a = z.ob({ type: 'dial', x: 210, w: 50, y: 185, who: 'tiger', start: 0, ok: -1, names: N }), b = z.ob({ type: 'dial', x: 300, w: 50, who: 'bear', start: 0, ok: -1, names: N });
      const w = z.ob({ type: 'beam', id: 'w4e-heart', skin: 'flow', range: 275, src: [60, 100, 0], mirrors: [{ x: 330, y: 100, dial: a }, { x: 330, y: 265, dial: b }], recv: [{ x: 430, y: 265 }], done: 'Bánh xe quay rồi! Con đập bắt đầu thức giấc' });
      z.wall(530, 400, 10, 90, null, 'stone'); z.wall(660, 400, 10, 90, null, 'stone');
      z.ob({ type: 'tank', x: 540, w: 120, low: 460, high: 236, start: 'low', fill: z.pad(440, 65, 'bear', 'BƠM'), fillNeed: w, fillMsg: 'Bánh xe chưa quay: xoay hai ngã ống trước!', rest: 'low', float: {}, speed: 80, safe: true });
      z.plat(545, 60, 140, 16, 'log'); const l = z.lever(555, 21, 'TIM ĐẬP'), pt = z.pad(622, 55, 'tiger', 'CHỐT 🐯', 60), pb = z.pad(730, 60, 'bear', 'CHỐT 🐻');
      const t = z.ob({ type: 'latch', on: `${l}&${pt}&${pb}`, skin: 'heart', x: 738, y: 190, steps: [w, l, `${pt}&${l}`, `${pb}&${l}`], done: 'Con đập đã thức giấc! Hoa đăng sáng khắp mặt hồ' });
      reedGate(z, '!' + t, 812, 'sluice');
      lotus(z, 'w4e-s', [470, 330], [605, 32]);
      z.pass();
    },
    (z) => {
      z.name('Đêm hội hoa đăng');
      z.hint('Không còn câu đố nào nữa. Ngắm hoa đăng rồi về bên lửa trại nhé; hoa sen và rương không bắt buộc.');
      pool(z, 230, 640); z.plat(230, 400, 410, 14, 'plank'); z.plat(300, 285, 90, 14, 'log'); z.plat(470, 285, 90, 14, 'log');
      lotus(z, 'w4e-t', [345, 340], [515, 255]); z.item('w4e-t-chest', 'chest', 720, 380, 'both');
      z.cp();
    },
    (z) => w4Camp(z, 'Lửa trại trên đập', 'Lửa trại trên con đập cổ: đèn dầu, đom đóm và trà nóng. Cả hai cùng tới nhé!'),
  ]);
  const world4 = [W4_01, W4_02, W4_03, W4_04, W4_05];
  world4.forEach((l) => { if (l.puzzles) l.puzzles = l.puzzles.map((q) => varyCode(q)); l.group = 'w4'; l.world = 4; l.skills = l.skills || ['slam', 'dj', 'dash']; });
  // ---- 8 World của Adventure (roadmap 8 × 5 màn). `group`: nhóm màn trong `levels` (W1 giữ group 'adventure' để không đổi tiến trình cũ).
  // World chưa có màn nào trong `levels` là "Sắp ra mắt": hiện trên bản đồ nhưng không chơi được, không tự mở khóa.
  // theme: bảng màu cảnh (bầu trời, đồi xa, đồi gần, đất, mép cỏ/rêu, ngọn cỏ, mặt trời/đèn, vực). W1 = đúng màu cảnh từ trước tới nay.
  const WORLDS = [
    { n: 1, group: 'adventure', name: 'Khu rừng tinh nghịch', item: 'Quả rừng', puzzle: 'Công tắc · Xếp hộp', mini: 'Coin Rush',
      theme: { sky: '#e7efdf', far: '#d0dfc7', near: '#bcd1b1', ground: '#a78b6f', grass: '#779a69', blade: '#88a976', sun: '#f7df9f', pit: '#5c6d65' } },
    { n: 2, group: 'w2', name: 'Hang động bí ẩn', item: 'Pha lê', puzzle: 'Mật mã · Cân trọng lượng · Ghi nhớ', mini: 'Coin Rush · Đấu trí ghi nhớ · Trụ vững',
      theme: { sky: '#d5dce2', far: '#aab6c0', near: '#93a1ad', ground: '#8d8679', grass: '#7f919a', blade: '#97a8af', sun: '#f3d98f', pit: '#4d5763', plat: '#8f887b', cave: true } },
    { n: 3, group: 'w3', name: 'Thung lũng băng giá', item: 'Bông tuyết', puzzle: 'Ánh sáng · Tinh thể · Băng an toàn', mini: 'Ice Race · Ice Floor · Avalanche · Snowflake',
      theme: { sky: '#e3eef4', far: '#bfd3df', near: '#a3bfcf', ground: '#9db5c3', grass: '#e6f1f6', blade: '#cfe2ec', sun: '#f5e3a8', pit: '#5f7482', snow: 1 } },
    { n: 4, group: 'w4', name: 'Đầm lầy ngập nước', item: 'Hạt sen', puzzle: 'Van nước · Dòng chảy · Đường chìm · Cống', mini: 'Raft Race · Lotus Rush · Flood Survival',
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
  const levels = tutorial.concat(adventure, world2, world3, world4, lab, tlab, vlab, mlab);
  // Gợi ý hai nấc: câu nhẹ hiện trước (chỉ hướng để ý, không nói cách làm), bấm 💡 lần nữa mới tới `hint` / `hints`. Cùng thứ tự với `hints`; null = khu nghỉ / mini game, không có gì để giấu.
  const N_MUD = 'Bùn giữ chân Hổ. Ai lội bùn khỏe hơn?', N_VALVE = 'Có bảng ghi sẵn van nào mở. Ai đọc, ai xoay?', N_FLOW = 'Nước phải chảy tới bánh xe. Ống nào đang lệch?',
    N_PUMP = 'Bờ quá cao, nhưng phao nổi theo mực nước.', N_LOCK = 'Nước đi qua lần lượt hai buồng. Xem SƠ ĐỒ CỐNG trước nhé.', N_CRATE = 'Thùng thì nặng, cần gạt thì cao. Chia việc thế nào?',
    N_MAP2 = 'Bản đồ bị chia đôi. Mỗi người chỉ thấy một nửa.', N_LOAD = 'Bè không chở nổi tất cả. Ai nên đi đường khác?', N_CACHE = 'Gần đây có kho báu tùy chọn. Thùng gỗ dùng làm gì nhỉ?';
  const NUDGES = {
    'T01': ['Bục cao quá sức Hổ. Bạn Gấu giúp được gì không?'],
    'T02': ['Ai trong hai bạn không sợ nước?'],
    'T03': ['Nút vàng cần vật nặng. Ai đủ sức đẩy?'],
    'T04': ['Khe hẹp quá. Ai nhỏ hơn nhỉ?'],
    'T05': ['Cần gạt ở trên cao. Nhớ lại màn đầu tiên xem.'],
    'T06': ['Công tắc này cần một cú thật nặng từ trên cao.'],
    'T07': ['Nhảy một lần chưa tới. Hổ còn làm được gì khi đang bay?'],
    'T08': ['Nhảy thường không qua nổi. Hổ có một chiêu rất nhanh.'],
    'W1-02': ['Khe này chỉ vừa một người.', 'Bệ chỉ chạy khi có người giúp từ bên kia.', 'Trần thấp nên đừng nhảy. Tìm cách hạ chông.', 'Hai nút cuối cần đủ sức nặng. Xung quanh có gì đẩy được?'],
    'W1-03': ['Sàn này không chịu được lâu. Đừng dừng lại.', 'Bập bênh có thể phóng một người lên cao.', 'Nước dâng cũng mở ra lối đi. Nhớ ai không lội được.', 'Bệ có nhịp riêng. Quan sát một vòng trước đã.'],
    'W1-04': ['Chỉ một bạn sang được bờ kia trước.', 'Thang cần người giữ. Lên trước thì nhớ người ở dưới.', 'Mỗi cầu gắn với một nút. Hai bạn thay phiên nhau.', 'Gờ cao cần một bậc kê. Cửa cuối cần cả hai người.'],
    'W1-05': ['Nước nông vẫn là nước. Ai chở ai?', 'Người đi cần tin người giữ.', 'Công tắc cuối đường cần một cú nặng từ trên cao.', 'Hổ phải qua trước. Dùng hết các chiêu đã học.', 'Một người đọc, một người nhập. Rồi mỗi người một nút.'],
    'W2-01': ['Gờ đá cao quá. Có gì kê làm bậc được không?', 'Mã ở phòng này, ổ nhập ở phòng kia. Chia nhau ra.', 'Bệ nâng không tự chạy. Ai ở lại giúp?', 'Để ý bóng đen dưới đất. Bên kia có cách làm đá ngừng.', 'Hai bên cân phải bằng số cần. Mỗi người nặng bao nhiêu?', 'Đá XEM sẽ cho bạn thấy một thứ cần nhớ.', 'Có hai tầng đường đi. Sàn nứt dưới chân Gấu trông yếu lắm.',
      'Có hai dấu hiệu trên và dưới. Ai với tới đèn?', 'Hộp kê được dưới chân ai?', 'Hai nửa cầu cần hai người.',
      'Giữ nút cho đến khi bạn qua hẳn.', 'Ánh đèn có thể làm hiện bậc đá.', 'Dốc sẽ đưa hộp tới đâu?',
      'Khe nhỏ vừa cho ai? Pha lê trên cao là phần thưởng thêm.', 'Giữ cầu cho đến khi Gấu khóa được nó.', 'Lần này bắt đầu từ dưới đất.'],
    'W2-02': ['Hai hành lang, hai người. Cửa của bạn do người kia mở.', 'Mỗi bia chỉ có nửa mã.', 'Vực cần cầu, cầu cần người giữ.', 'Bàn cân cần đúng số. Gần đây có gì đặt lên được?', 'Bóng đen báo trước chỗ nguy hiểm. Có mái để trú.', 'Nhớ thật kỹ. Có bục chỉ một người với tới.', 'Suối rộng quá sức Hổ. Đi cùng nhau thì sao?',
      'Bia tối om. Ai giữ đèn, ai đọc?', 'Người này thấy mã, người kia thấy bục. Rồi đổi vai.', 'Khe thấp chỉ vừa một người. Mỗi phòng có vài nốt của khúc ca.', 'Gấu cần bậc để leo. Ánh sáng làm hiện ra điều gì?', 'Chông sợ ánh đèn. Đừng để bạn ở lại trong tối.', 'Đèn bên này soi bia bên kia.', 'Bục giữa suối cao quá tầm Hổ. Đứng trên đầu ai thì với tới?', 'Một người xem, một người nhảy.', 'Ba ngọn đèn, ba cách thắp. Thắp đủ rồi mới đọc.'],
    'W2-03': ['Con dốc sẽ giúp bạn chuyển hộp.', 'Cân nặng của Gấu, Hổ và hộp khác nhau. Thử cộng lại.', 'Một bên xuống thì bên kia lên.', 'Bập bênh cần một cú thật mạnh.', 'Cửa mở không lâu. Bấm xong là phải chạy.', null, 'Hốc thấp chỉ vừa một người, và ở đó có thứ để đọc.',
      'Ba, một, hai. Cộng sao cho đúng số trên công tắc?', 'Hộp cũng đi thang máy được, miễn có người giữ nút.', 'Đứng lâu thì cầu đổ. Ai nên ra đầu xa trước?', 'Có công tắc cần cả hai người ở cùng một chỗ.', 'Hai hộp, hai việc khác nhau: một để đè, một để trèo.', 'Vách cao quá. Cái bập bênh vẫn còn dùng được.', 'Số ba có hai cách cộng. Còn số sáu?', 'Không phải lúc nào đối trọng cũng cần Gấu.', 'Mọi thứ đã học về cân nặng, dùng cùng một lúc.'],
    'W2-04': ['Sàn yếu lắm, đừng đứng lâu. Có một ô khác hẳn các ô kia.', 'Để ý bóng đen. Cụm đá cuối cần người giúp.', 'Mã bị tách ra hai tầng. Gọi cho nhau nghe nhé.', 'Bệ nâng cần người giữ. Người lên trước đừng quên bạn.', 'Chông có nhịp riêng. Nhìn vài lần rồi hãy đi.', 'Cửa thoát phụ thuộc vào mực nước.', 'Cầu cần người đứng giữ. Thay phiên nhau qua.', 'Ai nhanh chân thì chạy trước. Trên cao có cách dừng đá.', 'Đừng dừng giữa cầu. Bạn mình đợi cầu mọc lại rồi hãy đi.', 'Đá lăn sát đất. Chỗ nào cao hơn nó?', 'Nghỉ một chút. Vách này nghe rỗng ở đâu đó.', 'Sàn này kén người. Ai nhẹ hơn?', 'Nhìn nhịp chông vài lần rồi hãy đi.', 'Lên liền ba bậc, đừng ngoái lại.', 'Một người che, một người phá.', 'Đặt chân lên phiến ⚠ là không được dừng nữa.', 'Mọi thứ sụp cùng lúc: dừng đá trước, phá vách sau.'],
    'W2-05': ['Lối này mở đường cho lối kia. Tách ra đi.', 'Ba mảnh, ba chỗ khác nhau. Khe thấp, tảng đá, gờ cao.', 'Sàn phía trên kêu răng rắc. Dậm thử xem.', 'Mã nằm ở ba bia. Tìm cho đủ đã.', 'Đèn của bạn mở lối cho người kia.', 'Chuỗi dài hơn mọi khi. Mỗi người nhớ một nửa?', 'Tầng giữa cần nhờ sức nặng của bạn mình.', 'Bập bênh đưa một người lên đường trên.', 'Hai hộp cộng lại nặng hơn ai?', 'Một người giữ, một người dậm. Rồi lại lần nữa.', null, 'Ba lớp cửa, ba việc đã học.', 'Hai nút phải cùng lúc, rồi chạy thật nhanh.', 'Đá rơi có thứ tự. Đi ngay sau nó.', 'Nước dâng thì thứ gì sẽ nổi lên?', 'Đừng bước lên cầu khi bệ còn ở xa.', 'Đặt chân lên phiến ⚠ là chạy!', 'Gió lạnh quá… Cùng đẩy cửa nào.'],
    'W3-01': ['Băng trơn lắm, phanh sớm nhé. Gấu cần một bậc kê.', 'Đừng lo trượt quá đà. Một bạn sẽ qua vực trước.', 'Hồ quá rộng cho Hổ. Cầu băng cần người giữ.', 'Băng mỏng chịu được ai?', 'Hai đá xoay điều khiển hai thứ. Thử xoay và nhìn quanh.', 'Có tầng băng chắc, có tầng không. Tìm nơi nhìn được từ trên cao.', null,
      'Mỗi người một việc: một trên cao, một dưới bãi tuyết.', 'Khe thấp vừa cho ai? Rồi ai ở lại giữ cửa?', 'Khối tinh thể đứng ở đâu thì thành bậc?', 'Đảo tuyết là chỗ nghỉ. Băng thì không.', 'Người giữ cầu sẽ qua sau cùng, bằng cách khác.', 'Bậc cho Gấu đang ẩn. Trên cao có gì đó.', 'Cửa cần người giữ, cho tới khi có người chốt.', 'Một cú dậm nối cầu, một khe nhỏ mở vách.', 'Cứ để dốc đưa cả hai đi.', null],
    'W3-02': ['Dưới nắp băng nứt hình như có gì đó.', 'Mỗi tinh thể có chỗ của nó. Nhìn hình dạng.', 'Tia sáng cần đổi hướng. Thử các đá xoay.', 'Tường băng sợ nóng. Tìm nút cần vật nặng.', 'Nhũ băng rơi xuống có khi lại có ích.', 'Ba mảnh, ba hình. Chia nhau đi tìm.', 'Mạng gương đầu sáng thì mới tới mạng sau.',
      'Hai gương, một trên một dưới. Nhìn tia sáng bẻ đi đâu.', 'Ánh sáng có thể thành cầu. Nhưng ai bật nguồn?', 'Nguồn sáng đang ngủ trên gờ cao.', 'Hai tầng đường, hai việc. Đừng rời nút vội.', 'Sao này sáng thì sao kia mới thức.', 'Giữ cầu cho đến khi có người chốt được nó.', 'Bậc lên tháp làm bằng gì nhỉ? Nhìn đầu nhận sáng.', 'Lần này tia sáng đi ngược chiều.', 'Nguồn, cặp gương, rồi viên cuối. Từng bước một.', null],
    'W3-03': ['Để người nhẹ đi dò đường trước.', 'Trên đài cao có thứ giúp Gấu đi an toàn.', 'Hộp đang kẹt trên lớp băng. Làm sao cho nó rơi?', 'Bè nhỏ lắm. Đi từng người thôi.', 'Cầu băng cần người giữ ở một bờ.', 'Dưới mái băng có kho báu. Đường chính vẫn ở trên.', null,
      'Đèn trên cao gọi được thứ gì đó giữa hồ.', 'Nghe tiếng nứt là phải chạy. Đảo mới là chỗ đứng.', 'Người nặng giữ, người nhẹ chạy. Rồi đổi vai.', 'Khối băng mắc cạn vẫn còn dùng được.', 'Đảo giữa hồ chờ một cú dậm.', 'Vòm băng có hai cửa. Mỗi người mở một cửa.', 'Ánh đèn này không chỉ để nhìn.', 'Đợi băng liền lại rồi hãy theo sau.', 'Bậc băng đang ngủ. Rương thì cần cả hai.', 'Một cú dậm, một cần gạt, rồi về nhà thôi.', null],
    'W3-04': ['Nhìn lá cờ trước khi nhảy.', 'Gió đẩy Hổ, nhưng có đẩy nổi Gấu không?', 'Bệ nâng cần người giữ từ trên vách.', 'Nhũ băng rung trước khi rơi. Có cách làm chúng ngừng.', 'Bè này chạy bằng gió.', 'Tuyết cần đường lăn thông suốt. Tìm chỗ cao mà đứng.', null, 'Cổng cần hai công tắc. Đừng leo lúc gió giật.',
      'Cờ bay về đâu, gió đẩy về đó. Ai đi trước?', 'Tuyết trên cao có thể làm việc giúp bạn.', 'Đèn ở một bên gió, dấu dậm ở bên kia.', 'Băng dài quá sức một hơi chạy. Ai sang trước?', 'Hai tầng, hai người. Đừng rời nút sớm.', 'Phải bật chốt an toàn trước khi gọi tuyết.', 'Khe thấp ở cuối đường gió chỉ vừa một người.', 'Chuông ở trên cao, dấu dậm ở trên gờ.', 'Cầu chỉ hiện khi cả hai cùng làm xong phần mình.', null],
    'W3-05': ['Bậc đá cao quá. Tìm thứ kê chân cho Gấu.', 'Đọc biển báo trước khi chọn đường.', 'Mê cung có sơ đồ. Tìm chỗ cao.', 'Nguồn sáng đang bị khóa. Nó cần một tinh thể.', 'Giữa hồ có đảo, trên đảo có hai nút.', 'Xem thanh chắn trước khi đẩy tuyết.', 'Kho báu tùy chọn: mỗi mảnh hợp với một người.', null, 'Gió, gương, rồi nút cuối. Từng thứ một.',
      'Dốc đưa đi nhanh lắm. Cửa thì cần người giữ.', 'Tia sáng đi ngược, và còn quay đầu lần nữa.', 'Giữ cầu, chốt cầu, rồi băng mỏng trong gió.', 'Bậc trước, nguồn sau, gương sau cùng.', 'Gió này chỉ bạn to lớn mới đi ngược nổi.', 'Một cú dậm trên cao đánh thức cả ngọn núi.', 'Người nhẹ đi trước. Người nặng đừng dừng lại.', 'Cầu ngủ trong gió. Đèn trên cao gọi nó dậy.', 'Ba chặng ánh sáng, mỗi người một phần.', 'Khó khăn qua rồi. Cứ trượt và ngắm trời thôi.', null],
    'W4-01': [N_MUD, 'Hồ rộng quá. Có thứ gì nổi lên làm cầu được không?', N_CRATE, 'Ván nào chắc, ván nào không? Trên chòi có thứ để đọc.', N_VALVE, 'Bè chở được cả hai. Bến cần mở chốt trước.', null,
      'Lá sen mỏng lắm. Ai nhẹ hơn đi trước nhé?', 'Đò bé tí. Đi từng người, rồi nhớ đón bạn.', 'Hầm rễ chỉ vừa một bạn. Bạn kia đi phía trên.', 'Lần này thùng phải đi ngược lại.', 'Bè ở bờ bên kia. Ai với tới chỗ gọi?', 'Tổ chim cao quá. Cành cây cần người giữ.',
      'Nước đẩy ngược ra. Ai bịt được mạch nước?', 'Một người ở lại đảo, một người đi trước.', 'Nút của mình mở đường cho bạn.', 'Đom đóm đang kể một thứ tự. Ai đọc, ai nhảy?', null],
    'W4-02': [N_VALVE, N_PUMP, N_FLOW, N_LOAD, N_LOCK, null, N_MAP2,
      'Hai tầng nước, hai cái van. Tầng nào trước?', 'Nước chỉ có một. Nó chảy ống này thì ống kia khô.', 'Hồ này đầy thì hồ kia cạn. Gấu nên đứng đâu?', 'Van ở cao lắm. Nước nâng được thứ gì?', 'Một cửa mở thì cửa kia đóng. Ai đứng giữa?', 'Cống hở thì nước chảy mất. Lấy gì bịt lại?',
      'Bệ bơm kén cân nặng. Thử cộng lại xem.', 'Bè đi theo dòng nước. Ai lái được dòng nước?', 'Ba ngọn đèn, ba việc khác nhau.', 'Nước, ống, bánh xe, rồi tới bè. Lần lượt nhé.', null],
    'W4-03': ['Bè có nhịp riêng. Đợi nó cập bến.', N_FLOW, 'Không có bản đồ. Ai dò ván mà không làm chìm?', N_CACHE, 'Nhìn lau sậy để biết dòng nước. Mỗi người một cách qua.', N_PUMP, null, N_LOCK,
      'Bè không tự về. Mỗi bờ có một việc.', 'Bờ cao quá. Hổ cần thêm một bậc kê, ngay trên bè.', 'Nút nằm giữa bùn. Ai lội ra đó được?', 'Hai chiếc bè gặp nhau một chút rồi lại xa.', 'Thùng phải lên cầu cảng. Ai điều khiển cần cẩu?', 'Bên này nặng xuống thì bên kia lên.',
      'Bè ở bờ bên kia, chưa ai gọi. Để ý lúc gió lặng.', 'Trong kho có hai thùng. Mỗi thùng một việc.', 'Cửa âu còn mở thì nước không dâng được.', 'Để ý cành cây thấp. Rồi ai cõng ai lên bờ?', null],
    'W4-04': [N_MUD, 'Nước dâng có báo trước. Tìm chỗ cao, hoặc giúp nhau xả nước.', N_CRATE, N_VALVE, N_FLOW, N_PUMP, null, N_LOCK, 
      'Vũng nông với Gấu, sâu với Hổ. Nút nằm ở đâu?', 'Gió mạnh quá. Ai to hơn đứng trước nhé.', 'Gió đang thổi về bờ kia thì tốt quá.', 'Vũng này dâng thì vũng kia rút.', 'Cành thấp gạt mất người ngồi trên. Trèo qua được không?', 'Nước chỉ đủ cho một ngăn hầm.',
      'Nước dâng nhanh hơn chân Gấu. Ai giữ bơm?', 'Thùng gỗ không sợ nước. Đứng lên đó thì sao?', 'Dòng lũ, cửa đê, rồi hai chỗ giữ.', null, null],
    'W4-05': [N_MUD, N_MAP2, N_VALVE, N_FLOW, N_CACHE, N_LOAD, 'Lần này dòng nước mạnh hơn cả Gấu. Hổ giúp được gì?', null, N_LOCK,
      'Bè hàng đang ở bờ kia. Ai sang gọi được?', 'Bảng của bạn nói về van của người kia.', 'Hai bên cùng cần đúng ba phần nặng.', 'Nút trên nóc mở cửa nào? Nhìn chấm màu.', 'Phao chỉ nổi khi có người bơm. Ai bơm cho ai?', 'Bậc đá nào trước? Hỏi bạn trên vọng gác.',
      'Bè không dừng ở trạm đâu. Canh lúc nhảy nhé.', 'Xong lớp này mới tới lớp kia. Đèn sáng tới đâu rồi?', 'Giữ dòng cho bạn, rồi mới nhảy sang mỏm đá sau.', 'Ống, bánh xe, bơm, rồi hai chốt. Đi từng bước.', null, null],
  };
  levels.forEach((l) => { if (NUDGES[l.id]) l.nudges = [...NUDGES[l.id], ...(l.nudges || [])]; });
  levels.worlds = WORLDS;   // thuộc tính của mảng (không phải một màn): engine/server chỉ duyệt phần tử nên không bị ảnh hưởng
  if (typeof module !== 'undefined' && module.exports) module.exports = levels;
  else root.TWO_PAWS_LEVELS = levels;
})(typeof self !== 'undefined' ? self : this);
