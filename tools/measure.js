'use strict';
// Đo tầm nhảy / dash thực tế của engine (không phải số đoán). Chạy: node tools/measure.js
// Màn thử: nền phẳng dài, đứng ở mép; chạy hết tốc lực rồi nhảy — đo độ cao tối đa và quãng bay ngang khi trở về cùng độ cao nền.
const createGame = require('../game-core');
const DT = 1 / 120;
const flat = [{ id: 'm', name: 'm', hint: '', cp: 900, skills: ['slam', 'dj', 'dash'] }];
function run(role, plan) {
  const g = createGame(flat);
  g.input('bear', [false, false, false], false, false);
  const s0 = g.snapshot()[role];
  let t = 0, maxH = 0, x0 = null, landedX = null, air = false;
  const L = role === 'bear' ? 'bear' : 'tiger';
  for (let i = 0; i < 1200; i++) {
    const a = plan(t, g.snapshot()[L]);   // { dirR, jump, skill }
    g.input(role, [false, a.dirR, false], !!a.jump, !!a.skill);
    g.step(DT); t += DT;
    const p = g.snapshot()[L];
    if (!p.grounded && !air) { air = true; x0 = p.x; }
    maxH = Math.max(maxH, s0.y - p.y);
    if (air && p.grounded) { landedX = p.x; break; }
  }
  return { height: Math.round(maxH), range: Math.round(landedX - x0), time: +t.toFixed(2) };
}
const out = {};
out.bearJump = run('bear', (t) => ({ dirR: true, jump: t < DT }));
out.tigerJump = run('tiger', (t) => ({ dirR: true, jump: t < DT }));
// Hổ: nhảy kép — thử mọi thời điểm bấm lần hai, lấy tầm xa nhất và cao nhất
let best = { range: 0 }, bestH = { height: 0 };
for (let k = 5; k < 120; k += 3) {
  const r = run('tiger', (t) => ({ dirR: true, jump: t < DT || (t > k * DT && t < (k + 1) * DT) }));
  if (r.range > best.range) best = { ...r, at: k * DT }; if (r.height > bestH.height) bestH = { ...r, at: k * DT };
}
out.tigerDJ_range = best; out.tigerDJ_height = bestH;
// Hổ: Dash trên không sau nhảy đơn
let bd = { range: 0 };
for (let k = 5; k < 120; k += 3) {
  const r = run('tiger', (t) => ({ dirR: true, jump: t < DT, skill: t > k * DT && t < (k + 1) * DT }));
  if (r.range > bd.range) bd = { ...r, at: k * DT };
}
out.tigerJumpDash = bd;
// Hổ: nhảy kép + Dash (tìm tổ hợp thời điểm tốt nhất)
let bc = { range: 0 };
for (let a = 10; a < 100; a += 6) for (let b = 10; b < 140; b += 6) {
  const r = run('tiger', (t) => ({ dirR: true, jump: t < DT || (t > a * DT && t < (a + 1) * DT), skill: t > (a + b) * DT && t < (a + b + 1) * DT }));
  if (r.range > bc.range) bc = { ...r, dj: a * DT, dash: (a + b) * DT };
}
out.tigerDJDash = bc;
// Dash trên đất
out.groundDash = (() => { const g = createGame(flat); const x0 = g.snapshot().tiger.x; g.input('tiger', [false, true, false], false, true); g.step(DT); g.input('tiger', [false, false, false], false, false); for (let i = 0; i < 60; i++) g.step(DT); return Math.round(g.snapshot().tiger.x - x0); })();
// Gấu cõng Hổ: Hổ nhảy khỏi đầu Gấu đang đứng yên → độ cao
out.tigerFromBearHead = (() => {
  const g = createGame(flat); const sn = g.snapshot();
  // đặt Hổ lên đầu Gấu bằng lời giải: Gấu đứng, Hổ đi tới và nhảy lên
  g.input('tiger', [false, true, false], false, false);
  for (let i = 0; i < 400 && !g.snapshot().riding; i++) { const s = g.snapshot(); g.input('tiger', [false, s.tiger.x + 20 < s.bear.x + 31, false], s.tiger.grounded && Math.abs(s.tiger.x + 20 - (s.bear.x - 40)) < 3, false); g.step(DT); }
  const r = g.snapshot().riding; let maxH = 0; const y0 = g.snapshot().tiger.y;
  if (r) { g.input('tiger', [false, false, false], true, false); for (let i = 0; i < 400; i++) { g.step(DT); g.input('tiger', [false, false, false], false, false); maxH = Math.max(maxH, y0 - g.snapshot().tiger.y); } }
  return { riding: r, extraHeightAboveBearHead: Math.round(maxH), bearHeadAboveGround: 88 };
})();
console.log(JSON.stringify(out, null, 1));
