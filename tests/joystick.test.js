'use strict';
// Joystick nổi (Mobile Experience Upgrade · Phase 3): chạy chính phần input trong public/app.js với DOM giả; `rot` = giao diện xoay CSS 90°.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
const part = (a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, 'thiếu mốc ' + a); const j = src.indexOf(b, i); assert.ok(j > i, 'thiếu mốc ' + b); return src.slice(i, j); };
const O = require('../public/orientation.js'), PW = 390, W = 320;   // vùng chạm rộng 320 px logic, bắt đầu ở x = 0
const ROLES = eval(part('const ROLES =', 'const GAME_KEYS') + ';ROLES');
const CODE = part('const isSkillKey', '\n') + part('const holders =', "addEventListener('keydown'").split('// Qua màn:')[0] + part('// ---- Joystick nổi', '// Trạng thái nút kỹ năng') + part('// Lưới an toàn', "addEventListener('blur'");

function setup({ rot = false, stored = null, mode: m0 = 'solo', mobile = true, noStorage = false } = {}) {
  const node = (key, role) => {
    const s = new Set();
    return { style: {}, dataset: { key, role }, offsetWidth: 120, setPointerCapture() {}, addEventListener(e, f) { (this[e] ||= []).push(f); },
      classList: { add: (v) => s.add(v), remove: (v) => s.delete(v), contains: (v) => s.has(v) },
      getBoundingClientRect: () => (rot ? { left: 0, right: 60, top: 0, bottom: W, width: 60, height: W } : { left: 0, right: W, top: 330, bottom: 390, width: W, height: 60 }) };
  };
  const els = {}, $ = (id) => (els[id] ||= node()), win = node(), store = new Map(stored === null ? [] : [['twopaws.controls.v1', stored]]);
  const localStorage = noStorage ? { getItem() { throw Error('chặn'); }, setItem() { throw Error('chặn'); } } : { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const keys = new Set(), pressed = new Set(), kbHeld = new Map(), bear = {}, tiger = {}, slideLab = false, MOBILE = mobile, view = 'game', online = null, layouts = [];
  const jump = node('KeyW'), left = node('KeyA'), right = node('KeyD'), skill = node('KeyS', 'bear'), padButtons = [left, jump, right], skillButtons = [skill];
  let pendingJump = false, pendingSkill = false, mode = m0, soloRole = 'bear', open = true, last = ''; const frames = [];
  const activeRole = () => (mode === 'solo' ? soloRole : null), roleKeys = () => ROLES.bear.keys, inputOpen = () => open;
  const mapKey = (k) => { const r = activeRole(); if (!r) return k; const i = ROLES.bear.keys.indexOf(k); return ROLES[r].keys[i]; };
  const slideOwners = new Map(), slideEnd = () => {}, setTouchMode = () => {}, applyLayout = () => layouts.push(1), fit = () => {}, requestAnimationFrame = () => {};
  const addEventListener = (...a) => win.addEventListener(...a);
  const sendInput = () => { const sig = [...keys].sort().join(); if (sig !== last) { last = sig; frames.push(sig); } };
  const ktPoint = (e) => O.mapPoint(e.clientX, e.clientY, rot, PW), ktRect = (el) => O.mapRect(el.getBoundingClientRect(), rot, PW);
  const code = CODE.replace('const slideOwners = new Map();', '');
  const api = eval(code + ';({ releaseAll, setCtl, joyOn, stick, stickDir, holders, down, up, ctl: () => ctlMode })');
  const ev = (id, x, y = 360) => ({ pointerId: id, pointerType: 'touch', button: 0, preventDefault() {}, ...(rot ? { clientX: PW - y, clientY: x } : { clientX: x, clientY: y }) });
  const fire = (t, name, e) => (t[name] || []).forEach((f) => f(e));
  const pad = $('stick');
  return { ...api, $, keys, pressed, frames, store, layouts, win, jump, skill, left,
    dn: (id, x, y) => fire(pad, 'pointerdown', ev(id, x, y)), mv: (id, x, y) => fire(pad, 'pointermove', ev(id, x, y)),
    up: (id, x = 0) => { fire(win, 'pointerup', ev(id, x)); fire(pad, 'lostpointercapture', ev(id, x)); }, cancel: (id) => fire(win, 'pointercancel', ev(id, 0)),
    btn: (b, name, id) => fire(b, name, ev(id, 700)), winFire: (n, e) => fire(win, n, e),
    swap: () => { api.releaseAll(); soloRole = soloRole === 'bear' ? 'tiger' : 'bear'; }, setOpen: (v) => { open = v; }, held: () => [...keys].sort().join() };
}

for (const rot of [false, true]) describe('Joystick · ' + (rot ? 'CSS xoay 90°' : 'ngang thật'), () => {
  it('kéo phải / trái / về giữa: chỉ ba trạng thái; vùng chết 10 px, nhả ở 6 px; đổi hướng không nhấc tay', () => {
    const t = setup({ rot }); t.dn(1, 100); assert.equal(t.held(), '', 'mới chạm: chưa chạy');
    t.mv(1, 109); assert.equal(t.held(), ''); t.mv(1, 110); assert.equal(t.held(), 'KeyD');
    t.mv(1, 107); assert.equal(t.held(), 'KeyD', 'trễ: 7 px vẫn giữ'); t.mv(1, 105); assert.equal(t.held(), '');
    t.mv(1, 108); assert.equal(t.held(), '', 'phải kéo lại đủ 10 px'); t.mv(1, 130); t.mv(1, 70); assert.equal(t.held(), 'KeyA');
    assert.deepEqual(t.frames.slice(-2), ['KeyD', 'KeyA'], 'đổi hướng: một frame, không có frame đứng yên');
    t.up(1); assert.equal(t.held(), ''); assert.equal(t.stick.id, null);
  });
  it('kéo lên / xuống không nhảy, không dùng kỹ năng; kéo chéo vẫn tính phần ngang', () => {
    const t = setup({ rot }); t.dn(1, 100, 360); t.mv(1, 100, 200); t.mv(1, 102, 389); assert.equal(t.held(), ''); assert.equal(t.pressed.size, 0);
    t.mv(1, 125, 300); assert.equal(t.held(), 'KeyD'); assert.deepEqual([...t.pressed], ['KeyD']);
  });
  it('kéo rất xa: không gửi thêm frame, vẫn chạy khi ngón ra ngoài vùng; tâm trôi theo nên đảo chiều ngắn', () => {
    const t = setup({ rot }); t.dn(1, 100); t.mv(1, 120); const n = t.frames.length;
    for (let x = 121; x < 700; x += 7) t.mv(1, x); assert.equal(t.frames.length, n); assert.equal(t.held(), 'KeyD');
    t.mv(1, 600); assert.equal(t.held(), 'KeyA', 'lùi dưới 100 px là đổi hướng');
  });
  it('cần luôn nằm trong vùng chạm, núm đi tối đa 34 px', () => {
    const t = setup({ rot }); t.dn(1, 2); assert.equal(t.$('stickRail').style.left, '60px'); t.mv(1, 300); assert.equal(t.$('stickNub').style.transform, 'translateX(34px)');
    assert.equal(t.$('stickRail').style.left, '240px'); t.up(1); assert.equal(t.$('stickRail').style.left, ''); t.dn(1, 319); assert.equal(t.$('stickRail').style.left, '260px');
  });
});

describe('Joystick · nhiều ngón và không kẹt phím', () => {
  it('giữ hướng + nhảy nhiều lần + kỹ năng; thả từng ngón theo mọi thứ tự', () => {
    const t = setup(); t.dn(1, 100); t.mv(1, 140);
    for (let i = 0; i < 3; i++) { t.btn(t.jump, 'pointerdown', 2); assert.equal(t.held(), 'KeyD,KeyW'); t.btn(t.jump, 'pointerup', 2); assert.equal(t.held(), 'KeyD'); }
    t.btn(t.jump, 'pointerdown', 2); t.pressed.clear(); t.btn(t.skill, 'pointerdown', 3); assert.ok(t.pressed.has('KeyS')); assert.equal(t.held(), 'KeyD,KeyW');
    t.mv(1, 60); assert.equal(t.held(), 'KeyA,KeyW', 'đổi hướng khi đang giữ nhảy');
    t.up(1); assert.equal(t.held(), 'KeyW', 'thả joystick trước: nhảy còn'); t.btn(t.jump, 'pointerup', 2); assert.equal(t.held(), '');
  });
  it('ngón khác chạm vùng joystick không chiếm quyền; thả ngón lạ không ảnh hưởng', () => {
    const t = setup(); t.dn(1, 100); t.mv(1, 140); t.dn(2, 200); t.mv(2, 100); t.up(2); assert.equal(t.held(), 'KeyD'); assert.equal(t.stick.id, 1);
    t.up(1); t.dn(2, 200); t.mv(2, 100); assert.equal(t.held(), 'KeyA');
  });
  it('pointercancel, touchend cuối cùng, mất capture → thả', () => {
    let t = setup(); t.dn(1, 100); t.mv(1, 140); t.cancel(1); assert.equal(t.held(), '');
    t = setup(); t.dn(1, 100); t.mv(1, 140); t.winFire('touchend', { touches: [{}] }); assert.equal(t.held(), 'KeyD', 'còn ngón khác'); t.winFire('touchend', { touches: [] }); assert.equal(t.held(), ''); assert.equal(t.stick.id, null);
  });
  it('releaseAll (blur, xoay máy, toàn màn hình, tạm dừng, nối lại): ngón cũ không tự chạy lại, chạm mới thì chạy', () => {
    const t = setup(); t.dn(1, 100); t.mv(1, 140); t.releaseAll(); assert.equal(t.held(), ''); t.mv(1, 200); assert.equal(t.held(), ''); t.up(1);
    t.dn(1, 100); t.mv(1, 140); assert.equal(t.held(), 'KeyD');
  });
  it('khóa input giữa chừng (tạm dừng / mất mạng) → thả ở lần rê kế tiếp; đang khóa thì chạm không ăn', () => {
    const t = setup(); t.dn(1, 100); t.mv(1, 140); t.setOpen(false); t.mv(1, 145); assert.equal(t.held(), ''); t.dn(2, 100); assert.equal(t.stick.id, null);
  });
  it('đổi nhân vật khi đang giữ: không kẹt phím nhân vật cũ, joystick lái nhân vật mới', () => {
    const t = setup(); t.dn(1, 100); t.mv(1, 140); t.swap(); assert.equal(t.held(), ''); t.up(1); t.dn(1, 100); t.mv(1, 140); assert.equal(t.held(), 'ArrowRight');
  });
  it('bàn phím rời và joystick cùng giữ một phím: thả một nguồn không thả phím', () => {
    const t = setup(); t.down('KeyD', 'KeyD'); t.dn(1, 100); t.mv(1, 140); t.up(1); assert.equal(t.held(), 'KeyD');
  });
});

describe('Cài đặt Điều khiển', () => {
  it('mặc định joystick; giá trị hỏng → joystick; đọc lại classic đã lưu; localStorage bị chặn vẫn chạy', () => {
    assert.equal(setup().ctl(), 'joystick'); assert.equal(setup({ stored: '{x' }).ctl(), 'joystick'); assert.equal(setup({ stored: 'classic' }).ctl(), 'classic');
    const t = setup({ noStorage: true }); assert.equal(t.ctl(), 'joystick'); t.setCtl('classic'); assert.equal(t.ctl(), 'classic');
  });
  it('máy tính và Chơi cùng thiết bị: luôn Classic', () => {
    assert.equal(setup({ mobile: false }).joyOn(), false); const t = setup({ mode: 'local' }); assert.equal(t.joyOn(), false); t.dn(1, 100); t.mv(1, 140); assert.equal(t.held(), '');
  });
  it('đổi 40 lần khi đang giữ: thả sạch mỗi lần, lưu lại, hai kiểu không cùng phát', () => {
    const t = setup(); const n = t.$('stick').pointerdown.length;
    for (let i = 0; i < 20; i++) {
      t.dn(1, 100); t.mv(1, 140); assert.equal(t.held(), 'KeyD'); t.setCtl('classic'); assert.equal(t.held(), ''); t.mv(1, 60); assert.equal(t.held(), ''); t.up(1);
      t.dn(1, 100); t.mv(1, 140); assert.equal(t.held(), '', 'Classic: vùng joystick không phát');
      t.btn(t.left, 'pointerdown', 4); assert.equal(t.held(), 'KeyA'); t.setCtl('joystick'); assert.equal(t.held(), ''); t.btn(t.left, 'pointerup', 4);
    }
    assert.equal(t.holders.size, 0); assert.equal(t.$('stick').pointerdown.length, n, 'không gắn thêm listener'); assert.equal(t.store.get('twopaws.controls.v1'), 'joystick'); assert.equal(t.layouts.length, 40);
  });
});
