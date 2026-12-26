'use strict';
// Mobile Controls Phase 1 · V2 D-pad rê ngang (QA ?controlsLab=1). Chạy chính các hàm input trong public/app.js với DOM giả
// (cắt theo comment mốc như mobile-kit/tests/slide-test.cjs, giữ đủ assertion của harness đó và thêm ca hai ngón, vùng trễ, số lần gửi).
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
const part = (a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, 'thiếu mốc ' + a); return src.slice(i, src.indexOf(b, i)); };
const O = require('../public/orientation.js'), PW = 390, Y = 330;   // CSS landscape: màn dọc vật lý rộng 390, hàng nút ở y logic 300–360
const CODE = part('const holders =', '// Kỹ năng là') + part('function releaseButton', "addEventListener('keydown'").split('// Opt-in QA')[0] + part('// Opt-in QA', '// Nút kỹ năng cảm ứng');

function setup(query, rot = false) {
  const node = (k, x) => {
    const s = new Set();
    return { style: {}, dataset: { key: k }, classList: { add: (v) => s.add(v), remove: (v) => s.delete(v), contains: (v) => s.has(v), toggle: (v, a) => (a ? s.add(v) : s.delete(v)) },
      setAttribute() {}, after() {}, addEventListener(e, f) { (this[e] ||= []).push(f); }, getBoundingClientRect: () => (rot ? { left: PW - 360, right: PW - 300, top: x, bottom: x + 60, width: 60, height: 60 } : { left: x, right: x + 60, top: 300, bottom: 360, width: 60, height: 60 }), setPointerCapture() {}, closest(sel) { return sel === '.jump' && k === 'KeyW'; } };
  };
  const l = node('KeyA', 0), r = node('KeyD', 64), j = node('KeyW', 400), row = node(), win = node();
  row.querySelectorAll = () => [l, r];
  const fire = (t, name, e) => (t[name] || []).forEach((f) => f(e));
  const ctx = { posts: 0, open: true };
  const document = { body: node(), createElement: node, querySelectorAll: () => [row] };
  const keys = new Set(), pressed = new Set(), padButtons = [l, r, j], skillButtons = [], kbHeld = new Map(), bear = {}, tiger = {}, $ = node, QS = new URLSearchParams(query);
  let pendingJump = false, pendingSkill = false, mode = 'solo', previousInput = '';
  const addEventListener = (...a) => win.addEventListener(...a), mapKey = (x) => x, inputOpen = () => ctx.open, setTouchMode = () => {}, fit = () => {}, requestAnimationFrame = () => {};
  // sendInput giả: đếm số frame thật sự gửi (bỏ trùng chữ ký như bản thật)
  const sendInput = () => { const sig = [...keys].sort().join(); if (sig === previousInput) return; previousInput = sig; ctx.posts++; };
  const ktPoint = (e) => O.mapPoint(e.clientX, e.clientY, rot, PW), ktRect = (el) => O.mapRect(el.getBoundingClientRect(), rot, PW);
  const api = eval(CODE + ';({ releaseAll, selectSlide, holders, slideOwners, down, up })');
  const ev = (pointerId, x, target = l) => ({ pointerId, ...(rot ? { clientX: PW - Y, clientY: x } : { clientX: x, clientY: Y }), target, pointerType: 'touch', preventDefault() {}, stopPropagation() {} });
  return { ...api, ctx, keys, l, r, j, row, win, fire, ev, body: document.body };
}

describe('Mobile Controls V2 · D-pad rê ngang', () => {
  it('giữ các assertion của mobile-kit/tests/slide-test.cjs', () => {
    const t = setup('controlsLab=1'), { fire, ev, row, j, win, keys } = t;
    fire(row, 'pointerdown', ev(1, 20)); assert.ok(keys.has('KeyA'));
    fire(j, 'pointerdown', ev(2, 420, j)); assert.ok(keys.has('KeyW'));
    fire(row, 'pointermove', ev(1, 62)); assert.ok(keys.has('KeyA'), 'trong vùng trễ giữ hướng cũ');
    fire(row, 'pointermove', ev(1, 114)); assert.deepEqual([...keys].sort(), ['KeyD', 'KeyW']);
    fire(j, 'pointerup', ev(2, 420, j)); assert.ok(keys.has('KeyD'), 'thả ngón nhảy không mất hướng');
    fire(win, 'pointercancel', ev(1, 0)); assert.equal(keys.size, 0);
    fire(row, 'pointerdown', ev(3, 104)); fire(row, 'lostpointercapture', ev(3)); assert.equal(keys.size, 0);
    fire(row, 'pointerdown', ev(4, 23)); t.releaseAll(); fire(row, 'pointermove', ev(4, 110)); assert.equal(keys.size, 0, 'sau releaseAll ngón cũ không tự chạy lại');
    t.selectSlide(false); fire(row, 'pointerdown', ev(5, 30)); assert.equal(keys.size, 0, 'V1: hàng không tự xử lý');
  });
  it('giao diện xoay CSS 90° (rotated-landscape): trái / phải theo trục logic, không theo clientX màn hình', () => {
    const t = setup('controlsLab=1', true), { fire, ev, row, j, win, keys } = t;
    fire(row, 'pointerdown', ev(1, 20)); assert.deepEqual([...keys], ['KeyA']);
    fire(j, 'pointerdown', ev(2, 420, j)); assert.ok(keys.has('KeyW'));
    fire(row, 'pointermove', ev(1, 62)); assert.ok(keys.has('KeyA'), 'trong vùng trễ giữ hướng cũ');
    fire(row, 'pointermove', ev(1, 114)); assert.deepEqual([...keys].sort(), ['KeyD', 'KeyW'], 'clientX không đổi, clientY qua tâm → đổi hướng');
    fire(row, 'pointerdown', ev(3, 200)); assert.equal(t.slideOwners.size, 1, 'chạm ngoài cặp ← → theo trục logic: bỏ qua');
    fire(win, 'pointercancel', ev(1, 0)); fire(j, 'pointerup', ev(2, 420, j)); assert.equal(keys.size, 0);
  });
  it('URL thường (không controlsLab): không gắn handler V2, không thêm class', () => {
    const t = setup('');
    assert.equal(t.row.pointerdown, undefined);
    assert.equal(t.body.classList.contains('slide-pad'), false);
  });
  it('?controlsLab=1&pad=1 bắt đầu bằng V1, đổi sang V2 không cần tải lại', () => {
    const t = setup('controlsLab=1&pad=1');
    assert.equal(t.body.classList.contains('slide-pad'), false);
    t.fire(t.row, 'pointerdown', t.ev(1, 20)); assert.equal(t.keys.size, 0);
    t.selectSlide(true); t.fire(t.row, 'pointerdown', t.ev(2, 20)); assert.ok(t.keys.has('KeyA'));
  });
  it('đổi hướng gửi đúng một frame mỗi lần qua tâm, không gửi theo từng pointermove, không có trạng thái trung gian', () => {
    const t = setup('controlsLab=1'), { fire, ev, row, keys, ctx } = t;
    fire(row, 'pointerdown', ev(1, 20)); const p0 = ctx.posts;
    for (let x = 21; x <= 60; x++) fire(row, 'pointermove', ev(1, x));
    assert.equal(ctx.posts, p0, 'rê trong nửa trái: 0 frame');
    fire(row, 'pointermove', ev(1, 100)); assert.equal(ctx.posts, p0 + 1); assert.deepEqual([...keys], ['KeyD']);
    fire(row, 'pointermove', ev(1, 10)); assert.equal(ctx.posts, p0 + 2); assert.deepEqual([...keys], ['KeyA']);
  });
  it('vùng trễ quanh tâm: rung ±5 px quanh tâm không đổi hướng', () => {
    const t = setup('controlsLab=1'), { fire, ev, row, keys } = t;
    fire(row, 'pointerdown', ev(1, 20));
    for (const x of [58, 66, 60, 64, 62]) { fire(row, 'pointermove', ev(1, x)); assert.deepEqual([...keys], ['KeyA'], 'x=' + x); }
  });
  it('hai ngón cùng hàng: thả một ngón không làm mất phím của ngón còn lại', () => {
    const t = setup('controlsLab=1'), { fire, ev, row, win, keys, l, r } = t;
    fire(row, 'pointerdown', ev(1, 20)); fire(row, 'pointerdown', ev(2, 110));
    assert.deepEqual([...keys].sort(), ['KeyA', 'KeyD']);
    fire(row, 'pointermove', ev(1, 110));   // ngón 1 rê sang phải: cả hai cùng giữ →
    assert.deepEqual([...keys], ['KeyD']); assert.ok(r.classList.contains('held')); assert.ok(!l.classList.contains('held'));
    fire(win, 'pointerup', ev(2, 110));
    assert.deepEqual([...keys], ['KeyD'], 'ngón 1 vẫn giữ →'); assert.ok(r.classList.contains('held'));
    fire(win, 'pointerup', ev(1, 110)); assert.equal(keys.size, 0); assert.ok(!r.classList.contains('held'));
  });
  it('bàn phím và ngón cùng giữ một phím: thả một nguồn không thả phím', () => {
    const t = setup('controlsLab=1'), { fire, ev, row, win, keys } = t;
    t.down('KeyD', 'KeyD');
    fire(row, 'pointerdown', ev(1, 110)); fire(win, 'pointerup', ev(1, 110));
    assert.ok(keys.has('KeyD'), 'phím D vẫn giữ'); t.up('KeyD', 'KeyD'); assert.equal(keys.size, 0);
  });
  it('chạm ngoài cặp ← → (ví dụ vùng nút nhảy) không tạo ngón di chuyển; input đóng (tạm dừng) thì không nhận', () => {
    const t = setup('controlsLab=1'), { fire, ev, row, keys, ctx, j } = t;
    fire(row, 'pointerdown', ev(1, 200)); assert.equal(keys.size, 0);
    fire(row, 'pointerdown', ev(2, 410, j)); assert.equal(keys.size, 0);
    ctx.open = false; fire(row, 'pointerdown', ev(3, 20)); assert.equal(keys.size, 0); assert.equal(t.slideOwners.size, 0);
    fire(row, 'pointerdown', ev(4, 20)); ctx.open = true; fire(row, 'pointermove', ev(4, 110)); assert.equal(keys.size, 0);
  });
  it('mất input giữa chừng (pause khi đang giữ) → pointermove kế tiếp thả phím, không kẹt', () => {
    const t = setup('controlsLab=1'), { fire, ev, row, keys, ctx } = t;
    fire(row, 'pointerdown', ev(1, 20)); ctx.open = false; fire(row, 'pointermove', ev(1, 30));
    assert.equal(keys.size, 0); assert.equal(t.slideOwners.size, 0);
  });
});
