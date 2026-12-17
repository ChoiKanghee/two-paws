'use strict';
// Gameplay v2 · M1: dữ liệu 8 World (levels.worlds) và quan hệ World ↔ nhóm màn. Giao diện chọn World/tiến trình nằm trong app.js (kiểm tra trong trình duyệt).
const test = require('node:test');
const assert = require('node:assert/strict');
const LEVELS = require('../public/levels.js');
const W = LEVELS.worlds;

test('có đúng 8 World, đánh số 1–8, nhóm không trùng', () => {
  assert.equal(W.length, 8);
  assert.deepEqual(W.map((w) => w.n), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(new Set(W.map((w) => w.group)).size, 8);
  for (const w of W) for (const k of ['name', 'item', 'puzzle', 'mini']) assert.ok(typeof w[k] === 'string' && w[k], `World ${w.n} thiếu ${k}`);
});

test('World 1 giữ nhóm "adventure" và đúng 5 màn W1-01…W1-05 (tiến trình cũ không đổi)', () => {
  assert.equal(W[0].group, 'adventure');
  const w1 = LEVELS.filter((l) => l.group === 'adventure');
  assert.deepEqual(w1.map((l) => l.id), ['W1-01', 'W1-02', 'W1-03', 'W1-04', 'W1-05']);
  assert.ok(w1.every((l) => l.world === 1));
});

test('Tutorial và Lab không thuộc World nào; mọi màn có `world` nằm đúng nhóm của World đó', () => {
  for (const l of LEVELS) {
    if (l.group === 'tutorial' || /lab$/.test(l.group)) { assert.equal(l.world, undefined, l.id); continue; }
    const w = W.find((x) => x.n === l.world);
    assert.ok(w, `${l.id} không thuộc World nào`);
    assert.equal(l.group, w.group, l.id);
  }
});

test('mỗi World có bảng màu riêng đủ khóa; World 1 đúng màu cảnh cũ', () => {
  const keys = ['sky', 'far', 'near', 'ground', 'grass', 'blade', 'sun', 'pit'];
  for (const w of W) for (const k of keys) assert.match(w.theme[k], /^#[0-9a-f]{6}$/i, `World ${w.n} theme.${k}`);
  assert.equal(new Set(W.map((w) => w.theme.sky)).size, 8, 'bầu trời các World phải khác nhau');
  assert.deepEqual(
    keys.map((k) => W[0].theme[k]),
    ['#e7efdf', '#d0dfc7', '#bcd1b1', '#a78b6f', '#779a69', '#88a976', '#f7df9f', '#5c6d65'],
  );
});

test('World chưa có màn là "Sắp ra mắt" (không có màn nào trong levels); màn của một World nằm liền nhau', () => {
  for (const w of W) {
    const idx = LEVELS.map((l, i) => (l.group === w.group ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) continue;
    assert.equal(idx[idx.length - 1] - idx[0] + 1, idx.length, `World ${w.n} bị xen kẽ`);
  }
  for (const n of [5, 6, 7, 8]) assert.equal(LEVELS.filter((l) => l.world === n).length, 0, `World ${n} chưa được có màn trong đợt này`);   // World 3, World 4 đã mở (W3-01 … W4-05); World 5–8 chưa làm
  assert.deepEqual(LEVELS.filter((l) => l.world === 4).map((l) => l.id), ['W4-01', 'W4-02', 'W4-03', 'W4-04', 'W4-05']);
});
