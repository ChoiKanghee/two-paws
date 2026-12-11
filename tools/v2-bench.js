'use strict';
// Gameplay v2 · M6: đo phần Gameplay v2 có thể làm nặng Online — kích thước snapshot và thời gian server xử lý một tick
// (step 120 Hz + snapshot 60 Hz, đúng nhịp server.js). So với bản TRƯỚC v2 (commit 00b1e5d) cho các màn cũ.
// Đo trên máy đang chạy (Node, một luồng), lấy trung vị 5 lần; là số đo engine, không phải đo mạng hay thiết bị thật.
//   node tools/v2-bench.js --base <thư mục chứa bản 00b1e5d (git archive)> [--md out.md]
const path = require('node:path');
const fs = require('node:fs');
const { performance } = require('node:perf_hooks');

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const ROOT = path.join(__dirname, '..');
const variants = [['v2 (hiện tại)', ROOT]];
if (arg('--base')) variants.unshift(['trước v2 (00b1e5d)', path.resolve(arg('--base'))]);

const IDS = ['T01', 'W1-03', 'W1-05', 'L03', 'L06', 'V01', 'V02', 'V05', 'W2-01'];
const SEC = 60, DT = 1 / 120, RUNS = 5;
// Kịch bản chung: cả hai giữ phải, nhảy mỗi 0,9 s, kỹ năng mỗi 2,3 s; mỗi 15 s Retry (để có hồi sinh/khôi phục checkpoint).
function drive(g, n, onSnap) {
  for (let i = 0; i < n; i++) {
    const t = i * DT, j = i % 108 === 0, s = i % 276 === 50;
    g.input('bear', [false, true, false], j, s);
    g.input('tiger', [false, true, false], i % 108 === 30, i % 276 === 120);
    g.step(DT);
    if (i % 1800 === 1799) g.retry();
    if (i % 2 === 1) onSnap(g.snapshot(), t);
  }
}
const median = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];

function bench(dir) {
  const createGame = require(path.join(dir, 'game-core.js'));
  const LEVELS = require(path.join(dir, 'public', 'levels.js'));
  const out = {};
  for (const id of IDS) {
    const idx = LEVELS.findIndex((l) => l.id === id);
    if (idx < 0) { out[id] = null; continue; }
    // kích thước: trung bình / lớn nhất của tin nhắn SSE (cùng khung như server.js broadcast)
    let sum = 0, max = 0, cnt = 0;
    drive(createGame(undefined, idx), SEC * 120, (snap, t) => {
      const msg = 'data: ' + JSON.stringify({ ready: true, tick: Math.round(t * 120), st: t * 1000, rev: 0, ack: { bear: 0, tiger: 0 }, players: { bear: true, tiger: true, tigerJoined: true }, game: snap }) + '\n\n';
      sum += msg.length; max = Math.max(max, msg.length); cnt++;
    });
    // thời gian: µs cho mỗi tick server (step + nửa snapshot), trung vị RUNS lần
    const times = [];
    for (let r = 0; r < RUNS; r++) {
      const g = createGame(undefined, idx);
      const t0 = performance.now();
      drive(g, SEC * 120, (snap) => JSON.stringify(snap));
      times.push((performance.now() - t0) * 1000 / (SEC * 120));
    }
    out[id] = { avgBytes: Math.round(sum / cnt), maxBytes: max, usPerTick: +median(times).toFixed(1) };
  }
  return out;
}

const res = variants.map(([name, dir]) => [name, bench(dir)]);
const cell = (v, k) => (v && v[k] !== undefined ? String(v[k]) : '—');
let md = '| Màn | ' + res.map(([n]) => `${n}: byte TB / max`).join(' | ') + ' | ' + res.map(([n]) => `${n}: µs/tick`).join(' | ') + ' |\n';
md += '|---|' + res.map(() => '---').join('|') + '|' + res.map(() => '---').join('|') + '|\n';
for (const id of IDS) md += `| ${id} | ` + res.map(([, r]) => (r[id] ? `${r[id].avgBytes} / ${r[id].maxBytes}` : '—')).join(' | ') + ' | ' + res.map(([, r]) => cell(r[id], 'usPerTick')).join(' | ') + ' |\n';
md += `\nĐiều kiện: ${SEC} s thời gian game mỗi màn, 120 tick/s, snapshot mỗi 2 tick; ${RUNS} lần, lấy trung vị; Node ${process.version}, ${process.platform}.\n` +
  `Ngân sách một tick ở 120 Hz là 8333 µs.\n`;
console.log(md);
if (arg('--md')) { fs.writeFileSync(arg('--md'), md); console.log('đã ghi', arg('--md')); }
