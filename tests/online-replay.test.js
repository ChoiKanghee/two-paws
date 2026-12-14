'use strict';
// Replayability qua server thật: server chọn biến thể (seed riêng mỗi phòng, crypto), hai client cùng phòng nhận cùng cấu hình,
// hai phòng độc lập, Chơi lại màn đổi đáp án, Retry và kết nối lại (SSE mới) giữ đáp án. Màn: tests/fixtures/replay-levels.js (W1-03, W1-05 thật).
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const FIX = require('./fixtures/replay-levels.js');

const PORT = 4460 + Math.floor(Math.random() * 120);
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
function stream(cred) {
  const out = { msgs: [], req: null };
  out.req = http.get({ port: PORT, path: '/api/events?' + new URLSearchParams(cred) }, (res) => {
    let buf = '';
    res.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (m.startsWith('data: ')) out.msgs.push(JSON.parse(m.slice(6))); } });
  });
  out.last = () => out.msgs[out.msgs.length - 1];
  return out;
}
async function until(fn, ms = 5000) { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await wait(30); } return false; }
const ans = (L, pv) => { const q = L.puzzles[0], v = pv[q.id] || 0; return (v ? q.vary[v - 1].seq : q.seq).join(','); };

describe('Online: puzzle random hóa do server quyết định', () => {
  const rooms = [];
  async function room(start) {
    const r = await post('create', { start }); assert.equal(r.status, 200);
    const b = r.body, t = (await post('join', { code: b.code })).body;
    const cb = stream({ code: b.code, token: b.token }), ct = stream({ code: b.code, token: t.token });
    assert.ok(await until(() => cb.last()?.ready && ct.last()?.ready), 'phòng không sẵn sàng');
    const o = { b, t, cb, ct, g: () => cb.last().game, gt: () => ct.last().game }; rooms.push(o); return o;
  }
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), TWO_PAWS_TEST_LEVELS: path.join(__dirname, 'fixtures', 'replay-levels.js'), TWO_PAWS_SEED: '' }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
  });
  after(() => { for (const r of rooms) { r.cb.req.destroy(); r.ct.req.destroy(); } child?.kill(); });

  it('hai client cùng phòng nhận cùng biến thể và seed; Chơi lại màn đổi đáp án; Retry giữ đáp án; kết nối lại vẫn cùng đáp án', async () => {
    const R = await room(0), L = FIX[0];
    assert.ok(R.g().pv && 'w1c-code' in R.g().pv, 'snapshot thiếu pv');
    assert.deepEqual(R.gt().pv, R.g().pv); assert.equal(R.gt().seed, R.g().seed);
    let prev = ans(L, R.g().pv);
    for (let n = 0; n < 4; n++) {
      const rev = R.g().rev; await post('reset', { code: R.b.code, token: R.b.token });
      assert.ok(await until(() => R.cb.last().game.seed !== undefined && JSON.stringify(R.g()) !== '' && ans(L, R.g().pv) !== prev), `Chơi lại lần ${n + 1}: đáp án không đổi (${prev})`);
      assert.ok(await until(() => JSON.stringify(R.gt().pv) === JSON.stringify(R.g().pv)), 'hai client lệch biến thể sau Chơi lại');
      prev = ans(L, R.g().pv);
    }
    const keep = JSON.stringify(R.g().pv);
    await post('retry', { code: R.b.code, token: R.t.token }); await wait(300);
    assert.equal(JSON.stringify(R.g().pv), keep, 'Retry đổi đáp án');
    R.ct.req.destroy(); await wait(200);
    R.ct = stream({ code: R.b.code, token: R.t.token });
    assert.ok(await until(() => R.ct.last()?.game), 'không nối lại được');
    assert.equal(JSON.stringify(R.gt().pv), keep, 'kết nối lại nhận đáp án khác');
  });
  for (const [fi, what] of [[2, 'W2-02 (mật mã, cân, ghi nhớ, Memory Battle)'], [3, 'W3-02 (gương, ghép tinh thể)']]) it(`${what}: hai client cùng biến thể mọi nhóm; Chơi lại đổi đáp án của từng nhóm; Retry và kết nối lại giữ`, async () => {
    const R = await room(fi), L = FIX[fi], all = [...(L.puzzles || []), ...(L.obstacles || []), ...(L.signs || []), ...(L.mini ? [L.mini] : [])].filter((o) => o && o.vary);
    const sites = [...new Map(all.map((o) => [o.vkey || o.id, o])).values()], kOf = (o) => o.vkey || o.id;
    const key = (pv) => sites.map((o) => { const v = pv[kOf(o)] || 0; return JSON.stringify((v ? o.vary[v - 1] : o).ans); });
    assert.deepEqual(Object.keys(R.g().pv).sort(), sites.map(kOf).sort());
    assert.deepEqual(R.gt().pv, R.g().pv);
    let prev = key(R.g().pv);
    for (let n = 0; n < 3; n++) {
      await post('reset', { code: R.b.code, token: R.b.token });
      assert.ok(await until(() => key(R.g().pv).every((a, k) => a !== prev[k])), `Chơi lại lần ${n + 1}: có puzzle lặp đáp án`);
      assert.ok(await until(() => JSON.stringify(R.gt().pv) === JSON.stringify(R.g().pv)), 'hai client lệch biến thể');
      prev = key(R.g().pv);
    }
    const keep = JSON.stringify(R.g().pv);
    await post('retry', { code: R.b.code, token: R.b.token }); await wait(300);
    assert.equal(JSON.stringify(R.g().pv), keep, 'Retry đổi đáp án');
    R.cb.req.destroy(); await wait(200);
    R.cb = stream({ code: R.b.code, token: R.b.token });
    assert.ok(await until(() => R.cb.last()?.game), 'không nối lại được');
    assert.equal(JSON.stringify(R.g().pv), keep, 'kết nối lại nhận đáp án khác');
  });
  it('hai phòng độc lập: mỗi phòng một seed; Chơi lại ở phòng này không đổi phòng kia', async () => {
    const A = await room(1), B = await room(1);
    assert.notEqual(A.g().seed, B.g().seed, 'hai phòng cùng seed');
    const pb = JSON.stringify(B.g().pv), sb = B.g().seed;
    for (let n = 0; n < 3; n++) { await post('reset', { code: A.b.code, token: A.b.token }); await wait(150); }
    await wait(200);
    assert.equal(JSON.stringify(B.g().pv), pb); assert.equal(B.g().seed, sb);
  });
});
