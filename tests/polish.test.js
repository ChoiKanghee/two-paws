'use strict';
// Phase 6 (Visual & Audio Polish): gợi ý ngắn, âm thanh tự tổng hợp, cài đặt âm lượng, màn W3 có nền riêng.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const LEVELS = require('../public/levels.js');
const PUB = path.join(__dirname, '..', 'public');
const ADV = LEVELS.filter((l) => ['tutorial', 'adventure', 'w2', 'w3', 'w4'].includes(l.group));

describe('Phase 6 · gợi ý', () => {
  it('mọi gợi ý Tutorial + World 1–4 ≤ 110 ký tự (tối đa 2 dòng trong bong bóng, không che màn chơi)', () => {
    for (const L of ADV) for (const h of [L.hint, ...(L.hints || [])]) if (h) assert.ok(h.length <= 110, `${L.id}: ${h.length} ký tự: ${h}`);
  });
  it('gợi ý hai nấc: mọi khu có câu nhẹ ≤ 70 ký tự, khác cách làm; chỉ khu nghỉ / mini game được bỏ trống', () => {
    for (const L of ADV) {
      const hs = L.hints || [L.hint];
      assert.equal(L.nudges?.length, hs.length, L.id);
      hs.forEach((h, k) => {
        const n = L.nudges[k];
        if (n === null) assert.match(h, /Cả hai cùng tới|không bắt buộc/, `${L.id} khu ${k + 1} thiếu câu nhẹ`);
        else { assert.ok(n && n.length <= 70, `${L.id} khu ${k + 1}: ${n}`); assert.ok(!hs.includes(n)); }
      });
    }
  });
  it('nút 💡: câu nhẹ → cách làm → đóng; đóng sớm không lộ cách làm; khu mới bắt đầu lại từ câu nhẹ', () => {
    const app = fs.readFileSync(path.join(PUB, 'app.js'), 'utf8'), a = app.indexOf("let lastMsg = ''"), b = app.indexOf('setStatus = (msg)', a);
    assert.ok(a >= 0 && b > a);
    const mk = (L) => new Function('L', `const els = {}, cls = () => ({ add() {}, remove() {}, toggle() {} });
      const $ = (id) => els[id] || (els[id] = { classList: cls(), style: {}, setAttribute() {}, hidden: true, textContent: '' });
      const view = 'game', touchMode = false, activeRole = () => null, addEventListener = () => {}, getComputedStyle = () => ({ position: 'static' });
      ${app.slice(a, b)}
      return { press: pressHint, close: () => setHintOpen(false), zone: setHint, step: hintStep, see: () => (hintOpen ? $('hintText').textContent : null) };`)(L);
    const h = mk({ hint: 'A', hints: ['A', 'B', 'C'], nudges: ['a', 'b', null] });
    h.zone('A'); assert.equal(h.see(), null);
    h.press(); assert.match(h.see(), /^a /); h.close(); h.press(); assert.match(h.see(), /^a /);
    assert.equal(h.step('A'), 'a', 'menu tạm dừng chưa được lộ cách làm');
    h.press(); assert.equal(h.see(), 'A'); assert.equal(h.step('A'), null); h.press(); assert.equal(h.see(), null);
    h.press(); assert.equal(h.see(), 'A', 'đã xem cách làm thì mở lại là cách làm');
    h.zone('B'); assert.match(h.see(), /^b /, 'đang mở mà sang khu mới');
    h.zone('C'); assert.equal(h.see(), 'C'); h.press(); assert.equal(h.see(), null);
  });
  it('gợi ý không ghi sẵn chuỗi đáp án của puzzle random hóa (không có dãy ≥ 3 ký hiệu mật mã liền nhau)', () => {
    const SYM = '●■▲☾◆☀✿';
    for (const L of ADV) for (const h of L.hints || [L.hint]) if (h) assert.ok(!new RegExp('[' + SYM + '](\\s*[,·\\-]?\\s*[' + SYM + ']){2,}').test(h), `${L.id}: ${h}`);
  });
});

describe('Phase 6 · âm thanh (audio.js)', () => {
  const load = (store = {}, audio = false) => {
    const calls = [];
    const ctx = { localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; calls.push(k); } }, setInterval: () => 1, Math, JSON, Number, Object, console };
    ctx.window = audio ? { AudioContext: function () { throw new Error('không dùng trong test'); } } : {};
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(PUB, 'audio.js'), 'utf8') + '\nthis.Sound = Sound;', ctx);
    const S = ctx.Sound, get = S.get; S.get = () => ({ ...get() });   // đối tượng của vm khác prototype: chép sang đối tượng của test
    return { S, store, calls };
  };
  it('không có tệp âm thanh ngoài: thư mục public chỉ có mã, không .mp3/.ogg/.wav; audio.js không tải URL', () => {
    assert.deepEqual(fs.readdirSync(PUB).filter((f) => /\.(mp3|ogg|wav|m4a|aac|flac)$/i.test(f)), []);
    const src = fs.readFileSync(path.join(PUB, 'audio.js'), 'utf8');
    assert.ok(!/fetch\(|new Audio\(|decodeAudioData|https?:\/\//.test(src));
  });
  it('mặc định nhạc 55, hiệu ứng 80; đọc giá trị đã lưu; kẹp 0–100; lưu khi đổi', () => {
    let { S, store } = load();
    assert.deepEqual(S.get(), { music: 55, sfx: 80 });
    S.set('music', 140); S.set('sfx', -5);
    assert.deepEqual(S.get(), { music: 100, sfx: 0 });
    assert.deepEqual(JSON.parse(store['twopaws.audio.v1']), { music: 100, sfx: 0 });
    ({ S } = load({ 'twopaws.audio.v1': JSON.stringify({ music: 30, sfx: 'x' }) }));
    assert.deepEqual(S.get(), { music: 30, sfx: 80 });
    ({ S } = load({ 'twopaws.audio.v1': '{hỏng' }));
    assert.deepEqual(S.get(), { music: 55, sfx: 80 });
  });
  it('trình duyệt không có Web Audio: mọi hàm chạy êm, không ném lỗi (game vẫn chơi được, chỉ không có tiếng)', () => {
    const { S } = load();
    S.unlock(); S.sfx('jumpB'); S.sfx('mud'); S.sfx('splash'); S.music(4); S.camp('swamp'); S.duck(.3); S.tempo(1.2); S.watch(); S.reset(); S.music(null);
    assert.deepEqual(S.themes, [1, 2, 3, 4]);   // World 4 có nhạc nền riêng (Đầm lầy)
  });
  it('server phục vụ audio.js (danh sách tệp tĩnh) và trang nạp audio.js trước app.js', () => {
    assert.match(fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8'), /'\/audio\.js':'audio\.js'/);
    const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
    assert.ok(html.indexOf('src="audio.js"') > 0 && html.indexOf('src="audio.js"') < html.indexOf('src="app.js"'));
    for (const id of ['settings', 'stMusic', 'stSfx', 'stZoom', 'mSettings', 'pSettings']) assert.ok(html.includes(`id="${id}"`), id);
  });
});

describe('Phase 6 · World 3 đa dạng môi trường', () => {
  it('W3-03 hồ băng, W3-04 bão tuyết, W3-05 hoàng hôn; W3-01 thung lũng gốc; W3-02 hang băng', () => {
    const bg = Object.fromEntries(LEVELS.filter((l) => l.group === 'w3').map((l) => [l.id, l.bg || (l.cave ? 'cave:' + l.cave : 'gốc')]));
    assert.deepEqual(bg, { 'W3-01': 'gốc', 'W3-02': 'cave:ice', 'W3-03': 'lake', 'W3-04': 'storm', 'W3-05': 'summit' });
  });
  it('World 4: đầm sen, rừng ngập nước, sông và bè gỗ, đầm lầy trong mưa, con đập cổ (mỗi màn một cảnh)', () => {
    const bg = Object.fromEntries(LEVELS.filter((l) => l.group === 'w4').map((l) => [l.id, l.bg]));
    assert.deepEqual(bg, { 'W4-01': 'lotus', 'W4-02': 'forest', 'W4-03': 'river', 'W4-04': 'rain', 'W4-05': 'dam' });
  });
});
