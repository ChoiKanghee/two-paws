'use strict';
// Obstacle System (v0.5.1): nghiệm thu 12 cơ chế trên các màn Obstacle Lab (L01–L12) và màn dựng riêng cho test.
// - Lời giải bằng input thật ở Solo / Co-op, chạy song song engine server (game-core = Online) và client (public/game.js = Local/Solo),
//   so snapshot sau MỖI tick (Driver).
// - Luật từng cơ chế (thời gian, hitbox, trọng lượng, không lách, không kẹt) chạy trên engine client (có run() để đặt trạng thái thử);
//   server là cùng file engine.js nên đã được so khớp bởi phần lời giải và engine-parity.test.js.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver, DT } = require('./helpers/driver');
const { labLevels, labIndex } = require('./helpers/lab-solutions');
const LEVELS = require('../public/levels.js');

const client = (id) => createClientEngine({ startIndex: labIndex(id) });
const custom = (lv) => createClientEngine({ levels: [{ name: 'test', hint: '', cp: 900, skills: ['slam', 'dj', 'dash'], ...lv }] });
const dirs = (s = '') => [s.includes('L'), s.includes('R'), false];
// Chạy `sec` giây. o: { b, t: hướng giữ ('L'/'R'), jb, jt, sb, st: mảng thời điểm (giây) nhấn nhảy / kỹ năng; each(s, i): gọi sau mỗi tick }
function drive(e, sec, o = {}) {
  const n = Math.round(sec / DT), at = (list, i) => (list || []).some((t) => Math.round(t / DT) === i);
  for (let i = 0; i < n; i++) {
    e.input('bear', dirs(o.b), at(o.jb, i), at(o.sb, i));
    e.input('tiger', dirs(o.t), at(o.jt, i), at(o.st, i));
    e.step(DT);
    if (o.each && o.each(e.snapshot(), i) === false) return i;
  }
  return n;
}
// Đặt nhân vật đứng trên mặt y (mặc định nền 400). on: obKey nếu đứng trên obstacle.
function put(e, who, x, y = 400, on = -1) { e.run(`${who}.x=${x};${who}.y=${y}-${who}.h;${who}.vy=0;${who}.grounded=true;${who}.dead=0;${who}.on=${on};${who}.dash=0;${who}.slam=false`); }
const ride = (e) => e.run('riding=true;tiger.x=bear.x+(bear.w-tiger.w)/2;tiger.y=bear.y-tiger.h;tiger.on=-1;tiger.grounded=bear.grounded');
const S = (e) => e.snapshot();
const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} ≠ ${b} (±${eps})`);

// ---------------------------------------------------------------------------------------------
describe('Obstacle Lab: 12/12 cơ chế có lời giải bằng input thật (server + client khớp từng tick)', () => {
  for (const mode of ['coop', 'solo']) {
    for (const lv of labLevels(mode)) {
      it(`${mode === 'coop' ? 'Co-op (Online + Local)' : 'Solo'} · ${lv.name}`, () => {
        const d = new Driver([createGame(undefined, lv.index), createClientEngine({ startIndex: lv.index })], { solo: mode === 'solo' });
        assert.equal(d.s.index, lv.index);
        lv.run(d);
        d.expectWon(lv.index);
      });
    }
  }
});

describe('dữ liệu màn Lab: điểm xuất phát, hồi sinh và checkpoint nằm ở chỗ an toàn', () => {
  const lab = LEVELS.filter((l) => l.group === 'lab');
  it('có đủ 12 màn, mỗi màn có checkpoint, đích và mở đủ kỹ năng; không nằm trong chuỗi chơi Tutorial/Adventure', () => {
    assert.deepEqual(lab.map((l) => l.id), ['L01', 'L02', 'L03', 'L04', 'L05', 'L06', 'L07', 'L08', 'L09', 'L10', 'L11', 'L12']);
    const types = new Set(lab.flatMap((l) => l.obstacles.map((o) => o.type)));
    for (const t of ['mover', 'spikes', 'rocks', 'fragile', 'tgate', 'counter', 'seesaw', 'wind', 'flood']) assert.ok(types.has(t), t);
    assert.deepEqual(new Set(lab.flatMap((l) => l.obstacles.filter((o) => o.type === 'mover').map((o) => o.mode))), new Set(['call', 'auto', 'hold']));
    for (const l of lab) { assert.ok(l.cp && l.skills.length === 3); }
    // từ W1-01 (màn cuối Adventure) bấm "đi tiếp" không lọt vào Lab
    const g = createGame(undefined, LEVELS.findIndex((l) => l.id === 'W1-01'));
    g.setLevel(8);
    assert.equal(g.snapshot().index, 8);
  });
  it('vùng xuất phát / hồi sinh / cờ không nằm trong chông, làn đá, nước dâng, vùng gió hay đường chạy của bệ', () => {
    for (const l of lab) {
      const start = l.start || [130, 50], cps = [].concat(l.cp);
      const zones = [[start[0], start[0] + 62], [start[1], start[1] + 40], ...cps.map((c) => [c - 48, c + 48]), ...cps.map((c) => [c - 35, c + 50])];
      for (const o of l.obstacles) {
        let bad = [];
        if (o.type === 'spikes') bad = [[o.x, o.x + o.w]];
        if (o.type === 'rocks') bad = o.lanes.map((x) => [x - (o.size || 34) / 2, x + (o.size || 34) / 2]);
        if (o.type === 'flood') bad = [[o.x, o.x + o.w]];
        if (o.type === 'wind') bad = [[o.x, o.x + o.w]];
        if (o.type === 'mover') bad = [[Math.min(o.a[0], o.b[0]), Math.max(o.a[0], o.b[0]) + o.w]];
        for (const [a, b] of zones) for (const [x0, x1] of bad) assert.ok(b <= x0 || a >= x1, `${l.id}: vùng [${a},${b}] chạm ${o.type} [${x0},${x1}]`);
      }
    }
  });
  it('đứng yên 30 giây ở chỗ xuất phát: không ai gặp nạn (không vòng chết ở spawn)', () => {
    for (const l of lab) {
      const e = client(l.id);
      drive(e, 30);
      assert.equal(S(e).deathCount, 0, l.id);
    }
  });
});

// ---------------------------------------------------------------------------------------------
describe('Phase A · 01–04 bệ chuyển động dùng chung (carry, collision, tín hiệu)', () => {
  it('01 thang máy: Gấu, Hổ, Gấu cõng Hổ đều được chở lên đúng điểm cuối; không cộng độ dời hai lần cho Hổ trên đầu Gấu', () => {
    for (const who of ['bear', 'tiger', 'both']) {
      const e = client('L01');
      if (who !== 'tiger') put(e, 'bear', 320, 400, 0); else put(e, 'tiger', 330, 400, 0);
      if (who === 'both') ride(e);
      drive(e, 4);
      const s = S(e);
      assert.equal(s.ob[0].t, 1, who); assert.equal(s.ob[0].y, 150);
      if (who !== 'tiger') { assert.equal(s.bear.y + 88, 150, 'Gấu đứng đúng mặt bệ'); assert.equal(s.bear.on, 0); }
      if (who === 'tiger') assert.equal(s.tiger.y + 48, 150);
      if (who === 'both') { assert.equal(s.riding, true); assert.equal(s.tiger.y + 48, s.bear.y, 'Hổ vẫn trên đầu Gấu'); }
      assert.equal(s.deathCount, 0);
    }
  });
  it('01 thang máy: gọi bệ trống từ tầng dưới và tầng trên; nhảy khỏi bệ đang chạy như bình thường', () => {
    const e = client('L01');
    put(e, 'bear', 320, 400, 0); drive(e, 4);
    put(e, 'bear', 600, 400);   // Gấu đã sang bên kia
    put(e, 'tiger', 230);       // Hổ đứng lên nút GỌI BỆ tầng dưới (220–270)
    drive(e, 4);
    assert.equal(S(e).ob[0].t, 0, 'gọi bệ trống xuống tầng dưới');
    put(e, 'tiger', 480, 150);  // nút gọi trên đỉnh tường
    drive(e, 4);
    assert.equal(S(e).ob[0].t, 1, 'gọi bệ lên tầng trên');
    // nhảy khỏi bệ đang đi lên
    const g = client('L01');
    put(g, 'bear', 320, 400, 0); drive(g, 1.2);
    assert.ok(g.snapshot().ob[0].t > 0 && g.snapshot().ob[0].t < 1);
    let left = false, back = false;
    drive(g, 1.5, { jb: [0], each: (s) => { if (!s.bear.grounded) left = true; if (left && s.bear.grounded && s.bear.on === 0) back = true; } });
    assert.ok(left && back, 'Gấu rời bệ khi nhảy rồi đáp lại lên bệ'); assert.equal(S(g).deathCount, 0);
  });
  it('bệ đi lên mà người trên bệ sắp chạm trần: bệ dừng (không nghiền, không đẩy vào vật rắn), rời bệ thì bệ chạy tiếp', () => {
    const e = custom({ floors: [{ x: 0, w: 200 }, { x: 400, w: 560 }], walls: [{ x: 180, y: 0, w: 240, h: 100 }],
      obstacles: [{ type: 'mover', mode: 'call', a: [200, 400], b: [200, 120], w: 200, speed: 120, toB: 'p0' }], pads: [{ x: 60, w: 40, who: 'tiger' }] });
    put(e, 'bear', 260, 400, 0); put(e, 'tiger', 70);
    drive(e, 4);
    let s = S(e);
    assert.equal(s.ob[0].blk, true, 'bệ báo kẹt'); assert.ok(s.ob[0].t < 1);
    assert.ok(s.bear.y >= 100 - 1e-9, `Gấu không lọt vào trần: y=${s.bear.y}`); assert.equal(s.deathCount, 0);
    close(s.ob[0].y, 188, 1, 'bệ dừng đúng lúc đầu Gấu chạm trần');
    drive(e, 3, { b: 'L' });   // Gấu bước khỏi bệ (rơi xuống nền bên trái)
    drive(e, 3);
    s = S(e);
    assert.equal(s.ob[0].t, 1, 'không còn ai bị kẹt: bệ lên tới nơi'); assert.equal(s.ob[0].blk, false); assert.equal(s.deathCount, 0);
  });
  it('02 bệ ngang: gọi bệ TRỐNG từ bờ trái về; đứng ở mép bờ cạnh bệ đang đỗ thì không bị bệ chở đi', () => {
    const e = client('L02');
    e.run('obs[0].t=1;obs[0].goal=1;moverPos(L.obstacles[0],obs[0]);obs[0].px=obs[0].x;obs[0].py=obs[0].y');
    put(e, 'tiger', 180);   // nút GỌI BỆ bờ trái (175–215)
    drive(e, 4);
    assert.equal(S(e).ob[0].t, 0);
    // Gấu đứng vắt giữa bờ (x<220) và bệ đang đỗ; bệ được gọi sang phải → Gấu ở lại bờ
    const g = client('L02');
    put(g, 'bear', 190); put(g, 'tiger', 668);   // Hổ đứng nút phải (665–710, tính theo tâm) → gọi bệ sang
    drive(g, 4);
    assert.equal(g.snapshot().ob[0].t, 1); assert.equal(g.snapshot().bear.x, 190); assert.equal(g.snapshot().deathCount, 0);
  });
  it('03 bệ tự động: đúng chu kỳ (chạy 3,0 s, dừng 1,2 s); đứng yên trên bệ không trượt; Hổ trên đầu Gấu đi đúng một độ dời', () => {
    const e = client('L03');
    const log = [];
    let prev = null;
    drive(e, 14, { each: (s, i) => { const m = s.ob[0], st = m.t === 0 || m.t === 1 ? m.t : 'm'; if (st !== prev) log.push([st, i * DT]); prev = st; } });
    // log: [0 t0] [m] [1] [m] [0] ... — đo thời gian giữa các chuyển trạng thái
    const segs = log.slice(1).map((x, k) => [log[k][0], +(x[1] - log[k][1]).toFixed(3)]);
    const moves = segs.filter((x) => x[0] === 'm').map((x) => x[1]), dwells = segs.slice(1).filter((x) => x[0] !== 'm').map((x) => x[1]);
    assert.ok(moves.length >= 2 && dwells.length >= 2, JSON.stringify(segs));
    for (const m of moves) close(m, 3.0, 2 * DT, 'thời gian chạy');
    for (const w of dwells) close(w, 1.2, 3 * DT, 'thời gian dừng ở đầu');
    // đứng yên trên bệ suốt hai chuyến: khoảng cách tới mép bệ không đổi
    const g = client('L03');
    put(g, 'bear', 250, 400, 0); ride(g);
    const off = 250 - 220;
    drive(g, 9, { each: (s) => { assert.equal(s.bear.on, 0); close(s.bear.x - s.ob[0].x, off, 1e-6, 'Gấu trượt trên bệ'); close(s.tiger.x - s.bear.x, 11, 1e-9, 'Hổ lệch khỏi đầu Gấu'); assert.equal(s.riding, true); } });
    assert.equal(g.snapshot().deathCount, 0);
  });
  it('03 lỡ chuyến: bệ luôn quay lại, chờ ở mép là lên được chuyến sau', () => {
    const e = client('L03');
    put(e, 'bear', 157);
    let parks = 0, last = 1;
    drive(e, 12, { each: (s) => { const t = s.ob[0].t; if (t === 0 && last !== 0) parks++; last = t; } });
    assert.ok(parks >= 2, 'bệ về bờ trái nhiều lần');
  });
  it('04 bệ giữ công tắc: báo trước 0,3 s khi đổi hướng; nhả nút giữa đường thì quay về (troll) mà không ai gặp nạn', () => {
    const e = client('L04');
    put(e, 'bear', 240, 400, 0); put(e, 'tiger', 180);   // Hổ đứng lên nút trái
    let started = -1;
    drive(e, 1, { each: (s, i) => { if (started < 0 && s.ob[0].t > 0) started = i; } });
    close(started * DT, 0.3, 2 * DT, 'bệ bắt đầu chạy sau khi báo trước');
    drive(e, 0.5);
    const tMid = S(e).ob[0].t;
    put(e, 'tiger', 100);   // troll: nhả nút
    let turned = -1, maxT = 0;
    drive(e, 6, { each: (s, i) => { maxT = Math.max(maxT, s.ob[0].t); if (turned < 0 && s.ob[0].goal === 0) turned = i; } });
    close(turned * DT, 0.3, 2 * DT, 'đổi hướng sau 0,3 s báo trước'); assert.ok(maxT > tMid, 'trong lúc báo trước bệ vẫn đi tiếp');
    const s = S(e);
    assert.equal(s.ob[0].t, 0); assert.equal(s.bear.on, 0, 'Gấu vẫn đứng trên bệ'); assert.equal(s.deathCount, 0);
  });
  it('04 giữ/nhả nút liên tục (troll) không làm sai trạng thái; sau cùng bệ về đúng chỗ theo nút', () => {
    const e = client('L04');
    put(e, 'bear', 240, 400, 0);
    for (let k = 0; k < 40; k++) { put(e, 'tiger', k % 2 ? 100 : 180); drive(e, 0.07 + (k % 3) * 0.03); const m = S(e).ob[0]; assert.ok(m.t >= 0 && m.t <= 1 && [0, 1].includes(m.goal) && m.warn >= 0); }
    put(e, 'tiger', 100); drive(e, 6);
    assert.equal(S(e).ob[0].t, 0); assert.equal(S(e).ob[0].warn, 0);
    put(e, 'tiger', 180); drive(e, 6);
    assert.equal(S(e).ob[0].t, 1); assert.equal(S(e).bear.on, 0); assert.equal(S(e).deathCount, 0);
  });
  it('bệ chéo (a→b khác cả x lẫn y): người đứng yên đi theo đúng đường chéo, không rơi', () => {
    const e = custom({ obstacles: [{ type: 'mover', mode: 'auto', a: [200, 330], b: [500, 200], w: 100, speed: 100, dwell: .5 }] });
    put(e, 'bear', 220, 330, 0);
    drive(e, 9, { each: (s) => { assert.equal(s.bear.on, 0); close(s.bear.x - s.ob[0].x, 20, 1e-6, 'lệch ngang'); close(s.bear.y + 88, s.ob[0].y, 1e-6, 'lệch dọc'); } });
  });
  it('Dash và Slam trên bệ đang chạy: Dash đi đúng tầm so với bệ; Slam đáp xuống bệ đang đi lên không lọt qua', () => {
    const e = client('L03');
    put(e, 'tiger', 222, 400, 0);
    drive(e, 1.3);   // bệ bắt đầu chạy
    const a = S(e);
    drive(e, 0.19, { st: [0] });
    const b = S(e);
    close((b.tiger.x - a.tiger.x) - (b.ob[0].x - a.ob[0].x), 560 * 0.18, 6, 'Dash trên bệ (so với bệ)');
    // Slam xuống thang máy đang đi lên
    const g = client('L01');
    put(g, 'tiger', 320, 400, 0); drive(g, 1.0);   // Hổ gọi bệ đi lên (ride)
    g.run('bear.x=330;bear.y=40;bear.vy=0;bear.grounded=false;bear.on=-1');
    let landed = false;
    drive(g, 1.2, { sb: [0.05], each: (s) => { if (s.bear.grounded && s.bear.on === 0) landed = true; } });
    assert.ok(landed, 'Gấu Slam đáp đúng lên bệ'); assert.equal(g.snapshot().deathCount, 0);
  });
  it('nút giữ không giữ trạng thái "ma": nhảy khỏi nút, rời nút, gặp nạn, ngắt kết nối (release) đều tắt nút', () => {
    const e = client('L04');
    put(e, 'bear', 40); put(e, 'tiger', 180); drive(e, 0.1);
    assert.equal(S(e).pad[0], true);
    drive(e, 0.15, { jt: [0] });
    assert.equal(S(e).pad[0], false, 'đang nhảy');
    drive(e, 1.2);
    assert.equal(S(e).pad[0], true, 'đáp lại lên nút');
    e.run("kill(tiger,'x')"); drive(e, 0.05);
    assert.equal(S(e).pad[0], false, 'gặp nạn');
    // Online: server thả phím của người mất kết nối → nhân vật không tự đi tiếp
    const g = createGame(undefined, labIndex('L04'));
    g.input('tiger', [false, true, false], false, false);
    for (let i = 0; i < 30; i++) g.step(DT);
    const x0 = g.snapshot().tiger.x;
    g.release('tiger');
    for (let i = 0; i < 60; i++) g.step(DT);
    assert.equal(g.snapshot().tiger.x, x0, 'không kẹt phím sau release');
  });
});

// ---------------------------------------------------------------------------------------------
describe('Phase B · 05–08 bẫy và cơ cấu (cảnh báo, hitbox, hẹn giờ, phục hồi)', () => {
  it('05 chông: đang bật thì chạm là hồi sinh; đã thu thì không chết; rời nút có 0,6 s báo trước rồi mới nguy hiểm', () => {
    const e = client('L05');
    put(e, 'bear', 400); drive(e, 0.02);
    assert.equal(S(e).deathCount, 1, 'chạm chông đang bật');
    const g = client('L05');
    put(g, 'tiger', 210); drive(g, 0.3);
    assert.ok(g.snapshot().ob[0].k <= 0);
    put(g, 'bear', 400); drive(g, 2);
    assert.equal(g.snapshot().deathCount, 0, 'chông đã thu');
    put(g, 'tiger', 100);   // rời nút khi Gấu còn giữa bãi
    let died = -1;
    drive(g, 1.5, { each: (s, i) => { if (died < 0 && s.deathCount) { died = i; assert.equal(s.ob[0].k, 1, 'chết đúng lúc chông bật hẳn'); } } });
    close(died * DT, 0.6 + 0.1, 3 * DT, 'thời điểm nguy hiểm sau báo trước');
    // nút bờ phải cũng hạ được chông
    const r = client('L05'); put(r, 'tiger', 660); drive(r, 0.3); assert.ok(r.snapshot().ob[0].k <= 0);
  });
  it('05 chông theo chu kỳ (cycle): bật 1 s → thu 1 s → báo 0,5 s → bật; chỉ chết khi bật', () => {
    const e = custom({ obstacles: [{ type: 'spikes', x: 300, w: 200, cycle: [1, 1], warn: .5 }] });
    const ph = [];
    drive(e, 5, { each: (s, i) => { if (!ph.length || ph[ph.length - 1][0] !== s.ob[0].ph) ph.push([s.ob[0].ph, i * DT]); } });
    assert.deepEqual(ph.map((p) => p[0]).slice(0, 6), [0, 1, 2, 0, 1, 2]);
    close(ph[1][1], 1, 2 * DT, 'bật'); close(ph[2][1] - ph[1][1], 1, 2 * DT, 'thu'); close(ph[3][1] - ph[2][1], .5, 2 * DT, 'báo');
    const g = custom({ obstacles: [{ type: 'spikes', x: 300, w: 200, cycle: [1, 1], warn: .5 }] });
    drive(g, 1.2); put(g, 'bear', 360); drive(g, 1.1);
    assert.equal(g.snapshot().deathCount, 0, 'đứng khi chông thu và lúc báo trước');
    drive(g, 0.45);
    assert.equal(g.snapshot().deathCount, 1, 'chông bật lại');
  });
  it('06 đá rơi: chu kỳ cố định (không random), mẫu làn lặp lại, báo trước 1 s; hitbox chỉ khi đá đang rơi và trùng viên đá', () => {
    const e = client('L06');
    const cycles = [];
    drive(e, 14, { each: (s) => { const m = s.ob[0]; if (m.ph === 2 && cycles[cycles.length - 1] !== m.cyc) cycles.push(m.cyc); } });
    assert.ok(cycles.length >= 4);
    const lanes = cycles.map((k) => e.run(`rockLanes(L.obstacles[0],{cyc:${k}}).join()`));
    assert.deepEqual(lanes.slice(0, 4), ['0,2,4', '1,3', '0,2,4', '1,3']);
    // báo trước: từ lúc vào ph 1 tới lúc rơi đúng 1 s
    const g = client('L06');
    let w0 = -1, f0 = -1;
    drive(g, 4, { each: (s, i) => { if (w0 < 0 && s.ob[0].ph === 1) w0 = i; if (f0 < 0 && s.ob[0].ph === 2) f0 = i; } });
    close((f0 - w0) * DT, 1, 2 * DT, 'báo trước');
    // đứng dưới làn 260 (đợt đầu rơi làn 0,2,4): chết khi đá chạm người, và đá lúc đó trùng thân Gấu
    const h = client('L06');
    put(h, 'bear', 229);
    let hit = null;
    drive(h, 4, { each: (s) => { if (!hit && s.deathCount) hit = s; } });
    assert.ok(hit, 'đá rơi trúng'); assert.equal(hit.ob[0].ph, 2);
    const ry = Math.min(hit.ob[0].ry, 400 - 34);
    assert.ok(ry + 34 - 3 > 312 && ry + 3 < 400, `viên đá (y ${ry}) chồng lên thân Gấu (312–400)`);
    // đá đã nằm trên đất: không còn hitbox
    const k = client('L06');
    drive(k, 0.01); k.run('obs[0].ph=3;obs[0].t=.35;obs[0].ry=400');
    put(k, 'bear', 229); drive(k, 1.4);
    assert.equal(k.snapshot().deathCount, 0);
  });
  it('06 đá rơi: trú dưới mái che 20 s không sao (làn giữa dừng trên mái); cả Gấu và Hổ tránh được', () => {
    const e = client('L06');
    put(e, 'bear', 400); put(e, 'tiger', 415);
    drive(e, 20);
    assert.equal(S(e).deathCount, 0);
    assert.equal(e.run('rockStop(L.obstacles[0],430)'), 262, 'làn giữa dừng trên mái');
  });
  it('07 sàn dễ vỡ: Gấu làm vỡ nhanh hơn Hổ (0,85 s / 3 s; cõng nhau ≈ 0,66 s); vỡ thì mất va chạm; Slam phá ngay', () => {
    const timeToBreak = (setup) => { const e = client('L07'); setup(e); let t = -1; drive(e, 4, { each: (s, i) => { if (t < 0 && s.ob[1].ph !== 0) t = i * DT; } }); return t; };
    close(timeToBreak((e) => put(e, 'bear', 329, 400)), .85, 2 * DT, 'Gấu');
    close(timeToBreak((e) => put(e, 'tiger', 330, 400)), 3, 2 * DT, 'Hổ');
    close(timeToBreak((e) => { put(e, 'bear', 329, 400); ride(e); }), 1 / (1 / .85 + 1 / 3), 2 * DT, 'Gấu cõng Hổ');
    // vỡ rồi thì người đứng trên rơi
    const e = client('L07');
    put(e, 'tiger', 330, 400); drive(e, 3.1);
    assert.ok(S(e).tiger.y > 352 || S(e).tiger.dead, 'Hổ rơi khi sàn sập');
    // Slam phá ngay
    const g = client('L07');
    g.run('bear.x=329;bear.y=150;bear.vy=0;bear.grounded=false;bear.on=-1');
    let broke = -1;
    drive(g, 1, { sb: [0], each: (s, i) => { if (broke < 0 && s.ob[1].ph === 1) broke = i; } });
    assert.ok(broke >= 0 && broke * DT < 0.35, 'Slam phá sàn ngay khi đáp');
  });
  it('07 sàn mọc lại sau 3 s (không mọc khi có người chắn chỗ); Retry Checkpoint trả sàn nguyên vẹn', () => {
    const e = client('L07');
    e.run('fragileBreak(obs[2])');
    drive(e, 0.35 + 3 + 0.05);
    assert.equal(S(e).ob[2].ph, 0, 'mọc lại');
    e.run('fragileBreak(obs[2])'); drive(e, 0.36);
    e.run('tiger.x=390;tiger.y=380;tiger.vy=0;tiger.dead=0');   // Hổ đang lọt giữa chỗ sàn
    e.run('obs[2].t=0.01'); e.step(DT);
    e.run('tiger.x=390;tiger.y=380;tiger.vy=0'); e.step(DT);
    assert.equal(S(e).ob[2].ph, 2, 'không mọc lại đè lên Hổ');
    // Retry
    const g = client('L07');
    g.run('cpHit=[true];checkpoint=true;cpSnap=puzzleState()');
    for (let j = 0; j < 6; j++) g.run(`fragileBreak(obs[${j}])`);
    g.retry();
    assert.ok(g.snapshot().ob.every((o) => o.ph === 0 && o.k === 0));
  });
  it('08 cửa hẹn giờ: rời nút còn 3 s rồi đóng; không đóng khi có người trong khung cửa; Dash không xuyên cửa đóng', () => {
    const e = client('L08');
    put(e, 'bear', 300); drive(e, 0.1);
    assert.equal(S(e).ob[0].open, true);
    put(e, 'bear', 120);
    let shut = -1;
    drive(e, 4, { each: (s, i) => { if (shut < 0 && !s.ob[0].open) shut = i; } });
    close(shut * DT, 3, 2 * DT, 'đóng sau 3 s');
    // có người trong khung cửa lúc hết giờ
    const g = client('L08');
    put(g, 'bear', 300); drive(g, 0.1); put(g, 'tiger', 553);
    put(g, 'bear', 120); drive(g, 5);
    assert.equal(g.snapshot().ob[0].open, true, 'chờ Hổ ra khỏi khung cửa');
    put(g, 'tiger', 800); drive(g, 0.05);
    assert.equal(g.snapshot().ob[0].open, false, 'Hổ ra khỏi khung cửa thì đóng'); assert.equal(g.snapshot().deathCount, 0);
    // Dash / nhảy kép + Dash vào cửa đóng
    for (let k = 0; k < 12; k++) {
      const h = client('L08');
      put(h, 'tiger', 420 + k * 8);
      drive(h, 2, { t: 'R', jt: k % 2 ? [0, 0.3] : [], st: [0.1 + k * 0.02, 1.3] });
      assert.ok(h.snapshot().tiger.x + 40 <= 560 + 1e-9, `Hổ lọt qua cửa: ${h.snapshot().tiger.x}`);
    }
  });
});

// ---------------------------------------------------------------------------------------------
describe('Phase C · 09–12 phối hợp nâng cao (trọng lượng, lực, combo kỹ năng, nước dâng)', () => {
  it('09 đối trọng: trọng lượng Gấu 3, Hổ 1, Gấu cõng Hổ 4; đi tới cuối rồi đứng yên (không dao động); rời bệ thì về cân bằng', () => {
    const e = client('L09');
    put(e, 'bear', 220, 330, 0); drive(e, 0.02);
    assert.equal(e.run('obLoad(0,0)'), 3);
    ride(e); drive(e, 0.02);
    assert.equal(e.run('obLoad(0,0)'), 4);
    e.run('riding=false'); put(e, 'tiger', 100);
    drive(e, 4);
    const t1 = S(e).ob[0];
    assert.equal(t1.t, 1);
    drive(e, 2, { each: (s) => assert.equal(s.ob[0].t, 1, 'dao động') });
    assert.equal(S(e).bear.y + 88, 400);
    put(e, 'bear', 400); drive(e, 4);
    drive(e, 2, { each: (s) => assert.equal(s.ob[0].t, 0) });
    // Hổ một mình trên bệ A: bệ A hạ (Hổ nhẹ cũng đủ vì bên kia trống)
    const g = client('L09');
    put(g, 'tiger', 230, 330, 0); drive(g, 4);
    assert.equal(g.snapshot().ob[0].t, 1); assert.equal(g.run('obLoad(0,0)'), 1);
  });
  it('09 đối trọng: `lock` chốt hai bệ tại chỗ, nhả chốt thì chạy theo tải', () => {
    const e = custom({ pads: [{ x: 700, w: 40, who: 'any' }],
      obstacles: [{ type: 'counter', a: { x: 200, w: 100, y: 330, d: 70 }, b: { x: 400, w: 80, y: 330, d: 70 }, lock: 'p0' }] });
    put(e, 'tiger', 705); drive(e, 0.02);   // nút cập nhật sau obstacle trong tick: chốt có hiệu lực từ tick sau
    put(e, 'bear', 220, 330, 0);
    drive(e, 3);
    assert.equal(S(e).ob[0].t, 0); assert.equal(S(e).ob[0].lock, true);
    put(e, 'tiger', 600); drive(e, 3);
    assert.equal(S(e).ob[0].t, 1); assert.equal(S(e).ob[0].lock, false);
  });
  it('09 không lách: Hổ một mình (nhảy kép, Dash, đứng bệ A) và Gấu cõng Hổ đều không gạt được cần; Gấu không vào được giếng', () => {
    let tries = 0;
    for (let j2 = 0.1; j2 <= 0.5; j2 += 0.1) for (const st of [[], [0.2], [0.45]]) {
      const e = client('L09');
      put(e, 'tiger', 14);
      drive(e, 2.5, { t: 'L', jt: [0, j2], st });
      assert.equal(S(e).lv[0], false, 'Hổ tự gạt cần trong giếng'); tries++;
    }
    // Hổ đứng bệ A cho B lên, rồi chạy vào giếng nhảy lên
    for (let d = 0; d <= 0.6; d += 0.2) {
      const e = client('L09');
      put(e, 'tiger', 230, 330, 0); drive(e, 3.2);
      drive(e, 3, { t: 'L', jt: [1.0 + d, 1.3 + d], st: [1.5 + d] });
      assert.equal(S(e).lv[0], false); tries++;
    }
    // Gấu cõng Hổ sát giếng, Gấu nhảy, Hổ nhảy khỏi đầu + nhảy kép + Dash
    for (let k = 0; k < 6; k++) {
      const e = client('L09');
      put(e, 'bear', 82); ride(e);
      drive(e, 2.5, { b: 'L', t: 'L', jb: [0], jt: [0.2 + k * 0.05, 0.5 + k * 0.05], st: [0.6] });
      assert.equal(S(e).lv[0], false);
      tries++;
    }
    const g = client('L09');
    put(g, 'bear', 120); drive(g, 2, { b: 'L', jb: [0.1, 0.8] });
    assert.ok(g.snapshot().bear.x >= 80, 'Gấu không chui vào giếng');
    assert.ok(tries > 20);
  });
  it('10 bập bênh: chỉ phóng khi Gấu SLAM vào đầu đang ở trên và Hổ đứng đầu kia; đáp thường hoặc dậm lần hai không phóng', () => {
    const setup = () => { const e = client('L10'); put(e, 'tiger', 530, 370, 1); drive(e, 1.5); assert.equal(S(e).ob[0].tilt, -1); return e; };
    // đáp thường (không Slam): đầu trái hạ dần, Hổ được nâng chậm, không bay
    const a = setup();
    a.run('bear.x=300;bear.y=200;bear.vy=0;bear.grounded=false;bear.on=-1');
    let minVy = 0;
    drive(a, 2, { each: (s) => { minVy = Math.min(minVy, s.tiger.vy); } });
    assert.equal(minVy, 0, 'không phóng khi không Slam'); assert.equal(S(a).ob[0].tilt, 1, 'nghiêng theo trọng lượng');
    // Slam khi đầu trái đã ở dưới: không phóng
    a.run('bear.y=150;bear.vy=0;bear.grounded=false;bear.on=-1');
    drive(a, 1.5, { sb: [0.05], each: (s) => { minVy = Math.min(minVy, s.tiger.vy); } });
    assert.equal(minVy, 0, 'đầu đã hạ thì Slam không phóng');
    // đúng điều kiện: phóng một lần, vận tốc đúng cấu hình, còn nhảy kép và Dash
    const b = setup();
    b.run('bear.x=300;bear.y=150;bear.vy=0;bear.grounded=false;bear.on=-1');
    let launch = null, launches = 0, prevG = true;
    drive(b, 0.6, { sb: [0.05], each: (s) => { if (prevG && !s.tiger.grounded && s.tiger.vy < -800) { launches++; launch = launch || s; } prevG = s.tiger.grounded; } });
    assert.equal(launches, 1); close(launch.tiger.vy, -840 + 1050 * DT, 1e-6, 'vận tốc phóng'); assert.equal(launch.tiger.aj, 0); assert.equal(launch.tiger.ad, 0);
    // còn nhảy kép sau khi được phóng
    const c = setup();
    c.run('bear.x=300;bear.y=150;bear.vy=0;bear.grounded=false;bear.on=-1');
    drive(c, 0.4, { sb: [0.05] });
    drive(c, 0.05, { jt: [0] });
    assert.equal(S(c).tiger.aj, 1, 'nhảy kép sau khi được phóng');
    // không có Hổ: Slam vẫn sập bập bênh nhưng không phóng ai, không lỗi
    const d = client('L10');
    d.run('bear.x=300;bear.y=150;bear.vy=0;bear.grounded=false;bear.on=-1');
    drive(d, 1, { sb: [0.05] });
    assert.equal(d.snapshot().ob[0].tilt, 1); assert.equal(d.snapshot().deathCount, 0);
  });
  it('10 bập bênh: đầu bên kia bị trần chặn thì Slam không sập/không phóng; nghiêng dần cũng dừng khi Hổ chạm trần (không xuyên trần)', () => {
    const e = custom({ walls: [{ x: 440, y: 0, w: 120, h: 300 }], obstacles: [{ type: 'seesaw', x: 420, y: 370, len: 300, amp: 26, launch: 840 }] });
    put(e, 'tiger', 500, 370, 1); drive(e, 1.5);
    assert.equal(S(e).ob[0].tilt, -1);
    e.run('bear.x=300;bear.y=150;bear.vy=0;bear.grounded=false;bear.on=-1');
    let minVy = 0, tilt1 = null;
    drive(e, 3, { sb: [0.05], each: (s) => { minVy = Math.min(minVy, s.tiger.vy); assert.ok(s.tiger.y >= 300 - 1e-9, `Hổ lọt vào trần: ${s.tiger.y}`); if (s.bear.grounded && tilt1 === null) tilt1 = s.ob[0].tilt; } });
    const s = S(e);
    assert.equal(minVy, 0, 'không phóng'); assert.ok(tilt1 < -0.9, 'Slam bị chặn: không sập tức thì');
    close(s.ob[0].yr - 48, 300, 1, 'nghiêng dần tới khi đầu Hổ chạm trần rồi dừng'); assert.equal(s.deathCount, 0);
  });
  it('10 không lách: Hổ một mình (nhảy kép + Dash) và Gấu cõng Hổ cùng nhảy đều không lên được bục cần gạt', () => {
    let tries = 0;
    for (let j2 = 0.15; j2 <= 0.55; j2 += 0.1) for (const st of [[], [0.3], [0.6]]) {
      const e = client('L10');
      put(e, 'tiger', 530, 370, 1); drive(e, 1.5);
      drive(e, 2.5, { t: 'R', jt: [0, j2], st });
      assert.equal(S(e).lv[0], false); tries++;
    }
    for (let k = 0; k < 8; k++) for (const x of [380, 446]) {   // Gấu không vào được dưới giếng (vách chạm xuống y 316): đứng sát vách nhất có thể
      const e = client('L10');
      put(e, 'bear', x, 400); ride(e);
      drive(e, 3, { b: 'R', t: 'R', jb: [0.05], jt: [0.2 + k * 0.04, 0.55 + k * 0.04], st: [0.7] });
      assert.equal(S(e).lv[0], false); tries++;
    }
    assert.ok(tries >= 30);
  });
  it('11 quạt gió: Hổ một mình không qua (kể cả nhảy kép + Dash liên tục 20 s); Gấu một mình qua được; Dash giữ nguyên tầm', () => {
    const e = client('L11');
    put(e, 'tiger', 250);
    const jt = [], st = [];
    for (let t = 0; t < 20; t += 1.1) { jt.push(t, t + 0.3); st.push(t + 0.45); }
    let maxX = 0;
    drive(e, 20, { t: 'R', jt, st, each: (s) => { maxX = Math.max(maxX, s.tiger.x); } });
    assert.ok(maxX + 40 < 640, `Hổ tự qua vùng gió: ${maxX}`);
    assert.equal(S(e).deathCount, 0, 'gió không đẩy vào chỗ chết');
    const g = client('L11');
    put(g, 'bear', 260);
    drive(g, 6, { b: 'R' });
    assert.ok(g.snapshot().bear.x > 640, 'Gấu nặng đi ngược gió được');
    // Dash trên đất trong gió: tầm như ngoài gió
    const h = client('L11');
    put(h, 'tiger', 450);
    const x0 = S(h).tiger.x;
    drive(h, 0.18, { t: 'R', st: [0] });
    const x1 = S(h).tiger.x;
    close(x1 - x0, 560 * 0.18, 2.5, 'tầm Dash');
  });
  it('11 Gấu chắn gió: Hổ đứng sau lưng Gấu (phía cuối gió) không bị đẩy; đứng trước Gấu thì bị đẩy; nút TẮT QUẠT tắt gió', () => {
    const e = client('L11');
    put(e, 'bear', 450); put(e, 'tiger', 400);
    drive(e, 0.25);
    assert.equal(S(e).tiger.x, 400, 'được che');
    assert.ok(S(e).bear.x < 450, 'Gấu vẫn chịu gió nhẹ');
    const g = client('L11');
    put(g, 'bear', 450); put(g, 'tiger', 540);
    drive(g, 0.5);
    assert.ok(g.snapshot().tiger.x < 520, 'đứng trước Gấu bị đẩy');
    const h = client('L11');
    put(h, 'bear', 200); drive(h, 0.1);
    assert.equal(S(h).ob[0].on, false);
    put(h, 'tiger', 260); drive(h, 3, { t: 'R' });
    assert.ok(S(h).tiger.x > 640, 'quạt tắt: Hổ đi qua');
  });
  it('11 gió dọc (thổi lên): Hổ bay lên tới giới hạn tốc độ, Gấu nặng không bay; Gấu đứng dưới che cho Hổ', () => {
    const lv = { obstacles: [{ type: 'wind', x: 300, y: 0, w: 120, h: 400, fy: -2200 }] };
    const e = custom(lv);
    put(e, 'tiger', 340);
    let minVy = 0;
    drive(e, 1.5, { each: (s) => { minVy = Math.min(minVy, s.tiger.vy); } });
    assert.ok(S(e).tiger.y < 300, 'Hổ được thổi lên'); assert.ok(minVy >= -330 - 1e-9, 'giới hạn tốc độ đi lên');
    const g = custom(lv);
    put(g, 'bear', 330); drive(g, 1.5);
    assert.equal(g.snapshot().bear.y, 312, 'Gấu không bay');
    put(g, 'tiger', 340, 312); g.run('tiger.grounded=false');   // Hổ ngay trên đầu... tách khỏi cõng
    g.run('riding=false;detach=1');
    drive(g, 0.05);
    assert.equal(g.run('windAt(tiger)[1]'), 0, 'Gấu ở dưới che gió cho Hổ');
  });
  it('12 nước dâng: báo 1,5 s → dâng 20 px/s tới mức 280 → giữ 6 s → rút 60 px/s; mức nước và hitbox khớp nhau', () => {
    const e = client('L12');
    put(e, 'bear', 225);   // dẫm nút KÍCH HOẠT rồi rời đi
    const marks = {};
    drive(e, 16, { each: (s, i) => { const m = s.ob[0]; if (!(m.ph in marks)) marks[m.ph] = [i * DT, m.lv]; if (i === 5) put(e, 'bear', 100); } });
    close(marks[2][0] - marks[1][0], 1.5, 2 * DT, 'báo trước');
    close(marks[3][0] - marks[2][0], 120 / 20, 3 * DT, 'thời gian dâng'); assert.equal(marks[3][1], 280);
    close(marks[4][0] - marks[3][0], 6, 2 * DT, 'giữ mức tối đa');
    assert.equal(S(e).ob[0].ph, 0); assert.equal(S(e).ob[0].lv, 400);
    // hitbox: Hổ dưới nước nông > 4 px thì ngã; Gấu chịu tới 0,72 × 88 px
    for (const [who, x, limit] of [['tiger', 300, 4], ['bear', 300, 88 * .72]]) {
      const g = client('L12');
      put(g, who, x); g.run("obs[0].ph=2;obs[0].et=true");
      let at = null;
      drive(g, 8, { each: (s) => { if (!at && s.deathCount) at = s.ob[0].lv; } });
      assert.ok(at !== null, who + ' gặp nạn khi nước dâng'); close(400 - at, limit, 20 * DT + 1e-6, who + ' ngưỡng sâu');
    }
    // bục an toàn: Gấu trên bục thấp, Hổ trên bục cao — qua hết mức tối đa
    const h = client('L12');
    put(h, 'bear', 350, 330); put(h, 'tiger', 528, 240);   // Hổ đứng bục cao, ngoài nút VAN XẢ (490–540)
    h.run("obs[0].ph=2;obs[0].et=true");
    drive(h, 10);
    assert.equal(S(h).deathCount, 0); assert.equal(S(h).ob[0].lv, 280);
  });
  it('12 van xả rút nước ngay; nút KÍCH HOẠT đang giữ không tự kích hoạt lại; chết đuối thì hồi sinh ngoài vùng nước, không kẹt', () => {
    const e = client('L12');
    put(e, 'bear', 225); drive(e, 3);   // vẫn đứng trên nút kích hoạt
    put(e, 'tiger', 500, 240); drive(e, 0.05);
    assert.equal(S(e).ob[0].ph, 4, 'van xả');
    drive(e, 4);
    assert.equal(S(e).ob[0].ph, 0);
    drive(e, 3);
    assert.equal(S(e).ob[0].ph, 0, 'nút đang giữ không kích hoạt lại (chỉ sườn lên)');
    // cả hai chết đuối → hồi sinh ở đầu màn (ngoài vùng nước) và an toàn trong lúc nước còn cao
    const g = client('L12');
    put(g, 'bear', 300); put(g, 'tiger', 400); g.run("obs[0].ph=2;obs[0].et=true");
    drive(g, 6);
    const d0 = g.snapshot().deathCount;
    assert.ok(d0 >= 2);
    drive(g, 20);
    assert.equal(g.snapshot().deathCount, d0, 'không chết lặp lại sau hồi sinh'); assert.equal(g.snapshot().ob[0].ph, 0, 'nước tự rút (hold)');
  });
});

// ---------------------------------------------------------------------------------------------
describe('Retry Checkpoint, Restart và snapshot Online cho obstacle', () => {
  it('Retry khôi phục vị trí bệ/đối trọng như lúc mở cờ; bẫy về pha an toàn (đá nghỉ, nước rút, sàn nguyên, cửa đóng); Restart về trạng thái đầu', () => {
    // bệ ngang: mở cờ khi bệ ở bờ phải, sau đó gọi bệ về → Retry trả bệ về bờ phải
    const e = client('L02');
    e.run('obs[0].t=1;obs[0].goal=1;moverPos(L.obstacles[0],obs[0]);cpHit=[true];checkpoint=true;cpSnap=puzzleState()');
    put(e, 'tiger', 180); drive(e, 4);
    assert.equal(S(e).ob[0].t, 0);
    e.retry();
    let s = S(e);
    assert.equal(s.ob[0].t, 1); assert.equal(s.ob[0].x, 520); assert.equal(s.bear.on, -1);
    assert.equal(s.bear.x, 760 - 35); assert.equal(s.tiger.x, 770);
    // đối trọng
    const g = client('L09');
    put(g, 'bear', 220, 330, 0); drive(g, 4);
    g.run('cpHit=[true];checkpoint=true;cpSnap=puzzleState()');
    put(g, 'bear', 400); drive(g, 4);
    assert.equal(g.snapshot().ob[0].t, 0);
    g.retry();
    assert.equal(g.snapshot().ob[0].t, 1); assert.equal(g.snapshot().ob[0].ya, 400);
    // bẫy: đá giữa lúc rơi, nước đang dâng, cửa đang mở → về pha an toàn
    for (const [id, mid, ok] of [
      ['L06', 'obs[0].ph=2;obs[0].ry=200;obs[0].vy=500', (o) => o[0].ph === 0 && o[0].ry === 18],
      ['L12', 'obs[0].ph=3;obs[0].lv=280;obs[1].open=true;obs[1].t=.6', (o) => o[0].ph === 0 && o[0].lv === 400 && !o[1].open],
      ['L05', 'obs[0].ph=2;obs[0].t=.3;obs[0].k=0', (o) => o[0].ph === 0 && o[0].k === 1],
      ['L08', 'obs[0].open=true;obs[0].t=2', (o) => !o[0].open && o[0].t === 0],
    ]) {
      const r = client(id);
      r.run('cpHit=[true];checkpoint=true;cpSnap=puzzleState()');
      r.run(mid); r.retry();
      assert.ok(ok(r.snapshot().ob), id + ' ' + JSON.stringify(r.snapshot().ob));
    }
    // Restart: mọi obstacle về trạng thái đầu
    for (const lv of LEVELS.filter((l) => l.group === 'lab')) {
      const a = client(lv.id), fresh = JSON.stringify(a.snapshot().ob);
      drive(a, 5, { b: 'R', t: 'R', jt: [0.5], sb: [1] });
      a.reset();
      assert.equal(JSON.stringify(a.snapshot().ob), fresh, lv.id);
    }
  });
  it('Online: client dựng lại đúng trạng thái obstacle từ snapshot của server (loadState) suốt lời giải của cả 12 màn', () => {
    for (const lv of labLevels('coop')) {
      const server = createGame(undefined, lv.index), view = createClientEngine({ startIndex: lv.index });
      let n = 0;
      const mirror = { input: (...a) => server.input(...a), step: (dt) => {
        server.step(dt);
        if (++n % 4 === 0) { const s = server.snapshot(); view.run(`loadState(${JSON.stringify(s)})`); assert.deepStrictEqual({ ...view.snapshot(), keys: 0 }, { ...s, keys: 0 }, `${lv.id} tick ${n}`); }   // keys: phím do client giữ, không nằm trong loadState
      }, snapshot: () => server.snapshot(), next: () => server.next(), retry: () => server.retry(), setLevel: (i) => server.setLevel(i) };
      const d = new Driver([mirror]);
      lv.run(d);
      assert.equal(d.s.won, true, lv.id);
    }
  });
});
