'use strict';
// Campsite v2 · theme registry + renderer dùng chung (public/campsite.js), chạy trong vm cùng levels.js + engine.js + game.js như trình duyệt.
// Kiểm tra: đủ 8 World × 2 biến thể, mỗi đạo cụ có helper (không có renderer riêng cho từng cảnh), lều/dây đèn chỉ ở World theo bảng thiết kế,
// cả 16 cảnh vẽ không lỗi (bật/tắt đèn, đứng yên/chuyển động, có/không giỏ), vẽ KHÔNG đổi state engine, và giới hạn số hạt.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const createClientEngine = require('./helpers/client-engine');

function load() {
  const e = createClientEngine({ startIndex: 0 });
  e.run('globalThis.Path2D = class { constructor(d) { this.d = d; } }; globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return document.querySelector().getContext(); } };');
  e.run(fs.readFileSync(path.join(__dirname, '..', 'public', 'campsite.js'), 'utf8').replace("'use strict';", ''));
  return e;
}

describe('Campsite v2: theme registry', () => {
  const e = load();
  const themes = JSON.parse(e.run('JSON.stringify(CAMP_THEMES)'));
  const propNames = e.run('Object.keys(CAMP_PROPS)');
  it('8 World, mỗi World có biến thể rest (màn 1–4) và final (màn 5), thông điệp đúng bảng', () => {
    assert.deepEqual(Object.keys(themes), ['1', '2', '3', '4', '5', '6', '7', '8']);
    for (const T of Object.values(themes)) { assert.ok(T.rest && T.final && T.msg && T.pal && T.pose); }
    assert.equal(themes[1].msg, 'Cùng nghỉ một chút nào!'); assert.equal(themes[8].msg, 'Cảm ơn vì đã luôn ở bên nhau.');
  });
  it('mọi đạo cụ trong cấu hình đều dùng helper chung (không có renderer riêng cho từng cảnh)', () => {
    for (const T of Object.values(themes)) for (const V of [T.rest, T.final]) for (const [name] of V.props) assert.ok(propNames.includes(name), 'thiếu helper ' + name);
  });
  it('lều chỉ ở cuối World 1 và 3; dây đèn chỉ ở cuối World 1, 3 (lều tuyết đèn vàng) và 8; W2/W4/W6/W7/W8 không có lều', () => {
    const has = (n, v, p) => themes[n][v].props.some(([x]) => x === p);
    for (let n = 1; n <= 8; n++) for (const v of ['rest', 'final']) {
      assert.equal(has(n, v, 'tent'), v === 'final' && (n === 1 || n === 3), `W${n} ${v} tent`);
      assert.equal(has(n, v, 'lights'), v === 'final' && (n === 1 || n === 3 || n === 8), `W${n} ${v} lights`);
    }
  });
  it('World ngoài 1–8 (Tutorial, Lab) dùng cảnh W1', () => { assert.equal(e.run('campTheme(undefined).msg'), themes[1].msg); assert.equal(e.run('campTheme(99).msg'), themes[1].msg); });
  it('đèn sáng dịu: độ sáng mỗi bóng nằm trong [0,1], chu kỳ 2,8–4 s, các bóng lệch pha', () => {
    const r = JSON.parse(e.run('JSON.stringify(Array.from({length:13},(_,i)=>Array.from({length:400},(_,k)=>campLum(i,k/100))))'));
    for (const row of r) { assert.ok(row.every((v) => v >= 0 && v <= 1)); for (let k = 1; k < row.length; k++) assert.ok(Math.abs(row[k] - row[k - 1]) < .06, 'đổi độ sáng quá gắt'); }
    assert.ok(new Set(r.map((row) => row[0].toFixed(3))).size > 8, 'các bóng không lệch pha');
  });
});

describe('Campsite v2: vẽ 16 cảnh', () => {
  const e = load();
  it('16 cảnh × (đèn bật/tắt, chuyển động/đứng yên, giỏ 0/5) vẽ không lỗi và không đổi state engine', () => {
    const before = JSON.stringify(e.snapshot());
    const res = e.run(`(() => { let n = 0; const ctx = document.querySelector().getContext('2d');
      for (let w = 1; w <= 8; w++) for (const final of [false, true]) for (const lights of [true, false]) for (const t of [0, 1.7, 123.4]) for (const loot of [0, 5]) { drawCampScene(ctx, { n: w, final, t, lights, loot }); n++; }
      return n; })()`);
    assert.equal(res, 8 * 2 * 2 * 3 * 2);
    assert.equal(JSON.stringify(e.snapshot()), before, 'vẽ khu nghỉ không được đổi state');
    assert.equal(e.run('riding'), false);
  });
  it('giới hạn hạt: mỗi loại tối đa CAMP_PARTICLE_MAX', () => {
    const themes = JSON.parse(e.run('JSON.stringify(CAMP_THEMES)')), max = e.run('CAMP_PARTICLE_MAX');
    assert.ok(max <= 16);
    for (const T of Object.values(themes)) for (const V of [T.rest, T.final]) assert.ok(V.fx.reduce((a, [, n]) => a + Math.min(n, max), 0) <= 16);
  });
});
