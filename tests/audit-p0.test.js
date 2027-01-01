'use strict';
// Kiểm định P0.1 (docs/audit/p0): test tái hiện các lỗi ĐÃ XÁC NHẬN. P0-001 đã sửa (test hồi quy), P0-002 chưa sửa (`todo`).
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
  const localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const GROUPS = [...new Set(LEVELS.map((l) => l.group))].filter((g) => !/lab$/.test(g));
  return new Function('levels', 'GROUPS', 'PROGRESS_KEY', 'localStorage', 'WORLDS', 'worldOfGroup', 'hasLevels', src.slice(a, z) + '\nreturn { saveWin, progress };')(LEVELS, GROUPS, 'twoPawsProgress', localStorage, [], () => null, () => true);
}
const at = (id) => LEVELS.findIndex((l) => l.id === id);

describe('P0-002 · tiến trình khi mở hai tab', () => {
  it('một tab: thắng cả World 1 rồi tải lại vẫn còn', () => {
    const store = new Map(), t = tab(store);
    for (const id of ['W1-01', 'W1-02', 'W1-03', 'W1-04', 'W1-05']) t.saveWin(at(id));
    assert.equal(tab(store).progress.cleared.adventure, true);
  });
  it('tab cũ thắng T01 không được xóa World 1 mà tab mới vừa hoàn thành', { todo: 'P0-002 chưa sửa: savePersist ghi đè cả bản cũ trong bộ nhớ của tab' }, () => {
    const store = new Map(), old = tab(store), cur = tab(store);
    for (const id of ['W1-01', 'W1-02', 'W1-03', 'W1-04', 'W1-05']) cur.saveWin(at(id));
    old.saveWin(at('T01'));
    assert.equal(tab(store).progress.cleared.adventure, true, 'World 1 mất dấu đã qua, World 2 bị khóa lại');
  });
});
