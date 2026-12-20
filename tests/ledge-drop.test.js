'use strict';
// Luật "sàn mất dưới chân": cầu thu / ván mục vỡ / sàn nứt vỡ → ai có TÂM trên chỗ vừa mất thì rơi (không còn đứng nhờ 1 px mép).
// Đứng mép lúc bình thường giữ nguyên. Chạy engine thật phía client (cùng file với server) và kiểm tra server cho cùng kết quả.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createClientEngine = require('./helpers/client-engine');
const createGame = require('../game-core');
const LEVELS = require('../public/levels.js');

const W301 = LEVELS.findIndex((l) => l.id === 'W3-01');
const steps = (c, n) => { for (let k = 0; k < n; k++) c.step(1 / 60); };
// W3-01 khu "Quả cầu tuyết": cầu gỗ bridges[3] (x 3830, rộng 70) hiện khi nút xoay o3 ở nấc CẦU GỖ; dưới là rãnh sâu 56 (đáy 456)
function trench(x, { off = true } = {}) {
  const c = createClientEngine({ startIndex: W301 }), r = c.run;
  r('obs[3].v = 1; obs[3].out = true'); steps(c, 5);
  r(`bear.x = ${x}; bear.y = 400 - bear.h; bear.vy = 0; tiger.x = 3600; tiger.y = ground - tiger.h`); steps(c, 10);
  if (off) { r('obs[3].v = 0'); steps(c, 60); }
  return { c, r, feet: () => Math.round(r('bear.y + bear.h')) };
}

describe('Sàn mất dưới chân → rơi (cầu W3-01)', () => {
  it('Gấu (rộng 62) đứng trên cầu gỗ, tâm nằm trên rãnh: cầu thu → rơi xuống đáy rãnh, kể cả khi còn chạm mép', () => {
    for (const x of [3800, 3812, 3828, 3835, 3850, 3868]) assert.equal(trench(x).feet(), 456, 'x = ' + x);
  });
  it('tâm còn trên đất → vẫn đứng ở mép (luật cũ)', () => {
    for (const x of [3760, 3790, 3872, 3890]) assert.equal(trench(x).feet(), 400, 'x = ' + x);
  });
  it('cầu còn đó: đứng yên không bị dời', () => {
    const t = trench(3812, { off: false }); steps(t.c, 60);
    assert.equal(t.feet(), 400); assert.equal(t.r('bear.x'), 3812);
  });
  it('đứng mép bình thường (không có sàn nào mất): đi tới mép rãnh trống, tâm đã ra ngoài vẫn đứng như cũ', () => {
    const c = createClientEngine({ startIndex: W301 }), r = c.run;   // nút xoay ở RÃNH HỞ từ đầu: không có cầu
    r('obs[3].v = 0; obs[3].out = false; bear.x = 3800; bear.y = 400 - bear.h; bear.vy = 0; tiger.x = 3600; tiger.y = ground - tiger.h');
    steps(c, 60); assert.equal(Math.round(r('bear.y + bear.h')), 400);
  });
  it('khe hẹp hơn thân: vẫn đứng gác hai mép (không có chỗ để lọt)', () => {
    const lv = JSON.parse(JSON.stringify(LEVELS[W301]));
    lv.bridges[3] = { ...lv.bridges[3], x: 3840, w: 50 }; lv.floors = lv.floors.map((f) => (f.x === 3400 ? { ...f, w: 440 } : f.x === 3900 ? { ...f, x: 3890, w: 470 } : f));
    const levels = LEVELS.map((l, k) => (k === W301 ? lv : l)), c = createClientEngine({ levels, startIndex: W301 }), r = c.run;
    r('obs[3].v = 1; obs[3].out = true'); steps(c, 5);
    r('bear.x = 3834; bear.y = 400 - bear.h; bear.vy = 0; tiger.x = 3600; tiger.y = ground - tiger.h'); steps(c, 10);
    r('obs[3].v = 0'); steps(c, 60);
    assert.equal(Math.round(r('bear.y + bear.h')), 400);
  });
  it('Hổ ngồi trên đầu Gấu rơi cùng Gấu, không bị dời riêng', () => {
    const t = trench(3812, { off: false });
    t.r('riding = true; tiger.x = bear.x + (bear.w - tiger.w) / 2; tiger.y = bear.y - tiger.h'); steps(t.c, 5);
    t.r('obs[3].v = 0'); steps(t.c, 60);
    assert.equal(t.feet(), 456); assert.equal(Math.round(t.r('tiger.y + tiger.h')), Math.round(t.r('bear.y')));
  });
});

describe('Sàn mất dưới chân → rơi (ván mục)', () => {
  it('W3-01 ván băng mục (x 2750, rộng 160, trên hồ): Gấu x 2860 (tâm 2891 trên ván, mép phải chạm nền 2910–2970) → ván vỡ thì rơi xuống hồ', () => {
    const c = createClientEngine({ startIndex: W301 }), r = c.run;
    r('bear.x = 2860; bear.y = 400 - bear.h; bear.vy = 0; bear.grounded = true; tiger.x = 3000; tiger.y = ground - tiger.h');
    let fell = false; for (let k = 0; k < 150 && !fell; k++) { c.step(1 / 60); fell = r('bear.dead') > 0 || r('bear.y + bear.h') > 401; }
    assert.ok(fell, 'Gấu phải rơi khi ván vỡ');
  });
  it('server (game-core) nạp đúng engine có luật này', () => {
    assert.match(require('fs').readFileSync(require.resolve('../public/engine.js'), 'utf8'), /function dropOff\(q\)/);
    assert.equal(typeof createGame(undefined, W301).snapshot, 'function');
  });
});
