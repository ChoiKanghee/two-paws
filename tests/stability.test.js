'use strict';
// Đợt ổn định hoá v0.5.0: hồi quy cho lỗi đã tìm thấy khi review (đá rơi + tường tĩnh/địa hình, ...).
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createClientEngine = require('./helpers/client-engine');

const DT = 1 / 120;
const custom = (lv) => createClientEngine({ levels: [{ name: 'test', hint: '', cp: 900, skills: ['slam', 'dj', 'dash'], ...lv }] });
const rocks = { type: 'rocks', lanes: [225, 330, 560], size: 34, top: 18, warn: .3, rest: .2 };

describe('rockStop: đá dừng trên tường tĩnh, sàn và địa hình', () => {
  it('chỉ có nền: đá dừng ở mặt nền (400)', () => {
    const e = custom({ obstacles: [rocks] });
    assert.equal(e.run('rockStop(L.obstacles[0], 225)'), 400);
  });
  it('tường tĩnh trên làn: đá dừng ở đỉnh tường, không xuyên qua', () => {
    const e = custom({ walls: [{ x: 200, y: 300, w: 50, h: 100 }], obstacles: [rocks] });
    assert.equal(e.run('rockStop(L.obstacles[0], 225)'), 300);
    assert.equal(e.run('rockStop(L.obstacles[0], 330)'), 400, 'làn không có tường vẫn rơi tới nền');
  });
  it('tường điều khiển bằng tín hiệu (on) không chặn đá: đá dừng ở nền (giữ hành vi cũ)', () => {
    const e = custom({ walls: [{ x: 200, y: 300, w: 50, h: 100, on: '!p0' }], pads: [{ x: 700, w: 50, who: 'any' }], obstacles: [rocks] });
    assert.equal(e.run('rockStop(L.obstacles[0], 225)'), 400);
  });
  it('tường tĩnh đặt trên đồi: đá dừng ở mặt cao nhất giữa tường và địa hình', () => {
    const e = custom({ terrain: [{ pts: [[150, 400], [200, 340], [300, 340], [350, 400]] }], walls: [{ x: 210, y: 280, w: 60, h: 60 }], obstacles: [rocks] });
    assert.equal(e.run('rockStop(L.obstacles[0], 240)'), 280, 'tường nằm trên đồi chặn đá trước');
    assert.ok(Math.abs(e.run('rockStop(L.obstacles[0], 330)') - 400) <= 60, 'làn trên sườn đồi dừng ở địa hình');
  });
  it('mô phỏng thật: viên đá rơi xuống làn có tường tĩnh nằm lại trên đỉnh tường, không lọt xuống nền', () => {
    const e = custom({ walls: [{ x: 200, y: 300, w: 50, h: 100 }], obstacles: [{ ...rocks, lanes: [225], pattern: [[0]] }] });
    let ryMax = 0;
    for (let i = 0; i < 6 / DT; i++) { e.input('bear', [false, false, false], false, false); e.input('tiger', [false, false, false], false, false); e.step(DT); const o = e.snapshot().ob[0]; if (o.ph === 2 || o.ph === 3) ryMax = Math.max(ryMax, o.ry); }
    assert.ok(ryMax > 200, 'viên đá có rơi');
    assert.ok(ryMax <= 300 - 34 + 1, 'đá lọt qua tường: ry ' + ryMax);
  });
});

// ---- Tổ hợp nhiều cơ chế: ghép obstacle của hai màn lab khác nhau (+ địa hình nếu có) vào một màn, cho cả hai nhân vật nhận input ngẫu nhiên ----
// Kiểm tra: engine server/client luôn khớp từng tick, không NaN/Infinity, không văng khỏi thế giới, không ném lỗi (không kiểm tra giải được màn).
describe('tổ hợp cơ chế (fuzz xác định, hạt giống cố định)', () => {
  const LEVELS = require('../public/levels.js');
  const createGame = require('../game-core');
  const labs = LEVELS.filter((l) => /lab$/.test(l.group));
  const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const finite = (v) => typeof v !== 'number' || Number.isFinite(v);
  const walk = (o, f) => { if (o && typeof o === 'object') for (const k of Object.keys(o)) { f(o[k], k); walk(o[k], f); } };
  let n = 0;
  for (let a = 0; a < labs.length; a += 2) for (const b of [3, 7, 11]) {
    const A = labs[a], B = labs[(a + b) % labs.length];
    if (A === B) continue;
    it(`${A.id} + ${B.id}: 30 s input ngẫu nhiên, hai engine khớp, trạng thái hữu hạn`, () => {
      const lv = JSON.parse(JSON.stringify(A));
      lv.obstacles = [...(A.obstacles || []), ...JSON.parse(JSON.stringify(B.obstacles || []))];
      if (!lv.terrain && B.terrain) lv.terrain = JSON.parse(JSON.stringify(B.terrain));
      const srv = createGame([lv], 0), cli = createClientEngine({ levels: [lv] });
      const r = rng(1000 + a * 31 + b), held = { bear: [0, 0, 0], tiger: [0, 0, 0] };
      for (let t = 0; t < 3600; t++) {
        if (t % 24 === 0) for (const role of ['bear', 'tiger']) held[role] = [r() < .3, r() < .5, r() < .15];
        const ev = { bear: [r() < .01, r() < .006], tiger: [r() < .01, r() < .006] };
        for (const role of ['bear', 'tiger']) { const h = held[role].map(Boolean); srv.input(role, h, ev[role][0], ev[role][1]); cli.input(role, h, ev[role][0], ev[role][1]); }
        srv.step(DT); cli.step(DT);
        if (t % 60 === 0 || t === 3599) assert.deepEqual(cli.snapshot(), srv.snapshot(), `lệch ở tick ${t}`);
      }
      const s = srv.snapshot();
      walk(s, (v, k) => assert.ok(finite(v), `giá trị không hữu hạn: ${k}`));
      for (const p of [s.bear, s.tiger]) assert.ok(p.x > -200 && p.y > -600 && p.y < 1200, `nhân vật văng khỏi thế giới: ${p.x},${p.y}`);
      n++;
    });
  }
  it('đã chạy ít nhất 15 tổ hợp', () => assert.ok(n >= 15, 'chỉ chạy ' + n));
});
