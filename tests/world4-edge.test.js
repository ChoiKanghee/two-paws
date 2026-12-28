'use strict';
// World 4: tình huống giữa chừng mà lời giải thẳng không chạm tới. Chạy lời giải thật (cả đường phụ) và cứ vài giây:
//   · một máy khác dựng lại trận từ snapshot (nối lại / tải lại trang) đúng lúc bè đang chạy, van đang xoay, nước đang dâng … rồi nhận cùng phím: không được lệch;
//   · một bản sao bấm Chơi lại rồi đứng yên: không chết ngay sau hồi sinh, không mất sổ điểm.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const SOL = require('./helpers/w4-solutions');
const LEVELS = require('../public/levels.js');

const NO = [false, false, false];
const still = (s) => { const { bear: b, tiger: t } = s; return [b.x, b.y, t.x, t.y].every(Number.isFinite) && b.x > -1 && t.x > -1; };
for (const L of LEVELS.filter((l) => l.group === 'w4')) describe(`${L.id}: giữa chừng`, () => {
  const I = LEVELS.indexOf(L), solve = (opt) => SOL[L.id.replace('-', '_').toLowerCase()](opt).zones;
  // Bọc engine máy chủ: `every(n)` được gọi sau mỗi tick.
  const watched = (after) => { const g = createGame(undefined, I); let n = 0, f = {}; return { ...g, snapshot: g.snapshot, input: (w, h, j, s) => { f[w] = [h, j, s]; g.input(w, h, j, s); }, step: (dt) => { g.step(dt); after(++n, f, g); } }; };
  it('nối lại từ snapshot ở bất kỳ lúc nào (mỗi 3 giây) rồi nhận cùng phím: không lệch', () => {
    const c = createClientEngine({ startIndex: I }); let joins = 0;
    const d = new Driver([watched((n, f, g) => {
      if (n > 1) { for (const w of ['bear', 'tiger']) c.input(w, ...f[w]); c.step(1 / 120); }
      if (n % 360 === 1) { if (n > 1) assert.deepStrictEqual(c.snapshot(), g.snapshot(), `lệch sau lần nối lại thứ ${joins}, giây ${(n / 120).toFixed(0)}`); c.run(`loadState(${JSON.stringify(g.snapshot())})`); joins++; }
    })]);
    for (const z of solve({ extras: true })) z(d);
    d.expectWon(I); assert.ok(joins > 40, 'nối lại quá ít: ' + joins);
  });
  it('Chơi lại ở bất kỳ lúc nào (mỗi 4 giây): về chỗ an toàn, đứng yên 6 giây không chết, sổ điểm giữ nguyên', () => {
    const c = createClientEngine({ startIndex: I }); let tries = 0;
    const d = new Driver([watched((n, f, g) => {
      if (n % 480) return;
      const s0 = g.snapshot(); if (s0.won) return;
      c.run(`keys.clear(); pressed.clear(); loadState(${JSON.stringify(s0)})`); c.retry(); tries++;
      for (let k = 0; k < 720; k++) { c.input('bear', NO, false, false); c.input('tiger', NO, false, false); c.step(1 / 120); }
      const s = c.snapshot(), at = `giây ${(n / 120).toFixed(0)}`;
      assert.equal(s.deathCount, s0.deathCount, `chết sau Chơi lại, ${at}`); assert.ok(!s.bear.dead && !s.tiger.dead && still(s), at);
      assert.deepEqual(s.ledger, s0.ledger, `sổ điểm đổi, ${at}`);
    })]);
    for (const z of solve({ extras: true })) z(d);
    d.expectWon(I); assert.ok(tries > 30, 'thử quá ít: ' + tries);
  });
  const rafts = L.obstacles.map((q, i) => [q, i]).filter(([q]) => q.type === 'mover' && q.kind === 'raft' && Math.abs(q.a[0] - q.b[0]) > 60);
  if (rafts.length) it(`${rafts.length} bè: nhảy đúng lúc bè chạy / dừng / đổi chiều không lọt xuyên bè; rời bè đang chạy thì không ai kẹt`, () => {
    let jumps = 0;
    for (const [q, i] of rafts) for (const who of ['bear', 'tiger']) for (const from of ['a', 'b']) {
      const e = createClientEngine({ startIndex: I }), w = who === 'bear' ? 62 : 40, h = who === 'bear' ? 88 : 48, near = Math.min(q.a[0], q.b[0]), other = who === 'bear' ? 'tiger' : 'bear';
      const stage = [...L.cp, ...L.pass].filter((x) => x < near).length;
      e.run(`stops().forEach((s, i) => { if (i < ${stage}) { if (s.cp >= 0) cpHit[s.cp] = true; else psHit[s.ps] = true; } }); checkpoint = cpHit.some(Boolean); spawn(bear, true); spawn(tiger, true)`);
      const pos = () => JSON.parse(e.run(`((a) => (OB.mover.surfaces(obCfg()[${i}], obs[${i}], ${i}, a), JSON.stringify(a[0] || null)))([])`));
      if (from === 'b') e.run(`{ const o = obs[${i}]; o.t = o.goal = o.want = 1; o.out = true; moverPos(obCfg()[${i}], o); o.px = o.x; o.py = o.y; }`);
      const r = pos(); if (!r) continue;
      e.run(`${who}.x = ${r.x + r.w / 2 - w / 2}; ${who}.y = ${r.y - h}; ${who}.vy = 0; ${who}.grounded = true`);
      let lost = 0, prev = 0, x0 = r.x;
      for (let n = 0; n < 120 * 14; n++) {
        const p = pos() || r, v = Math.sign(+(p.x - x0).toFixed(3)); x0 = p.x;
        const m = JSON.parse(e.run(`JSON.stringify({ x: ${who}.x, y: ${who}.y, g: ${who}.grounded, d: ${who}.dead })`));
        if (!m.d && m.x > p.x + 4 && m.x + w < p.x + p.w - 4 && m.y + h > p.y + 14 && m.y < p.y) lost++;   // thân đang xuyên giữa mặt bè
        if (m.g && v !== prev) jumps++;
        e.input(who, NO, m.g && v !== prev, false); e.input(other, NO, false, false); prev = v; e.step(1 / 120);
      }
      assert.equal(lost, 0, `${who} lọt qua bè ${i} (từ ${from})`);
      e.input(who, [false, true, false], true, false); for (let n = 0; n < 960; n++) { e.input(who, [false, n < 90, false], n === 0, false); e.input(other, NO, false, false); e.step(1 / 120); }
      const s = e.snapshot(); assert.ok(!s[who].dead && still(s), `${who} kẹt sau khi rời bè ${i}`);
    }
    assert.ok(jumps > 0, 'không có cú nhảy nào lúc bè đổi trạng thái');
  });
});
