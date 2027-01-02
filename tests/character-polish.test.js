'use strict';
// Character Polish V2 (docs/CHARACTER-POLISH-V2.md): mũi tên Solo, bóng, hạt tiếp đất, tim, nhìn nhau, chờ ở đích, nghỉ, cụng trần.
// Chạy chính mã game trong vm với canvas giả có ghi lại nơi vẽ; đồng hồ do test điều khiển.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 1 : k === 'width' ? 960 : k === 'height' ? 470 : any(), set: () => true, apply: () => any(), construct: () => any() });
const clock = { t: 1000 };
function load() {
  const ctx = vm.createContext({ console, URLSearchParams, clock, performance: { now: () => clock.t }, location: { search: '' }, document: any(), Path2D: class { constructor(d) { this.d = d; } }, OffscreenCanvas: class { getContext() { return any(); } }, addEventListener() {} });
  ctx.window = ctx;
  for (const f of ['levels', 'engine', 'netsync', 'game', 'campsite', 'art-v5']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
  return ctx;
}
const ctx = load();
const run = (code) => vm.runInContext(code, ctx);
run(`var A = window.__artV5, G = ground;
function go(s, sim) { for (let i = 0; i < Math.round(s * 120); i++) { if (sim) step(1 / 120); updateMotion(1 / 120); clock.t += 1000 / 120; } }
function start(tx, id = 'W1-01', bx = 600) { index = levels.findIndex((l) => l.id === id); reset(); camX = 0; place(bx, tx); resetMotion(); hearts = 0; was = null; go(.1); }
function place(bx, tx) { bear.x = bx; tiger.x = tx; for (const p of [bear, tiger]) { p.y = G - p.h; p.vy = 0; p.grounded = true; p.on = -1; } riding = false; }
function walk(p, to) { const d = Math.sign(to - p.x) * 2; while (Math.abs(to - p.x) > 2) { p.x += d; go(1 / 120); } p.x = to; go(.2); }
var hearts = 0, was = null;
function count(s) { const h0 = hearts; for (let t = 0; t < s; t += .05) { go(.05); const h = A.heart(); if (h && h !== was) hearts++; was = h; } return hearts - h0; }
// canvas ghi lại: mỗi hình tô / nét kèm vị trí gốc toạ độ sau translate, loại đường và độ trong suốt
function record(fn) {
  const ops = [], st = []; let s = { x: 0, y: 0, a: 1 }, path = [];
  const m = { save() { st.push({ ...s }); }, restore() { s = st.pop() || s; }, translate(x, y) { s.x += x; s.y += y; }, rotate(a) { s.rot = a; }, beginPath() { path = []; }, moveTo() { path.push('M'); }, lineTo() { path.push('L'); }, closePath() {}, ellipse(x, y, rx, ry) { path.push({ x: s.x + x, y: s.y + y, rx, ry }); }, rect(x, y, w, h) { path.push({ rect: [x, y, w, h] }); }, clip() { ops.push({ op: 'clip', path: [...path] }); },
    stroke() { ops.push({ op: 'stroke', col: s.stroke, path: [...path], ...s }); }, fill() { ops.push({ op: 'fill', col: s.fill, path: [...path], ...s }); }, measureText: () => ({ width: 10 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) };
  const rec = new Proxy(m, { get: (t, k) => k === 'globalAlpha' ? s.a : k === 'canvas' ? cv : k in t ? t[k] : () => {}, set: (t, k, v) => { if (k === 'globalAlpha') s.a = v; if (k === 'strokeStyle') s.stroke = v; if (k === 'fillStyle') s.fill = v; return true; } });
  const old = c; c = rec; try { fn(); } finally { c = old; } return ops;
}
function marker() { const r = record(() => { if (markerRole && !won) drawMarker(markerRole); }).find((o) => o.col === '#fff3cc'); return r ? { x: r.x, y: r.y, rot: r.rot, a: r.a } : null; }`);

describe('Mũi tên Solo', () => {
  const solo = (r = 'bear') => run(`start(760); markerRole = '${r}';`);
  it('không còn vòng tròn: cả cảnh chỉ có một mũi tên khi vừa vào màn, không có hình elip nào của mũi tên', () => {
    solo();
    const ops = run('record(() => drawMarker("bear"))'); assert.ok(ops.length); assert.ok(ops.every((o) => o.path.every((q) => typeof q === 'string')), 'chỉ đường gấp khúc');
    const scene = run('record(() => drawScene())'); assert.equal(scene.filter((o) => o.op === 'fill' && o.col === '#fff3cc').length, 1);
    assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', 'public', 'game.js'), 'utf8'), /col\+'33'/);
  });
  it('vào màn: trên đầu, hướng xuống; mờ trong 220 ms cuối; sau 1,2 giây tắt hẳn', () => {
    solo(); let m = run('marker()'); assert.ok(m.y < run('bear.y') - 8 && m.rot === 0 && m.a === 1); assert.ok(Math.abs(m.x - run('bear.x + bear.w / 2')) < 1);
    clock.t += 1100; assert.ok(run('marker()').a < .6); clock.t += 110; assert.equal(run('marker()'), null); clock.t += 60000; assert.equal(run('marker()'), null);
  });
  it('đổi vai liên tục: luôn đúng một mũi tên, ở nhân vật vừa chọn, tính giờ lại từ đầu', () => {
    solo(); run('marker()');
    for (let i = 0; i < 20; i++) { clock.t += 90; const r = i % 2 ? 'bear' : 'tiger'; run(`markerRole = '${r}'`); const m = run('marker()'); assert.ok(Math.abs(m.x - run(`${r}.x + ${r}.w / 2`)) < 60 && m.a === 1); assert.equal(run('record(() => drawMarker(markerRole))').filter((o) => o.op === 'fill' && o.col === '#fff3cc').length, 1); }
    clock.t += 1201; assert.equal(run('marker()'), null);
  });
  it('hồi sinh, chơi lại, đổi màn: hiện lại; đang ngã thì không', () => {
    solo(); run('marker()'); clock.t += 2000; assert.equal(run('marker()'), null);
    run('bear.dead = 1'); assert.equal(run('marker()'), null); run('bear.dead = 0'); assert.ok(run('marker()'));
    clock.t += 2000; assert.equal(run('marker()'), null); run('retry()'); assert.ok(run('marker()'));
    clock.t += 2000; assert.equal(run('marker()'), null); run('index++; reset()'); assert.ok(run('marker()'));
  });
  it('đang cõng: bên cạnh đúng nhân vật, chỉ vào họ, không đè tim cõng hay thân ai', () => {
    for (const r of ['bear', 'tiger']) {
      solo(r); run('riding = true; tiger.x = bear.x + 11; tiger.y = bear.y - tiger.h'); const m = run('marker()'), p = run(r), cx = p.x + p.w / 2, half = p.w / 2 + (r === 'bear' ? 18 : 8);
      assert.ok(Math.abs(m.x - cx) > half + 6, r); assert.ok(m.y > p.y && m.y < p.y + p.h); assert.equal(Math.sign(m.rot), Math.sign(m.x - cx), 'chỉ vào nhân vật');
      assert.ok(Math.hypot(m.x - (run('bear.x') + 55), m.y - (run('bear.y') - 41)) > 24, 'không đè tim');
    }
  });
  it('sát mép trái / phải khi đang cõng: đổi bên, luôn trong khung', () => {
    for (const r of ['bear', 'tiger']) for (const x of [0, 12, 480, 880, 898]) { solo(r); run(`bear.x = ${x}; riding = true; tiger.x = bear.x + 11; tiger.y = bear.y - tiger.h`); const m = run('marker()'); assert.ok(m.x >= 10 && m.x <= 950, r + x + ' → ' + m.x); }
  });
  it('trần thấp, sát mép trên, phím / mũi tên của Tutorial ở trên đầu: sang bên cạnh', () => {
    const side = (setup) => { solo(); run(setup); const m = run('marker()'); run('delete globalThis.TutorUI; L = levels[index]'); return Math.abs(m.x - run('bear.x + 31')) > 40; };
    assert.equal(side(''), false);
    assert.ok(side('L = { ...L, walls: [{ x: 560, y: 200, w: 160, h: 100 }] }')); assert.ok(side('bear.y = 40; bear.grounded = false'));
    assert.ok(side('globalThis.TutorUI = { marks: [{ x: bear.x + 14, y: bear.y - 51, w: 34, h: 36 }] }'));
  });
  it('Online, Cùng thiết bị và sau khi thắng: không có', () => {
    solo(); run('markerRole = null'); assert.equal(run('marker()'), null); run('markerRole = "bear"; won = true'); assert.equal(run('marker()'), null);
    const ui = fs.readFileSync(path.join(__dirname, '..', 'public', 'tutorial-ui.js'), 'utf8'), app = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
    assert.doesNotMatch(ui, /drawMarker\(/); assert.match(app, /markerRole = m === 'solo' \? 'bear' : null/); assert.match(app, /mode = 'online'; markerRole = null/);
  });
  it('giảm chuyển động: vẫn hiện đủ 1,2 giây, đứng yên, không mờ', () => {
    solo(); run('campOpts.motion = false'); const a = run('marker()'); clock.t += 1150; assert.deepEqual(run('marker()'), a); clock.t += 60; assert.equal(run('marker()'), null); run('campOpts.motion = true');
  });
});

describe('Bóng, nhún khi đổi vai, hạt tiếp đất', () => {
  const shadow = (setup) => run(`start(900); ${setup}; var sh = null, cs = charShadow; charShadow = (p, y, k) => { sh = { y, k }; }; try { record(() => dropShadow(bear)); } finally { charShadow = cs; } sh`);
  it('trên đất: dưới chân; nhảy: nằm lại trên mặt đất, nhạt dần theo độ cao', () => {
    const a = shadow(''), b = shadow('bear.grounded = false; bear.y -= 60'), d = shadow('bear.grounded = false; bear.y -= 150');
    assert.deepEqual([a.y, a.k], [401, 1]); assert.equal(b.y, 401); assert.equal(d.y, 401); assert.ok(a.k > b.k && b.k > d.k && d.k > 0);
  });
  it('trên bục: nằm trên bục; trên vực: không có bóng; trên bè: theo bè', () => {
    assert.equal(shadow('L = { ...L, plat: [{ x: 560, y: 300, w: 200, h: 16 }] }; bear.grounded = false; bear.y = 150').y, 301);
    assert.equal(shadow('L = { ...L, floors: [{ x: 0, w: 300 }], plat: [], walls: [], terrain: null, obstacles: [] }; obs = []; bear.grounded = false; bear.y = 200'), null);
    for (const y of [330, 350]) assert.equal(shadow(`L = { ...L, floors: [{ x: 0, w: 300 }], plat: [], walls: [], terrain: null, obstacles: [{ type: 'mover', a: [560, 330], b: [560, 360], w: 200 }] }; obs = [{ x: 560, y: ${y}, py: ${y}, t: 0 }]; bear.grounded = false; bear.y = 200`).y, y + 1);
  });
  it('đổi vai: người vừa được chọn nhún ≤ 5 % trong ~0,2 giây; đổi dồn dập không cộng dồn; đang bay / được cõng thì không', () => {
    const dip = (setup, n = 1) => run(`start(900); markerRole = 'tiger'; go(.05); ${setup}; for (let i = 0; i < ${n}; i++) { markerRole = 'tiger'; go(.03); markerRole = 'bear'; go(.03); } var lo = 1, base = A.pose(bear).sy; for (let i = 0; i < 40; i++) { lo = Math.min(lo, A.pose(bear).sy); go(1 / 120); } lo`);
    assert.ok(dip('') < .97 && dip('') >= .94); assert.ok(dip('', 12) >= .94);
    assert.ok(dip('bear.grounded = false; bear.vy = 0') > .97); assert.equal(run("start(900); markerRole = 'tiger'; go(.05); const x0 = bear.x; markerRole = 'bear'; go(.3); bear.x === x0"), true);
    assert.equal(run('bear.motion.v5.pick'), 0, 'hết nhún là hết hẳn');
  });
  const land = (vy, extra = '') => run(`start(900); bear.grounded = false; bear.y -= 2; bear.vy = ${vy}; go(.05); ${extra}; bear.y = G - bear.h; bear.grounded = true; bear.vy = 0; go(1 / 120); A.live()`);
  it('tiếp đất: 3–6 hạt theo tốc độ rơi, tắt trong 0,4 giây; bước thềm thấp thì không', () => {
    const s = land(200), b = land(620); assert.ok(s >= 3 && s <= b && b <= 6, s + ' ' + b); assert.equal(land(60), 0);
    land(620); run('for (let i = 0; i < 9; i++) { clock.t += 46; record(() => drawFx()); }'); assert.equal(run('A.live()'), 0);
  });
  it('đứng yên, đi bộ, hồi sinh, chơi lại, snapshot kéo vị trí, Hổ đáp lên đầu Gấu, giảm chuyển động: không có hạt tiếp đất', () => {
    assert.equal(run('start(900); walk(bear, 700); A.live()'), 0); assert.equal(land(500, 'bear.x += 300'), 0); assert.equal(run('retry(); go(.1); A.live()'), 0);
    assert.equal(run('start(900); tiger.grounded = false; tiger.vy = 400; go(.05); riding = true; tiger.y = bear.y - tiger.h; go(1 / 120); A.live()'), 0);
    assert.equal(run('campOpts.motion = false; var n0 = 0; try { start(900); bear.grounded = false; bear.vy = 600; go(.05); bear.grounded = true; go(1 / 120); n0 = A.live(); } finally { campOpts.motion = true; } n0'), 0);
    const kill = run('start(900); bear.dead = 1; bear.grounded = false; go(2); var k0 = A.live(); bear.dead = 0; bear.grounded = true; go(1 / 120); A.live() - k0'); assert.ok(kill <= 12, 'chỉ có hạt hồi sinh sẵn có');
  });
});

describe('Hai bạn bên nhau', () => {
  it('đứng sát nhau 1,5 giây: đúng một trái tim; đứng mãi không thêm; tách ra rồi lại gần thì có lại', () => {
    run('start(900); walk(tiger, 680)'); assert.equal(run('count(1)'), 0); assert.equal(run('count(.8)'), 1); assert.equal(run('count(18)'), 0);
    run('walk(tiger, 900); walk(tiger, 680)'); assert.equal(run('count(2)'), 1);
    run('walk(tiger, 900); walk(tiger, 680)'); assert.equal(run('count(2)'), 0, 'chưa hết 12 giây'); assert.equal(run('count(12)'), 1);
  });
  it('tim bay lên rồi tắt trong 1,5 giây, ở giữa và phía trên hai bạn', () => {
    run('start(900); walk(tiger, 680); count(1.6)'); const h = run('A.heart()'); assert.ok(h.x > run('bear.x + 31') && h.x < run('tiger.x + 20')); assert.ok(h.y < run('bear.y') - 10); run('go(1.4)'); assert.equal(run('A.heart()'), null);
  });
  it('không có tim khi: đi ngang qua nhau, đứng hơi xa, khác độ cao, đang cõng, vừa vào màn chưa ai động, đứng trên bè, đã thắng', () => {
    assert.equal(run('start(400); var n = 0; for (let x = 400; x < 900; x += 2) { tiger.x = x; go(1 / 120); if (A.heart()) n++; } n'), 0);
    for (const s of ['walk(tiger, 730)', 'walk(tiger, 680); tiger.y -= 40', 'walk(tiger, 611); riding = true; tiger.y = bear.y - tiger.h', 'place(600, 680)', 'walk(tiger, 680); bear.on = 0', 'walk(tiger, 680); won = true']) assert.equal(run(`start(${s.startsWith('place') ? 680 : 900}); ${s}; count(4)`), 0, s);
    run('won = false');
  });
  it('một bạn ngã lúc tim đang hiện: tim tắt ngay; chơi lại cũng vậy', () => {
    run('start(900); walk(tiger, 680); count(1.6)'); assert.ok(run('A.heart()')); run('tiger.dead = 1; go(1 / 120)'); assert.equal(run('A.heart()'), null);
    run('start(900); walk(tiger, 680); count(1.6)'); assert.ok(run('A.heart()')); run('resetMotion()'); assert.equal(run('A.heart()'), null);
  });
  it('đứng yên gần nhau > 1 giây: nhìn về phía nhau; một bạn đi thì thôi ngay; hướng của engine không đổi', () => {
    run('start(720); go(.8)'); assert.equal(run('A.pose(bear).gaze'), 0); run('go(.8)'); assert.ok(run('A.pose(bear).gaze') > .5 && run('A.pose(tiger).gaze') < -.5); assert.deepEqual([...run('[bear.face, tiger.face]')], [1, 1]);
    run('for (let i = 0; i < 40; i++) { tiger.x += 2; go(1 / 120); }'); assert.ok(Math.abs(run('A.pose(bear).gaze')) < .1);
  });
  it('nghỉ cạnh nhau: 15 giây thì ngồi, 20 giây ngủ, cử động là đứng dậy; đứng xa nhau thì không ngồi', () => {
    run('start(720); go(13)'); assert.ok(!run('A.pose(bear).sit')); assert.ok(run('Math.abs(A.pose(bear).lean)') > .03); run('go(4)'); assert.equal(run('A.pose(bear).sit'), 1); assert.equal(run('A.mood(bear)') === 'sleep', false);
    run('go(5)'); assert.equal(run('A.mood(bear) + A.mood(tiger)'), 'sleepsleep'); run('for (let i = 0; i < 6; i++) { tiger.x += 2; go(1 / 120); }'); assert.ok(!run('A.pose(bear).sit') && run('A.mood(bear)') !== 'sleep');
    run('start(880); go(17)'); assert.ok(!run('A.pose(bear).sit'));
  });
  it('không nghỉ khi đứng trên bè, cạnh chông, trong mini game', () => {
    assert.equal(run('start(720); for (let i = 0; i < 300; i++) { bear.on = 0; go(.1); } A.idle()'), 0);
    assert.ok(run('start(720); L = { ...L, spikes: [{ x: 665, w: 30 }] }; go(25); A.idle()') <= 3.1); assert.ok(run('start(720); go(25); A.idle()') > 20);
    assert.equal(run("start(720); mn = { ph: 'run' }; var mo = miniOn; miniOn = () => true; go(25); miniOn = mo; mn = null; A.idle()"), 0);
    assert.equal(run("start(900); var mo = miniOn; miniOn = () => true; walk(tiger, 680); var nh = count(4); miniOn = mo; nh"), 0);
  });
});

describe('Chờ bạn ở đích', () => {
  const atGoal = (bx = 'goalX() + 20') => run(`start(300); cpHit = cpHit.map(() => true); leverOn = plateOn = true; place(${bx}, 300); resetMotion();`);
  it('1,5 giây nhìn về phía bạn và cười, 3 giây vẫy, rồi nghỉ 10 giây mới vẫy lại; không lo, không ngủ', () => {
    atGoal(); run('go(1)'); assert.equal(run('A.mood(bear)'), 'open'); run('go(1.2)'); assert.equal(run('A.mood(bear)'), 'happy'); assert.ok(run('A.pose(bear).gaze') < -.3); assert.ok(!run('A.pose(bear).wave'));
    const on = run('var on = [], prev = false; for (let i = 0; i < 300; i++) { go(.1); const w = !!A.pose(bear).wave; if (w && !prev) on.push(i / 10 + 2.3); prev = w; if (A.mood(bear) === "worry" || A.mood(bear) === "sleep") on.push("sai"); } on');
    assert.ok(on.length === 3 && on.every((t) => typeof t === 'number')); assert.ok(Math.abs(on[0] - 3) < .3); for (const i of [1, 2]) assert.ok(on[i] - on[i - 1] > 9.5 && on[i] - on[i - 1] < 13.6);
  });
  it('rời vùng đích, bạn tới, bạn ngã, hoặc thiếu checkpoint: thôi chờ ngay', () => {
    for (const s of ['bear.x -= 200', 'tiger.x = goalX() + 60', 'tiger.dead = 1', 'cpHit = cpHit.map(() => false)', 'won = true']) { atGoal(); run('go(3.5)'); assert.ok(run('A.pose(bear).wave'), 'đang vẫy'); run(s + '; go(1 / 120)'); assert.ok(!run('A.pose(bear).wave') && !run('bear.motion.v5.wait'), s); }
    run('won = false');
  });
});

describe('Cụng trần', () => {
  const jump = (walls) => run(`start(900); L = { ...L, obstacles: [], terrain: null, plat: [], walls: ${walls} }; obs = []; place(600, 900); resetMotion(); input('bear', [false, false, false], true, false); var shut = 0, air = 0; for (let i = 0; i < 150; i++) { go(1 / 120, true); if (!bear.grounded) { air++; if (bear.motion.v5.bump > 0) shut++; } } [shut, air]`);
  it('chạm trần thì nhắm mắt ~0,2 giây; tới đỉnh cú nhảy thì không', () => {
    const [hit] = jump('[{ x: 500, y: 200, w: 300, h: 60 }]'), [miss, air] = jump('[]'); assert.ok(hit >= 15 && hit <= 26, 'số tick ' + hit); assert.equal(miss, 0); assert.ok(air > 60);
  });
});

describe('Không đụng vào cách chơi', () => {
  it('cùng chuỗi phím, có vẽ và không vẽ: snapshot giống hệt từng chút (Tutorial, World 1–4)', () => {
    for (const id of ['T02', 'T08', 'W1-01', 'W2-02', 'W3-01', 'W4-01']) {
      const play = (draws) => vm.runInContext(`(() => { setSeed(7); setSolo(true); markerRole = ${draws} ? 'bear' : null; index = levels.findIndex((l) => l.id === '${id}'); reset();
        for (let i = 0; i < 2400; i++) { const k = i % 300; input('bear', [k > 260, k < 200, false], i % 97 === 0, i % 211 === 0); input('tiger', [k > 270, k < 190, false], i % 71 === 0, i % 173 === 0); step(1 / 120);
          if (${draws}) { updateMotion(1 / 120); clock.t += 8; if (i % 40 === 0) { if (i % 400 === 0) markerRole = markerRole === 'bear' ? 'tiger' : 'bear'; draw(); } } if (i === 1700) retry(); }
        return JSON.stringify(snapshot()); })()`, load());   // máy ảo mới: biến thể câu đố không phụ thuộc lượt trước
      assert.ok(play(true) === play(false), id);
    }
    run('markerRole = null');
  });
  it('không thêm hẹn giờ, vòng lặp hay gửi mạng ở phần vẽ', () => {
    const art = fs.readFileSync(path.join(__dirname, '..', 'public', 'art-v5.js'), 'utf8'), part = art.slice(art.indexOf('Character Polish V2'), art.indexOf('CharacterRenderer'));
    assert.doesNotMatch(part, /setTimeout|setInterval|requestAnimationFrame|addEventListener|fetch\(|api\(/);
  });
});
