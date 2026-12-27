'use strict';
// Chơi TRỌN một màn World 2 / World 3 qua server.js thật: hai phiên (Gấu, Hổ) gửi input từng frame qua HTTP, nhận trạng thái qua SSE, tốc độ thật 120 tick/giây.
// Lời giải là lời giải input thật của tests/helpers/w2-solutions.js, w3-solutions.js; tính lại từ trạng thái server ở đầu mỗi khu (không ghi trạng thái lên server).
// Kiểm tra thêm: hai phiên nhận cùng trạng thái ở mỗi tick; Retry sau checkpoint 3; Hổ ngắt kết nối rồi nối lại sau checkpoint 5.
// node tools/online-w2.js W2-02 [extras]   (chạy ~4–6 phút; mã thoát 0 = thắng, hai phiên khớp). Không giả lập độ trễ: người gửi phát lại phím tính sẵn, không tự chỉnh như người chơi.
const { Worker, isMainThread, parentPort, workerData, receiveMessageOnPort, MessageChannel } = require('node:worker_threads');
const path = require('node:path'), http = require('node:http');
if (!isMainThread) {
  const { port, start, up } = workerData, seen = new Map(), stat = { same: 0, diff: 0 }, agent = new http.Agent({ keepAlive: true, noDelay: true }), chain = { bear: Promise.resolve(), tiger: Promise.resolve() }; let cred;
  const post = (p, body) => new Promise((ok, bad) => { const r = http.request({ port, agent, path: '/api/' + p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => { let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => ok({ status: res.statusCode, body: JSON.parse(b || '{}') })); }); r.on('error', bad); r.end(JSON.stringify(body)); });
  const stream = (who) => { const req = http.get({ port, path: '/api/events?' + new URLSearchParams(cred[who]) }, (res) => { let buf = ''; res.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (!m.startsWith('data: ')) continue;
    const j = JSON.parse(m.slice(6)), g = JSON.stringify(j.game), key = j.tick + '/' + j.rev, o = seen.get(key);
    if (o && o.who !== who) { stat[o.g === g ? 'same' : 'diff']++; seen.delete(key); } else { seen.set(key, { who, g }); if (seen.size > 400) seen.delete(seen.keys().next().value); }
    if (who === 'bear') up.postMessage({ j, stat: { ...stat } }); } }); }); req.on('error', () => {}); return req; };
  (async () => {
    const b = (await post('create', { start })).body, t = (await post('join', { code: b.code })).body;
    cred = { bear: { code: b.code, token: b.token }, tiger: { code: b.code, token: t.token } }; stream('bear'); let ts = stream('tiger');
    parentPort.on('message', (m) => {
      if (m.frames) for (const who of ['bear', 'tiger']) chain[who] = chain[who].then(() => post('input', { ...cred[who], frames: m.frames[who] })).catch(() => {});
      if (m.act) post(m.act, cred.bear);
      if (m.drop) { ts.destroy(); setTimeout(() => { ts = stream('tiger'); }, 700); }
    });
  })();
} else (async () => {
  const { spawn } = require('node:child_process'), assert = require('node:assert/strict'), createClientEngine = require('../tests/helpers/client-engine'), { Driver } = require('../tests/helpers/driver');
  const LEVELS = require('../public/levels.js'), FIX = require('../tests/fixtures/w2-online-levels.js');
  const [id, extras] = process.argv.slice(2), SOL = require(`../tests/helpers/${id.slice(0, 2).toLowerCase()}-solutions`), start = FIX.findIndex((l) => l.id === id), real = LEVELS.findIndex((l) => l.id === id), L = LEVELS[real], port = 5100 + (process.pid % 800);
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: port, TWO_PAWS_TEST_LEVELS: path.join(__dirname, '..', 'tests', 'fixtures', 'w2-online-levels.js') }, stdio: 'ignore' });
  let code = 1;
  await new Promise((r) => setTimeout(r, 1200));
  const { port1, port2 } = new MessageChannel(), wk = new Worker(__filename, { workerData: { port, start, up: port2 }, transferList: [port2] }), nap = new Int32Array(new SharedArrayBuffer(4)), sleep = (ms) => Atomics.wait(nap, 0, 0, ms);
  const me = createClientEngine({ levels: FIX, startIndex: start }); let last = null, stat = null, seq = 0, ack = 0, out = [];
  const frame = (f) => { for (const who of ['bear', 'tiger']) me.input(who, f[who].held, f[who].jump, f[who].skill); me.step(1 / 120); };
  const poll = () => { let m, n = null; while ((m = receiveMessageOnPort(port1))) n = m.message; if (!n) return false; last = n.j; stat = n.stat; ack = Math.min(last.ack.bear, last.ack.tiger); return true; };
  const batch = (fs) => { const frames = { bear: [], tiger: [] }; for (const f of fs) for (const who of ['bear', 'tiger']) frames[who].push({ seq: f.seq, rev: last.rev, ...f[who] }); wk.postMessage({ frames }); };
  // Mỗi khu: lấy trạng thái server lúc hai người đứng yên, tính cả chuỗi phím của khu trên bản sao, rồi phát từng khung qua mạng đúng nhịp 120 khung/giây.
  let IDLE = 420;   // tick đứng yên chờ tính xong, để pha đá rơi / chông / bệ trên bản sao trùng với server
  const lead = 4;   // giữ hàng đợi của server ngắn (≤ 5: server áp đúng một khung mỗi tick)
  const net = { input(who, held, jump, skill) { (this.f = this.f || {})[who] = { held, jump: !!jump, skill: !!skill }; }, step() { const f = { seq: ++seq, ...this.f }; out.push(f); frame(f); }, snapshot: () => ({ ...me.snapshot(), index: real }) };
  const play = (fn) => { settle(80); const S0 = last.tick, seq0 = seq; me.run('loadState(' + JSON.stringify(last.game) + ');keys.clear();pressed.clear()'); me.run('for(let i=0;i<' + IDLE + ';i++)step(1/120)'); out = []; try { fn(); } catch (e) { seq = seq0; throw e; }
    settle(9000, () => last.tick >= S0 + IDLE - 4); const t0 = Date.now(), first = out[0].seq, T0 = last.tick; let i = 0;
    while (i < out.length) { poll(); const due = Math.min(out.length, i - Math.max(0, ack - first + 1) > lead + 12 ? i : Math.floor((Date.now() - t0) * .12) + lead); if (due > i) { batch(out.slice(i, Math.min(due, i + 6))); i = Math.min(due, i + 6); } else sleep(1); if (Date.now() - t0 > out.length / .12 * 1.6 + 9000) throw Error('server không xác nhận input'); }
    settle(3000, () => ack >= seq); if (process.env.VERBOSE) console.log('  khung', out.length, 'tick server', last.tick - T0, 'lệch', JSON.stringify(['bear', 'tiger'].map((w) => +(last.game[w].x - me.snapshot()[w].x).toFixed(1)))); };
  const settle = (ms, ok) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { sleep(10); poll(); if (ok && ok()) return true; } return !ok; };
  const act = (m, ok, what) => { settle(150); const e = last.rev; wk.postMessage(m); if (!settle(5000, () => last.rev > e && last.ready && (!ok || ok()))) throw Error(what); };
  try {
    if (!settle(6000, () => last && last.ready)) throw Error('phòng không sẵn sàng');
    const d = new Driver([net]), S = SOL[id.replace('-', '_').toLowerCase()]({ extras: extras === 'extras' }), t0 = Date.now(); let did = '';
    const pv = JSON.stringify(last.game.pv);
    const st = [...L.cp.map((x, i) => [x, 'cp', i]), ...L.pass.map((x, i) => [x, 'ps', i])].sort((p, q) => p[0] - q[0]), n = () => last.game.cpHit.filter(Boolean).length, stage = () => { let i = 0; while (i < st.length && (st[i][1] === 'cp' ? last.game.cpHit : last.game.ps)[st[i][2]]) i++; return i; };
    let redo = 0, done = {};
    for (let k = 0; k < S.zones.length;) {
      const n0 = n(), ok = () => (k < st.length ? stage() > k : last.game.won);
      try { play(() => { S.zones[k](d); d.hold('', '', .1); }); } catch (e) { if (process.env.VERBOSE) console.log('  ' + String(e.message).slice(0, 160)); if (/xác nhận/.test(e.message)) throw e; }
      if (!ok()) try { play(() => { if (k < st.length) S.kit.station(d, k, st[k][1], st[k][2]); else S.kit.goal(d, L.goal); d.hold('', '', .1); }); } catch (e) { if (/xác nhận/.test(e.message)) throw e; }   // lệch vài px vì mạng: đi nốt tới trạm
      if (process.env.VERBOSE) console.log(id, 'khu', k + 1, ok() ? 'ok' : 'chưa qua');
      if (!ok()) { IDLE = 420 + redo * 53 % 300; if (++redo > 12) throw Error('kẹt ở khu ' + (k + 1)); act({ act: n0 ? 'retry' : 'reset' }, null, 'Retry không phản hồi'); k = stage(); if (process.env.VERBOSE) console.log('  chết', last.game.deathCount, 'về khu', k + 1); continue; }   // như người chơi: bấm Chơi lại từ checkpoint
      k++;
      if (n() > n0 && n() === 3 && !done.r) { done.r = 1; const led = JSON.stringify(last.game.ledger); act({ act: 'retry' }, null, 'Retry không phản hồi'); assert.equal(JSON.stringify(last.game.ledger), led); assert.equal(JSON.stringify(last.game.pv), pv); did += ' Retry'; }
      if (n() > n0 && n() === 5 && !done.d) { done.d = 1; act({ drop: true }, null, 'nối lại thất bại'); assert.equal(JSON.stringify(last.game.pv), pv); assert.equal(n(), 5); did += ' Nối-lại'; }
    }
    settle(400); assert.equal(last.game.won, true, 'server chưa báo thắng'); assert.equal(stat.diff, 0, 'hai phiên lệch trạng thái'); assert.ok(stat.same > 500);
    console.log(`${id} ONLINE THẮNG · ${((Date.now() - t0) / 1000).toFixed(0)} s thật · hai phiên khớp ${stat.same} tin, lệch ${stat.diff} · chết ${last.game.deathCount} · vật phẩm ${Object.keys(last.game.ledger.got).length}/${L.items.length} · Chơi lại từ checkpoint vì lệch: ${redo} · đã thử:${did}`); code = 0;
  } catch (e) { console.log(id, 'ONLINE LỖI', String(e.message).slice(0, 500)); }
  srv.kill(); await wk.terminate(); process.exit(code);
})();
