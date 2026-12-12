'use strict';
// Campsite v2 · Ready System qua server thật (HTTP + SSE), với màn dựng riêng (tests/fixtures/camp-levels.js: thắng ngay khi vào màn).
// Kiểm tra: mỗi client chỉ đổi ready của VAI mình; ready gắn epoch màn (ready cũ không áp sang màn mới); "next" của màn World cần cả hai ready,
// chuyển màn đúng MỘT lần (gửi trùng / đến muộn không nhảy thêm màn); hủy ready; mất kết nối hủy ready của người đó; reset xóa ready;
// thời gian màn do server đếm; màn không thuộc World (Tutorial) giữ luật cũ; dữ liệu sai bị từ chối.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');

const PORT = 4460 + Math.floor(Math.random() * 120);
const X1 = 2, X2 = 3, X3 = 4;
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
async function until(fn, ms = 5000) { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await wait(20); } return false; }

describe('Online: Campsite v2 Ready System', () => {
  let b, t, cb, ct;
  const cred = (who) => ({ code: b.code, token: who === 'bear' ? b.token : t.token });
  const camp = () => cb.last().camp;
  const idx = () => cb.last().game.index;
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), TWO_PAWS_TEST_LEVELS: path.join(__dirname, 'fixtures', 'camp-levels.js') }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
    b = (await post('create', { start: X1 })).body; t = (await post('join', { code: b.code })).body;
    cb = stream(cred('bear')); ct = stream(cred('tiger'));
    assert.ok(await until(() => cb.last()?.ready && ct.last()?.ready && cb.last().game.won && cb.last().camp), 'phòng không sẵn sàng / chưa thắng X1');
  });
  after(() => { cb?.req.destroy(); ct?.req.destroy(); child?.kill(); });

  it('thắng màn World: gói SSE có camp {e, bear:false, tiger:false, ms}; đang chơi (chưa thắng) không có khóa camp', async () => {
    const c = camp();
    assert.ok(Number.isSafeInteger(c.e)); assert.equal(c.bear, false); assert.equal(c.tiger, false);
    assert.equal(typeof c.ms, 'number'); assert.ok(c.ms >= 0 && c.ms < 2000, 'thời gian màn ' + c.ms);
    assert.ok(cb.msgs.filter((m) => !m.game.won).every((m) => !('camp' in m)), 'gói chưa thắng không được mang camp');
  });

  it('"next" ở màn World khi chưa đủ ready → 409, không chuyển màn; thiếu epoch → 409', async () => {
    assert.equal((await post('next', { ...cred('bear'), epoch: camp().e })).status, 409);
    assert.equal((await post('next', cred('tiger'))).status, 409);
    await wait(100); assert.equal(idx(), X1);
  });

  it('mỗi client chỉ đổi ready của vai mình; hủy ready được; hai client thấy cùng trạng thái', async () => {
    const e = camp().e;
    assert.equal((await post('ready', { ...cred('tiger'), on: true, epoch: e })).status, 200);
    assert.ok(await until(() => camp().tiger === true && ct.last().camp.tiger === true));
    assert.equal(camp().bear, false, 'ready của Hổ không được đổi ready của Gấu');
    assert.equal((await post('ready', { ...cred('tiger'), on: false, epoch: e })).status, 200);
    assert.ok(await until(() => camp().tiger === false), 'hủy ready không có hiệu lực');
    assert.equal((await post('ready', { ...cred('bear'), on: true, epoch: e })).status, 200);
    assert.ok(await until(() => camp().bear === true)); assert.equal(camp().tiger, false);
    assert.equal((await post('next', { ...cred('bear'), epoch: e })).status, 409, 'mới một người ready');
  });

  it('dữ liệu ready sai / token sai bị từ chối; epoch cũ → 409 stale', async () => {
    assert.equal((await post('ready', { ...cred('tiger'), on: 'yes', epoch: camp().e })).status, 400);
    assert.equal((await post('ready', { ...cred('tiger'), on: true })).status, 400);
    assert.equal((await post('ready', { code: b.code, token: 'x'.repeat(48), on: true, epoch: camp().e })).status, 403);
    const r = await post('ready', { ...cred('tiger'), on: true, epoch: camp().e - 1 });
    assert.equal(r.status, 409); assert.equal(r.body.stale, true);
    await wait(80); assert.equal(camp().tiger, false);
  });

  it('mất kết nối: ready của người đó bị hủy, người còn lại giữ; nối lại thấy đúng trạng thái và không tự coi là ready', async () => {
    const e = camp().e;
    assert.equal((await post('ready', { ...cred('tiger'), on: true, epoch: e })).status, 200);
    assert.ok(await until(() => camp().tiger === true));
    ct.req.destroy();
    assert.ok(await until(() => cb.last().ready === false && camp().tiger === false), 'mất kết nối không hủy ready của Hổ');
    assert.equal(camp().bear, true, 'Gấu vẫn giữ ready');
    assert.equal((await post('next', { ...cred('bear'), epoch: e })).status, 409, 'thiếu người thì không chuyển màn');
    ct = stream(cred('tiger'));
    assert.ok(await until(() => ct.last()?.ready && ct.last().camp), 'Hổ không nối lại được');
    assert.equal(ct.last().camp.tiger, false); assert.equal(ct.last().camp.bear, true); assert.equal(ct.last().camp.e, e);
  });

  it('đủ hai ready → next chuyển ĐÚNG MỘT màn; gửi trùng / song song cùng epoch không nhảy thêm; màn mới ready trống, epoch mới', async () => {
    const e = camp().e;
    assert.equal((await post('ready', { ...cred('tiger'), on: true, epoch: e })).status, 200);
    assert.ok(await until(() => camp().bear && camp().tiger));
    const rs = await Promise.all([post('next', { ...cred('bear'), epoch: e }), post('next', { ...cred('tiger'), epoch: e }), post('next', { ...cred('bear'), epoch: e })]);
    assert.ok(rs.every((r) => r.status === 200), JSON.stringify(rs.map((r) => r.status)));
    assert.equal(rs.filter((r) => !r.body.stale).length, 1, 'chỉ một lệnh next có hiệu lực');
    assert.ok(await until(() => idx() === X2 && cb.last().game.won && camp()));
    await wait(150);
    assert.equal(idx(), X2, 'không được nhảy sang X3');
    assert.ok(camp().e > e); assert.equal(camp().bear, false); assert.equal(camp().tiger, false);
    const late = await post('ready', { ...cred('tiger'), on: true, epoch: e });
    assert.equal(late.status, 409, 'ready của màn cũ không được áp sang màn mới');
    assert.equal((await post('next', { ...cred('bear'), epoch: e })).body.stale, true);
    await wait(80); assert.equal(idx(), X2);
  });

  it('Chơi lại màn (reset) xóa ready và tăng epoch; retry khi đã thắng không đổi gì', async () => {
    const e = camp().e;
    await post('ready', { ...cred('bear'), on: true, epoch: e }); assert.ok(await until(() => camp().bear));
    assert.equal((await post('retry', cred('bear'))).status, 200);
    await wait(100); assert.equal(camp().e, e, 'retry khi đã thắng không được đổi epoch'); assert.equal(camp().bear, true);
    assert.equal((await post('reset', cred('tiger'))).status, 200);
    assert.ok(await until(() => camp() && camp().e > e && cb.last().game.won));
    assert.equal(camp().bear, false); assert.equal(idx(), X2);
  });

  it('màn không thuộc World (Tutorial): next giữ luật cũ (không cần ready), vẫn chỉ một lần với cùng epoch', async () => {
    const r2 = await post('create', { start: 0 }); assert.equal(r2.status, 200);
    const b2 = r2.body, t2 = (await post('join', { code: b2.code })).body;
    const s1 = stream({ code: b2.code, token: b2.token }), s2 = stream({ code: b2.code, token: t2.token });
    try {
      assert.ok(await until(() => s1.last()?.ready && s1.last().game.won && s1.last().camp));
      const e = s1.last().camp.e;
      const rs = await Promise.all([post('next', { code: b2.code, token: b2.token, epoch: e }), post('next', { code: b2.code, token: t2.token, epoch: e })]);
      assert.equal(rs.filter((r) => r.status === 200 && !r.body.stale).length, 1);
      assert.ok(await until(() => s1.last().game.index === 1)); await wait(150); assert.equal(s1.last().game.index, 1);
    } finally { s1.req.destroy(); s2.req.destroy(); }
  });
});
