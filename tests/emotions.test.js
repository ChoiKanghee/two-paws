'use strict';
// P0.2 · Cảm xúc nhân vật (art-v5.js): chạy chính mã game trong vm với canvas giả, chỉ đặt state rồi đọc nét mặt.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 1 : k === 'width' ? 960 : k === 'height' ? 470 : any(), set: () => true, apply: () => any(), construct: () => any() });
const ctx = vm.createContext({ console, URLSearchParams, performance, location: { search: '' }, document: any(), Path2D: class {}, OffscreenCanvas: class { getContext() { return any(); } }, addEventListener() {} });
ctx.window = ctx;
for (const f of ['levels', 'engine', 'netsync', 'game', 'campsite', 'art-v5']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
const run = (code) => vm.runInContext(code, ctx);
run(`var A = window.__artV5, go = (s) => { for (let i = 0; i < Math.round(s * 120); i++) updateMotion(1 / 120); }, moods = () => A.mood(bear) + ' ' + A.mood(tiger);
function start(tx) { index = levels.findIndex((l) => l.id === 'W1-01'); reset(); bear.x = 600; tiger.x = tx; bear.y = ground - bear.h; tiger.y = ground - tiger.h; bear.grounded = tiger.grounded = true; bear.vy = tiger.vy = 0; riding = false; resetMotion(); go(.1); }
const seen = (s) => { const out = new Set(); for (let t = 0; t < s; t += .05) { go(.05); out.add(A.mood(bear)); } return [...out].filter((m) => m !== 'blink'); };`);

describe('Cảm xúc nhân vật', () => {
  it('Hổ vừa lên đầu Gấu: cả hai cười khoảng 1 giây; lên xuống ngay sau đó không cười lại', () => {
    run("start(700); riding = true; tiger.y = bear.y - tiger.h; go(.1)");
    assert.equal(run('moods()'), 'happy happy');
    assert.ok(!run('go(1.1), seen(.3)').includes('happy'));
    assert.ok(!run('riding = false; go(.2); riding = true; seen(.5)').includes('happy'));
  });
  it('bạn ngã: lo; bạn hồi sinh: cả hai cười', () => {
    run('start(700); tiger.dead = 1; go(.1)');
    assert.equal(run('A.mood(bear)'), 'worry');
    run('tiger.dead = 0; go(.1)');
    assert.equal(run('moods()'), 'happy happy');
  });
  it('bạn ở xa: lo sau 3 giây, hết sau 2,5 giây, nghỉ rồi mới lo lại', () => {
    assert.deepEqual([...run('start(1200); seen(2.7)')], ['open']);
    assert.equal(run('go(.5), A.mood(bear)'), 'worry');
    assert.ok(!run('go(2.6), seen(5)').includes('worry'));
  });
  it('đang rơi thì vẫn là mặt bất ngờ, không phải mặt lo', () => {
    assert.equal(run('start(700); tiger.dead = 1; bear.grounded = false; bear.vy = 600; go(.3); A.mood(bear)'), 'wow');
  });
  it('cả hai đứng yên 20 giây thì ngủ, một bạn cử động là thức ngay', () => {
    assert.ok(!run('start(700); seen(19)').includes('sleep'));
    assert.equal(run('go(1.5), moods()'), 'sleep sleep');
    assert.ok(!run('for (let i = 0; i < 6; i++) { tiger.x += 2; updateMotion(1 / 120); } moods()').includes('sleep'));
  });
  it('màn nền của menu: đứng yên lâu vẫn không ngủ', () => {
    assert.ok(!run('start(700); L = HERO_L; seen(25)').includes('sleep'));
  });
  it('chơi lại màn: thức và hết lo ngay', () => {
    assert.ok(!/sleep|worry/.test(run('start(700); go(21); tiger.dead = 1; go(.1); tiger.dead = 0; resetMotion(); updateMotion(1 / 120); moods()')));
  });
  it('cái ôm gọn trong 2,6 giây ăn mừng, tắt chuyển động thì không ôm', () => {
    assert.deepEqual([0, .4, 1.5, 2.6, 9].map((t) => run(`A.hug(${t})`)), [0, 0, 1, 0, 0]);
    assert.equal(run('campOpts.motion = false; var h = A.hug(1.5); campOpts.motion = true; h'), 0);
  });
  it('chỉ đọc state: vị trí, vận tốc và luật không đổi', () => {
    const st = "JSON.stringify([bear, tiger].map(({ motion, ...q }) => q).concat([riding, won, deathCount]))";
    assert.equal(run(`start(700); var s0 = ${st}; go(25); s0 === ${st}`), true);
  });
});
