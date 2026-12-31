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
    const a = await on({ fetchOk: () => r }); for (let i = 0; i < 30; i++) { a.Sound.music(2); a.advance(.06); await a.flush(); }
    assert.equal(a.Sound.info().synth, true); assert.equal(a.fetched.length, 1, 'không tải lại liên tục mỗi khung hình (30 khung trong 1,8 giây, trước hạn thử lại 2 giây)');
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
// ---- Ổn định (PR #81, vòng 2): kiểm trạng thái THẬT của nguồn phát, âm lượng ra loa và hẹn giờ, không chỉ đếm số lần gọi. Chạy lại trên bản cũ: AUDIO_JS=<audio.js cũ> ----
const BGM = /Morning|Afternoon|Beginning|Together|Clouds|Almost|Sweet/, JING = /^(Map|World|Final)$/, AMB = /^(Forest|Water|Fire|Night|Wind)$/;
const defer = () => { let ok; const p = new Promise((r) => { ok = r; }); return { p, ok }; };
// Đúng phần gọi âm thanh của vòng lặp app.js. scene: 'menu' | 'lobby' (ngoài màn), còn lại là trong màn. net: như Sound.watch.
async function run(a, sec, scene, { net, kind = 'Map', dt = .05, each } = {}) {
  for (let t = 0; t < sec - 1e-9; t += dt) {
    a.advance(dt); a.Sound.music(scene);
    if (scene === 'menu' || scene === 'lobby') { a.Sound.camp(null); a.Sound.quiet(); } else a.Sound.watch(typeof net === 'function' ? net() : net, () => kind);
    await a.flush(); if (each) each();
  }
}
const musicLevel = (a) => a.playing(BGM).reduce((v, s) => v + a.level(s), 0);
const FULL = .35;   // nhóm nhạc mặc định 35%, không bị jingle hay tạm dừng đè xuống

describe('Ổn định · BUG-01: jingle chỉ sống trong lần thắng của nó', () => {
  const W = at('W1-02');
  const start = async (o) => { const a = await on({ startIndex: W, ...o }); await run(a, 3, 1); return a; };
  const win = async (a, sec = 1.5, o) => { a.engine.run('() => { won = true; }')(); await run(a, sec, 1, o); };
  const EXIT = {
    'về Menu': (a) => run(a, .4, 'menu'),
    'sang màn kế': async (a) => { a.engine.setLevel(at('W1-03')); await run(a, .4, 1); },
    'sang World khác': async (a) => { a.engine.setLevel(at('W2-01')); await run(a, .4, 2); },
    'chơi lại': async (a) => { a.Sound.reset(); a.engine.reset(); await run(a, .4, 1); },
    'rời phòng (về Sảnh)': (a) => run(a, .4, 'lobby'),
    'mất kết nối': (a) => run(a, .4, 1, { net: null }),
  };
  for (const [name, leave] of Object.entries(EXIT)) it(`Thắng → ${name}: jingle tắt êm trong 0,3 giây, nhạc về đủ âm lượng`, async () => {
    const a = await start(); await win(a);
    const [j] = a.playing(JING); assert.ok(j && a.level(j) > .4, 'đang có jingle'); assert.ok(musicLevel(a) < FULL * .5, 'nhạc đang lùi lại');
    await leave(a); assert.deepEqual(a.files(JING), []); assert.ok(j.end !== undefined && !j.to, 'nguồn đã dừng và tháo nút');
    await run(a, 2, name.includes('Menu') ? 'menu' : name.includes('Sảnh') ? 'lobby' : name.includes('World') ? 2 : 1, { net: name === 'mất kết nối' ? null : undefined });
    assert.ok(Math.abs(musicLevel(a) - FULL) < .01, 'nhạc phải về ' + FULL + ', đang là ' + musicLevel(a)); assert.equal(a.playing(BGM).length, 1);
  });
  for (const [name, leave] of Object.entries(EXIT)) it(`Thắng → ${name} khi jingle còn đang tải: tải xong cũng không phát, không hạ nhạc`, async () => {
    const d = defer(), a = await start({ fetchOk: (u) => (/Map|World/.test(u) ? d.p : true) }); await win(a, .2); await leave(a); d.ok(true); a.engine.run('() => { won = true; }')(); await a.flush();
    const sc = name.includes('Menu') ? 'menu' : name.includes('Sảnh') ? 'lobby' : null;
    if (sc) await run(a, 2, sc); else await a.wait(2);
    assert.equal(a.starts.filter((f) => /Map|World/.test(f)).length, 0); assert.ok(a.playing(BGM).every((s) => a.level(s) > FULL * .95));
  });
  it('bản thay (tổng hợp) khi không tải được jingle cũng tắt theo', async () => {
    const a = await start({ fetchOk: (u) => (/Map/.test(u) ? false : true) }); await win(a, .95); assert.equal(a.count('win'), 1); await run(a, .3, 'menu');
    assert.ok(a.now() - a.log.find((q) => q.n === 'win').t < .6, 'còn nằm trong thời gian ngân của bản thay'); assert.equal(a.audible(), 0);
  });
  it('Thắng → Menu → vào lại đúng màn cũ rồi thắng tiếp khi lần tải đầu mới xong: đúng một jingle', async () => {
    const d = defer(), a = await start({ fetchOk: (u) => (/Map/.test(u) ? d.p : true) }); await win(a, .3); await run(a, .3, 'menu'); a.engine.reset(); await run(a, .3, 1); await win(a, .2); d.ok(true); await run(a, 1.2, 1);
    assert.equal(a.starts.filter((f) => /Map/.test(f)).length, 1); assert.equal(a.playing(JING).length, 1);
  });
  it('Online: mất kết nối giữa jingle rồi nối lại khi vẫn đang thắng: không phát lần hai', async () => {
    const a = await start(); const S = () => ({ rev: 1, game: a.engine.snapshot() }); await run(a, .5, 1, { net: S }); await win(a, 1.3, { net: S }); assert.equal(a.playing(JING).length, 1);
    await run(a, 1, 1, { net: null }); assert.equal(a.playing(JING).length, 0); await run(a, 3, 1, { net: S }); assert.equal(a.starts.filter((f) => /Map/.test(f)).length, 1); assert.equal(a.count('chord'), 1);
  });
  it('không rời màn: jingle phát trọn, nhạc tự trở lại', async () => {
    const a = await start(); await win(a, 1.2); const [j] = a.playing(JING); await run(a, 44, 1); assert.ok(a.playing(JING)[0] === j); await run(a, 8, 1); assert.deepEqual(a.files(JING), []); assert.ok(Math.abs(musicLevel(a) - FULL) < .01);
  });
});

describe('Ổn định · BUG-02: âm nền tự phục hồi sau lỗi tải', () => {
  const LAYER = { Forest: ['W1-02', null], Wind: ['W3-01', null], Night: ['W4-01', 'moon'], Fire: ['W1-02', 'forest'], Water: ['W4-01', null] };
  // Ép đúng lớp cần thử: đứng cạnh nguồn nước, hoặc mở cảnh khu nghỉ có lửa / đêm.
  const setup = async (k, fetchOk) => {
    const [id, camp] = LAYER[k], a = await on({ startIndex: at(id), fetchOk }); a.Sound.camp(camp);
    if (k === 'Water') a.engine.run('() => { L.water = [{ x: bear.x - 50, w: 200 }]; }')();
    return a;
  };
  const w = (k) => LEVELS[at(LAYER[k][0])].world;
  for (const k of Object.keys(LAYER)) for (const [why, bad] of [['HTTP 404', 404], ['mất mạng', false], ['giải mã lỗi', 'bad']]) it(`${k} · ${why}: đứng yên tại chỗ, mạng ổn lại thì tự phát, đúng một nguồn`, async () => {
    let ok = false; const a = await setup(k, (u) => (u.includes(k) ? ok || bad : true)), one = () => assert.ok(a.playing(new RegExp('^' + k + '$')).length <= 1);
    await run(a, 6, w(k), { each: one }); assert.equal(a.files(AMB).includes(k), false); assert.ok(a.tries(k) >= 1 && a.tries(k) <= 2, 'số lần tải trong 6 giây: ' + a.tries(k));
    ok = true; await run(a, 12, w(k), { each: one }); const [s] = a.playing(new RegExp('^' + k + '$')); assert.ok(s, k + ' phải phát lại'); assert.ok(a.level(s) > .02, 'phải nghe được'); assert.ok(a.tries(k) <= 3);
    const n = a.tries(k); await run(a, 20, w(k), { each: one }); assert.equal(a.tries(k), n, 'đã phát thì thôi tải');
  });
  it('lỗi kéo dài: giãn dần 2 → 5 → 10 → 30 giây, có trần; sự kiện online cho thử lại', async () => {
    const at_ = []; let ok = false; const a = await setup('Forest', (u) => { if (u.includes('Forest')) { at_.push(a0.now()); return ok; } return true; }), a0 = a;
    await run(a, 400, 1, { dt: .25 }); const gap = at_.slice(1).map((t, i) => t - at_[i]);
    [2, 5, 10, 30].forEach((g, i) => assert.ok(gap[i] >= g && gap[i] < g + .8, `lần ${i + 1} cách ${gap[i]} giây`)); assert.equal(at_.length, 8, 'có trần');
    ok = true; a.online(); await run(a, 3, 1); assert.deepEqual(a.files(/Forest/), ['Forest']);
  });
  it('rời khu vực hoặc tắt tiếng thì ngừng thử', async () => {
    for (const stop of [(a) => run(a, 60, 'menu', { dt: .25 }), async (a) => { a.Sound.set('mute', true); await run(a, 60, 1, { dt: .25 }); }, async (a) => { a.Sound.set('ambience', 0); await run(a, 60, 1, { dt: .25 }); }]) {
      const a = await setup('Forest', (u) => !u.includes('Forest')); await run(a, 1, 1); const n = a.tries('Forest'); await stop(a); assert.equal(a.tries('Forest'), n);
    }
  });
  it('tải chậm rồi rời cảnh: tải xong không phát', async () => { const d = defer(), a = await setup('Forest', (u) => (u.includes('Forest') ? d.p : true)); await run(a, 1, 1); await run(a, 4, 'menu'); d.ok(true); await run(a, 1, 'menu'); assert.deepEqual(a.files(AMB), []); assert.ok(!a.starts.some((f) => /Forest/.test(f))); });
});

describe('Ổn định · BUG-03: không quá hai bài nhạc cùng lúc', () => {
  const FILE = { menu: 'Little-Morning', tutorial: 'Little-Morning', lobby: 'Lazy-Afternoon', 1: 'A-Sunny-Beginning', 2: 'Somewhere-Together', 3: 'Floating-Clouds', 4: 'Almost-Home' };
  const go = async (a, list, gap) => {
    let max = 0; const seen = new Set(), look = () => { const p = a.playing(BGM); max = Math.max(max, p.length); p.forEach((s) => { if (!seen.has(s)) { seen.add(s); s.g = s.to.gain; s.from = s.on; } }); };
    const each = look; for (const s of list) for (let t = 0; t < gap - 1e-9; t += .01) { a.advance(.01); a.Sound.music(s); await a.flush(); each(); }
    const last = list[list.length - 1]; for (let t = 0; t < 1.5; t += .01) { a.advance(.01); a.Sound.music(last); await a.flush(); each(); }
    for (const s of seen) { assert.ok(s.g.at(s.from) < .02, 'vào êm'); if (s.end !== undefined) assert.ok(s.g.at(s.end) < .001, 'tắt êm, không bụp'); }
    assert.ok(max <= 2, 'có lúc ' + max + ' bài cùng phát'); assert.deepEqual(a.files(BGM), [FILE[last]]); assert.ok(Math.abs(musicLevel(a) - FULL) < .01);
  };
  const LISTS = { 'Menu → Sảnh → World 1': ['menu', 'lobby', 1], 'World 1 → 2 → 3': [1, 2, 3], 'World 4 → Menu → Sảnh': [4, 'menu', 'lobby'], 'Menu → Hướng dẫn → Menu': ['menu', 'tutorial', 'menu'] };
  const twenty = Array.from({ length: 20 }, (_, i) => ['menu', 'lobby', 1, 2, 3, 4][(i * 5 + (i >> 2)) % 6]);
  for (const [n, l] of Object.entries({ ...LISTS, 'đổi cảnh 20 lần': twenty })) for (const gap of [.02, .3, .8]) it(`${n}, mỗi cảnh ${gap} giây`, async () => { await go(await on(), l, gap); });
  it('đồng hồ âm thanh nhích giữa hai lần đọc (Chrome thật): lịch dừng bài cũ và lịch vào bài mới vẫn khớp', async () => {
    const a = await on({ drift: .002 }), all = new Set(); for (let i = 0; i < 24; i++) await run(a, .2, twenty[i % 20], { dt: .01, each: () => a.playing(BGM).forEach((s) => all.add(s)) });
    const cuts = [...all].flatMap((s) => [s.on, s.end]).filter((t) => t !== undefined); for (const t of cuts) assert.ok([...all].filter((s) => s.on <= t + 1e-4 && !(s.end <= t + 1e-4)).length <= 2);
  });
  it('mạng chậm: tải xong lệch thứ tự, cảnh cuối thắng', async () => {
    const d = {}, a = await on({ fetchOk: (u) => (d[u] = defer()).p }), look = () => assert.ok(a.playing(BGM).length <= 2);
    for (const s of ['menu', 'lobby', 1, 2]) await run(a, .3, s, { each: look }); for (const f of ['Somewhere-Together', 'Little-Morning', 'A-Sunny-Beginning', 'Lazy-Afternoon']) { d['/audio/' + f + '.mp3'].ok(true); await run(a, .2, 2, { each: look }); }
    await run(a, 1.5, 2); assert.deepEqual(a.starts.filter((f) => /Little|Lazy|Sunny|Somewhere/.test(f)), ['/audio/Somewhere-Together.mp3']);
  });
  it('đổi cảnh khi đang giải mã: bài cũ giải mã xong không chen vào', async () => {
    const d = defer(), a = await on({ fetchOk: (u) => (u.includes('Lazy') ? { decode: d.p } : true) }); await run(a, 1.5, 'menu'); await run(a, .3, 'lobby'); await run(a, .3, 1); d.ok(); await run(a, 2, 1);
    assert.deepEqual(a.files(BGM), ['A-Sunny-Beginning']); assert.ok(!a.starts.some((f) => /Lazy/.test(f)));
  });
  it('tắt nhạc giữa lúc chuyển bài: bài cũ vẫn mờ đủ, không bị cắt', async () => { const a = await on(); await run(a, 2, 'menu'); a.Sound.set('music', 0); const [s] = a.playing(BGM); await run(a, .5, 'lobby'); assert.ok(s.to.gain.value > .3 && s.to.gain.value < .8); await run(a, 1, 'lobby'); assert.deepEqual(a.files(BGM), []); });
});

describe('Ổn định · BUG-04: nhạc thay thế tự trả chỗ cho MP3', () => {
  for (const [why, bad] of [['mất mạng', false], ['HTTP 404', 404], ['tệp hỏng', 'bad']]) it(`${why} rồi ổn lại trong cùng World: mờ chéo sang MP3, không chồng sau đó`, async () => {
    let ok = false; const a = await on({ startIndex: at('W2-01'), store: { [KEY]: '{"ambience":0}' }, fetchOk: (u) => (u.includes('Somewhere') ? ok || bad : true) });   // tắt môi trường: tiếng giọt nước ngẫu nhiên cũng là nốt tổng hợp
     await run(a, 3, 2);
    assert.equal(a.Sound.info().synth, true); assert.ok(a.synth() > 0, 'nhạc thay đang phát'); ok = true; await run(a, 6, 2);
    assert.deepEqual(a.files(BGM), ['Somewhere-Together']); assert.equal(a.Sound.info().synth, false); assert.ok(a.tries('Somewhere-Together') <= 3); await run(a, 4, 2); assert.equal(a.synth(), 0, 'không còn nốt nào của nhạc thay');
    assert.ok(Math.abs(musicLevel(a) - FULL) < .01); const n = a.timers(); await run(a, 10, 2); assert.equal(a.timers(), n); assert.equal(a.starts.filter((f) => /Somewhere/.test(f)).length, 1);
  });
  it('sự kiện online: thử ngay, không đợi hết 30 giây', async () => {
    let ok = false; const a = await on({ startIndex: at('W2-01'), fetchOk: (u) => (u.includes('Somewhere') ? ok : true) }); await run(a, 25, 2); const n = a.tries('Somewhere-Together'); ok = true; await run(a, 3, 2); assert.equal(a.tries('Somewhere-Together'), n); a.online(); await run(a, 1.5, 2);
    assert.deepEqual(a.files(BGM), ['Somewhere-Together']);
  });
  it('lỗi kéo dài: có trần số lần tải, chỉ một bộ xếp nốt; online dồn dập không làm tải dồn', async () => {
    const a = await on({ startIndex: at('W2-01'), fetchOk: (u) => !u.includes('Somewhere') }); await run(a, 5, 2); const t = a.timers(); await run(a, 400, 2, { dt: .25 }); assert.equal(a.tries('Somewhere-Together'), 8); assert.ok(a.timers() <= t);
    await run(a, 4, 2, { each: () => a.online() }); assert.ok(a.tries('Somewhere-Together') <= 11, 'đã tải ' + a.tries('Somewhere-Together'));
  });
  it('không thử lại bài của cảnh cũ; quay lại cảnh lỗi trước hạn thì không tải ngay', async () => {
    const a = await on({ fetchOk: (u) => !u.includes('Somewhere') }); await run(a, 1, 2); await run(a, 60, 'menu', { dt: .25 }); assert.equal(a.tries('Somewhere-Together'), 1);
    const b = await on({ fetchOk: (u) => !u.includes('Somewhere') }); await run(b, .3, 2); await run(b, .3, 'menu'); await run(b, .3, 2); assert.equal(b.tries('Somewhere-Together'), 1); assert.equal(b.Sound.info().synth, true);
  });
  it('tắt tiếng thì không tải lại', async () => { const a = await on({ fetchOk: (u) => !u.includes('Little') }); await run(a, 1, 'menu'); a.Sound.set('mute', true); await run(a, 60, 'menu', { dt: .25 }); assert.equal(a.tries('Little-Morning'), 1); });
});

describe('Ổn định · dồn dập: không tích nguồn, nút, hẹn giờ', () => {
  const calm = async (a) => { await run(a, 8, 'menu'); return { nodes: a.live.nodes, timers: a.timers() }; };
  const same = async (a, base) => { const e = await calm(a); assert.ok(e.nodes <= base.nodes, `nút: ${base.nodes} → ${e.nodes}`); assert.ok(e.timers <= base.timers, `hẹn giờ: ${base.timers} → ${e.timers}`); assert.equal(a.contexts(), 1); assert.equal(a.playing().length, 1); const i = a.Sound.info(); assert.equal(i.sources, 1); assert.equal(i.loading.length, 0); assert.ok(i.bytes <= 64e6); };
  it('30 lần đổi World, 30 lần Menu → màn → Menu', async () => {
    const a = await on({ startIndex: at('W1-02') }), base = await calm(a); for (let i = 0; i < 30; i++) { const w = 1 + (i % 4); a.engine.setLevel(at(`W${w}-02`)); await run(a, .7, w); } for (let i = 0; i < 30; i++) { await run(a, .5, 4); await run(a, .5, 'menu'); } await same(a, base);
  });
  it('50 lần thắng → chơi lại cùng màn', async () => {
    const a = await on({ startIndex: at('W1-02') }), base = await calm(a); for (let i = 0; i < 50; i++) { await run(a, .3, 1); a.engine.run('() => { won = true; }')(); await run(a, i % 2 ? 1.2 : .4, 1); a.Sound.reset(); a.engine.reset(); } assert.ok(a.playing(BGM).length === 1); await same(a, base);
  });
  it('tắt / bật tiếng, tạm dừng, ẩn / hiện tab liên tục', async () => {
    const a = await on({ startIndex: at('W1-02') }), base = await calm(a); await run(a, 3, 1);
    for (let i = 0; i < 60; i++) { a.Sound.set('mute', i % 2 === 0); a.Sound.duck(i % 3 ? 1 : .4); await a.visibility(i % 2 === 0); await run(a, .1, 1); } a.Sound.set('mute', false); a.Sound.duck(1); await a.visibility(false); await run(a, 3, 1);
    assert.deepEqual(a.files(BGM), ['A-Sunny-Beginning']); assert.ok(Math.abs(musicLevel(a) - FULL) < .01); assert.equal(a.starts.filter((f) => /Sunny/.test(f)).length, 1); await same(a, base);
  });
});
describe('Ổn định · Online mạng xấu: snapshot trễ, dồn cục, mất kết nối giữa màn', () => {
  // Máy chủ chạy đủ 120 nhịp / giây; client chỉ nhận snapshot cách nhau 0,05 – 0,5 giây (ngẫu nhiên có seed), có hai lần mất kết nối 1 giây. Vẽ 60 khung / giây.
  for (const id of ['T01', 'W1-01', 'W1-03', 'W2-01', 'W4-01']) it(`${id}: đi trọn màn, mỗi chuyện nhiều nhất một tiếng, thắng đúng một lần`, async () => {
    const srv = createGame(undefined, at(id)), a = await on({ startIndex: at(id) }), load = a.engine.run('loadState'); let seed = 7, n = 0, next = 0, env = null; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const recv = () => { env = { rev: 1, game: srv.snapshot() }; load(JSON.parse(JSON.stringify(env.game))); };
    const eng = { ...srv, step(dt) { srv.step(dt); a.advance(dt); const t = ++n / 120, off = (t > 2 && t < 3) || (t > 20 && t < 21); if (!off && t >= next) { recv(); next = t + .05 + rnd() * .45; } if (n % 2 === 0) a.Sound.watch(off ? null : env, () => 'Map'); } };
    recv(); solve(LEVELS[at(id)], new Driver([eng], {})); for (let i = 0; i < 180; i++) eng.step(DT); await a.wait(1.5);
    const s = srv.snapshot(); assert.equal(s.won, true); assert.equal(a.count('chord'), 1); assert.equal(a.starts.filter((f) => /Map/.test(f)).length + a.count('win'), 1); assert.ok(a.count('cp') <= s.cpHit.length); assert.equal(a.count('die') + a.count('splash') + a.count('spawn'), 0);
    assert.ok(a.count('solve') <= (s.pz || []).length + (s.ob || []).length); for (let i = 0; i < 60; i++) a.Sound.watch(env, () => 'Map'); assert.equal(a.count('chord'), 1);
  });
});
if (process.env.AUDIO_DUMP) process.on('exit', () => console.log(JSON.stringify(seen)));
