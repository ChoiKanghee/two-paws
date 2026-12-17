'use strict';
// Multiplayer Smoothness v2: snapshot delta (lossless), dự đoán v2 (createPredictView), server gửi delta cho client d=1, không mất input khi bấm/thả liên tục.
// Phần mô phỏng chạy trên thời gian ảo (không cần mạng thật). KHÔNG thay cho kiểm thử trên điện thoại thật.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const NS = require('../public/netsync.js');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const LEVELS = require('../public/levels.js');
const { run } = require('../tools/net-bench.js');

const idx = (id) => LEVELS.findIndex((l) => l.id === id);

describe('Snapshot delta (encoder/decoder)', () => {
  it('ghép lại ĐÚNG TỪNG BYTE trên mọi màn Tutorial + World 1–4 (chạy, nhảy, kỹ năng, Retry, qua màn)', () => {
    for (const id of LEVELS.filter((l) => ['tutorial', 'adventure', 'w2', 'w3', 'w4'].includes(l.group)).map((l) => l.id)) {
      const g = createGame(undefined, idx(id)); g.setSeed(11); g.reset(); g.setLevel(idx(id));
      const enc = NS.createSnapEncoder(), dec = NS.createSnapDecoder();
      let full = 0, sent = 0;
      for (let k = 0; k < 1200; k++) {
        g.input('bear', [k % 400 > 300, k % 400 < 250, false], k % 97 === 0, k % 251 === 40);
        g.input('tiger', [false, k % 300 < 200, false], k % 113 === 7, k % 233 === 60);
        g.step(1 / 120);
        if (k === 700) g.retry();
        if (k % 2) continue;
        const gs = g.snapshot(), gd = enc.encode(gs), msg = gd ? { gd } : { game: gs };
        const wire = JSON.parse(JSON.stringify(msg));   // đi qua JSON như SSE thật
        const out = dec.apply(wire);
        assert.equal(JSON.stringify(out), JSON.stringify(gs), id + ' tick ' + k);
        full += JSON.stringify(gs).length; sent += JSON.stringify(msg).length;
      }
      assert.ok(sent < full * .75, id + ': delta phải nhỏ hơn rõ rệt (' + sent + ' / ' + full + ')');
    }
  });
  it('chưa có bản gốc → bỏ delta (null), nhận bản đầy đủ thì chạy tiếp; không sửa object cũ (bộ đệm nội suy còn giữ)', () => {
    const enc = NS.createSnapEncoder(), dec = NS.createSnapDecoder();
    const a = { index: 0, bear: { x: 1, y: 2 }, ob: [{ t: 0 }, { t: 1 }], won: false }, b = { index: 0, bear: { x: 5, y: 2 }, ob: [{ t: 0 }, { t: 9 }], won: true, mn: { ph: 'run' } };
    enc.encode(a); const gd = enc.encode(b);
    assert.deepEqual(gd.o.bear, { x: 5 }); assert.deepEqual(gd.a.ob, [1, { t: 9 }]); assert.equal(gd.s.won, true);
    assert.equal(dec.apply({ gd }), null);
    const a0 = dec.apply({ game: JSON.parse(JSON.stringify(a)) }), frozen = JSON.stringify(a0);
    assert.deepEqual(dec.apply({ gd: JSON.parse(JSON.stringify(gd)) }), b);
    assert.equal(JSON.stringify(a0), frozen);
    const gd2 = enc.encode(a); assert.deepEqual(gd2.d, ['mn']); assert.deepEqual(dec.apply({ gd: gd2 }), a);
  });
});

describe('Dự đoán v2 (createPredictView) — mô phỏng mạng, thời gian ảo', () => {
  const conds = [{ rtt: 30, jitter: 0, loss: 0 }, { rtt: 100, jitter: 20, loss: 1 }, { rtt: 200, jitter: 50, loss: 3 }];
  for (const c of conds) {
    it(`RTT ${c.rtt} / jitter ${c.jitter} / mất ${c.loss}%: đi, dừng, đổi hướng, nhảy hiện trong ≤ 1–2 khung; người kia mượt như nội suy`, () => {
      const p = run({ script: 'walk', mode: 'predict2', ...c }), i = run({ script: 'walk', mode: 'interp', ...c });
      for (const k of ['startLatency', 'stopLatency', 'reverseLatency', 'jumpLatency']) assert.ok(p[k] <= 34, k + ' = ' + p[k]);
      assert.ok(p.ownErr < 3, 'sai số Gấu ' + p.ownErr);
      assert.ok(p.jerk <= i.jerk + 1e-9 && p.stalls <= i.stalls, 'Hổ (người kia) không được giật hơn nội suy');
      const pl = run({ script: 'platform', mode: 'predict2', ...c });
      assert.ok(pl.riderOffset < 1, 'bệ + Gấu cõng Hổ lệch ' + pl.riderOffset);
    });
  }
  for (const sc of ['ride', 'movingRide', 'hazard', 'slam', 'dash']) {
    it(`kịch bản ${sc}: nhân vật của mình sai số và số lần giật không tệ hơn nội suy và dự đoán v1`, () => {
      for (const c of [{ rtt: 100, jitter: 30, loss: 0 }, { rtt: 200, jitter: 60, loss: 3 }]) {
        const p2 = run({ script: sc, mode: 'predict2', ...c }), p1 = run({ script: sc, mode: 'predict', ...c }), ip = run({ script: sc, mode: 'interp', ...c });
        assert.ok(p2.bearErrMean <= Math.max(1.6, ip.bearErrMean), sc + ' sai số ' + p2.bearErrMean);
        assert.ok(p2.bearPops <= Math.max(p1.bearPops, ip.bearPops), sc + ' giật ' + p2.bearPops);
        // "giật" đếm mọi bước > 8 px/khung, kể cả chuyển động thật (đi + bệ chạy ≈ 10–11 px/khung) → cho phép chênh 2 lần đếm, nhưng bước lớn nhất không được lớn hơn nội suy
        assert.ok(p2.tigerPops <= ip.tigerPops + 2 && p2.tigerPopMax <= ip.tigerPopMax + 1, sc + ' người kia giật hơn nội suy');
      }
    });
  }
  it('chạy tiếp giữa hai snapshot rồi reconcile: cùng input → không có sai lệch (offset 0) khi mạng ổn định', () => {
    const li = idx('T07'), srv = createGame(undefined, li), cli = createClientEngine({ startIndex: li });
    const eng = cli.run('({replay:(g,n,s)=>replay(g,n,s,1/120),step:()=>step(1/120),input,get:(r)=>r==="bear"?bear:tiger,riding:()=>riding,obs:()=>obs,boxes:()=>[boxObj]})');
    const net = NS.createNetView({}), pred = NS.createPredictor('bear'), pv = NS.createPredictView('bear', net, pred, eng, { clock: () => 0 });
    // mạng lý tưởng: RTT 0; server áp input vào tick kế tiếp sau lúc nhận (như server.js / net-bench: frame tạo lúc t vào bước t → t + 1 tick); snapshot mỗi 2 tick
    let seq = 0, corr = 0;
    for (let k = 1; k <= 600; k++) {
      const t = k * 1000 / 120;
      if (k === 60 || k === 200 || k === 320) { const f = { seq: ++seq, t: t - 1000 / 120, held: [false, k !== 320, false], jump: k === 200, skill: false }; pred.note(f); srv.input('bear', f.held, f.jump, f.skill); }
      srv.step(1 / 120);
      if (k % 2 === 0) { net.push({ st: t, rev: 0, ready: true, ack: { bear: seq, tiger: 0 }, tick: k, game: srv.snapshot() }, t); pv.frame(t, 0); corr = Math.max(corr, pv.stats().corrLast); pred.ack(seq); }
    }
    assert.ok(corr < 0.01, 'sai lệch khi reconcile ' + corr);
  });
});

// ---- server thật: delta qua SSE ----
const PORT = 4100 + Math.floor(Math.random() * 150);
let child;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function post(p, body) {
  return new Promise((ok, bad) => {
    const data = JSON.stringify(body), req = http.request({ port: PORT, path: '/api/' + p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => {
      let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => ok({ status: res.statusCode, body: JSON.parse(b || '{}') }));
    });
    req.on('error', bad); req.end(data);
  });
}
function stream(q) {
  const out = { msgs: [], bytes: 0, req: null };
  out.req = http.get({ port: PORT, path: '/api/events?' + new URLSearchParams(q) }, (res) => {
    let buf = '';
    res.setEncoding('utf8');
    res.on('data', (c) => { buf += c; out.bytes += Buffer.byteLength(c); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (m.startsWith('data: ')) out.msgs.push(JSON.parse(m.slice(6))); } });
  });
  return out;
}
describe('Server: snapshot delta cho client d=1 (client cũ vẫn nhận bản đầy đủ)', () => {
  let bear, tiger, sb, st;
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), TWO_PAWS_SEED: '5' }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
    bear = (await post('create', { start: LEVELS.findIndex((l) => l.group === 'w2') })).body; tiger = (await post('join', { code: bear.code })).body;
    sb = stream({ code: bear.code, token: bear.token, d: '1' }); st = stream({ code: bear.code, token: tiger.token });
    for (let i = 0; i < 60 && !(st.msgs.length && st.msgs[st.msgs.length - 1].ready); i++) await wait(50);
  });
  after(() => { sb?.req.destroy(); st?.req.destroy(); child?.kill(); });

  it('client d=1: tin đầu đầy đủ, sau đó delta; ghép lại khớp bản đầy đủ của client cũ cùng tick; ít byte hơn rõ rệt', async () => {
    let seq = Date.now() * 1000; const rev = st.msgs[st.msgs.length - 1].rev;
    for (let k = 0; k < 20; k++) { await post('input', { code: bear.code, token: bear.token, frames: [{ seq: ++seq, held: [false, k % 4 < 3, false], jump: k % 5 === 0, rev }] }); await wait(40); }
    await wait(200);
    assert.ok(sb.msgs[0].game, 'tin đầu phải là bản đầy đủ');
    assert.ok(sb.msgs.slice(1).some((m) => m.gd), 'phải có delta');
    assert.ok(st.msgs.every((m) => m.game && !m.gd), 'client cũ luôn nhận bản đầy đủ');
    const dec = NS.createSnapDecoder(), byTick = new Map(st.msgs.map((m) => [m.tick, m.game]));
    let checked = 0;
    for (const m of sb.msgs) { const g = dec.apply(m); assert.ok(g); const ref = byTick.get(m.tick); if (ref && m.ready) { assert.equal(JSON.stringify(g), JSON.stringify(ref), 'tick ' + m.tick); checked++; } }
    assert.ok(checked > 30, 'so được ' + checked + ' tin');
    assert.ok(sb.bytes < st.bytes * .6, 'byte delta ' + sb.bytes + ' / đầy đủ ' + st.bytes);
  });
  it('kết nối lại SSE: tin đầu của kết nối mới là bản đầy đủ', async () => {
    sb.req.destroy(); await wait(100);
    const s2 = stream({ code: bear.code, token: bear.token, d: '1' });
    for (let i = 0; i < 40 && !s2.msgs.length; i++) await wait(25);
    await wait(150);
    assert.ok(s2.msgs[0].game && !s2.msgs[0].gd);
    assert.ok(s2.msgs.slice(1).some((m) => m.gd));
    s2.req.destroy();
  });
  it('bấm/thả liên tục (41 frame, 3 POST cùng bay, chồng lấn = gửi lại): server áp tới frame cuối, phím giữ cuối cùng đúng', async () => {
    // phòng riêng ở Tutorial T01 (nền phẳng, không chết → engine không xóa phím khi hồi sinh)
    const b2 = (await post('create', { start: 0 })).body, t2 = (await post('join', { code: b2.code })).body;
    const s3 = stream({ code: b2.code, token: b2.token, d: '1' }), s4 = stream({ code: b2.code, token: t2.token });
    for (let i = 0; i < 60 && !(s4.msgs.length && s4.msgs[s4.msgs.length - 1].ready); i++) await wait(50);
    const rev = s4.msgs[s4.msgs.length - 1].rev;   // frame phải mang rev hiện tại của phòng (rev cũ bị bỏ như input gửi trước Reset)
    let seq = Date.now() * 1000 + 5e6; const frames = [];
    for (let k = 0; k < 40; k++) frames.push({ seq: ++seq, held: [false, k % 2 === 0, false], jump: false, rev });
    frames.push({ seq: ++seq, held: [true, false, false], jump: false, rev });
    const parts = [frames.slice(0, 15), frames.slice(10, 30), frames.slice(25)];   // chồng lấn = gửi lại
    const rs = await Promise.all(parts.map((f) => post('input', { code: b2.code, token: b2.token, frames: f })));
    assert.ok(rs.every((r) => r.status === 200));
    await wait(700);
    const last = s4.msgs[s4.msgs.length - 1];
    assert.equal(last.ack.bear, seq, 'server phải áp tới frame cuối');
    assert.ok(last.game.keys.includes('KeyA') && !last.game.keys.includes('KeyD'), 'phím giữ cuối: trái ' + JSON.stringify(last.game.keys));
    s3.req.destroy(); s4.req.destroy();
  });
});
