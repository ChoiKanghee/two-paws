'use strict';
// Lời giải World 1 mở rộng (mockup V6): W1-01 (14 khu) và 10 khu nối thêm của W1-02…W1-05, chỉ bằng input thật (giữ phím, nhảy, kỹ năng).
// Mỗi lúc chỉ một nhân vật nhận input → cùng một kịch bản dùng được cho cả Chơi một mình lẫn hai người.
const assert = require('node:assert/strict');
const LEVELS = require('../../public/levels.js');
const SIZE = { bear: [62, 88], tiger: [40, 48] };

// Bộ thao tác cho khu thứ k của màn đang chơi. u: hoành độ tính từ mép trái khu, luôn là TÂM nhân vật.
function kit(d, k) {
  const L = LEVELS[d.s.index], X = L.cams[k];
  const cx = (s, w) => s[w].x + SIZE[w][0] / 2 - X, fy = (s, w) => s[w].y + SIZE[w][1];
  const press = (w, dir, jump = false, skill = false) => (w === 'bear' ? d.tick(dir, '', jump, false, skill, false) : d.tick('', dir, false, jump, false, skill));
  const where = () => { const s = d.s; return `khu ${k + 1} · Gấu ${Math.round(cx(s, 'bear'))},${Math.round(fy(s, 'bear'))} · Hổ ${Math.round(cx(s, 'tiger'))},${Math.round(fy(s, 'tiger'))} · cõng ${s.riding} · chết ${s.deathCount} · ${s.notice}`; };
  const loop = (what, max, body) => { for (let i = 0; i < max * 120; i++) if (body(d.s, i)) return; assert.fail(`${L.id}: không đạt "${what}" sau ${max}s (${where()})`); };
  const z = {
    d, X, k, cx, fy,
    // Đi bộ tới u; bị vật thấp chặn thì nhảy (như người chơi). Dừng khi tâm còn cách u ≤ 2 px.
    go(w, u, { max = 10, hop = true, stop } = {}) {
      let last = null, stuck = 0;
      loop(`${w} đi tới ${u}`, max, (s) => {
        const c = cx(s, w), p = s[w];
        if ((stop && stop(s)) || (Math.abs(c - u) <= 2 && p.grounded)) return true;
        stuck = last !== null && Math.abs(c - last) < .3 && p.grounded ? stuck + 1 : 0; last = c;
        press(w, Math.abs(c - u) <= 2 ? '' : c < u ? 'R' : 'L', hop && stuck >= 3); return false;
      });
    },
    // Nhảy từ chỗ đang đứng lên mặt có độ cao y, lái về u trên không; Hổ tự nhảy kép khi cú đầu không đủ cao. Đáp xong đi bộ tới đúng u trên mặt đó.
    up(w, u, y, { max = 3, wait = 0 } = {}) {
      let second = w === 'bear' || fy(d.s, w) - y < 125, t = 0;
      press(w, '', true);
      loop(`${w} nhảy lên ${u}, cao ${y}`, max, (s) => {
        const c = cx(s, w), p = s[w], f = fy(s, w);
        if (p.grounded && Math.abs(f - y) < 2) return true;
        const j = !second && p.vy > -40 && f > y - 30; if (j) second = true;
        press(w, t++ < wait * 120 || Math.abs(c - u) <= 3 ? '' : c < u ? 'R' : 'L', j); return false;
      });
      z.go(w, u, { hop: false });
    },
    onto(w, from, u, y, o) { z.go(w, from); z.up(w, u, y, o); },
    // Nhảy ngang qua chướng ngại: từ `from` bấm nhảy, giữ hướng tới khi đáp.
    over(w, from, to) { z.go(w, from); press(w, from < to ? 'R' : 'L', true); loop(`${w} nhảy qua tới ${to}`, 3, (s) => { if (s[w].grounded) return true; press(w, Math.abs(cx(s, w) - to) <= 3 ? '' : cx(s, w) < to ? 'R' : 'L'); return false; }); },
    slam(i) { press('bear', '', true); for (let n = 0; n < 24; n++) press('bear', ''); press('bear', '', false, true); z.wait((s) => s.sw[i], `công tắc dậm ${i}`, 2); z.wait((s) => s.bear.grounded, 'Gấu tiếp đất', 1); },
    dash(w = 'tiger', dir = 'R') { press(w, dir, false, true); },
    hold: press,
    wait(c, what, max = 15) { loop(what, max, (s) => { if (c(s)) return true; press('bear', ''); return false; }); },
    mount() {   // Hổ (đứng bên trái Gấu) nhảy lên đầu Gấu
      const s0 = d.s, b = cx(s0, 'bear'); if (s0.riding) return; if (Math.abs(cx(s0, 'tiger') - b) > 70 || cx(s0, 'tiger') > b) z.go('tiger', b - 60);
      press('tiger', '', true);
      loop('Hổ lên đầu Gấu', 2, (s) => { if (s.riding) return true; const c = cx(s, 'tiger'), t = cx(s, 'bear'); press('tiger', Math.abs(c - t) < 4 ? '' : c < t ? 'R' : 'L'); return false; });
    },
    ride(u, max = 12) { loop(`Gấu cõng Hổ tới ${u}`, max, (s) => { assert.ok(s.riding, `${L.id}: Hổ rơi khỏi đầu Gấu (${where()})`); if (cx(s, 'bear') >= u) return true; press('bear', 'R'); return false; }); },
    dismount(u) { press('tiger', 'R', true); loop('Hổ xuống khỏi đầu Gấu', 3, (s) => { if (s.tiger.grounded && !s.riding) return true; press('tiger', Math.abs(cx(s, 'tiger') - u) < 3 ? '' : cx(s, 'tiger') < u ? 'R' : 'L'); return false; }); },
    // Bè tự chạy thứ n của khu: đợi bè vừa ghé bờ trái, bước lên, sang bờ phải, bước xuống `out`.
    ferry(w, n, edge, out) {
      const i = L.obstacles.map((q, j) => (q.type === 'mover' && q.a[0] >= X && q.a[0] < X + 890 ? j : -1)).filter((j) => j >= 0)[n], q = L.obstacles[i]; z.go(w, edge - SIZE[w][0] / 2 - 4, { hop: false });
      z.wait((s) => s.ob[i].t === 0 && s.ob[i].wait > 1, `bè ${i} ghé bờ trái`, 25);
      z.go(w, q.a[0] - X + q.w / 2, { hop: false });
      z.wait((s) => s.ob[i].t === 1, `bè ${i} tới bờ phải`, 15);
      z.go(w, out, { hop: false });
    },
    lift() { const i = L.obstacles.findIndex((q) => q.type === 'counter' && q.a.x >= X && q.a.x < X + 890); z.wait((s) => s.ob[i].t === 1, 'đối trọng nâng Hổ'); },
    lever(i) { assert.ok(d.s.lv[i], `${L.id}: cần gạt ${i} chưa gạt (${where()})`); },
    // Cả hai tới trạm kế (Hổ trước); đích ở khu cuối.
    meet(first = 'tiger') {
      const last = k === L.cams.length - 1, u = last ? L.goal - X + 60 : L.cams[k + 1] - X + 35, done = (s) => (last ? s.won : (s.cpHit.filter(Boolean).length + s.ps.filter(Boolean).length) > k), other = first === 'tiger' ? 'bear' : 'tiger';
      if (d.s.riding) z.go('bear', u, { hop: false, stop: done, max: 14 }); else { z.go(first, u - (first === 'tiger' ? 35 : 5), { stop: done }); z.go(other, u, { stop: done }); }
      z.wait(done, last ? 'về lửa trại' : 'mở trạm kế', 2);
    },
    // Gấu đứng đọc bảng, Hổ nhập mã (puzzle i): đi dưới đất tới gốc cần nhập rồi nhảy thẳng lên.
    code(i, read) {
      z.go('bear', read);
      const q = L.puzzles[i];
      for (const sym of q.seq) {
        const p = q.pads.find((a) => a.sym === sym), u = p.x + p.w / 2 - X;
        if (fy(d.s, 'tiger') < 399) z.go('tiger', cx(d.s, 'tiger') + (u > cx(d.s, 'tiger') ? 46 : -46), { stop: (s) => s.tiger.grounded && fy(s, 'tiger') > 399 });
        z.go('tiger', u); z.up('tiger', u, p.y);
      }
      z.wait((s) => s.pz[i].ok, 'giải mã', 1);
    },
  };
  return z;
}

// Mỗi phần tử = một khu; `z.meet()` chạy sau mỗi khu.
const W1_01 = [
  (z) => { z.onto('bear', 230, 370, 345); z.go('bear', 500); z.go('tiger', 500); },
  (z) => { z.onto('tiger', 400, 526, 236); z.lever(0); z.go('tiger', 650); z.onto('bear', 200, 292, 342); z.up('bear', 397, 284); z.up('bear', 500, 236); z.go('bear', 700); },
  (z) => { z.go('bear', 140); z.go('tiger', 819); z.go('bear', 830); },
  (z) => { for (const w of ['tiger', 'bear']) for (const [a, b] of [[235, 370], [485, 625], [695, 820]]) z.over(w, a, b); },
  (z) => { z.go('bear', 190); z.mount(); z.ride(800); },
  (z) => { for (const w of ['tiger', 'bear']) { z.onto(w, 140, 243, 344); z.up(w, 360, 287); z.go(w, 415, { hop: false }); z.up(w, 545, 287); z.go(w, 800); } },
  () => {},
  (z) => { z.go('tiger', 471); z.onto('bear', 140, 251, 335); z.lift(); z.up('tiger', 654, 125); z.wait((s) => s.lv[1], 'Hổ gạt cần', 1); },
  (z) => { z.onto('bear', 130, 204, 342); z.up('bear', 339, 286); z.up('bear', 474, 230); z.slam(0); },
  (z) => { for (const w of ['tiger', 'bear']) z.ferry(w, 0, 222, 800); },
  (z) => { z.onto('tiger', 200, 300, 202); z.up('tiger', 518, 165); z.lever(2); z.onto('bear', 500, 592, 340); z.slam(1); },
  (z) => { z.go('bear', 204); z.slam(2); z.go('tiger', 100); z.go('bear', 300); z.mount(); z.ride(810); },
  (z) => {
    z.onto('bear', 100, 214, 338); z.slam(3); z.go('tiger', 428);
    z.hold('tiger', 'R', true); for (let i = 0; i < 18; i++) z.hold('tiger', 'R'); z.dash();
    z.go('tiger', 660, { hop: false }); z.up('tiger', 756, 196); z.lever(3); z.go('bear', 660);
  },
  () => {},
];
const MORE = {
  'W1-02': [
    (z) => { z.go('tiger', 725); z.lever(2); },
    (z) => { z.onto('tiger', 130, 210, 342); z.up('tiger', 340, 286); z.lever(3); },
    (z) => { z.go('bear', 193); z.go('tiger', 747); z.go('bear', 780); },
    (z) => { for (const w of ['tiger', 'bear']) z.ferry(w, 0, 210, 800); },
    (z) => { z.go('bear', 219); z.slam(0); z.go('tiger', 725); z.lever(4); },
    (z) => { z.onto('tiger', 180, 284, 193); z.lever(5); },
    (z) => z.code(1, 230),
    (z) => { z.go('bear', 201); z.go('tiger', 774); z.go('bear', 800); },
    (z) => { z.go('tiger', 436); z.lever(6); z.onto('bear', 495, 597, 339); z.slam(1); },
    (z) => { z.go('bear', 238); z.go('tiger', 430); z.go('tiger', 720); z.go('bear', 700); },
  ],
  'W1-03': [
    (z) => { z.onto('bear', 130, 214, 342); z.up('bear', 350, 286); z.up('bear', 486, 230); z.slam(0); },
    () => {},
    (z) => { z.go('tiger', 463); z.onto('bear', 140, 238, 335); z.lift(); z.up('tiger', 644, 128); z.lever(2); },
    (z) => { for (const w of ['tiger', 'bear']) { z.onto(w, 130, 229, 346); z.up(w, 300, 288); z.go(w, 392, { hop: false }); z.up(w, 545, 300); z.go(w, 800); } },
    (z) => { z.go('bear', 204); z.slam(1); z.onto('bear', 385, 463, 342); z.up('bear', 619, 281); z.slam(2); },
    (z) => { z.ferry('tiger', 0, 181, 690); z.up('tiger', 694, 206); z.lever(3); z.ferry('bear', 0, 181, 700); },
    (z) => { for (const w of ['tiger', 'bear']) for (const [a, b] of [[290, 420], [535, 660]]) z.over(w, a, b); },
    (z) => { z.go('bear', 201); z.slam(3); },
    (z) => { z.onto('tiger', 190, 287, 337); z.up('tiger', 517, 204); z.up('tiger', 649, 150); z.lever(4); z.onto('bear', 170, 286, 337); z.slam(4); },
    (z) => { z.onto('bear', 165, 255, 347); z.go('bear', 370); z.up('bear', 480, 338); z.slam(5); },
  ],
  'W1-04': [
    (z) => { z.go('bear', 223); z.onto('tiger', 390, 486, 285); z.go('bear', 790); z.go('tiger', 800); },
    (z) => { for (const w of ['tiger', 'bear']) { z.ferry(w, 0, 185, 440); z.ferry(w, 1, 547, 810); } },
    (z) => { z.go('tiger', 400); z.lever(1); z.onto('bear', 460, 558, 338); z.slam(0); },
    (z) => { z.go('tiger', 310); z.onto('bear', 120, 211, 342); z.up('bear', 347, 286); z.up('bear', 482, 230); z.go('bear', 850); z.go('tiger', 850); },
    (z) => { z.go('bear', 165); z.mount(); z.ride(760); },
    (z) => { z.go('bear', 163); z.go('tiger', 484); z.go('bear', 500); z.go('tiger', 795); z.go('bear', 810); },
    (z) => { z.go('bear', 207); z.go('tiger', 695); z.go('bear', 700); },
    (z) => { z.onto('tiger', 330, 418, 173); z.lever(2); },
    (z) => { z.go('tiger', 482); z.onto('bear', 155, 252, 335); z.lift(); z.up('tiger', 653, 140); z.lever(3); },
    (z) => { z.go('tiger', 203); z.go('bear', 377); z.go('bear', 590); z.go('tiger', 580); },
  ],
  'W1-05': [
    (z) => { z.go('bear', 197); z.slam(1); z.go('bear', 320); z.mount(); z.ride(800); },
    (z) => { z.go('tiger', 449); z.lever(1); for (const w of ['tiger', 'bear']) z.over(w, 597, 725); },
    (z) => { z.go('tiger', 620); z.up('tiger', 661, 198); z.lever(2); },
    (z) => { z.go('tiger', 446); z.onto('bear', 125, 225, 335); z.lift(); z.up('tiger', 625, 125); z.lever(3); z.go('bear', 628, { max: 12 }); z.slam(2); },
    (z) => z.code(1, 240),
    (z) => { z.go('bear', 189); z.go('tiger', 505); z.go('bear', 540); for (const w of ['tiger', 'bear']) z.ferry(w, 0, 579, 820); },
    (z) => { z.onto('bear', 115, 205, 342); z.up('bear', 341, 286); z.up('bear', 477, 230); z.slam(3); z.onto('tiger', 115, 205, 342); for (const [u, y] of [[341, 286], [477, 230], [613, 174], [747, 118]]) z.up('tiger', u, y); z.lever(4); },
    (z) => { z.go('bear', 190); z.go('tiger', 598); z.go('bear', 729); z.slam(4); },
    (z) => {
      z.onto('bear', 110, 219, 339); z.slam(5); z.go('tiger', 412);
      z.hold('tiger', 'R', true); for (let i = 0; i < 18; i++) z.hold('tiger', 'R'); z.dash();
      z.go('tiger', 660, { hop: false }); z.up('tiger', 744, 192); z.lever(5);
    },
    (z) => { z.go('bear', 194); z.onto('tiger', 280, 382, 292); z.go('bear', 690); z.go('tiger', 700); },
  ],
};
// Vật phẩm tùy chọn (pha lê): khóa = số thứ tự khu trên HUD. pre: nhặt trước khi giải khu, post: nhặt sau khi giải, alt: thay cả lời giải của khu.
const T = 'tiger', B = 'bear';
const climb = (z, w, from, steps) => { z.go(w, from); for (const [u, y] of steps) z.up(w, u, y); };
const GEMS = {
  'W1-01': {
    1: { pre: (z) => { climb(z, B, 150, [[244, 335], [394, 270]]); climb(z, T, 150, [[244, 335], [394, 270], [540, 205]]); z.go(B, 150); z.go(T, 150); } },
    7: { pre: (z) => { climb(z, B, 100, [[192, 339], [328, 278], [470, 215]]); climb(z, T, 100, [[192, 339], [328, 278], [470, 215]]); z.go(T, 609, { hop: false }); } },
    9: { pre: (z) => climb(z, T, 130, [[204, 342], [339, 286], [474, 230], [609, 174], [740, 118]]) },
  },
  'W1-02': {
    5: { post: (z) => climb(z, T, 454, [[454, 255]]) },
    6: { pre: (z) => { climb(z, B, 130, [[210, 342], [346, 286], [470, 230]]); climb(z, T, 130, [[210, 342], [346, 286], [482, 230], [610, 174]]); } },
    8: { pre: (z) => {   // từ bè nhảy lên cành giữa suối, đợi bè quay lại đúng dưới cành rồi bước xuống
      const i = 4, bx = (s) => s.ob[i].x - z.X; z.go(T, 186, { hop: false }); z.wait((s) => s.ob[i].t === 0 && s.ob[i].wait > 1, 'bè ghé bờ trái', 25); z.go(T, 290, { hop: false });
      z.wait((s) => bx(s) > 370, 'bè tới dưới cành', 5); z.up(T, 481, 218); z.wait((s) => s.ob[i].goal === 1 && s.ob[i].wait <= 0 && bx(s) > 440 && bx(s) < 470, 'bè quay lại dưới cành', 25);
      z.go(T, 575, { hop: false }); z.wait((s) => s.ob[i].t === 1, 'bè tới bờ phải', 6); z.go(T, 800, { hop: false }); },
      alt: (z) => z.ferry(B, 0, 210, 800) },
    10: { post: (z) => { z.go(T, 340, { hop: false }); z.up(T, 574, 148); } },
  },
  'W1-03': {
    5: { pre: (z) => climb(z, T, 130, [[214, 342], [350, 286], [486, 230], [678, 164]]) },
    8: { pre: (z) => climb(z, B, 130, [[229, 346], [300, 288], [376, 222]]) },
    11: { alt: (z) => { for (const w of [B, T]) { climb(z, w, 120, [[203, 342], [339, 286], [471, 230], [611, 174], [737, 118]]); z.go(w, 840); } } },
  },
  'W1-04': {
    8: { pre: (z) => { climb(z, T, 120, [[211, 342], [347, 286], [482, 230], [607, 174]]); z.go(T, 115); } },
    9: { post: (z) => { z.dismount(785); if (z.fy(z.d.s, T) > 290) z.up(T, 785, 285); } },
    12: { pre: (z) => climb(z, B, 115, [[201, 342], [337, 286]]) },
  },
  'W1-05': {
    7: { alt: (z) => { z.go(T, 449); z.lever(1); z.over(T, 597, 725); climb(z, B, 480, [[575, 339], [725, 278]]); } },
    12: { pre: (z) => climb(z, T, 115, [[205, 342], [341, 286], [477, 230], [608, 174]]) },
  },
};
// Chạy các khu mới của một màn, bắt đầu ở khu `from`. onRoom(k): móc cho test (đo giờ, Retry…).
function play(d, id, { onRoom, gems = false } = {}) {
  const L = LEVELS.find((l) => l.id === id), rooms = id === 'W1-01' ? W1_01 : MORE[id], from = L.cams.length - rooms.length;
  if (from) kit(d, from - 1).meet();   // ra khỏi khu cuối cũ, cùng tới checkpoint đầu tiên của phần mới
  rooms.forEach((run, i) => { const k = from + i; if (onRoom) onRoom(k); const z = kit(d, k); if (d.s.riding) z.dismount(z.cx(d.s, 'bear') + 60); const g = (gems && GEMS[id][k + 1]) || {}; if (g.pre) g.pre(z); (g.alt || run)(z); if (g.post) g.post(z); z.meet(); });
}
module.exports = { kit, play, W1_01, MORE, GEMS };
