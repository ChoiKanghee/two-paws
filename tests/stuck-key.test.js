'use strict';
// Kẹt phím hướng khi chơi Online: dự đoán (replay) nạp lại `keys` từ snapshot cũ, nên phím vừa thả có thể "sống lại" và phím vừa bấm có thể biến mất.
// Frame gửi máy chủ phải theo phím / ngón đang giữ thật. Chạy chính down / up / sendInput trong public/app.js.
const { it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
const part = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, 'thiếu mốc ' + a); return src.slice(i, j); };
const CODE = part('const holders =', '// Kỹ năng là') + part('function sendInput', '// Chiều gửi');
function harness() {
  const L = 'ArrowLeft', R = 'ArrowRight', keys = new Set(), pressed = new Set(), sent = [], roleKeys = () => [L, R, 'ArrowUp', 'ArrowDown'], inputOpen = () => true;
  let mode = 'online', online = { role: 'tiger' }, networkReady = true, pendingJump = false, pendingSkill = false, previousInput = '', sequence = 0, netRev = 0, unacked = [], sentLog = [], predictor = null;
  const bear = {}, tiger = {}, diag = { input() {} }, postFrames = () => sent.push(unacked[unacked.length - 1].held.slice(0, 2).map(Number).join(''));
  return { L, R, sent, replay(...held) { keys.clear(); held.forEach((k) => keys.add(k)); }, ...eval(CODE + ';({ down, up, sendInput })') };
}

it('phím đã thả bị dự đoán nạp lại → chạm phím khác và nhịp tim vẫn không báo là đang giữ', () => {
  const h = harness();
  h.down(h.L, 'a'); h.up(h.L, 'a'); h.replay(h.L);
  h.down(h.R, 'b'); assert.equal(h.sent.at(-1), '01');
  h.replay(h.L, h.R); h.up(h.R, 'b'); assert.equal(h.sent.at(-1), '00');
  h.replay(h.L); h.sendInput(true); assert.equal(h.sent.at(-1), '00');
});
it('phím đang giữ bị dự đoán xoá → nhịp tim vẫn báo đang giữ, thả ra thì báo ngay', () => {
  const h = harness();
  h.down(h.R, 'a'); h.replay(); h.sendInput(true); assert.equal(h.sent.at(-1), '01');
  h.replay(); h.up(h.R, 'a'); assert.equal(h.sent.at(-1), '00');
});
