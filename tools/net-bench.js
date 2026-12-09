'use strict';
// Benchmark mạng Online bằng thời gian ẢO (không dùng Wi-Fi/thiết bị thật, không dùng setTimeout): server = engine chạy 120 Hz + hàng đợi input + snapshot 60 Hz đúng như server.js,
// đường truyền = createLinkSim (RTT / jitter / mất gói kiểu TCP), client = NetView (nội suy) hoặc replay (dự đoán), vẽ 60 FPS. So sánh cùng điều kiện, cùng kịch bản:
//   raw (trước v0.5: vẽ thẳng snapshot mới nhất) · interp (nội suy) · predict (nội suy... + dự đoán nhân vật của mình, thử nghiệm).
// Đây là MÔ PHỎNG: không phải số đo trên mạng thật hay thiết bị thật và không phải SLA.
//   node tools/net-bench.js            in bảng tóm tắt;  node tools/net-bench.js --md docs/NETWORK-BENCH.md   ghi báo cáo markdown
const fs = require('node:fs');
const createClientEngine = require('../tests/helpers/client-engine');
const NS = require('../public/netsync.js');
const LEVELS = require('../public/levels.js');

const TICK = 1000 / 120, FRAME = 1000 / 60, SNAP_DIV = 2;
const lvIndex = (id) => LEVELS.findIndex((l) => l.id === id);

// Kịch bản: [thời điểm ms, vai, held[3] (trái, phải, nhảy), jump, skill]
const SCRIPTS = {
  walk: { level: 'T01', sec: 9, ev: [
    [508, "bear", [0, 1, 0]], [2500, 'bear', [0, 0, 0]], [3500, 'bear', [1, 0, 0]], [5000, 'bear', [0, 0, 0]],
    [1000, 'tiger', [0, 1, 0]], [3000, 'tiger', [0, 0, 0]], [4000, 'tiger', [1, 0, 0]], [6000, 'tiger', [0, 0, 0]],
    [6500, 'bear', [0, 0, 0], true],
  ] },
  platform: { level: 'L03', sec: 9, ev: [], setup: (e) => {   // Gấu cõng Hổ đứng yên trên bệ tự động đang chạy qua lại
    e.run('bear.x=250;bear.y=400-bear.h-14;bear.on=0;bear.grounded=true;riding=true;tiger.x=bear.x+(bear.w-tiger.w)/2;tiger.y=bear.y-tiger.h;tiger.grounded=true');
  } },
};
const HELD = (a) => a.map(Boolean);

function run({ script, mode, rtt, jitter, loss, seed = 1 }) {
  const sc = SCRIPTS[script], srv = createClientEngine({ startIndex: lvIndex(sc.level) }), cli = createClientEngine({ startIndex: lvIndex(sc.level) });
  if (sc.setup) sc.setup(srv);
  const par = { rtt, jitter, loss: loss / 100 };
  const L = { bearUp: NS.createLinkSim(par, seed), tigerUp: NS.createLinkSim(par, seed + 1), down: NS.createLinkSim(par, seed + 2) };
  const net = NS.createNetView({ interp: mode !== 'raw', typeOf: (li, i) => LEVELS[li]?.obstacles?.[i]?.type });
  const pred = NS.createPredictor('bear');
  // lịch input của từng người (thời điểm tạo ở client) → thời điểm server nhận
  const frames = { bear: [], tiger: [] }, seq = { bear: 0, tiger: 0 };
  const inQ = { bear: [], tiger: [] };
  const held = { bear: [0, 0, 0], tiger: [0, 0, 0] };
  for (const e of sc.ev) {
    const [t, role, h, jump, skill] = e, f = { seq: ++seq[role], t, held: HELD(h), jump: !!jump, skill: !!skill };
    frames[role].push(f);
    inQ[role].push({ arr: L[role + 'Up'].send('up', t), f });
  }
  for (const r of ['bear', 'tiger']) inQ[r].sort((a, b) => a.arr - b.arr);
  const sq = { bear: [], tiger: [] }, ackd = { bear: 0, tiger: 0 };
  const truth = [];   // mỗi tick: snapshot
  const pending = [];  // snapshot đang bay: {arr, env}
  let tick = 0, t = 0, nextFrame = FRAME, render = [];
  const total = sc.sec * 1000;
  const frameLog = [];
  while (t < total) {
    // server nhận input
    for (const r of ['bear', 'tiger']) while (inQ[r].length && inQ[r][0].arr <= t) sq[r].push(inQ[r].shift().f);
    for (const r of ['bear', 'tiger']) { const q = sq[r]; if (q.length) { const f = q.shift(); srv.input(r, f.held, f.jump, f.skill); ackd[r] = f.seq; } }
    srv.step(1 / 120); tick++; t = tick * TICK;
    const snap = srv.snapshot(); truth.push(snap);
    if (tick % SNAP_DIV === 0) pending.push({ arr: L.down.send('down', t), env: { st: tick * TICK, rev: 0, ready: true, ack: { ...ackd }, tick, game: snap } });
    // client: nhận snapshot, vẽ khung hình 60 FPS
    while (pending.length && pending[0].arr <= t) { const p = pending.shift(); net.push(p.env, p.arr); pred.ack(p.env.ack.bear); }
    while (nextFrame <= t) {
      const now = nextFrame; nextFrame += FRAME;
      // client tạo frame input (bear) ở thời điểm f.t để predictor biết
      for (const f of frames.bear) if (f.t <= now && !f.noted) { f.noted = true; pred.note(f); }
      let snapR;
      if (mode === 'predict' && net.latest()) {
        const env = net.latest(), plan = pred.plan(env, now, net.serverNow(now), rtt);
        const sched = Array.from({ length: plan.n }, (_, i) => plan.sched(i) || []);
        snapR = cli.run('((s,n,sch)=>{replay(s,n,(i)=>sch[i],1/120);return JSON.parse(JSON.stringify(snapshot()));})')(env.game, plan.n, sched);
      } else { const v = net.view(now); snapR = v && v.snap; }
      if (snapR) frameLog.push({ now, snap: snapR });
    }
  }
  return metrics(sc, frameLog, truth, rtt);
}

function metrics(sc, log, truth, rtt) {
  const tr = (role, ms) => truth[Math.max(0, Math.min(truth.length - 1, Math.round(ms / TICK) - 1))][role];
  const out = {};
  // 1) tuổi hiển thị: render của Hổ (người kia) khớp với truth ở thời điểm nào trong quá khứ
  const age = [];
  for (const f of log) {
    const truthNow = tr('tiger', f.now), moving = Math.abs(tr('tiger', f.now).x - tr('tiger', f.now - 100).x) > 3;
    if (!moving) continue;
    let best = 1e9, bt = f.now;
    for (let k = -50; k < 500; k++) { const tt = f.now - k * TICK; if (tt < 0 || tt > truth.length * TICK) continue; const d = Math.abs(tr('tiger', tt).x - f.snap.tiger.x); if (d < best) { best = d; bt = tt; } }
    age.push(f.now - bt);
  }
  out.remoteAge = age.length ? age.reduce((a, b) => a + b, 0) / age.length : NaN;
  // 2) mượt: độ lệch chuẩn/trung bình của bước x giữa các khung khi Hổ đang chạy đều (đoạn 1,5 s đầu sau khi bắt đầu chạy), số khung đứng hình
  const steps = [], stalls = { n: 0, max: 0 };
  let run0 = 0;
  for (let i = 1; i < log.length; i++) {
    const t0 = log[i - 1].now, t1 = log[i].now;
    if (t0 > 1300 && t1 < 2900 && sc.level === 'T01') {   // Hổ chạy đều ~1000..3000
      const dx = Math.abs(log[i].snap.tiger.x - log[i - 1].snap.tiger.x); steps.push(dx);
      if (dx < 0.01) { run0++; stalls.n++; stalls.max = Math.max(stalls.max, run0); } else run0 = 0;
    }
  }
  if (steps.length) { const m = steps.reduce((a, b) => a + b, 0) / steps.length; out.stepMean = m; out.jerk = Math.sqrt(steps.reduce((a, b) => a + (b - m) ** 2, 0) / steps.length) / (m || 1); out.stalls = stalls.n; out.stallMax = stalls.max; }
  // 3) độ trễ từ lúc bấm đến lúc thấy (Gấu = nhân vật của mình): phím phải lúc 500 ms
  if (sc.level === 'T01') {
    const x0 = log.find((f) => f.now >= 450).snap.bear.x;
    const mv = log.find((f) => f.now > 500 && Math.abs(f.snap.bear.x - x0) > 0.5);
    out.startLatency = mv ? mv.now - 500 : NaN;
    // nhảy lúc 6500
    const y0 = log.find((f) => f.now >= 6450).snap.bear.y, jv = log.find((f) => f.now > 6500 && f.snap.bear.y < y0 - 1);
    out.jumpLatency = jv ? jv.now - 6500 : NaN;
    // sai số so với server tại cùng thời điểm (Gấu): trung bình |x render − x truth|
    let e = 0, n = 0; for (const f of log) { e += Math.abs(f.snap.bear.x - tr('bear', f.now + rtt / 2).x); n++; } out.ownErr = e / n;   // so với server tại thời điểm input của mình sẽ có hiệu lực (now + RTT/2)
  }
  // 4) bệ + người đứng trên bệ: độ lệch tương đối so với truth (bệ tự động, Gấu cõng Hổ)
  if (sc.level === 'L03') {
    let worst = 0;
    for (const f of log) {
      const m = f.snap.ob[0], rel = f.snap.bear.x - m.x, relY = (f.snap.bear.y + 88) - m.y;
      const t0 = tr('bear', f.now), ob0 = truth[Math.round(f.now / TICK) - 1].ob[0], trel = t0.x - ob0.x, trelY = (t0.y + 88) - ob0.y;
      if (f.now > 500) worst = Math.max(worst, Math.abs(rel - trel), Math.abs(relY - trelY), Math.abs((f.snap.tiger.x - f.snap.bear.x) - (tr('tiger', f.now).x - t0.x)));
    }
    out.riderOffset = worst;
  }
  return out;
}

const f1 = (v) => (v === undefined || Number.isNaN(v) ? '–' : v.toFixed(1));
function table(rows, cols) {
  const head = '| ' + cols.map((c) => c[0]).join(' | ') + ' |\n|' + cols.map(() => '---').join('|') + '|\n';
  return head + rows.map((r) => '| ' + cols.map((c) => c[1](r)).join(' | ') + ' |').join('\n') + '\n';
}
function main() {
  const modes = ['raw', 'interp', 'predict'], res = [];
  const grid = [];
  for (const rtt of [50, 100, 200, 300]) for (const jitter of [0, 30, 60, 100]) grid.push({ rtt, jitter, loss: 0 });
  for (const loss of [1, 3, 5]) grid.push({ rtt: 100, jitter: 30, loss });
  for (const g of grid) {
    const row = { ...g };
    for (const m of modes) {
      const w = run({ script: 'walk', mode: m, ...g }), p = run({ script: 'platform', mode: m, ...g });
      row[m] = { ...w, riderOffset: p.riderOffset };
    }
    res.push(row);
  }
  const cell = (m, k, d = 1) => (r) => (r[m][k] === undefined || Number.isNaN(r[m][k]) ? '–' : r[m][k].toFixed(d));
  const mk = (title, k, d) => `#### ${title}\n\n` + table(res, [['RTT', (r) => r.rtt], ['jitter', (r) => r.jitter], ['loss %', (r) => r.loss], ['trước (raw)', cell('raw', k, d)], ['nội suy', cell('interp', k, d)], ['nội suy + dự đoán', cell('predict', k, d)]]);
  let md = '# Network benchmark (MÔ PHỎNG, thời gian ảo)\n\nSinh bởi `node tools/net-bench.js --md docs/NETWORK-BENCH.md`. Server = engine thật chạy 120 Hz, snapshot 60 Hz, input xếp hàng một frame/tick; đường truyền = `createLinkSim` (RTT/jitter/mất gói kiểu TCP: gói mất bị gửi lại sau ≈1,5 RTT và chặn cả hàng); client vẽ 60 FPS. **Không phải đo trên mạng thật hay thiết bị thật.**\n\n';
  md += mk('Độ trễ từ lúc bấm phải đến khi thấy Gấu (của mình) bắt đầu chạy, ms (thấp = tốt)', 'startLatency') + '\n';
  md += mk('Độ trễ từ lúc bấm nhảy đến khi thấy Gấu rời đất, ms', 'jumpLatency') + '\n';
  md += mk('Tuổi hình ảnh của Hổ (người kia) so với server, ms (âm = vẽ vượt trước server)', 'remoteAge') + '\n';
  md += mk('Độ giật của Hổ đang chạy đều: độ lệch chuẩn/trung bình của bước x giữa các khung (0 = đều tuyệt đối)', 'jerk', 2) + '\n';
  md += mk('Số khung đứng hình khi Hổ đang chạy (trong 1,6 s, 96 khung)', 'stalls', 0) + '\n';
  md += mk('Sai số vị trí Gấu (của mình) so với server tại thời điểm input của mình có hiệu lực (now + RTT/2), px', 'ownErr') + '\n';
  md += mk('Bệ + Gấu cõng Hổ: lệch tương đối lớn nhất so với server, px (0 = người đứng trên bệ không trôi khỏi bệ)', 'riderOffset', 2) + '\n';
  if (process.argv.includes('--md')) { const out = process.argv[process.argv.indexOf('--md') + 1]; fs.mkdirSync(require('node:path').dirname(out), { recursive: true }); fs.writeFileSync(out, md); console.log('đã ghi', out); }
  else console.log(md);
  return res;
}
if (require.main === module) main(); else module.exports = { run, main };
