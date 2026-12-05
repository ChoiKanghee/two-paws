'use strict';
// Đo tầm bay của Hổ dưới trần thấp (khe Dash của W1-01): chỉ nhảy / nhảy + nhảy kép / nhảy + Dash (mọi thời điểm) — để chọn độ rộng khe.
const createGame = require('../game-core');
const DT = 1 / 120;
const lvl = [{ id: 'm', name: 'm', hint: '', cp: 900, skills: ['slam', 'dj', 'dash'], floors: [{ x: 0, w: 2000 }], walls: [{ x: 0, y: 0, w: 2000, h: +(process.env.CEIL || 292) }] }];
function run(plan) {
  const g = createGame(lvl); g.setLevel(0);
  let x0 = null, air = false, t = 0;
  for (let i = 0; i < 600; i++) {
    const a = plan(t);
    g.input('tiger', [false, true, false], !!a.jump, !!a.skill); g.step(DT); t += DT;
    const p = g.snapshot().tiger;
    if (!p.grounded && !air) { air = true; x0 = p.x; }
    if (air && p.grounded) return p.x - x0;
  }
  return null;
}
const rng = (a, b, s) => { const r = []; for (let k = a; k <= b; k += s) r.push(k); return r; };
const single = run((t) => ({ jump: t < DT }));
let dj = 0, dash = [], both = 0, bothMin = 1e9;
for (const a of rng(2, 50, 2)) dj = Math.max(dj, run((t) => ({ jump: t < DT || (t > a * DT && t < (a + 1) * DT) })) || 0);
for (const a of rng(2, 60, 2)) { const r = run((t) => ({ jump: t < DT, skill: t > a * DT && t < (a + 1) * DT })); if (r) dash.push(Math.round(r)); }
for (const a of rng(2, 40, 4)) for (const b of rng(2, 40, 4)) for (const c of rng(2, 50, 4)) { const r = run((t) => ({ jump: t < DT || (t > (a) * DT && t < (a + 1) * DT), skill: t > (a + b) * DT && t < (a + b + 1) * DT })); if (r) both = Math.max(both, r); }
console.log(JSON.stringify({ single: Math.round(single), doubleJumpMax: Math.round(dj), dashMin: Math.min(...dash), dashMax: Math.max(...dash), djPlusDashMax: Math.round(both) }));
if (process.argv[2] === 'dash') console.log(rng(2, 60, 2).map((a) => a + ':' + Math.round(run((t) => ({ jump: t < DT, skill: t > a * DT && t < (a + 1) * DT })) || 0)).join(' '));
