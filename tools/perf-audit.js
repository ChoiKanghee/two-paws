'use strict';
// Multiplayer Smoothness v2 · Phase 1: đo nền (baseline) phần CPU + băng thông của Online trên TỪNG màn (Tutorial, World 1–3, Lab).
//   · byte mỗi tin SSE (đúng khung server.js gửi: envelope + game snapshot) và băng thông ở 60 snapshot/s;
//   · server: µs mỗi tick (step) và µs mỗi snapshot (snapshot() + JSON.stringify);
//   · client: µs JSON.parse một tin, µs loadState (chế độ nội suy), ms replay n tick (chế độ dự đoán, n = RTT/8,33).
// Đo trên máy đang chạy (Node, một luồng, trung vị). KHÔNG phải số đo điện thoại thật: điện thoại tầm trung thường chậm hơn PC 3–6 lần (ước lượng, chưa đo).
//   node tools/perf-audit.js [--md docs/PERF-BASELINE.md] [--only T01,W3-01]
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
// --root <thư mục>: đo một bản khác (vd. `git archive 6291899` giải nén ra thư mục tạm) để so trước/sau trên cùng máy, cùng kịch bản
const ROOT = path.resolve(arg('--root') || path.join(__dirname, '..'));
const createGame = require(path.join(ROOT, 'game-core'));
const createClientEngine = require(path.join(ROOT, 'tests', 'helpers', 'client-engine'));
const LEVELS = createGame.LEVELS;
const NS = require('../public/netsync.js');   // bộ mã hóa delta luôn lấy từ bản hiện tại (để ước lượng byte delta trên snapshot của bản được đo)
const only = arg('--only') ? arg('--only').split(',') : null;
const DT = 1 / 120, SEC = 12;
const median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];

// Cùng kịch bản với tools/v2-bench.js: cả hai giữ phải, nhảy mỗi 0,9 s, kỹ năng mỗi 2,3 s, Retry mỗi 15 s.
function envelope(gs, tick) {
  return 'data: ' + JSON.stringify({ ready: true, tick, st: tick * 1000 / 120, rev: 1, ack: { bear: 1765000000000123, tiger: 1765000000000456 }, players: { bear: true, tiger: true, tigerJoined: true }, game: gs }) + '\n\n';
}
function auditLevel(i) {
  const g = createGame(undefined, i);
  g.setSeed(7); g.reset(); g.setLevel(i);
  const stepUs = [], snapUs = [], bytes = [], dbytes = [], msgs = [], enc = NS.createSnapEncoder();
  const n = SEC * 120;
  for (let k = 0; k < n; k++) {
    g.input('bear', [false, true, false], k % 108 === 0, k % 276 === 50);
    g.input('tiger', [false, true, false], k % 108 === 30, k % 276 === 120);
    let t = performance.now(); g.step(DT); stepUs.push((performance.now() - t) * 1000);
    if (k % 1800 === 1799) g.retry();
    if (k % 2 === 1) {
      t = performance.now(); const m = envelope(g.snapshot(), k); snapUs.push((performance.now() - t) * 1000);
      bytes.push(m.length); if (k % 30 === 1) msgs.push(m);
      const gs = JSON.parse(m.slice(6)).game, gd = enc.encode(gs);
      dbytes.push(gd ? m.length - JSON.stringify(gs).length - 8 + 6 + JSON.stringify(gd).length : m.length);   // cùng envelope, ',"game":…' thay bằng ',"gd":…'
    }
  }
  // client: parse + loadState + replay trên engine phía client (cùng file engine.js, nạp kèm game.js như trình duyệt)
  const cli = createClientEngine({ startIndex: i });
  const parseUs = [], loadUs = [], rep = { 12: [], 24: [], 48: [] };
  const timeIt = cli.run('((s,n)=>{const t=performance.now();if(n)replay(s,n,()=>null,1/120);else loadState(s);return performance.now()-t;})');
  cli.run('performance').now = () => performance.now();   // performance.now trong vm là giả (luôn 0) → gắn đồng hồ thật
  for (const m of msgs) {
    let t = performance.now(); const env = JSON.parse(m.slice(6)); parseUs.push((performance.now() - t) * 1000);
    loadUs.push(timeIt(env.game, 0) * 1000);
    for (const nn of [12, 24, 48]) rep[nn].push(timeIt(env.game, nn));
  }
  const avgB = bytes.reduce((a, b) => a + b, 0) / bytes.length;
  return {
    id: LEVELS[i].id, group: LEVELS[i].group, obs: (LEVELS[i].obstacles || []).length,
    bytesAvg: avgB, bytesMax: Math.max(...bytes), kbps: avgB * 60 * 8 / 1000,
    dAvg: dbytes.reduce((a, b) => a + b, 0) / dbytes.length, dKbps: dbytes.reduce((a, b) => a + b, 0) / dbytes.length * 60 * 8 / 1000,
    stepMed: median(stepUs), stepP99: pct(stepUs, .99), snapMed: median(snapUs),
    parseMed: median(parseUs), loadMed: median(loadUs), rep12: median(rep[12]), rep24: median(rep[24]), rep48: median(rep[48]),
  };
}

function main() {
  const rows = [];
  for (let i = 0; i < LEVELS.length; i++) {
    if (only && !only.includes(LEVELS[i].id)) continue;
    if (!only && !['tutorial', 'adventure', 'w2', 'w3'].includes(LEVELS[i].group)) continue;   // mặc định: Tutorial + World 1–3 (màn Lab: --only)
    rows.push(auditLevel(i));
  }
  const f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '–');
  let md = '| màn | nhóm | obstacle | byte/tin đầy đủ | max | kbit/s @60Hz | byte/tin delta | kbit/s delta | step µs (tb) | p99 | snapshot+JSON µs | parse µs | loadState µs | replay 12 tick ms | 24 tick | 48 tick |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n';
  for (const r of rows) md += `| ${r.id} | ${r.group} | ${r.obs} | ${f(r.bytesAvg, 0)} | ${r.bytesMax} | ${f(r.kbps, 0)} | ${f(r.dAvg, 0)} | ${f(r.dKbps, 0)} | ${f(r.stepMed)} | ${f(r.stepP99)} | ${f(r.snapMed)} | ${f(r.parseMed)} | ${f(r.loadMed)} | ${f(r.rep12, 2)} | ${f(r.rep24, 2)} | ${f(r.rep48, 2)} |\n`;
  const worst = rows.reduce((a, b) => (b.bytesAvg > a.bytesAvg ? b : a));
  const sum = `\nNặng nhất về byte: **${worst.id}** ${f(worst.bytesAvg, 0)} B/tin ≈ ${f(worst.kbps, 0)} kbit/s mỗi người (60 tin/s). Node ${process.version}, ${require('node:os').cpus()[0].model}.\n`;
  if (arg('--md')) { fs.writeFileSync(arg('--md'), md + sum); console.log('đã ghi', arg('--md')); } else console.log(md + sum);
  return rows;
}
if (require.main === module) main(); else module.exports = { auditLevel, main };
