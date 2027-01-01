'use strict';
// Kiểm định P0.1 (docs/audit/p0): test tái hiện các lỗi ĐÃ XÁC NHẬN. P0-001 đến P0-005 đã sửa (test hồi quy).
// `todo`: test đang hỏng đúng như báo cáo, không làm đỏ cả bộ. Sửa xong lỗi nào thì bỏ `todo` ở test đó để nó thành test hồi quy thật.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const createGame = require('../game-core');
const { Driver } = require('./helpers/driver');
const { levels } = require('./helpers/solutions');
const LEVELS = require('../public/levels.js');

// Chơi W1-02 bằng lời giải thật tới lúc vừa qua điểm dừng thứ 2, rồi cho Hổ nhảy lên đầu Gấu. Không dịch chuyển, không sửa trạng thái.
function carried() {
  const i = LEVELS.findIndex((l) => l.id === 'W1-02'), g = createGame(), d = new Driver([g]), STOP = Symbol('dừng');
  const passed = (s) => [...s.cpHit, ...(s.ps || [])].filter(Boolean).length;
  const tick = d.tick.bind(d); let n = 0;
  d.tick = (...a) => { tick(...a); if (++n % 12 === 0 && passed(d.s) >= 2) throw STOP; };
  d.go(i);
  try { levels('coop')[i].run(d); } catch (e) { if (e !== STOP) throw e; }
  d.tick = tick;
  d.hold('', '', .5);
  for (let wait = 0; wait < 10 && !d.s.riding; wait++) {
    let jump = true;
    for (let k = 0; k < 150 && !d.s.riding; k++) {
      const s = d.s, dx = s.bear.x + 31 - s.tiger.x - 20;   // tâm Gấu − tâm Hổ
      d.tick('', dx < -6 ? 'L' : dx > 6 ? 'R' : '', false, jump && Math.abs(dx) < 70); if (Math.abs(dx) < 70) jump = false;
    }
  }
  assert.ok(d.s.riding, 'dựng tình huống: Hổ chưa lên được đầu Gấu');
  return d;
}

describe('P0-001 · Hổ đang được cõng không được lún vào vật rắn', () => {
  it('dựng tình huống bằng input thật (test này phải luôn đạt, để các test bên dưới không hỏng vì lý do khác)', () => { assert.equal(carried().s.deathCount, 0); });
  it('Gấu cõng Hổ đi vào lối thấp ở W1-02 rồi Hổ nhảy + bấm ngược: không dời quá 20 px trong một tick', () => {
    let worst = 0;
    for (let at = 30; at <= 600; at += 30) {
      const d = carried();
      d.hold('R', '', at / 120);
      if (!d.s.riding) break;
      for (let k = 0; k < 40; k++) { const x = d.s.tiger.x; d.tick('', 'L', false, k === 0); if (!d.s.tiger.dead) worst = Math.max(worst, Math.abs(d.s.tiger.x - x)); }
      if (worst > 20) break;
    }
    assert.ok(worst <= 20, `Hổ dời ${worst.toFixed(0)} px trong 1/120 giây (đi bộ thật là 2 px)`);
  });
  // Vách thấp của khu 3 (đáy cao hơn đầu Gấu nhưng thấp hơn đầu Hổ). Đọc từ dữ liệu màn để test không phụ thuộc số cứng.
  const wallAhead = (s) => LEVELS.find((l) => l.id === 'W1-02').walls.filter((w) => !w.on && w.x > s.tiger.x && w.y + w.h > s.tiger.y && w.y + w.h <= s.bear.y).sort((a, b) => a.x - b.x)[0];
  it('Gấu dừng đúng lúc Hổ chạm vách; Hổ xuống thì Gấu chui qua được', () => {
    const d = carried(), w = wallAhead(d.s);
    d.hold('R', '', 5);
    assert.ok(d.s.riding); assert.ok(Math.abs(d.s.tiger.x + 40 - w.x) < .01, `Hổ dừng ở ${d.s.tiger.x + 40}, vách ở ${w.x}`);
    d.tick('', 'L', false, true); d.hold('', 'L', .4);
    assert.ok(!d.s.riding, 'Hổ phải xuống được'); d.hold('R', '', .4);
    assert.ok(d.s.bear.x + 62 > w.x + 20, 'Gấu một mình phải chui qua được');
  });
  it('Gấu vừa nhảy vừa đẩy vào vách: Hổ không lúc nào chồng lên vách', () => {
    const d = carried(), w = wallAhead(d.s);
    for (let k = 0; k < 600; k++) { d.tick('R', '', k % 90 === 0, false); const t = d.s.tiger; assert.ok(!(t.x + 40 > w.x + .1 && t.x < w.x + w.w && t.y < w.y + w.h - .1), `tick ${k}: Hổ ở ${t.x}, ${t.y}`); }
    assert.ok(d.s.riding);
  });
});

// Chạy đúng đoạn mã tiến trình của app.js, mỗi "tab" một bản, chung một localStorage.
function tab(store) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
  const a = src.indexOf('function groupInfo('), z = src.indexOf('// Mã bí mật', a);
  assert.ok(a > 0 && z > a, 'app.js đổi cấu trúc: cập nhật mốc cắt');
  const localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const e0 = src.indexOf("addEventListener('storage'"), e1 = src.indexOf('\n});', e0) + 4, c0 = src.indexOf('function clearProgress('), c1 = src.indexOf('\n}', c0) + 2;
  assert.ok(e0 > 0 && e1 > e0 && c0 > 0 && c1 > c0, 'app.js đổi cấu trúc: cập nhật mốc cắt');
  const GROUPS = [...new Set(LEVELS.map((l) => l.group))].filter((g) => !/lab$/.test(g));
  return new Function('levels', 'GROUPS', 'PROGRESS_KEY', 'localStorage', 'WORLDS', 'worldOfGroup', 'hasLevels',
    'let onStorage, painted = 0; const paintMenuProgress = () => {}, pickMode = "solo", $ = () => ({ hidden: false }), openPicker = () => { painted++; }, addEventListener = (n, f) => { onStorage = f; };\n'
    + src.slice(a, z) + src.slice(c0, c1) + '\n' + src.slice(e0, e1) + '\nreturn { saveWin, clearProgress, onStorage, get progress() { return progress; }, get painted() { return painted; } };')(LEVELS, GROUPS, 'twoPawsProgress', localStorage, [], () => null, () => true);
}
const at = (id) => LEVELS.findIndex((l) => l.id === id);

describe('P0-002 · tiến trình khi mở hai tab', () => {
  it('một tab: thắng cả World 1 rồi tải lại vẫn còn', () => {
    const store = new Map(), t = tab(store);
    for (const id of ['W1-01', 'W1-02', 'W1-03', 'W1-04', 'W1-05']) t.saveWin(at(id));
    assert.equal(tab(store).progress.cleared.adventure, true);
  });
  it('tab cũ thắng T01 không được xóa World 1 mà tab mới vừa hoàn thành', () => {
    const store = new Map(), old = tab(store), cur = tab(store);
    for (const id of ['W1-01', 'W1-02', 'W1-03', 'W1-04', 'W1-05']) cur.saveWin(at(id));
    old.saveWin(at('T01'));
    assert.equal(tab(store).progress.cleared.adventure, true, 'World 1 mất dấu đã qua, World 2 bị khóa lại');
    assert.equal(tab(store).progress.tutorial, 1, 'lần thắng của tab cũ cũng được ghi');
  });
  it('tab khác lưu hoặc xóa: tab này cập nhật và vẽ lại bảng chọn màn; đã xóa thì không sống lại', () => {
    const store = new Map(), a = tab(store), b = tab(store);
    for (const id of ['W1-01', 'W1-02', 'W1-03', 'W1-04', 'W1-05']) b.saveWin(at(id));
    a.onStorage({ key: 'khác' }); assert.equal(a.painted, 0); assert.ok(!a.progress.cleared.adventure);
    a.onStorage({ key: 'twoPawsProgress' }); assert.equal(a.painted, 1); assert.equal(a.progress.cleared.adventure, true);
    b.clearProgress(); a.onStorage({ key: 'twoPawsProgress' }); a.saveWin(at('T01'));
    const p = tab(store).progress; assert.equal(p.adventure, 0); assert.ok(!p.cleared.adventure); assert.equal(p.tutorial, 1);
  });
  it('khách vào giữa chừng thắng W1-05 khi mới mở tới W1-02: World 2 còn mở sau màn kế và sau khi tải lại', () => {
    const store = new Map(), t = tab(store);
    for (const id of ['W1-01', 'W1-05', 'W2-01']) t.saveWin(at(id));
    for (const p of [t.progress, tab(store).progress]) { assert.equal(p.cleared.adventure, true); assert.equal(p.adventure, 4); assert.equal(p.w2, 1); }
  });
  it('trình duyệt chặn lưu: tiến trình trong phiên vẫn giữ', () => {
    const no = () => { throw new Error('chặn'); }, t = tab({ get: no, set: no, delete: no });
    for (const id of ['W1-01', 'W1-02', 'T01']) t.saveWin(at(id));
    assert.equal(t.progress.adventure, 2); assert.equal(t.progress.tutorial, 1);
  });
});

// Ba lỗi giao diện: chạy đúng đoạn mã của app.js / mobile-intro.js với DOM giả tối thiểu.
const pub = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8').replace(/\r\n/g, '\n');
const cut = (src, from, to) => { const a = src.indexOf(from), z = src.indexOf(to, a); assert.ok(a >= 0 && z > a, 'mã đổi cấu trúc: cập nhật mốc cắt ' + from); return src.slice(a, z + to.length); };

describe('P0-003 · phím Tab đi vòng trong hộp Cài đặt', () => {
  it('Cài đặt mở trên Tạm dừng: Tab / Shift+Tab chỉ đi trong Cài đặt, kể cả ô chọn; thông báo nằm trên thì được ưu tiên', () => {
    const doc = { activeElement: null }, box = {};
    for (const id of ['keypad', 'notice', 'settings', 'confirm', 'pause', 'picker']) {
      const els = ['input', 'select', 'button'].map((tag) => ({ id, tag, disabled: false, offsetParent: {}, focus() { doc.activeElement = this; } }));
      box[id] = { hidden: true, querySelectorAll: (q) => els.filter((e) => q.split(', ').includes(e.tag)) };
    }
    let key; new Function('$', 'document', 'addEventListener', cut(pub('app.js'), 'const MODALS = ', '\n}, true);'))((id) => box[id], doc, (n, f) => { key = f; });
    const tab = (shiftKey) => { let stop = false; key({ key: 'Tab', shiftKey, preventDefault() { stop = true; } }); assert.ok(stop); return doc.activeElement.id + ':' + doc.activeElement.tag; };
    box.pause.hidden = box.settings.hidden = false;
    assert.deepEqual([tab(), tab(), tab(), tab(), tab(true)], ['settings:input', 'settings:select', 'settings:button', 'settings:input', 'settings:button']);
    box.notice.hidden = false; assert.equal(tab().split(':')[0], 'notice');
    box.notice.hidden = box.settings.hidden = true; assert.equal(tab().split(':')[0], 'pause');
  });
});

describe('P0-004 · P0-005 · Menu khi chưa tải xong', () => {
  it('nút Menu khóa sẵn trong HTML; app.js mở sau khi nối xong mọi nút', () => {
    const btns = cut(pub('index.html'), 'id="screen-menu"', '</section>').match(/<button[^>]*>/g), app = pub('app.js');
    assert.equal(btns.length, 6); for (const b of btns) assert.match(b, / disabled>/);
    const at = app.indexOf('window.ktReady = '); assert.ok(at > app.lastIndexOf("$('m"), 'mở khóa trước khi nối xong');
    for (const [sound, tutor] of [[{}, {}], [undefined, {}], [{}, undefined]]) {   // thiếu audio.js / tutorial.js: vào màn là đứng, nên coi như chưa tải xong
      const fake = btns.map(() => ({ disabled: true })), win = {}, ok = !!(sound && tutor);
      new Function('window', 'document', 'Sound', 'Tutor', cut(app, 'window.ktReady = ', 'b.disabled = false;'))(win, { querySelectorAll: (q) => (q === '#screen-menu button' ? fake : []) }, sound, tutor);
      assert.equal(win.ktReady, ok); assert.ok(fake.every((b) => b.disabled === !ok));
    }
  });
  it('app.js không chạy tới cuối: báo "Tải chưa xong" kèm nút tải lại; chạy tới thì không báo', () => {
    for (const ready of [true, undefined]) {
      const els = {}; let run, reloads = 0;
      const doc = { getElementById: (id) => (els[id] ||= { hidden: true, focus() {} }), addEventListener: (n, f) => { assert.equal(n, 'DOMContentLoaded'); run = f; } };
      new Function('window', 'document', 'location', cut(pub('mobile-intro.js'), "document.addEventListener('DOMContentLoaded'", '\n  });'))({ ktReady: ready }, doc, { reload() { reloads++; } });
      run();
      if (ready) { assert.deepEqual(els, {}); continue; }
      assert.equal(els.notice.hidden, false); assert.equal(els.nTitle.textContent, 'Tải chưa xong'); els.nOk.onclick(); assert.equal(reloads, 1);
    }
  });
});
