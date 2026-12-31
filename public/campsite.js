// Kuma & Tora — Campsite System v2: MỘT renderer dùng chung cho khu nghỉ cuối màn (màn 1–4) và cuối World (màn 5).
// Chỉ là phần vẽ phía client: không chạm engine, không collision, không gửi gì qua mạng. Cấu hình theo World (CAMP_THEMES) và biến thể 'rest' | 'final'.
// Nạp sau game.js (dùng chung c, rr, ell, line, animal, bear, tiger), trước app.js. Không có hàm nào ở đây đổi state của game.
'use strict';

// ---- Theme registry: 8 World × 2 biến thể. Mỗi biến thể chỉ liệt kê đạo cụ (props) và hiệu ứng (fx); hình vẽ dùng chung các helper bên dưới. ----
// land: kiểu nền · pose: hành động nghỉ của Gấu/Hổ · warm: nguồn sưởi · loot: màu/kiểu vật phẩm trong giỏ (chỉ hiện khi đã nhặt thật) · ambience: khóa lớp âm nền khu nghỉ (audio.js, bảng CAMP).
const CAMP_THEMES = {
  1: { name: 'Khu cắm trại trong rừng', msg: 'Cùng nghỉ một chút nào!', land: 'hills', pose: 'warm', warm: 'logs', loot: ['#b77d58', 'round'], ambience: 'forest',
    pal: { sky: '#dce8d3', far: '#bed2b2', near: '#9db995', ground: '#aa8d70', edge: '#819e71', sun: '#f4dfa0' },
    rest: { props: [['trees', '#85a67a'], ['log', 242]], fx: [['leaf', 10]] },
    final: { seat: 'wide', props: [['trees', '#85a67a'], ['tent', 210, false], ['lights', 65, 892, 93]], fx: [['leaf', 10]], loot: 320 } },
  2: { name: 'Hang pha lê phát sáng', msg: 'Trong bóng tối, vẫn có nhau.', land: 'cave', pose: 'gaze', warm: 'logs', loot: ['#91c6d6', 'gem'], ambience: 'cave',
    pal: { sky: '#424e60', far: '#626e7c', near: '#536173', ground: '#81878c', edge: '#969c9f', ceil: '#6c7785' },
    rest: { props: [['crystal', 72, 1.3], ['crystal', 864, 1.45], ['lantern', 250, 80]], fx: [['drip', 5]] },
    final: { props: [['bunting', 205, 755, 62, 34], ['crystal', 72, 1.3], ['crystal', 864, 1.45], ['crystal', 160, .8], ['crystal', 790, .95], ['lantern', 250, 80], ['lantern', 690, 65], ['crystal', 290, .45], ['chest', 760]], fx: [['drip', 5]] } },
  3: { name: 'Trạm nghỉ giữa trời tuyết', msg: 'Lạnh thế nào cũng không sao.', land: 'snow', pose: 'blanket', warm: 'logs', loot: ['#d5eaf4', 'round'], ambience: 'snow',
    pal: { sky: '#dcebf1', far: '#b6cedc', near: '#a2c2d0', ground: '#9abacb', edge: '#f7fbfd', sun: '#f4dfa0', edgeW: 12 },
    rest: { props: [['cups']], fx: [['snow', 16]] },
    final: { seat: 'wide', props: [['lights', 65, 892, 93], ['tent', 210, true], ['cups']], fx: [['snow', 12]] } },   // lều tuyết cuối World 3: dây đèn vàng, chăn, cacao, tuyết nhẹ
  4: { name: 'Bến nghỉ giữa đầm lầy', msg: 'Qua bao dòng nước, vẫn luôn có nhau.', land: 'water', pose: 'dry', warm: 'stones', loot: ['#b7d9ce', 'round'], ambience: 'swamp',
    pal: { sky: '#d1e1d4', far: '#aac4af', near: '#8bab91', ground: '#af9170', edge: '#c9ae88', sun: '#f4dfa0', water: '#79aca9', ripple: '#b7d9ce', deck: 344 },
    rest: { props: [['trees', '#86a691', true]], fx: [['firefly', 8]] },
    final: { props: [['bunting', 150, 712, 18, 36], ['trees', '#86a691', true], ['leafRoof'], ['hammock'], ['lantern', 820, 150], ['lily'], ['cups']], fx: [['firefly', 12]] } },   // cuối World 4: cầu gỗ, mái lá, võng, đèn dầu, đom đóm, hai cốc trà nóng
  5: { name: 'Lều du mục giữa sa mạc', msg: 'Hành trình dài, nghỉ chân thôi.', land: 'dunes', pose: 'drink', warm: 'logs', loot: ['#be9b72', 'round'], ambience: 'desert',
    pal: { sky: '#f0d6ad', far: '#dfb98c', near: '#cda77b', ground: '#c6a179', edge: '#e2bb88', sun: '#efb87e' },
    rest: { props: [['jug', 748]], fx: [] },
    final: { props: [['bunting', 120, 712, 18, 36], ['awning'], ['jug', 748], ['chest', 790]], fx: [] } },
  6: { name: 'Lửa trại trên mây', msg: 'Hôm nay chúng mình đã bay thật xa.', land: 'sky', pose: 'cloud', warm: 'logs', loot: ['#ead08b', 'star'], ambience: 'sky',
    pal: { sky: '#dbeaf4', far: '#b4cbdc', near: '#a6c3ce', ground: '#9daeb3', edge: '#91b29a', sun: '#f4dfa0' },
    rest: { props: [], fx: [['cloud', 5]] },
    final: { wideIsland: true, props: [['bunting', 120, 712, 18, 36], ['cushions'], ['stars', 6, true]], fx: [['cloud', 5]] } },
  7: { name: 'Bếp đá núi lửa', msg: 'Nóng quá, nhưng cũng vui!', land: 'volcano', pose: 'roast', warm: 'stones', loot: ['#d79571', 'gem'], ambience: 'volcano',
    pal: { sky: '#c5a99b', far: '#9f817e', near: '#8e7374', ground: '#777175', edge: '#9a8a84', sun: '#f4dfa0', water: '#df905b', ripple: '#f4b67a', deck: 390 },
    rest: { props: [], fx: [['ember', 8]] },
    final: { props: [['bunting', 120, 712, 18, 36], ['grill'], ['coals']], fx: [['ember', 12]] } },
  8: { name: 'Lửa trại dưới ánh trăng', msg: 'Cảm ơn vì đã luôn ở bên nhau.', land: 'night', pose: 'lean', warm: 'logs', loot: ['#d2c9e4', 'round'], ambience: 'moon',
    pal: { sky: '#34425a', far: '#52677d', near: '#637d80', ground: '#83766b', edge: '#89a38b', sun: '#f5e5b1' },
    rest: { props: [['trees', '#4f6f70'], ['stars', 14]], fx: [['firefly', 8]] },
    final: { props: [['trees', '#4f6f70'], ['stars', 14], ['lights', 65, 892, 90], ['keepsake']], fx: [['firefly', 12]] } },
};
const CAMP_OY = 75, CAMP_G = 322;   // tọa độ đạo cụ theo mockup (nền đất y 325) → canvas 960×470 (nền đất y 400)
const CAMP_PARTICLE_MAX = 16;   // giới hạn hạt mỗi loại (mobile)
// Camera riêng của khu nghỉ (chỉ phần vẽ): Gấu, Hổ và lửa trại vẽ to hơn quanh chỗ ngồi; cuối màn gần hơn (ấm cúng), cuối World lùi ra một chút để thấy đồ trang trí.
const CAMP_ZOOM = { rest: 1.45, final: 1.3 };
// World không có theme (Tutorial, Lab, World ngoài 1–8) dùng cảnh W1.
function campTheme(n) { return CAMP_THEMES[n] || CAMP_THEMES[1]; }
// Hook tùy chọn khi mở khu nghỉ (gán hàm vào biến này); mặc định không làm gì. Tiếng lửa trại / côn trùng do audio.js phát theo `ambience`.
let onCampAmbience = null;
// Tùy chọn hiển thị (app.js đọc/ghi localStorage): lights = hiệu ứng đèn, motion = chuyển động; loot = số vật phẩm THẬT để vẽ giỏ (0 = không vẽ).
const campOpts = { lights: true, motion: true, loot: 0 };

// ---- Ánh sáng: mỗi bóng sáng lên / dịu xuống theo hình sin, chu kỳ 2,8–4 s và lệch pha riêng. Không bao giờ tắt hẳn, không đổi độ sáng toàn màn hình. ----
function campLum(i, t) {
  const period = 2.8 + ((i * .618) % 1) * 1.2, phase = i * 2.39;
  return .5 + .5 * Math.sin(t * Math.PI * 2 / period + phase);
}
function mixHex(a, b, k) {
  const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k).toString(16).padStart(2, '0')).join('');
}
function halo(x, y, r, a) { c.save(); c.globalAlpha = a; ell(x, y, r, r, '#ffda8d'); c.restore(); }
const campPaths = new Map();
function svgPath(d) { let p = campPaths.get(d); if (!p) { p = new Path2D(d); campPaths.set(d, p); } return p; }
function fillD(d, col) { c.fillStyle = col; c.fill(svgPath(d)); }
function strokeD(d, col, w) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(svgPath(d)); }

// ---- Helper đạo cụ. Mỗi helper vẽ phần TĨNH khi S.live === false (được cache), phần SỐNG (đèn, lửa, hạt) khi S.live === true. ----
const CAMP_PROPS = {
  trees(S, col, more) {
    if (S.live) return;
    const tree = (x, s) => { c.save(); c.translate(x, 325); c.scale(s, s); rr(-7, -113, 14, 113, 5, '#928169'); ell(0, -120, 48, 57, col); c.globalAlpha = .08; ell(-16, -138, 28, 32, '#fff'); c.restore(); };
    tree(62, 1.6); tree(895, 1.55); if (more) { tree(185, .9); tree(785, 1.1); }
  },
  log(S, x) { if (!S.live) rr(x, 309, 78, 15, 7, '#947858'); },
  tent(S, x, snow) {
    c.save(); c.translate(x, 321); c.scale(1.23, 1.23);
    if (!S.live) {
      fillD('M-85 0L-16 -116 60 0Z', snow ? '#b78b7a' : '#d3b17d'); strokeD('M-85 0L-16 -116 60 0Z', '#a38667', 2);
      fillD('M-16 -116L60 0H102L26 -116Z', snow ? '#a17b72' : '#b8996b'); fillD('M-47 0L-16 -52 17 0Z', '#766c5d');
      strokeD('M-16 -116L-99 7M26 -116L115 7', '#927d63', 2);
      if (snow) strokeD('M-85 0L-16 -116 60 0M-16 -116H26', '#f8fcff', 9);
    } else {   // đèn trong lều: sáng dịu theo nhịp riêng
      const v = campLum(31, S.t);
      if (S.lights) halo(-11, -35, 32, .08 + .06 * v);
      rr(-17, -49, 12, 19, 3, S.lights ? mixHex('#f3d48a', '#fff0bd', v) : '#b3a893');
    }
    c.restore();
  },
  lights(S, x1, x2, y) {   // dây đèn: 13 bóng, mỗi bóng một pha
    const d = x2 - x1;
    if (!S.live) { strokeD(`M${x1} ${y}Q${(x1 + x2) / 2} ${y + 110} ${x2} ${y}`, '#8a8b76', 3); }
    for (let i = 0; i < 13; i++) {
      const t = (i + 1) / 14, x = x1 + d * t, yy = y + 220 * t * (1 - t);
      if (!S.live) { line(x, yy, x, yy + 9, '#8a8b76', 2); continue; }
      const v = campLum(i, S.t);
      if (S.lights) halo(x, yy + 13, 20, .08 + .08 * v);
      ell(x, yy + 13, 5, 7, S.lights ? mixHex('#f0cf86', '#ffeab2', v) : '#a8aa91');
    }
  },
  bunting(S, x0, x1, y, sag) {   // dây cờ đuôi nheo mừng hoàn thành World (chỉ cảnh cuối World), tĩnh
    if (S.live) return;
    const cols = ['#e8b86b', '#d9917f', '#9cc5a1', '#8fb8d6', '#efd59a'], n = Math.round((x1 - x0) / 44), yy = (k) => y + Math.sin(Math.PI * k / n) * sag;
    c.beginPath(); c.moveTo(x0, y); for (let k = 1; k <= n * 4; k++) c.lineTo(x0 + (x1 - x0) * k / (n * 4), yy(k / 4)); c.strokeStyle = '#8a7a64'; c.lineWidth = 2; c.stroke();
    for (let k = 1; k < n; k++) { const x = x0 + (x1 - x0) * k / n, y0 = yy(k); fillD(`M${x - 10} ${y0}L${x + 10} ${y0} ${x} ${y0 + 24}Z`, cols[k % cols.length]); }
  },
  lantern(S, x, y) {
    if (!S.live) { line(x, -CAMP_OY, x, y, '#8a857a', 2); rr(x - 11, y, 22, 32, 5, '#9e8b6b'); return; }
    const v = campLum(x, S.t);
    if (S.lights) halo(x, y + 18, 34, .07 + .06 * v);
    rr(x - 7, y + 5, 14, 22, 3, S.lights ? mixHex('#f3d48a', '#ffe9b0', v) : '#a69c88');
  },
  crystal(S, x, s) {
    c.save(); c.translate(x, 325); c.scale(s, s);
    if (S.live) { if (S.lights) halo(0, -29, 38, .06 + .06 * campLum(x * 3, S.t)); }
    else {
      fillD('M-18 0L-24 -40 -4 -63 16 -42 12 0Z', '#8bbfce'); fillD('M-4 -63L-4 0 12 0 16 -42Z', '#b4d8e0');
      fillD('M-32 0L-38 -27 -25 -41 -12 -25 -12 0Z', '#a5b8d9'); fillD('M14 0L15 -32 30 -46 42 -25 34 0Z', '#93c9d4');
    }
    c.restore();
  },
  chest(S, x) {
    if (S.live) return;
    rr(x - 22, 300, 44, 26, 5, '#a88a65'); rr(x - 22, 296, 44, 10, 5, '#bf9f76'); rr(x - 4, 304, 8, 9, 2, '#e8cf8e');
  },
  cups(S) {   // cacao cạnh hai bạn (vị trí theo chỗ ngồi)
    for (const x of [S.bx + 52, S.tx - 52]) {
      if (!S.live) { rr(x, 308, 17, 15, 4, '#e7c4a0'); c.strokeStyle = '#e7c4a0'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 17, 311); c.quadraticCurveTo(x + 29, 311, x + 19, 320); c.stroke(); continue; }
      const k = (S.t / 3 + x * .01) % 1;   // hơi nóng bay lên rồi tan
      c.save(); c.globalAlpha = .55 * Math.sin(k * Math.PI); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath();
      c.moveTo(x + 8, 304 - k * 10); c.quadraticCurveTo(x + 2 + 3 * Math.sin(S.t + x), 297 - k * 10, x + 8, 290 - k * 10); c.stroke(); c.restore();
    }
  },
  leafRoof(S) {
    if (!S.live) {
      strokeD('M232 320V175H730V320', '#8e795e', 9); fillD('M210 177L480 111 753 177Z', '#779476'); strokeD('M240 170L480 126 720 170', '#a6b78e', 4);
      rr(696, 186, 18, 6, 3, '#8e795e'); return;
    }
    const v = campLum(17, S.t);   // đèn dầu dưới mái
    if (S.lights) halo(705, 204, 30, .08 + .07 * v);
    rr(696, 192, 18, 25, 4, S.lights ? mixHex('#efcf88', '#fbe3a6', v) : '#b6aa92');
  },
  hammock(S) {   // võng dưới mái lá (cuối World 4), tĩnh
    if (S.live) return;
    strokeD('M262 196V300M402 196V300', '#8e795e', 5); strokeD('M262 214Q332 262 402 214', '#d9c09a', 4);
    fillD('M268 218Q332 270 396 218Q332 252 268 218Z', '#c98f6e'); strokeD('M280 226Q332 258 384 226', '#e6c29a', 2);
  },
  lily(S) {
    if (S.live) return;
    for (const [x, y] of [[110, 362], [850, 368]]) { ell(x, y, 24, 7, '#7fa77c'); ell(x + 6, y - 5, 6, 5, '#f2c7cf'); ell(x + 6, y - 6, 3, 3, '#f8e3a0'); }
  },
  jug(S, x) { if (!S.live) fillD(`M${x} 289h15v12q14 8 8 21h-31q-6 -13 8 -21Z`, '#a4886a'); },
  awning(S) {
    if (!S.live) { strokeD('M214 320V165H746V320', '#a18666', 7); ell(480, 323, 242, 15, '#b78b75'); ell(480, 323, 200, 9, '#c79b83'); return; }
    const sway = Math.sin(S.t * Math.PI * 2 / 5) * 4;   // mái vải lay nhẹ, chu kỳ 5 s
    fillD('M192 165Q480 223 768 165L724 108Q480 155 236 108Z', '#b98371');
    c.save(); c.translate(0, sway * .5); strokeD('M200 168Q480 ' + (224 + sway) + ' 760 168', '#d7a48d', 3); c.restore();
  },
  cushions(S) { if (!S.live) { ell(S.bx, 327, 55, 10, '#c5af92'); ell(S.tx, 327, 42, 10, '#c8bba2'); } },
  stars(S, n, gold) {
    if (gold) {   // W6: sao nhỏ lơ lửng quanh đảo, bồng bềnh chậm
      if (!S.live) return;
      for (let i = 0; i < n; i++) {
        const x = 200 + i * 110 + (i % 2) * 30, y = 230 + (i % 3) * 22 + Math.sin(S.t * Math.PI * 2 / 5 + i) * 5, k = 6 + (i % 2) * 2;
        c.save(); c.globalAlpha = .75 + .25 * campLum(i + 90, S.t); c.translate(x, y); fillD('M0 -8L2.4 -2.4 8 -2 3.6 1.8 5 8 0 4.4 -5 8 -3.6 1.8 -8 -2 -2.4 -2.4Z', '#ead08b'); c.restore();
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      const x = 40 + (i * 167) % 880, y = -40 + (i * 53) % 150, v = S.live ? campLum(i + 40, S.t * .8) : 0;
      if (!S.live) continue;
      c.save(); c.globalAlpha = .45 + .45 * v; ell(x, y, 1.8 + (i % 3) * .5, 1.8 + (i % 3) * .5, '#f6e8b2'); c.restore();
    }
  },
  grill(S) {   // bếp đá lớn sau lửa + giá que nướng bên phải
    if (S.live) return;
    rr(S.fx - 72, 268, 144, 56, 18, '#6a6366'); rr(S.fx - 78, 262, 156, 14, 7, '#857c7c'); ell(S.fx, 300, 46, 18, '#4f4747');
    const rx = S.tx + 62; line(rx - 8, 323, rx - 8, 280, '#8a7560', 4); line(rx + 22, 323, rx + 22, 280, '#8a7560', 4);
    for (let i = 0; i < 3; i++) { const y = 286 + i * 12; line(rx - 18, y, rx + 32, y - 4, '#bda384', 3); rr(rx - 2 + i * 4, y - 8, 14, 9, 4, ['#f2dfc5', '#e7b48b', '#d99a7a'][i]); }
  },
  coals(S) {   // than hồng quanh bếp: đỏ dịu lên xuống
    for (let i = 0; i < 6; i++) {
      const x = S.fx - 62 + i * 25, y = 334;
      if (!S.live) { ell(x, y, 8, 4, '#5f5653'); continue; }
      const v = campLum(i + 60, S.t);
      ell(x, y - 1, 5, 2.5, S.lights ? mixHex('#c9684a', '#f2a56a', v) : '#8a6a5e');
    }
  },
  keepsake(S) {   // kỷ vật hành trình: tấm vải với quả rừng, pha lê, bông tuyết…
    if (S.live) return;
    const x = S.tx + 70; ell(x, 322, 40, 7, '#a99ab8');
    ell(x - 20, 316, 5, 5, '#b77d58'); fillD(`M${x - 6} 306L${x} 318 ${x - 6} 322 ${x - 12} 318Z`, '#91c6d6');
    ell(x + 8, 316, 5, 5, '#d5eaf4'); ell(x + 21, 316, 5, 5, '#ead08b');
  },
};

// ---- Nền theo `land` (tĩnh, cache) ----
function campLand(T, S) {
  const p = T.pal;
  if (T.land !== 'cave') {
    ell(770, 72, 43, 43, p.sun);
    if (T.land === 'night') ell(789, 58, 40, 40, p.sky);   // trăng khuyết
  }
  if (T.land === 'dunes') { fillD('M0 257Q170 42 470 250T960 184V400H0Z', p.far); fillD('M0 285Q200 145 450 286T960 250V400H0Z', p.near); }
  else if (T.land === 'volcano') {
    fillD('M0 270L195 110 360 260 660 35 960 260V400H0Z', p.far); fillD('M621 78L660 35 703 83 679 79 660 98 643 77Z', '#dc9865');
    fillD('M0 282Q190 220 430 278T960 245V400H0Z', p.near);
  } else if (T.land === 'cave') campCave(p);
  else if (T.land !== 'sky') {
    fillD('M0 270L180 77 380 255 640 66 960 267V400H0Z', p.far); fillD('M0 293Q220 165 460 284T960 247V400H0Z', p.near);
  }
  if (T.land === 'snow') fillD('M115 147L180 77 245 140 202 126 180 153 157 128Z M575 137L640 66 713 150 666 128 640 151 617 126Z', '#f8fcff');
  // mặt đất
  if (T.land === 'water' || T.land === 'volcano') {
    c.fillStyle = p.water; c.fillRect(0, 310, 960, 90);
    fillD(`M180 325H780V${p.deck}H180Z`, p.ground); strokeD('M180 325H780', p.edge, 9);
    if (T.land === 'water') { line(200, 344, 200, 395, '#957c61', 15); line(760, 344, 760, 395, '#957c61', 15); }
  } else if (T.land === 'sky') {
    const wide = S.variant.wideIsland;
    fillD(wide ? 'M105 325H855L790 362 680 395H280L170 362Z' : 'M145 325H815L755 360 660 390H300L205 360Z', p.ground);
    strokeD(wide ? 'M105 325H855' : 'M145 325H815', p.edge, 10);
  } else { c.fillStyle = p.ground; c.fillRect(0, 325, 960, 75); line(0, 325, 960, 325, p.edge, p.edgeW || 7); }
}

// ---- Hang (World 2): cùng ngôn ngữ với nền hang khi chơi — vách đá nhiều lớp, cột đá, khe sáng, pha lê trên vách, trần có nhũ đá —
// thêm một vòm đá ôm lấy khu nghỉ. Chỉ vẽ một lần vào lớp tĩnh. Vị trí chi tiết suy ra từ chỉ số (không random).
const campH = (k, m) => ((k * 2654435761) >>> 0) % m;
function campCave(p) {
  const top = -CAMP_OY, g = c.createLinearGradient(0, top, 0, 325);
  g.addColorStop(0, '#323c4b'); g.addColorStop(.55, p.sky); g.addColorStop(1, mixHex(p.sky, p.far, .5)); c.fillStyle = g; c.fillRect(0, top, 960, 400 - top);
  c.save(); c.globalAlpha = .06; c.fillStyle = '#d9eef3';   // khe sáng mờ từ trần
  for (const x of [300, 610]) { c.beginPath(); c.moveTo(x, top); c.lineTo(x + 40, top); c.lineTo(x + 130, 325); c.lineTo(x + 36, 325); c.fill(); }
  c.restore();
  // vách xa lởm chởm (sáng hơn, như sương) rồi vách giữa
  c.fillStyle = mixHex(p.far, p.sky, .25); c.beginPath(); c.moveTo(0, 325);
  for (let x = 0; x <= 960; x += 40) c.lineTo(x, 150 + campH(x / 40 + 3, 7) * 12 + Math.sin(x * .011) * 26);
  c.lineTo(960, 325); c.fill();
  for (let k = 0; k < 7; k++) {   // pha lê nhỏ trên vách
    const x = 70 + k * 140 + campH(k, 50), y = 175 + campH(k + 4, 5) * 16;
    c.save(); c.globalAlpha = .3; ell(x, y, 13, 13, '#c9eef0'); c.restore();
    fillD(`M${x} ${y - 10}L${x + 6} ${y} ${x} ${y + 10} ${x - 6} ${y}Z`, '#9ed5d6');
  }
  c.fillStyle = p.near;   // cột / măng đá xa
  for (const [x, w, h] of [[205, 30, 190], [540, 24, 150], [745, 34, 210]]) {
    c.beginPath(); c.moveTo(x - w, 325); c.quadraticCurveTo(x - w * .4, 325 - h * .5, x - 5, 325 - h); c.lineTo(x + 5, 325 - h); c.quadraticCurveTo(x + w * .4, 325 - h * .5, x + w, 325); c.fill();
  }
  c.beginPath(); c.moveTo(0, 325);   // đá vụn gần mặt đất
  for (let x = 0; x <= 960; x += 30) c.lineTo(x, 292 + campH(x / 30, 5) * 5 + Math.sin(x * .02) * 6);
  c.lineTo(960, 325); c.fillStyle = mixHex(p.near, p.ground, .35); c.fill();
  // vòm đá ôm khu nghỉ: khung tối quanh một khoảng mở hình vòm
  const rim = mixHex(p.ceil, '#2f3946', .45), arch = 'M64 330C52 150 190 14 480 -2C770 14 908 150 896 330Z';
  c.fillStyle = rim; c.beginPath(); c.rect(-10, top - 10, 980, 420 - top); c.fill(new Path2D('M-10 ' + (top - 10) + 'H970V410H-10Z' + arch), 'evenodd');
  strokeD(arch, mixHex(p.ceil, '#ffffff', .12), 7);
  // nhũ đá treo dọc mép vòm
  const bez = (a, b, cc, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * cc + t * t * t * d; };
  c.fillStyle = rim;
  for (let k = 0; k <= 22; k++) {
    const t = k / 22, left = t < .5, q = left ? t * 2 : (t - .5) * 2;
    const x = left ? bez(64, 52, 190, 480, q) : bez(480, 770, 908, 896, q), y = left ? bez(330, 150, 14, -2, q) : bez(-2, 14, 150, 330, q);
    if (y > 150 || campH(k + 9, 4) === 0) continue;
    const len = 16 + campH(k, 5) * 7, w = 7 + campH(k + 2, 3) * 3;
    c.beginPath(); c.moveTo(x - w, y - 2); c.quadraticCurveTo(x - 1, y + len * .6, x, y + len); c.quadraticCurveTo(x + 1, y + len * .6, x + w, y - 2); c.fill();
  }
  for (const [x, h] of [[118, 34], [150, 20], [818, 26], [846, 40]]) fillD(`M${x - 11} 325Q${x - 4} ${325 - h * .5} ${x} ${325 - h}Q${x + 4} ${325 - h * .5} ${x + 11} 325Z`, rim);   // măng đá ở chân vòm
}

// ---- Hạt (sống): số lượng giới hạn, vị trí tính thẳng từ thời gian (không cấp phát mảng mỗi khung hình) ----
function campFx(kind, n, S) {
  n = Math.min(n, CAMP_PARTICLE_MAX);
  const t = S.t;
  c.save();
  for (let j = 0; j < n; j++) {
    const x0 = 22 + (j * 137) % 912, y0 = 20 + (j * 61) % 246;
    if (kind === 'leaf' || kind === 'snow') {   // rơi chéo chậm rồi tan
      const per = kind === 'snow' ? 6 : 7, k = ((t + j * .73) / per) % 1;
      c.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * 1.4) * .85;
      const x = x0 + k * 26 + Math.sin(t * .8 + j) * 6, y = y0 - 25 + k * 90;
      if (kind === 'snow') ell(x, y, 3, 3, '#ffffff');
      else { c.save(); c.translate(x, y); c.rotate(Math.sin(t * .9 + j) * .8); ell(0, 0, 4.5, 2.2, j % 3 ? '#97ad74' : '#c9a865'); c.restore(); }
    } else if (kind === 'firefly') {   // đom đóm trôi chậm, sáng dịu
      const x = x0 + Math.sin(t * .35 + j * 1.3) * 22, y = 120 + (j * 47) % 170 + Math.cos(t * .28 + j) * 14;
      const v = campLum(j + 80, t);
      c.globalAlpha = .25 + .6 * v; if (S.lights) halo(x, y, 7, .12 * v); ell(x, y, 2.4, 2.4, '#f6e6a2');
    } else if (kind === 'ember') {   // tàn lửa bay lên từ bếp / dung nham
      const k = ((t + j * .41) / 3.3) % 1, x = S.fx - 30 + (j * 23) % 60 + k * 14, y = 290 - k * 120;
      c.globalAlpha = Math.sin(k * Math.PI) * .9; ell(x, y, 2.2, 2.2, '#f8bf7c');
    } else if (kind === 'drip') {   // nước nhỏ giọt từ trần hang
      const k = ((t + j * .54) / 2.8) % 1, x = 110 + j * 180;
      c.globalAlpha = k < .2 ? k * 5 : 1 - k; ell(x, 84 + k * 120, 2.5, 3, '#b4d9e0');
    } else if (kind === 'cloud') {   // mây trôi chậm qua lại
      const spots = [[70, 65, 1.1], [420, 120, .8], [870, 145, 1.2], [100, 295, 1.1], [810, 320, 1.25]], s = spots[j % spots.length];
      c.save(); c.translate(s[0] + Math.sin(t * .26 + j) * 35, s[1]); c.scale(s[2], s[2]); c.globalAlpha = .84;
      ell(0, 0, 60, 20, '#f8fcff'); ell(-15, -15, 24, 24, '#f8fcff'); ell(34, 2, 45, 17, '#f8fcff'); c.restore();
    }
  }
  c.restore();
}

// ---- Lửa trại: lay nhẹ (chu kỳ ~2,4 s), tàn lửa chậm. 'stones' = bếp đá. ----
function campFire(S, kind) {
  const t = S.t, x = S.fx, y = 320;
  c.save(); c.translate(x, y); c.scale(S.Z, S.Z);
  if (S.lights) { if (S.final) halo(0, -30, 128, .05); halo(0, -30, 86, .07); halo(0, -30, 54, .1); }   // cuối World: quầng ấm rộng hơn (tĩnh, không nhấp nháy)
  ell(0, 0, 33, 8, '#776858' + '59');
  if (kind === 'stones') { ell(0, -2, 31, 12, '#65686b'); ell(0, -5, 23, 7, '#a88a69'); }
  else { line(-25, 0, 24, -12, '#88694d', 10); line(-25, -12, 24, 0, '#88694d', 10); }
  const sw = Math.sin(t * Math.PI * 2 / 2.4), sy = 1 + .03 * Math.sin(t * Math.PI * 2 / 2.4 + 1);
  c.save(); c.translate(0, -9); c.transform(1, 0, sw * .02, 1, 0, 0); c.scale(1 + .02 * sw, sy); c.translate(0, 9);
  fillD('M0 -9C-32 -19 -24 -43 -10 -60Q-11 -39 2 -44L12 -79C35 -43 32 -13 0 -9', '#eea052');
  fillD('M0 -11Q-21 -27 3 -44Q24 -27 0 -11', '#ffe2a0');
  c.restore();
  for (let i = 0; i < 5; i++) {
    const k = ((t + i * .67) / 3.3) % 1;
    c.globalAlpha = Math.sin(k * Math.PI) * .9; ell(-15 + i * 7 + k * 12, -32 - i * 3 - k * 55, 2.5, 2.5, '#ffcf8a');
  }
  c.restore();
}

// ---- Gấu và Hổ nghỉ ngơi: dùng chính animal() (không vẽ lại nhân vật), chỉ thêm transform/hình đơn giản theo `pose`. ----
function campAnimal(isBear, cx, face, S, o) {
  const src = isBear ? bear : tiger, br = Math.sin(S.t * 2.2 + (isBear ? 0 : 1.5)) * .018, sy = .92 + br + (o.sy || 0);
  const p = { x: cx - src.w / 2, y: CAMP_G - src.h, w: src.w, h: src.h, face, motion: { sx: 1 / Math.sqrt(sy), sy, lift: o.lift || 0 } };
  c.save();
  c.translate(cx, CAMP_G); c.scale(S.Z, S.Z); c.translate(-cx, -CAMP_G);   // camera khu nghỉ: phóng quanh chân nhân vật (không đổi hitbox / state)
  ell(cx, CAMP_G + 1, src.w * .5, 5, '#00000018');
  c.translate(cx + (o.dx || 0), CAMP_G - (o.dy || 0)); c.rotate(o.rot || 0); c.translate(-cx, -CAMP_G);
  animal(p, isBear);
  if (o.blanket) {   // chăn quấn ngang người
    c.fillStyle = isBear ? '#b77d73' : '#8aadb9'; c.beginPath(); const w = src.w * .56, top = CAMP_G - src.h * .42;
    c.moveTo(cx - w, top + 6); c.quadraticCurveTo(cx, top + 20, cx + w, top); c.lineTo(cx + w, CAMP_G); c.lineTo(cx - w, CAMP_G); c.closePath(); c.fill();
    c.globalAlpha = .3; line(cx - w + 4, top + 12, cx + w - 4, top + 6, '#ffffff', 3);
  }
  c.restore();
}
function campPose(T, S) {
  const t = S.t, slow = Math.sin(t * Math.PI * 2 / 5);
  let B = {}, G = {};
  switch (T.pose) {
    case 'warm': B = { rot: .03 + .015 * slow }; G = { rot: -.03 - .015 * slow }; break;   // nghiêng về phía lửa
    case 'gaze': B = { rot: -.02 }; G = { dy: 2 + 2 * Math.sin(t * Math.PI * 2 / 3.6), rot: .04 }; break;   // ngắm pha lê trên trần
    case 'blanket': B = { blanket: true }; G = { blanket: true }; break;
    case 'dry': {   // Hổ lắc nước mỗi 4,5 s (0,6 s), giọt nước văng ra; Gấu sưởi
      const k = (t % 4.5) / .6; B = { rot: .03 };
      G = { rot: k < 1 ? Math.sin(k * Math.PI * 6) * .08 * (1 - k) : 0 };
      if (k < 1.4 && S.live) for (let i = 0; i < 6; i++) { const a = i * 1.05, r = (18 + k * 26) * S.Z; c.save(); c.globalAlpha = Math.max(0, .8 - k * .55); ell(S.tx + Math.cos(a) * r, CAMP_G - 30 * S.Z + Math.sin(a) * r * .6, 2.4 * S.Z, 3 * S.Z, '#b7d9ce'); c.restore(); }
      break;
    }
    case 'drink': { const k = Math.max(0, Math.sin(t * Math.PI * 2 / 6)); B = { rot: -.05 * k }; G = { rot: -.03 }; break; }   // Gấu ngửa uống nước theo nhịp chậm
    case 'cloud': B = { dy: 2 * slow }; G = { dy: -2 * slow }; break;   // ngắm mây, bồng bềnh
    case 'roast': B = { rot: .04 }; G = { rot: -.04 }; break;
    case 'lean': B = { rot: 0 }; G = { rot: -.17, dx: -4 }; break;   // Hổ tựa vào Gấu
    default:
  }
  return [B, G];
}

// ---- Bố cục chỗ ngồi theo biến thể ----
function campLayout(T, V) {
  let bx = 365, tx = 610;
  if (V.seat === 'wide') { bx = 455; tx = 705; }
  let fx = (bx + tx) / 2;
  if (T.pose === 'lean') { tx = bx + 52; fx = bx + 255; }   // W8: hai bạn ngồi sát nhau, lửa bên phải
  const Z = V === T.final ? CAMP_ZOOM.final : CAMP_ZOOM.rest, cx = T.pose === 'lean' ? (bx + fx) / 2 : fx;   // giãn chỗ ngồi theo cùng tỉ lệ phóng
  return { bx: cx + (bx - cx) * Z, tx: cx + (tx - cx) * Z, fx: cx + (fx - cx) * Z, Z };
}

// ---- Lớp tĩnh (nền + phần tĩnh của đạo cụ) vẽ một lần vào canvas phụ rồi chỉ chép lại mỗi khung hình ----
let campCache = { key: '', cv: null };
function campStatic(T, V, S, k) {   // k: độ phân giải của canvas đích (High-DPI), lớp tĩnh vẽ cùng độ nét
  const key = [T.name, S.final, S.loot, S.lootKind, k].join('|');
  if (campCache.key === key && campCache.cv) return campCache.cv;
  const cv2 = campCache.cv || (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(960, 470) : Object.assign(document.createElement('canvas'), { width: 960, height: 470 }));
  cv2.width = Math.round(960 * k); cv2.height = Math.round(470 * k);
  const ctx = cv2.getContext('2d'), oc = c; c = ctx;
  try {
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, 960, 470);
    c.fillStyle = T.pal.sky; c.fillRect(0, 0, 960, 470);
    ctx.translate(0, CAMP_OY);
    const s0 = { ...S, live: false };
    campLand(T, s0);
    for (const [name, ...a] of V.props) CAMP_PROPS[name](s0, ...a);
    if (S.loot > 0) campLoot(T, V, s0);
  } finally { c = oc; }
  campCache = { key, cv: cv2 };
  return cv2;
}
// Giỏ vật phẩm: chỉ hiện khi đã nhặt thật (S.loot = số vật phẩm thực tế), tối đa 6 biểu tượng; không tạo inventory, không cộng điểm.
function campLoot(T, V, S) {
  const x = V.loot || Math.min(890, S.tx + 72), y = 322, [col, kind] = T.loot, n = Math.min(6, S.loot);
  for (let j = 0; j < n; j++) {
    const jx = x - 15 + (j % 3) * 15, jy = y - 17 - Math.floor(j / 3) * 9 - (j % 2) * 3;
    if (kind === 'gem') fillD(`M${jx} ${jy - 10}L${jx + 6} ${jy} ${jx} ${jy + 7} ${jx - 6} ${jy}Z`, col);
    else if (kind === 'star') fillD(`M${jx} ${jy - 8}L${jx + 2.5} ${jy - 2} ${jx + 8} ${jy - 2} ${jx + 3.5} ${jy + 2} ${jx + 5} ${jy + 8} ${jx} ${jy + 4} ${jx - 5} ${jy + 8} ${jx - 3.5} ${jy + 2} ${jx - 8} ${jy - 2} ${jx - 2.5} ${jy - 2}Z`, col);
    else ell(jx, jy, 6, 6, col);
  }
  rr(x - 26, y - 15, 52, 16, 5, '#a88a65'); line(x - 26, y - 9, x + 26, y - 9, '#d1b58b', 2);
}

// ---- API chính: vẽ toàn bộ khu nghỉ vào ctx (960×470).
// opts: { n: số World, final: bool, t: giây (đóng băng khi tắt chuyển động), lights: bool, loot: số vật phẩm thật }
function drawCampScene(ctx, opts) {
  const T = campTheme(opts.n), V = opts.final ? T.final : T.rest, L0 = campLayout(T, V);
  const S = { ...L0, t: opts.t || 0, lights: opts.lights !== false, final: !!opts.final, loot: opts.loot | 0, lootKind: T.loot[1], variant: V, live: true };
  const oc = c, or = riding; c = ctx; riding = false;
  try {
    ctx.save();
    ctx.drawImage(campStatic(T, V, S, Math.max(1, ctx.canvas.width / 960)), 0, 0, 960, 470);
    ctx.translate(0, CAMP_OY);
    for (const [name, ...a] of V.props) CAMP_PROPS[name](S, ...a);
    if (T.land === 'water' || T.land === 'volcano') {   // gợn sóng / dung nham ở xa trôi nhẹ
      c.save(); c.globalAlpha = .9;
      for (let j = 0; j < 4; j++) { const ox = 20 + j * 235 + Math.sin(S.t * .6 + j) * 8; strokeD(`M${ox} 357q30 -6 60 0t60 0`, T.pal.ripple, 3); }
      c.restore();
    }
    const [B, G] = campPose(T, S);
    campAnimal(true, S.bx, 1, S, B);
    campAnimal(false, S.tx, -1, S, G);
    campFire(S, T.warm);
    if (T.pose === 'roast') {   // Gấu giơ que nướng về phía lửa, que lay chậm
      const a = Math.sin(S.t * Math.PI * 2 / 4) * .04;
      const L1 = (S.fx - S.bx) / S.Z - 30; c.save(); c.translate(S.bx, CAMP_G); c.scale(S.Z, S.Z); c.translate(22, -44); c.rotate(-.32 + a); line(0, 0, L1, 0, '#bda384', 3); rr(L1 - 10, -6, 14, 12, 5, '#f2dfc5'); c.restore();
    }
    if (T.pose === 'drink') {   // bình nước nhỏ trong tay Gấu, giơ lên theo nhịp
      const k = Math.max(0, Math.sin(S.t * Math.PI * 2 / 6));
      c.save(); c.translate(S.bx, CAMP_G); c.scale(S.Z, S.Z); c.translate(26, -34 - 14 * k); c.rotate(-.5 * k); rr(-6, -12, 12, 16, 4, '#a4886a'); c.restore();
    }
    if (S.final || T.pose === 'lean') {   // tim nhỏ bay bồng bềnh phía trên hai bạn
      const fy = Math.sin(S.t * Math.PI * 2 / 6) * 6, hx = T.pose === 'lean' ? S.bx + 26 * S.Z : (S.bx + S.fx) / 2;
      c.save(); c.globalAlpha = .85; c.translate(hx, CAMP_G - 117 * S.Z + fy); c.scale(S.Z * .9, S.Z * .9); fillD('M0 0C-20 -20 -37 2 0 23C37 2 20 -20 0 0Z', '#d89586'); c.restore();
    }
    for (const [kind, n] of V.fx) campFx(kind, n, S);
    ctx.restore();
  } finally { c = oc; riding = or; }
}
