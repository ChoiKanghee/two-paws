'use strict';
// Âm thanh V2 (docs/AUDIO-SYSTEM-V2.md): tệp, cài đặt, chọn nhạc, jingle, và tiếng sinh ra từ ENGINE THẬT (chơi trọn màn bằng input thật).
// Web Audio là bản giả: test này chứng minh "đúng tiếng, đúng số lần", không chứng minh tiếng nghe hay.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const createAudio = require('./helpers/audio');
const { Driver, DT } = require('./helpers/driver');
const { levels } = require('./helpers/solutions');
const { playMini } = require('./helpers/w2-mini');
const SOL = { ...require('./helpers/w2-solutions'), ...require('./helpers/w3-solutions'), ...require('./helpers/w4-solutions') };
const LEVELS = require('../public/levels.js');
const PUB = path.join(__dirname, '..', 'public'), DIR = path.join(PUB, 'audio');
const KEY = 'twopaws.audio.v1', DEF = { master: 100, music: 35, sfx: 65, ambience: 25, ui: 45, mute: false };
const at = (id) => LEVELS.findIndex((l) => l.id === id);
const on = async (o) => { const a = createAudio(o); a.Sound.unlock(); await a.flush(); return a; };
const plain = (o) => ({ ...o });

// Lời giải trọn màn bằng input thật (cùng bộ với levels / world2–4.test.js); World 2–4 đi cả vật phẩm và mini game.
function solve(L, d) {
  const w = SOL[L.id.replace('-', '_').toLowerCase()];
  if (!w) return levels('duo')[LEVELS.indexOf(L)].run(d);
  let S; S = w({ extras: true, ...(L.mini ? { mini: (dd) => playMini(dd, L, S.kit) } : {}) }); S.zones.forEach((f) => f(d));
}

describe('Tệp âm thanh', () => {
  it('đúng 16 tệp trong manifest, đúng SHA-256; server chỉ mở đúng 16 tệp đó', () => {
    const man = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8')), text = JSON.stringify(man), files = fs.readdirSync(DIR).filter((f) => f !== 'manifest.json').sort();
    assert.equal(files.length, 16);
    const server = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
    for (const f of files) {
      assert.ok(text.includes(crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f))).digest('hex')), f + ': SHA-256 khác manifest');
      assert.ok(server.includes("'" + f.replace('.mp3', '') + "'"), f + ' chưa có trong server.js');
    }
    assert.ok(!/https?:\/\//.test(fs.readFileSync(path.join(PUB, 'audio.js'), 'utf8')), 'không tải từ máy chủ khác');
  });
});

describe('Cài đặt âm thanh', () => {
  it('mặc định theo bản duyệt; kẹp 0–100; giá trị hỏng thì về mặc định', () => {
    const a = createAudio(); assert.deepEqual(plain(a.Sound.get()), DEF);
    a.Sound.set('music', 140); a.Sound.set('ui', -5); a.Sound.set('lạ', 9);
    assert.deepEqual(plain(a.Sound.get()), { ...DEF, music: 100, ui: 0 }); assert.deepEqual(JSON.parse(a.store[KEY]), { ...DEF, music: 100, ui: 0 });
    for (const v of ['{hỏng', 'null', '{"music":"x"}']) assert.deepEqual(plain(createAudio({ store: { [KEY]: v } }).Sound.get()), DEF);
  });
  it('người chơi cũ giữ nguyên mức nhạc / hiệu ứng đã chọn (kể cả 0)', () => {
    assert.deepEqual(plain(createAudio({ store: { [KEY]: '{"music":0,"sfx":80}' } }).Sound.get()), { ...DEF, music: 0, sfx: 80 });
  });
  it('Tắt tiếng: im hẳn nhưng giữ thanh trượt, còn sau khi tải lại; Về mặc định bật lại', async () => {
    const a = await on(); a.Sound.set('sfx', 70); a.Sound.set('mute', true); a.Sound.sfx('jumpB'); assert.equal(a.log.length, 0);
    const v = createAudio({ store: a.store }).Sound.get(); assert.equal(v.mute, true); assert.equal(v.sfx, 70);
    a.Sound.defaults(); assert.deepEqual(plain(a.Sound.get()), DEF); a.Sound.sfx('jumpB'); assert.equal(a.log.length, 1);
  });
  it('nhóm đang ở 0 thì không phát và không tải tệp', async () => {
    const a = await on({ store: { [KEY]: '{"music":0,"sfx":0,"ambience":0}' } }); a.Sound.music('menu'); await a.wait(2);
    assert.deepEqual(a.fetched, []); a.Sound.sfx('jumpB'); assert.equal(a.log.length, 0);
  });
});

describe('Nhạc nền', () => {
  it('chưa chạm màn hình: không phát, không tải; chỉ một AudioContext', async () => {
    const a = createAudio(); a.Sound.music('menu'); await a.wait(1); assert.deepEqual(a.fetched, []); assert.equal(a.contexts(), 0);
    for (let i = 0; i < 5; i++) a.Sound.unlock(); assert.equal(a.contexts(), 1);
  });
  it('đúng bài theo cảnh; cùng bài thì không phát lại; Menu → Hướng dẫn giữ nguyên bài', async () => {
    const a = await on(), song = async (s) => { for (let i = 0; i < 30; i++) { a.Sound.music(s); a.advance(1 / 60); await a.flush(); } return a.Sound.info().music; };
    const want = { menu: 'Little-Morning', tutorial: 'Little-Morning', lobby: 'Lazy-Afternoon', 1: 'A-Sunny-Beginning', 2: 'Somewhere-Together', 3: 'Floating-Clouds', 4: 'Almost-Home', ending: 'Home-Sweet-Home' };
    for (const s of ['menu', 'tutorial', 'lobby', '1', '2', '3', '4', 'ending']) assert.equal(await song(s), want[s]);
    assert.equal(a.starts.length, 7);
    for (const f of [() => a.Sound.duck(.4), () => a.Sound.duck(1), () => a.Sound.reset(), () => a.Sound.tempo(1.2)]) { f(); await song('ending'); }
    assert.equal(a.starts.length, 7, 'tạm dừng / chơi lại không khởi động lại nhạc');
  });
  it('đổi cảnh nhanh trong lúc tải: chỉ bài cuối cùng được phát, không chồng bài', async () => {
    const a = await on(); for (const s of ['menu', 'lobby', 1, 2, 1]) a.Sound.music(s); for (let i = 0; i < 5; i++) { await a.flush(); a.Sound.music(1); }
    assert.deepEqual(a.starts, ['/audio/A-Sunny-Beginning.mp3']);
  });
  for (const [why, r] of [['mất mạng', false], ['404', 404], ['tệp hỏng', 'bad']]) it(`không lấy được MP3 (${why}): nhạc tổng hợp phát thay, jingle có bản thay`, async () => {
    const a = await on({ fetchOk: () => r }); for (let i = 0; i < 30; i++) { a.Sound.music(2); a.advance(.1); await a.flush(); }
    assert.equal(a.Sound.info().synth, true); assert.equal(a.fetched.length, 1, 'không tải lại liên tục mỗi khung hình');
  });
  it('bộ nhớ đệm PCM có trần', async () => {
    const a = await on(); for (const s of ['menu', 'lobby', 1, 2, 3, 4, 'ending']) { a.Sound.music(s); await a.flush(); }
    assert.ok(a.Sound.info().bytes <= 64e6);
  });
  it('ẩn tab: dừng; hiện lại: chạy tiếp đúng bài, không phát lại từ đầu', async () => {
    const a = await on(); a.Sound.music(1); await a.flush(); await a.visibility(true); assert.equal(a.Sound.info().state, 'suspended'); a.Sound.unlock(); assert.equal(a.Sound.info().state, 'suspended');
    await a.visibility(false); a.Sound.music(1); await a.flush(); assert.equal(a.Sound.info().state, 'running'); assert.equal(a.starts.length, 1);
  });
});

describe('Hiệu ứng: cổng chung', () => {
  it('cùng một tiếng dồn trong một khung hình chỉ phát một lần; số giọng có trần và được dọn', async () => {
    const a = await on(), n0 = a.live.nodes; for (let i = 0; i < 9; i++) a.Sound.sfx('jumpB'); assert.equal(a.count('jumpB'), 1);
    for (let i = 0; i < 200; i++) { a.advance(.06); a.Sound.sfx('avalanche'); a.Sound.sfx('collapse'); assert.ok(a.Sound.info().voices <= 28); }
    await a.wait(4); assert.equal(a.Sound.info().voices, 0); assert.equal(a.live.nodes, n0, 'nút âm thanh phải được tháo hết');
  });
  it('giao diện: một thao tác một tiếng, tiếng cụ thể hơn thắng', async () => {
    const a = await on(); a.Sound.ui('Click'); a.Sound.ui('Open'); await a.wait(.2); a.Sound.ui('Click'); a.Sound.ui('Error'); await a.wait(.2);
    assert.deepEqual(a.names(), ['uiOpen', 'uiError']);
  });
});

// Chơi trọn mọi màn bằng lời giải thật, 60 khung hình / giây, âm thanh theo dõi trên đúng engine đó.
const RUNS = LEVELS.map((L, i) => [L, i]).filter(([L]) => ['tutorial', 'adventure', 'w2', 'w3', 'w4'].includes(L.group));
const seen = {};
describe('Chơi trọn màn: tiếng khớp chuyện xảy ra trong engine', () => {
  for (const [L, i] of RUNS) it(L.id, async () => {
    const a = await on({ startIndex: i }), e = a.engine, snap = e.run('() => JSON.stringify(snapshot())'), dead = e.run('() => bear.dead || tiger.dead'), won = e.run('() => won'); let n = 0, died = 0, memo = null;
    const eng = { ...e, input(...q) { memo = null; e.input(...q); }, snapshot: () => (memo ||= JSON.parse(snap())), step(dt) { memo = null; e.step(dt); a.advance(dt); if (++n % 2 === 0) { a.Sound.watch(undefined, () => 'Map'); if (dead()) died++; } } };
    solve(L, new Driver([eng], {}));
    for (let k = 0; k < 20; k++) eng.step(DT); await a.wait(1.5);
    const s = e.snapshot(), c = a.count;
    assert.equal(won(), true); assert.equal(died, 0);
    assert.equal(a.count('die') + a.count('splash') + a.count('spawn'), 0, 'không ai chết thì không có tiếng chết');
    assert.equal(c('cp'), s.cpHit.length, 'mỗi checkpoint một tiếng');
    assert.equal(c('chord'), 1); assert.equal(a.starts.filter((f) => /Complete|Map|World|Final/.test(f)).length + c('win'), 1, 'một jingle');
    assert.ok(c('goalB') + c('goalT') <= 1); if (L.group !== 'tutorial') assert.ok(c('stepB') > 5 && c('stepT') > 5);
    seen[L.id] = [...new Set(a.names())];
  });
});

describe('Online: chuyện của màn đọc từ snapshot máy chủ', () => {
  // Máy chủ là game-core; client nhận snapshot rồi vẽ nhiều khung hình cho mỗi snapshot.
  async function net(id, engine) {
    const srv = engine || createGame(undefined, at(id)), a = await on({ startIndex: at(id) }); let rev = 1;
    const show = (k = 3) => { const game = srv.snapshot(); a.engine.run('loadState')(JSON.parse(JSON.stringify(game))); const env = { rev, game }; for (let i = 0; i < k; i++) { a.advance(1 / 60); a.Sound.watch(env, () => 'Map'); } };
    return { srv, a, show, bump: () => { rev++; }, off: () => a.Sound.watch(null) };
  }
  it('chơi trọn W1-01 qua snapshot 20 lần / giây, vẽ lặp 3 khung mỗi snapshot: không tiếng nào bị nhân lên', async () => {
    const { srv, a, show } = await net('W1-01'); let n = 0; const step = srv.step; show();
    const eng = { ...srv, step(dt) { step(dt); if (++n % 6 === 0) show(); } };
    levels('duo', {})[at('W1-01')].run(new Driver([eng], {})); show(); show(); await a.wait(1.5);
    const s = srv.snapshot(); assert.equal(a.count('cp'), s.cpHit.length); assert.equal(a.count('chord'), 1); assert.equal(a.count('die'), 0);
    for (const k of ['open', 'close']) assert.ok(a.count(k) <= 40, k + ': ' + a.count(k));
  });
  const kill = (srv) => { srv.run("kill(bear, 'Gấu rơi xuống nước')"); assert.ok(srv.snapshot().bear.dead); };   // luật chết thật của engine, gọi thẳng cho nhanh
  it('một lần chết: đúng một tiếng dù snapshot vẽ lại nhiều khung', async () => {
    const { srv, a, show } = await net('W1-05', createClientEngine({ startIndex: at('W1-05') })); show(); kill(srv); show(30); show(30);
    assert.equal(a.count('splash'), 1); assert.equal(a.count('die'), 0);
  });
  it('tiếng nước chỉ khi rơi xuống nước: gai, vực, đá rơi thì không', async () => {
    for (const [why, name] of [['Chạm gai!', 'die'], ['Rơi xuống vực!', 'die'], ['Đá rơi trúng!', 'die'], ['Hổ rơi xuống nước!', 'splash'], ['Ván chìm xuống đầm!', 'splash'], ['Rơi xuống hồ băng!', 'splash'], ['Lá sen chỉ đỡ nổi Hổ!', 'splash']]) {
      const { srv, a, show } = await net('T01', createClientEngine()); show(); srv.run(`kill(bear, '${why}')`); show(); assert.deepEqual(a.names(), [name], why);
    }
  });
  it('mất kết nối rồi nối lại: không phát bù chuyện đã qua', async () => {
    const { srv, a, show, off } = await net('W1-05', createClientEngine({ startIndex: at('W1-05') })); show(); off(); kill(srv); show(10); assert.deepEqual(a.names().filter((n) => !/^step/.test(n)), []);
  });
  it('đời mới (chơi lại / về checkpoint / đổi màn): không có tiếng rơi, bước hay cửa', async () => {
    const { srv, a, show, bump } = await net('W1-05', createClientEngine({ startIndex: at('W1-05') })); show(); kill(srv); show(); a.log.length = 0; srv.reset(); bump(); show(20); assert.deepEqual(a.names(), []);
    srv.setLevel(at('W2-01')); bump(); show(20); assert.deepEqual(a.names(), []);
  });
  it('đứng yên: không có tiếng bước', async () => { const { srv, a, show } = await net('W1-01'); for (let i = 0; i < 240; i++) { srv.step(DT); if (i % 6 === 5) show(); } a.log.length = 0; for (let i = 0; i < 600; i++) { srv.step(DT); if (i % 6 === 5) show(); } assert.deepEqual(a.names(), []); });
});
if (process.env.AUDIO_DUMP) process.on('exit', () => console.log(JSON.stringify(seen)));
