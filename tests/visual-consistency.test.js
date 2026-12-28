'use strict';
// RC v0.6.0 · PR 4: cổng khớp va chạm, reset trạng thái hiệu ứng khi đổi màn / chơi lại, tiếng bước chân.
// Cắt đúng đoạn mã trong public/*.js rồi chạy với stub (cùng kiểu tests/session-recovery.test.js): kiểm tra hành vi, không chỉ chuỗi.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
const ART = read('art-v5.js'), AUDIO = read('audio.js'), APP = read('app.js'), HTML = read('index.html');
const cut = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, 'không thấy đoạn ' + a); return src.slice(i, j); };

describe('Cổng: đóng hiện đủ ngay, mở trượt 0,3 s', () => {
  const GATE = cut(ART, '    if (q.on) {   // cổng: đóng = hiện đủ ngay', '    if (q.y <= 0) {');
  const SLIDE = cut(ART, '  function slideGate(', '  const baseGate = drawGate');
  function gate(motion = true) {
    let T = 0, shut = true, gateK = new WeakMap();
    const drawn = [], q = { x: 100, y: 200, w: 40, h: 160, on: 'lv0' };
    const c = { save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, translate(x, y) { drawn.at(-1).dy = y; } };
    const cond = () => shut, now = () => T, motionOn = () => motion, gateV5 = () => {};
    const draw = eval('(function (q) {' + SLIDE + GATE + '})');
    return {
      frame(dt) { T += dt; drawn.push({ dy: 0 }); const r = draw(q); return r === undefined && drawn.at(-1).dy === 0 && gateK.get(q).k >= 1 ? 'none' : gateK.get(q).k; },
      set: (v) => { shut = v; }, reset: () => { gateK = new WeakMap(); },
    };
  }
  it('đóng lại khi đang mở: khung hình kế tiếp đã vẽ đủ cổng (k = 0)', () => {
    const g = gate(); g.set(false); for (let i = 0; i < 40; i++) g.frame(1 / 60);
    g.set(true); assert.equal(g.frame(1 / 60), 0);
  });
  it('mở: chìm dần, xong trong 0,25–0,35 s', () => {
    const g = gate(); g.frame(1 / 60); g.set(false);
    let t = 0, k = 0; while (k < 1 && t < 1) { k = g.frame(1 / 60); t += 1 / 60; if (k === 'none') k = 1; }
    assert.ok(t >= .25 && t <= .35, 'thời gian mở ' + t.toFixed(3));
  });
  it('giảm chuyển động: mở / đóng tức thì', () => {
    const g = gate(false); g.frame(1 / 60); g.set(false); assert.equal(g.frame(1 / 60), 'none', 'mở hẳn: không vẽ cổng');
    g.set(true); assert.equal(g.frame(1 / 60), 0);
  });
});

describe('Reset trạng thái hiệu ứng (đổi màn / chơi lại)', () => {
  const FX = cut(ART, '  const baseUpdate = updateMotion;', '  const camp = { on: false');
  function fx() {
    const st = { L: { id: 'W1-01', items: [] }, got: {}, deaths: 0, cp: [false, false], bases: 0 };
    let gateK = new WeakMap();
    const POOL = Array.from({ length: 8 }, () => ({ on: false })), PI2 = Math.PI * 2, ground = 600, riding = false;
    const mk = (x) => ({ x, y: 540, w: 60, h: 60, grounded: true, vy: 0, aj: 0, dead: 0, motion: null });
    const bear = mk(100), tiger = mk(200);
    let updateMotion = () => {}, resetMotion = () => { st.bases++; for (const p of [bear, tiger]) p.motion = {}; };
    const emit = (kind) => { const q = POOL.find((o) => !o.on); if (q) { q.on = true; q.kind = kind; } };
    const boxAll = () => [], cpList = () => [300, 600], motionOn = () => true, envOf = () => ({ kind: 'snow' }), now = () => 0;
    const api = eval(`(() => { let L = st.L, ledger = { got: st.got }, deathCount = 0, cpHit = st.cp;
      ${FX}
      return { tick(dt = 1 / 60) { L = st.L; ledger = { got: st.got }; deathCount = st.deaths; cpHit = st.cp; updateMotion(dt); },
        get hugT() { return hugT; }, get hugCd() { return hugCd; }, get prints() { return prints.length; }, get gate() { return gateK; }, reset: () => resetMotion() }; })()`);
    resetMotion();
    return Object.assign(api, { st, POOL, bear, tiger, live: () => POOL.filter((q) => q.on).length });
  }
  const standTogether = (h, s) => { h.tiger.x = 170; for (let i = 0; i < s * 60; i++) h.tick(); };
  it('resetMotion (Solo / Local: reset(); Online: đổi màn) xoá tim, dấu chân, hạt, trạng thái cổng', () => {
    const h = fx(); standTogether(h, 3); assert.ok(h.hugT > 2);
    for (let i = 0; i < 30; i++) { h.bear.x += 3; h.tick(); } assert.ok(h.prints > 0);
    h.POOL[0].on = true; const g0 = h.gate;
    h.reset();
    assert.equal(h.hugT, 0); assert.equal(h.hugCd, 0); assert.equal(h.prints, 0); assert.equal(h.live(), 0); assert.notEqual(h.gate, g0);
  });
  it('Online chơi lại cùng màn (vật phẩm / checkpoint / số lần chết giảm) → reset; snapshot thường thì không', () => {
    for (const change of [(st) => { st.got = {}; }, (st) => { st.cp = [false, false]; }, (st) => { st.deaths = 0; }]) {
      const h = fx(); h.tick(); h.st.got = { a: 1 }; h.st.cp = [true, false]; h.st.deaths = 2; h.tick();
      const before = h.st.bases; for (let i = 0; i < 120; i++) h.tick(); assert.equal(h.st.bases, before, 'snapshot thường không reset');
      change(h.st); h.tick(); assert.equal(h.st.bases, before + 1);
    }
  });
  it('vào màn / chơi lại: không bắn hạt cho vật phẩm và checkpoint đã có sẵn', () => {
    const h = fx(); h.st.got = { a: 1 }; h.st.cp = [true, false]; h.st.L = { id: 'W1-02', items: [{ id: 'a', x: 1, y: 1 }] };
    h.reset(); h.tick(); assert.equal(h.live(), 0);
  });
});

describe('Tiếng bước chân', () => {
  const WATCH = cut(AUDIO, '  let P = null;', '\n  return {');
  function audio() {
    const played = [], st = { riding: false };
    const ac = { state: 'running' }, sfx = (n) => played.push(n);
    const mk = (x) => ({ x, y: 540, vy: 0, grounded: true, dead: 0, aj: 0, dash: 0, slam: false, on: -1 });
    const bear = mk(100), tiger = mk(300), obs = [{ x: 0 }], L = { world: 1 };
    const api = eval(`(() => { let index = 0, won = false, deathCount = 0, cpHit = [], psHit = [], ledger = null, lvOn = [], swOn = [], padOn = [], pz = [], mn = null, riding = false;
      const obCfg = () => [];
      ${WATCH}
      return { tick() { riding = st.riding; watch(); } }; })()`);
    return { ...api, bear, tiger, obs, st, played, steps: () => played.filter((n) => n.startsWith('step')) };
  }
  it('đi bộ trên đất → có tiếng bước', () => {
    const a = audio(); a.tick(); for (let i = 0; i < 60; i++) { a.bear.x += 4; a.tick(); }
    assert.ok(a.steps().length >= 2);
  });
  it('Hổ ngồi trên đầu Gấu → Hổ không kêu bước (chỉ Gấu)', () => {
    const a = audio(); a.st.riding = true; a.tick();
    for (let i = 0; i < 60; i++) { a.bear.x += 4; a.tiger.x += 4; a.tick(); }
    assert.ok(a.steps().every((n) => n === 'stepB') && a.steps().length > 0);
  });
  it('đứng yên trên bệ đang chạy → không kêu bước; tự đi trên bệ → có', () => {
    const a = audio(); a.bear.on = 0; a.tick();
    for (let i = 0; i < 60; i++) { a.obs[0].x += 4; a.bear.x += 4; a.tick(); }
    assert.equal(a.steps().length, 0);
    for (let i = 0; i < 60; i++) { a.obs[0].x += 4; a.bear.x += 8; a.tick(); }
    assert.ok(a.steps().length >= 2);
  });
});

describe('Cài đặt › Chuyển động', () => {
  it('có trong Cài đặt thường (Theo máy / Đầy đủ / Giảm), lưu cùng tùy chọn hiển thị, áp vào campOpts.motion', () => {
    assert.match(HTML, /<select id="stMotion"><option value="auto">Theo máy<\/option><option value="on">Đầy đủ<\/option><option value="off">Giảm<\/option><\/select>/);
    const viewOpts = { motion: 'auto' }, campOpts = {}, campRM = { matches: true };
    const applyMotion = eval('(' + cut(APP, "const applyMotion = ", ';   //').slice('const applyMotion = '.length) + ')');
    applyMotion(); assert.equal(campOpts.motion, false, 'Theo máy + hệ điều hành giảm chuyển động');
    viewOpts.motion = 'on'; applyMotion(); assert.equal(campOpts.motion, true);
    viewOpts.motion = 'off'; campRM.matches = false; applyMotion(); assert.equal(campOpts.motion, false);
    assert.match(APP, /\$\('stMotion'\)\.onchange = \(\) => \{ viewOpts\.motion = \$\('stMotion'\)\.value; try \{ localStorage\.setItem\(VIEW_KEY/);
    assert.ok(!/reduceMotion/.test(APP), 'Menu cũng theo campOpts.motion, không đọc thẳng hệ điều hành');
  });
});

describe('Sảnh / Hướng dẫn: lửa trại + đom đóm động trên ảnh nền tĩnh', () => {
  const CSS = read('art-v5.css');
  it('ảnh nền chụp không có lửa / đom đóm khi có lớp động; giảm chuyển động → ảnh tĩnh giữ lửa, không có lớp động', () => {
    assert.equal((ART.match(/const n = heroFx \? 0 : lowFx\(\)/g) || []).length, 3, 'cả 3 kiểu nền (rừng, hang, tuyết) bỏ đom đóm khi chụp');
    assert.match(ART, /if \(!heroFx\) baseFire\(false\);/);
    assert.match(ART, /const live = motionOn\(\); heroFx = live \? 1 : 0;\s*try \{ drawHero\(bg\.getContext\('2d'\)\); \} finally \{ heroFx = 0; \}/);
    assert.match(ART, /if \(live && scr\) \{ scr\.prepend\(fx\);/);
  });
  it('lớp động tự dừng khi rời sảnh / tắt chuyển động, ~30 hình / giây, nằm dưới nội dung và không nhận chạm', () => {
    assert.match(ART, /\(v5View !== 'lobby' && v5View !== 'howto'\) \|\| !motionOn\(\)\) \{ run = 0; fx\.remove\(\); return; \}/);
    assert.match(ART, /if \(document\.hidden \|\| ts - last < 32\) return;/);
    assert.match(CSS, /html\.v5 \.hero-fx\{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none\}/);
    assert.match(CSS, /#screen-howto\{background:#14382e var\(--v5bg,none\) 28% 100%\/cover no-repeat;isolation:isolate\}/);
  });
});

describe('Tutorial có cảnh V5', () => {
  it('mỗi màn T0x trong levels.js có một cảnh trong art-v5.js; vật chỉ Tutorial dùng có bản V5', () => {
    const src = cut(ART, '  for (let i = 0; i < 8; i++) {\n    const id = ', '  const envOf = '), ENV = {};
    new Function('ENV', 'mix', 'forest', 'W4', src)(ENV, (a) => a, (id) => ({ id }), {});
    const levels = require('../public/levels.js'), ids = levels.filter((l) => l.group === 'tutorial').map((l) => l.id);
    assert.deepEqual(Object.keys(ENV), ids);
    for (const f of ['drawPit', 'drawTunnel', 'drawPlate', 'drawGate']) assert.ok(ART.includes('  ' + f + ' = function'), f);
  });
});

describe('Cực quang World 3', () => {
  const LEVELS = require('../public/levels.js'), L = LEVELS.find((l) => l.id === 'W3-05');
  const K = eval('(L, camX, E) => {' + cut(ART, '  const auroraK = ', '  function snowBack(') + 'return auroraK(E); }');
  it('W3-05: khu 1–17 không có, khu 18–20 hiện đủ, ở giữa hiện dần theo camera', () => {
    const E = { aurora: 17 };
    L.cams.forEach((x, k) => assert.equal(K(L, x, E), k >= 17 ? 1 : 0, 'khu ' + (k + 1)));
    const mid = K(L, (L.cams[16] + L.cams[17]) / 2, E); assert.ok(mid > .4 && mid < .6);
    assert.equal(K(L, L.cams[19], {}), 0, 'màn không khai báo aurora');
  });
  it('chỉ một màn khai báo aurora; khu trại chỉ có ở cuối World 3; giảm chuyển động thì đứng yên', () => {
    assert.deepEqual(ART.match(/'W\d-\d\d': \{[^\n]*aurora: \d+/g).map((s) => s.slice(1, 6)), ['W3-05']);
    assert.ok(ART.includes('snowBack(E, opts.n === 3 && opts.final ? 1 : 0)'));
    assert.ok(ART.includes('aurora(sky, live ? t : 0)'));
  });
  it('đêm hội hoa đăng: chỉ W4-05 từ khu 20 và khu trại cuối World 4; cực quang không đổi; giảm chuyển động thì đứng yên', () => {
    const W = LEVELS.find((l) => l.id === 'W4-05'), F = eval('(L, camX, E) => {' + cut(ART, '  const auroraK = ', '  function snowBack(') + 'return auroraK(E, E.lanterns); }');
    W.cams.forEach((x, k) => assert.equal(F(W, x, { lanterns: 19 }), k >= 19 ? 1 : 0, 'khu ' + (k + 1)));
    assert.equal(F(W, W.cams[20], {}), 0);
    assert.deepEqual(ART.match(/'W\d-\d\d': [^\n]*lanterns: \d+/g).map((s) => s.slice(1, 6)), ['W4-05']);
    assert.ok(ART.includes('forestBack(E, opts.n === 4 && opts.final ? 1 : 0)')); assert.ok(ART.includes('lanternNight(E, fest, live ? t : 0)'));
  });
});

describe('Máy tính: khung chơi lấp đầy cửa sổ', () => {
  const APP = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'public', 'app.js'), 'utf8').replace(/\r\n/g, '\n');
  const run = (W, H, desk) => {   // chạy đúng fitStage() của app.js với DOM giả
    const cls = () => { const s = new Set(); return { s, toggle: (c, v) => (v ? s.add(c) : s.delete(c)), remove: (c) => s.delete(c), contains: (c) => s.has(c) }; }, els = {};
    const $ = (id) => els[id] || (els[id] = { classList: cls(), style: {}, clientWidth: W, clientHeight: H, offsetHeight: 50 });
    new Function('$', 'getComputedStyle', 'deskView', 'bigView', 'portraitZoom', 'panZoom', 'ZOOM_K', `let zoomS, zoomW0, panLast; const CROP = 24; ${cut(APP, 'function fitStage() {', '// ---- Lấp viền')} fitStage();`)($, () => ({ paddingLeft: '0', paddingRight: '0', paddingTop: '0', paddingBottom: '0' }), () => desk, () => false, () => false, () => {}, 1.6);
    return { w: parseInt(els.stage.style.width, 10), h: parseInt(els.stage.style.height, 10), over: els['screen-game'].classList.contains('over') };
  };
  it('cửa sổ rộng hơn 960:470 một chút: chạm hai mép, chỉ cắt tối đa 24 đơn vị trên / dưới', () => {
    for (const [W, H] of [[1919, 914], [1366, 650], [1536, 730]]) { const r = run(W, H, true); assert.ok(W - r.w <= 1, `${W}×${H}: hở ${W - r.w}`); assert.ok(r.h - H <= 24 * (r.w / 960) + 1); assert.ok(r.over); }
  });
  it('cửa sổ cao: không cắt gì, thanh HUD nằm ở dải trống; không phải máy tính thì giữ cách cũ (vừa khít, không cắt)', () => {
    const a = run(1920, 1080, true); assert.ok(a.h <= 1080 && a.w === 1920 && !a.over);
    const b = run(1919, 914, false); assert.ok(b.h <= 914 && b.w < 1919 && !b.over);
  });
});
