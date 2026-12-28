'use strict';
// RC v0.6.0 Round 2 · PR 3: dropOff chỉ áp cho người đang ĐỨNG trên sàn vừa mất (RC-03) + parity hành vi thật giữa engine server (game-core) và client (RC-07).
// Màn thật (W3-01, W4-0x) khi có; các tình huống không có trên map thật dùng màn dựng riêng (fixture) — ghi rõ ở tên ca.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createClientEngine = require('./helpers/client-engine');
const createGame = require('../game-core');
const LEVELS = require('../public/levels.js');

const W301 = LEVELS.findIndex((l) => l.id === 'W3-01');
const steps = (c, n, dt = 1 / 60) => { for (let k = 0; k < n; k++) c.step(dt); };
const feet = (r, who = 'bear') => Math.round(r(`${who}.y + ${who}.h`));
// W3-01 khu 5: cầu gỗ bridges[3] (x 3830, rộng 70) hiện khi nút xoay o3 ở nấc CẦU GỖ; dưới là rãnh (đáy 456)
function w301(setup) {
  const c = createClientEngine({ startIndex: W301 }), r = c.run;
  r('obs[3].v = 1; obs[3].out = true'); steps(c, 5);
  r('tiger.x = 3600; tiger.y = ground - tiger.h; tiger.vy = 0'); r(setup); steps(c, 3);
  return { c, r };
}
const vanish = (t) => { t.r('br[3].on = true; br[3].warn = 0.001; obs[3].v = 0; obs[3].out = false'); };   // tick kế tiếp cầu mất

// Màn dựng riêng: nền 0–330 và 400–960, cầu x 330 rộng 70 hiện khi Hổ đứng nút p0 (x 40–100). Gấu xuất phát x 300 (tâm 331, trên cầu).
const FIX = (extra = {}) => ({ id: 'FX', group: 'tutorial', name: 'fixture', skills: ['dash', 'slam'], floors: [{ x: 0, w: 330 }, { x: 400, w: 560 }],
  bridges: [{ x: 330, y: 400, w: 70, h: 14, show: 'p0' }], pads: [{ x: 40, w: 60, who: 'tiger' }], start: [300, 55], cp: 900, ...extra });
function fixture(extra, startX) {
  const lv = FIX(extra); if (startX !== undefined) lv.start = [startX, 55];
  const levels = [lv], c = createClientEngine({ levels, startIndex: 0 }), r = c.run;
  steps(c, 3);
  return { c, r, off: () => { r('tiger.x = 600; tiger.y = ground - tiger.h'); steps(c, 30); } };   // Hổ rời nút → cầu nhấp nháy 0,3 s rồi mất
}

describe('RC-03 · dropOff chỉ cho người đang đứng trên sàn vừa mất', () => {
  it('1. Gấu đứng trên cầu thu (W3-01) → rơi xuống rãnh', () => {
    const t = w301('bear.x = 3812; bear.y = 400 - bear.h; bear.vy = 0'); vanish(t); steps(t.c, 60);
    assert.equal(feet(t.r), 456);
  });
  it('2. Hổ đứng trên cầu thu, tâm trên khe (W3-01) → rơi', () => {
    const t = w301('tiger.x = 3840; tiger.y = 400 - tiger.h; tiger.vy = 0; bear.x = 3600; bear.y = ground - bear.h'); vanish(t); steps(t.c, 60);
    assert.equal(feet(t.r, 'tiger'), 456);
  });
  it('3. Gấu cõng Hổ khi cầu thu (W3-01) → cả hai rơi, Hổ vẫn trên đầu', () => {
    const t = w301('bear.x = 3812; bear.y = 400 - bear.h; bear.vy = 0'); t.r('riding = true; tiger.x = bear.x + (bear.w - tiger.w) / 2; tiger.y = bear.y - tiger.h'); steps(t.c, 3);
    vanish(t); steps(t.c, 60);
    assert.equal(feet(t.r), 456); assert.equal(t.r('riding'), true); assert.equal(Math.round(t.r('tiger.y + tiger.h')), Math.round(t.r('bear.y')));
  });
  it('4. Gấu đang nhảy lên khi cầu thu (setup của reviewer) → KHÔNG bị dịch ngang', () => {
    const c = createClientEngine({ startIndex: W301 }), r = c.run;
    r('bear.x = 3800; bear.y = 400 - bear.h; bear.grounded = false; bear.vy = -77.5; br[3].on = true; br[3].warn = 0.001; obs[3].v = 0; obs[3].out = false; tiger.x = 3600; tiger.y = ground - tiger.h');
    c.step(1 / 60);
    assert.equal(r('bear.x'), 3800); assert.ok(r('bear.vy') < 0);
  });
  it('5. Gấu đang rơi sát mặt cầu (chưa chạm) khi cầu thu → không bị dịch', () => {
    const c = createClientEngine({ startIndex: W301 }), r = c.run;
    r('bear.x = 3800; bear.y = 399.5 - bear.h; bear.grounded = false; bear.vy = 1; br[3].on = true; br[3].warn = 0.001; obs[3].v = 0; obs[3].out = false; tiger.x = 3600; tiger.y = ground - tiger.h');
    c.step(1 / 60);
    assert.equal(r('bear.x'), 3800);
  });
  it('6. Hổ đang dash sát mặt cầu (chưa chạm) khi cầu thu (fixture) → đi tiếp như khi cầu còn, không bị kéo vào khe', () => {
    const run = (gone) => {
      const t = fixture({}, 600);
      t.r('tiger.x = 320; tiger.y = 399.5 - tiger.h; tiger.grounded = false; tiger.vy = 0; tiger.dash = 0.1; tiger.face = 1');
      t.r(gone ? 'br[0].on = true; br[0].warn = 0.001; L.bridges[0].show = "p9"' : 'br[0].on = true; br[0].warn = 0; L.bridges[0].show = "p9"; br[0].warn = 5');
      t.c.step(1 / 60); return t.r('tiger.x');
    };
    const x = run(true); assert.equal(x, run(false)); assert.ok(x > 320);
  });
  it('7. Ground Slam vào sàn nứt, mép người còn trên nền (fixture) → nứt vỡ, rơi', () => {
    const t = fixture({ bridges: [], pads: [], cracks: [{ x: 330, y: 400, w: 70, h: 14 }] }, 300);
    t.r('bear.y = 300; bear.vy = 0; bear.grounded = false; bear.slam = true'); steps(t.c, 40);
    assert.equal(t.r('crkOn[0]'), true); assert.ok(feet(t.r) > 400 || t.r('bear.dead') > 0 || t.r('deathCount') > 0);
  });
  it('8. Ván mục vỡ, tâm trên ván, mép chạm nền (W3-01 x 2860) → rơi', () => {
    const c = createClientEngine({ startIndex: W301 }), r = c.run;
    r('bear.x = 2860; bear.y = 400 - bear.h; bear.vy = 0; bear.grounded = true; tiger.x = 3000; tiger.y = ground - tiger.h');
    let fell = false; for (let k = 0; k < 150 && !fell; k++) { c.step(1 / 60); fell = r('bear.dead') > 0 || r('bear.y + bear.h') > 401; }
    assert.ok(fell);
  });
  it('9. Ván chìm World 4 (sink): Gấu chết theo luật sink, không bị dời trước', () => {
    const i = LEVELS.findIndex((l) => (l.obstacles || []).some((o) => o.type === 'fragile' && o.sink));
    assert.ok(i >= 0, 'có màn có ván sink');
    const c = createClientEngine({ startIndex: i }), r = c.run, k = r('obCfg().findIndex((o) => o.type === "fragile" && o.sink)');
    r(`{ const o = obCfg()[${k}]; bear.x = o.x + 10; bear.y = o.y - bear.h; bear.vy = 0; bear.grounded = true; tiger.x = 60; tiger.y = ground - tiger.h; }`);
    let died = false; for (let n = 0; n < 200 && !died; n++) { c.step(1 / 60); died = r('bear.dead') > 0; }
    assert.ok(died, 'ván sai chìm cùng Gấu');
  });
  it('10. Khe hẹp hơn thân (fixture: cầu rộng 50) → vẫn đứng gác hai mép', () => {
    const t = fixture({ floors: [{ x: 0, w: 330 }, { x: 380, w: 580 }], bridges: [{ x: 330, y: 400, w: 50, h: 14, show: 'p0' }] }, 324);
    t.off(); steps(t.c, 30); assert.equal(feet(t.r), 400);
  });
  it('11. Tâm còn trên nền (fixture, x 260: tâm 291) → vẫn đứng', () => {
    const t = fixture({}, 260); t.off(); steps(t.c, 30); assert.equal(feet(t.r), 400); assert.equal(t.r('bear.x'), 260);
  });
  it('12. Đứng mép bình thường 1 px (không có sàn nào mất) → vẫn đứng như cũ', () => {
    const t = fixture({ bridges: [], pads: [] }, 329); steps(t.c, 60);
    assert.equal(feet(t.r), 400); assert.equal(t.r('bear.x'), 329);
  });
  it('13. Tường sát mép trong khe (fixture) → dời vào khe sẽ đụng tường → không dời', () => {
    const t = fixture({ walls: [{ x: 355, y: 300, w: 45, h: 100 }] }, 300); t.off(); steps(t.c, 30);
    assert.equal(t.r('bear.x'), 300); assert.equal(feet(t.r), 400);
  });
  it('14. Hộp trong khe (fixture) → không dời xuyên hộp', () => {
    const t = fixture({ box: { x: 340, y: 345, w: 55, h: 55 } }, 300);
    t.r('boxObj.x = 340; boxObj.y = 345'); t.off(); steps(t.c, 30);
    assert.equal(t.r('bear.x'), 300);
  });
  it('15. Hai sàn mất cùng tick (fixture: hai cầu kề nhau cùng tín hiệu) → rơi một lần, không lỗi', () => {
    const t = fixture({ floors: [{ x: 0, w: 300 }, { x: 440, w: 520 }], bridges: [{ x: 300, y: 400, w: 70, h: 14, show: 'p0' }, { x: 370, y: 400, w: 70, h: 14, show: 'p0' }] }, 340);
    t.off(); steps(t.c, 20);
    assert.ok(feet(t.r) > 400 || t.r('bear.dead') > 0 || t.r('deathCount') > 0);
  });
  it('16. Gấu cõng Hổ dưới trần thấp (fixture) → Hổ sẽ đụng trần ở chỗ mới → không dời', () => {
    const t = fixture({ walls: [{ x: 355, y: 250, w: 45, h: 50 }] }, 300);   // trần chỉ chạm Hổ ở chỗ mới (x 341–381), không chạm Gấu / chỗ cũ
    t.r('riding = true; tiger.x = bear.x + (bear.w - tiger.w) / 2; tiger.y = bear.y - tiger.h; tiger.vy = 0'); steps(t.c, 2);
    t.r('padOn[0] = false'); t.r('br[0].on = true; br[0].warn = 0.001; L.bridges[0].show = "p9"'); steps(t.c, 3);
    assert.equal(t.r('bear.x'), 300);
  });
  it('17. Mặt sàn khác dưới tâm (fixture: bục cùng độ cao) → vẫn đứng', () => {
    const t = fixture({ plat: [{ x: 325, y: 400, w: 20, h: 14 }] }, 300); t.off(); steps(t.c, 30);
    assert.equal(feet(t.r), 400); assert.equal(t.r('bear.x'), 300);
  });
  it('18. Rơi xuống vực sau khi cầu mất → chết, hồi sinh, chơi lại màn: trạng thái sạch (fixture)', () => {
    const t = fixture({}, 300); t.off(); steps(t.c, 60);
    assert.equal(t.r('deathCount'), 1);
    steps(t.c, 90); assert.equal(t.r('bear.dead'), 0); assert.equal(feet(t.r), 400);
    t.c.retry(); steps(t.c, 3);
    assert.equal(t.r('deathCount'), 0); assert.equal(t.r('br[0].on'), true); assert.equal(t.r('bear.x'), 300);
  });
});

// RC-07: chạy engine server (game-core) và client (vm như trình duyệt) song song với CÙNG màn, seed, input và bước thời gian; so toàn bộ snapshot từng tick.
// So khớp tuyệt đối (không dung sai): cùng một file engine, cùng phép tính số thực → phải giống hệt từng bit.
function lcg(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
function parity(levels, startIndex, ticks, plan, { seed = 7 } = {}) {
  const g = createGame(levels, startIndex), c = createClientEngine({ levels, startIndex });
  if (g.setSeed) { g.setSeed(seed); c.run(`setSeed(${seed})`); }
  const dt = 1 / 120;
  for (let t = 0; t < ticks; t++) {
    for (const [role, held, jump, skill] of plan(t)) { g.input(role, held, jump, skill); c.input(role, held, jump, skill); }
    g.step(dt); c.step(dt);
    const a = JSON.stringify(g.snapshot()), b = JSON.stringify(c.snapshot());
    if (a !== b) {
      const A = JSON.parse(a), B = JSON.parse(b), diff = Object.keys(A).filter((k) => JSON.stringify(A[k]) !== JSON.stringify(B[k]));
      assert.fail(`lệch ở tick ${t}: ${diff.join(', ')}`);
    }
  }
  return JSON.parse(JSON.stringify(g.snapshot()));
}
const randomPlan = (seed) => { const rnd = lcg(seed); let hb = [false, false, false], ht = [false, false, false];
  return (t) => { if (t % 15 === 0) { hb = [rnd() < .2, rnd() < .55, rnd() < .1]; ht = [rnd() < .2, rnd() < .55, rnd() < .1]; }
    return [['bear', hb, rnd() < .02, rnd() < .01], ['tiger', ht, rnd() < .03, rnd() < .015]]; }; };

describe('RC-07 · parity server ↔ client (hành vi thật, so từng tick)', () => {
  it('fixture: cầu thu dưới Gấu → rơi, chết, hồi sinh (x, y, vy, grounded, cầu, deathCount, checkpoint …)', () => {
    const lv = [FIX()];
    const end = parity(lv, 0, 600, (t) => (t === 20 ? [['tiger', [false, true, false], false, false]] : t === 60 ? [['tiger', [false, false, false], false, false]] : []));
    assert.equal(end.deathCount, 1, 'kịch bản thật sự có rơi + chết');
  });
  it('fixture: Gấu nhảy đúng lúc cầu thu → không dời, server = client', () => {
    parity([FIX()], 0, 400, (t) => (t === 20 ? [['tiger', [false, true, false], false, false]] : t === 60 ? [['tiger', [false, false, false], false, false]] : t === 92 ? [['bear', [false, false, false], true, false]] : []));
  });
  for (const id of ['W3-01', 'W1-03', 'W2-04', 'W3-03', 'W4-02']) {
    it(`${id}: 3.000 tick input ngẫu nhiên có seed (cầu / ván mục / sàn nứt / chết / checkpoint)`, () => {
      const i = LEVELS.findIndex((l) => l.id === id);
      parity(undefined, i, 3000, randomPlan(i + 11));
    });
  }
});

// W1-02 khu 5: bục từng gần bít kín khe giữa hai cửa đang đóng, Hổ nhảy lên lấy pha lê là kẹt luôn.
describe('Không bục nào nhốt Hổ (cửa ở trạng thái đầu màn, mọi màn Tutorial + World 1–4)', () => {
  const LV = require('../public/levels.js'), mk = require('./helpers/client-engine');
  for (const L of LV.filter((l) => /^(T|W)\d/.test(l.id) && (l.plat || []).length)) it(`${L.id}: ${L.plat.length} bục đều rời được`, () => {
    const I = LV.indexOf(L), e = mk({ startIndex: I }), held = [];
    L.plat.forEach((q, i) => {
      const k = Math.max(0, (L.cams || [0]).filter((c) => c <= q.x + q.w / 2).length - 1), y = q.y - 48;
      e.setLevel(I);
      if (L.cams) e.run(`stops().forEach((s, n) => { if (n < ${k}) { if (s.cp >= 0) cpHit[s.cp] = true; else psHit[s.ps] = true; } }); checkpoint = cpHit.some(Boolean); if (${k}) { spawn(bear, true); spawn(tiger, true); }`);
      const s0 = JSON.stringify(e.snapshot());
      let tried = 0, free = false;
      for (const x of [q.x + (q.w - 40) / 2, q.x, q.x + q.w - 40]) for (const d of [0, 1]) for (const jumps of [0, 1, 2]) {
        if (free) continue;
        e.run(`loadState(${s0}); Object.assign(tiger, { x: ${x}, y: ${y}, vy: 0, grounded: true })`);
        if (e.run('solids().some((r) => overlap(tiger, r))')) continue;
        tried++;
        for (let n = 0; n < 240 && !free; n++) {
          e.input('tiger', [!d, !!d, false], (jumps > 0 && n === 3) || (jumps > 1 && n === 40), false); e.input('bear', [false, false, false], false, false); e.step(1 / 120);
          const t = JSON.parse(e.run('JSON.stringify([tiger.x, tiger.y, tiger.dead])')); free = t[2] || t[1] > y + 3 || t[0] + 40 < q.x || t[0] > q.x + q.w;
        }
      }
      if (tried && !free) held.push(`bục ${i} (x ${q.x}, y ${q.y})`);
    });
    assert.deepEqual(held, []);
  });
});
