'use strict';
// Tutorial V2 (docs/TUTORIAL-V2.md): cấu trúc 8 màn, chuỗi T01 → W1-01, gợi ý theo trạng thái thật, Xem mẫu không đụng ván đang chơi, tiến trình cũ được giữ.
// Lời giải từng màn bằng input thật (cả core và client, co-op và Solo) nằm ở levels.test.js; ở đây kiểm phần mới.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const LEVELS = require('../public/levels.js'), createGame = require('../game-core.js'), createClientEngine = require('./helpers/client-engine.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8').replace(/\r\n/g, '\n');
const TUT = LEVELS.filter((l) => l.group === 'tutorial'), IDS = ['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08'], DT = 1 / 120;

function brain(id, x = {}) {   // engine thật + tutorial.js thật
  const e = createClientEngine({ startIndex: IDS.indexOf(id) });
  e.run(read('tutorial.js').replace('const Tutor', 'var Tutor'));
  const X = { mode: 'solo', role: 'bear', done: false, ...x };
  e.run('Tutor').begin(X.done);
  return { e, X, T: e.run('Tutor'),
    sec(s, step = true) { for (let i = 0; i < Math.round(s * 60); i++) { if (step) { e.step(DT); e.step(DT); } this.T.update(1 / 60, X); } return this.view(); },
    view(help) { const v = this.T.view(X, help); return v && JSON.parse(JSON.stringify(v)); },
    hold(role, dir, s) { e.input(role, [dir < 0, dir > 0, false], false, false); const v = this.sec(s); e.release(role); return v; },
    put(role, xx, y) { e.run(`(()=>{const p=${role};p.x=${xx};${y === undefined ? '' : `p.y=${y};`}p.vx=p.vy=0;})()`); } };
}

describe('Tutorial V2 · cấu trúc', () => {
  it('đủ 8 màn, đúng thứ tự, đứng ngay trước W1-01', () => {
    assert.deepEqual(LEVELS.slice(0, 8).map((l) => l.id), IDS); assert.equal(TUT.length, 8); assert.equal(LEVELS[8].id, 'W1-01');
  });
  it('mỗi kỹ năng chỉ mở ở đúng màn dạy nó; T01 không hố / gai / nước; T08 không mở kỹ năng mới', () => {
    assert.deepEqual(TUT.map((l) => [...(l.skills || [])].join()), ['', '', '', '', 'slam', 'dj', 'dash', '']);
    assert.ok(!TUT[0].water && !TUT[0].spikes && !(TUT[0].floors && TUT[0].floors.length > 1));
    for (const l of TUT) assert.ok(l.cp > 0 && l.cp < 830, l.id + ' có checkpoint trước đích');
  });
  it('mọi màn có mục tiêu, câu ngắn và cách làm; mục cuối luôn là lửa trại', () => {
    const b = brain('T01');
    for (const id of IDS) { const o = b.T.OBJ[id]; assert.ok(o.length >= 3, id); assert.equal(o.at(-1).id, 'goal'); for (const q of o) assert.ok(q.text && q.how && q.demo, id + q.id); }
  });
  it('T01 → T08 → W1-01 bằng next() của engine, không quay về T01', () => {
    const g = createClientEngine(); const seen = [];
    for (let i = 0; i < 8; i++) { seen.push(g.run('L.id')); g.next(); assert.equal(g.run('L.id'), IDS[i], 'chưa thắng thì không qua màn'); g.run('won=true'); g.next(); }
    assert.deepEqual(seen, IDS); assert.equal(g.run('L.id'), 'W1-01');
  });
  it('chết trước / sau checkpoint đều hồi sinh ở chỗ đứng được, không chết lặp', () => {
    for (const id of ['T02', 'T07', 'T08']) for (const cp of [false, true]) {
      const g = createClientEngine({ startIndex: IDS.indexOf(id) });
      if (cp) g.run('bear.x=L.cp-10;tiger.x=L.cp+10;'); for (let i = 0; i < 60; i++) g.step(DT);
      if (cp && !g.snapshot().checkpoint) { g.run('bear.x=L.cp-40;tiger.x=L.cp-20'); for (let i = 0; i < 30; i++) g.step(DT); }
      g.run("kill(tiger,'hazard')"); for (let i = 0; i < 1200; i++) g.step(DT);
      const s = g.snapshot(); assert.equal(s.deathCount, 1, id + cp); assert.ok(!s.bear.dead && !s.tiger.dead, id + cp);
    }
  });
  it('Retry từ checkpoint giữ checkpoint; Restart về đầu màn', () => {
    const g = createClientEngine({ startIndex: 0 }); g.run('bear.x=610;tiger.x=650'); for (let i = 0; i < 60; i++) g.step(DT);
    assert.equal(g.snapshot().checkpoint, true); g.retry(); assert.equal(g.snapshot().checkpoint, true); assert.ok(g.snapshot().bear.x > 500);
    g.reset(); assert.equal(g.snapshot().checkpoint, false); assert.ok(g.snapshot().bear.x < 200);
  });
});

describe('Tutorial V2 · gợi ý thông minh', () => {
  it('mục tiêu đổi theo trạng thái thật và quay lại khi làm hỏng (Hổ rơi khỏi đầu Gấu)', () => {
    const b = brain('T02'); assert.equal(b.sec(.1).id, 'mount');
    b.put('tiger', 135, 400 - 72 - 60); b.sec(.6); assert.equal(b.e.run('riding'), true); assert.equal(b.view().id, 'cross');
    b.e.run('riding=false'); b.put('tiger', 20, 340); b.sec(.5); assert.equal(b.view().id, 'mount');
  });
  it('8 giây không tiến triển: mũi tên; 15 giây: quỹ đạo và cách làm', () => {
    const b = brain('T08', { role: 'tiger' });
    let v = b.sec(6); assert.equal(v.lvl, 0); assert.equal(v.arrow, false);
    v = b.sec(2.5); assert.equal(v.lvl, 1); assert.equal(v.arrow, true); assert.equal(v.path, false);
    v = b.sec(7); assert.equal(v.lvl, 2); assert.equal(v.path, true);
  });
  it('chạy qua chạy lại không đặt lại đồng hồ; lại gần mục tiêu hơn trước thì có', () => {
    const b = brain('T04', { role: 'tiger' }); b.sec(.2);
    b.hold('tiger', 1, .5); b.sec(.1); const x = b.e.snapshot().tiger.x; assert.ok(x > 100);
    for (let i = 0; i < 8; i++) { b.hold('tiger', -1, .5); b.hold('tiger', 1, .5); }
    assert.ok(b.view().lvl >= 1, 'vẫn bị coi là chưa tiến triển');
    b.hold('tiger', 1, .6); assert.equal(b.view().lvl, 0);
  });
  it('3 lần hụt: cách làm; 5 lần: mời Xem mẫu; không tự hoàn thành', () => {
    const b = brain('T06', { role: 'tiger' }); b.put('tiger', 520); b.sec(.1); assert.equal(b.view().id, 'dj');
    const hop = () => { b.e.input('tiger', [false, false, true], true, false); b.sec(.1); b.e.release('tiger'); b.sec(1); };
    hop(); hop(); assert.ok(b.view().lvl < 2); hop(); assert.equal(b.view().lvl, 2); assert.equal(b.view().offer, false);
    hop(); hop(); assert.equal(b.view().offer, true); assert.equal(b.e.snapshot().won, false); assert.equal(b.view().id, 'dj');
  });
  it('không gọi update (tạm dừng, ẩn tab, Xem mẫu) thì đồng hồ đứng yên', () => {
    const b = brain('T08', { role: 'tiger' }); b.sec(5); for (let i = 0; i < 3000; i++) b.e.step(DT); assert.equal(b.view().lvl, 0); b.sec(4); assert.equal(b.view().lvl, 1);
  });
  it('xong mục tiêu thì hết gợi ý cũ, sang màn khác không còn dấu vết màn trước, thắng rồi thì im', () => {
    const b = brain('T04', { role: 'tiger' }); b.sec(16); assert.equal(b.view().lvl, 2);
    b.put('tiger', 535, 352); b.sec(.2); assert.equal(b.view().id, 'flag'); assert.equal(b.view().lvl, 0);
    b.e.setLevel(4); b.sec(.1); assert.equal(b.view().id, 'climb'); assert.equal(b.view().lvl, 0); assert.deepEqual(Object.keys(b.T.debug().fails), []);
    b.e.run('won=true'); assert.equal(b.view(), null);
  });
  it('màn đã qua: ít nhắc hơn (không tự chỉ, chờ lâu hơn), nhưng bấm 💡 vẫn đủ', () => {
    const a = brain('T04', { role: 'tiger' }), b = brain('T04', { role: 'tiger', done: true });
    a.sec(10); b.sec(10); assert.equal(a.view().lvl, 1); assert.equal(b.view().lvl, 0); assert.equal(b.view().show, false); assert.equal(b.view(true).lvl, 2);
  });
  it('Hổ còn ngồi trên đầu Gấu mà phải đi tiếp: chỉ phím nhảy xuống, không chỉ phím không có tác dụng', () => {
    const b = brain('T04', { role: 'tiger' }); b.put('tiger', 135, 400 - 72 - 60); b.sec(.6); assert.equal(b.e.run('riding'), true); assert.deepEqual(b.view(true).keys, [['tiger', 'jump']]);
  });
  it('theo vai: Solo nhắc đổi nhân vật; Online người chờ có câu riêng, không bị chỉ phím; cùng thiết bị không có đổi nhân vật', () => {
    const v = brain('T02').sec(9); assert.equal(v.swap, true); assert.match(v.text, /đổi sang Hổ/);
    const w = brain('T02', { mode: 'online', role: 'bear' }).sec(9); assert.equal(w.wait, true); assert.deepEqual(w.keys, []); assert.match(w.text, /Đứng yên/);
    const t = brain('T02', { mode: 'online', role: 'tiger' }).sec(9); assert.equal(t.wait, false); assert.equal(t.keys[0][0], 'tiger');
    const l = brain('T02', { mode: 'local', role: null }).sec(9); assert.equal(l.swap, false); assert.equal(l.keys[0][0], 'tiger');
  });
});

describe('Tutorial V2 · Xem mẫu', () => {
  const full = (e) => e.run('JSON.stringify([snapshot(),cpSnap,ledger,[...keys],[...pressed],bear,tiger])');
  it('cả 8 bài mẫu thắng bằng input thật, không chết, không nhảy vị trí; ghi xong ván đang chơi y nguyên', () => {
    for (const id of IDS) {
      const b = brain(id); b.hold('bear', 1, .3); b.e.input('tiger', [false, true, false], false, false); b.sec(.1);
      const before = full(b.e), film = b.T.record(); assert.ok(film, id); assert.equal(full(b.e), before, id);
      const F = film.frames; assert.equal(F.at(-1).s.deathCount, 0, id);
      for (let i = 1; i < F.length; i++) for (const r of ['bear', 'tiger']) assert.ok(Math.abs(F[i].s[r].x - F[i - 1].s[r].x) < 26, id + ' dịch chuyển ở khung ' + i);
      for (const o of b.T.OBJ[id]) if (o.demo.length) assert.ok(film.segs[o.id][1] > film.segs[o.id][0], id + o.id);
      const twin = createGame(undefined, IDS.indexOf(id)).snapshot(); assert.equal(F[0].s.index, twin.index); assert.ok(Math.abs(F[0].s.bear.x - twin.bear.x) < 5);
    }
  });
  function ui(id, mode = 'solo') {   // tutorial-ui.js thật, DOM và phần app.js giả
    const b = brain(id, { mode }), el = {}, sent = [];
    b.e.run('document').getElementById = (k) => (el[k] ||= { id: k, hidden: false, textContent: '', offsetWidth: 1, classList: { add() {}, remove() {} }, setAttribute() {}, querySelector: () => null });
    b.e.run('this').sent = sent;
    b.e.run(`var view='game',mode='${mode}',soloRole='bear',online=${mode === 'online' ? "{role:'bear'}" : 'null'},paused=false,touchMode=false,roomReady=true,campOpts={motion:true};
      var ROLES={bear:{name:'Gấu',keys:['KeyA','KeyD','KeyW','KeyS']},tiger:{name:'Hổ',keys:['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']}};
      var activeRole=()=>mode==='online'?online.role:mode==='solo'?soloRole:null,levelDone=()=>false,joyOn=()=>false,releaseAll=()=>{sent.push('releaseAll');keys.clear();pressed.clear();};`);
    b.e.run(read('tutorial-ui.js').replace('const TutorUI', 'var TutorUI'));
    const U = b.e.run('TutorUI'); U.begin(); b.sec(.5); U.tick(1 / 60, false);
    return { ...b, U, el, sent, run: (s) => { let n = 0; while (U.active() && n < s * 60) { U.tick(1 / 60, false); n++; } return n / 60; } };
  }
  it('dừng giữa chừng, xem hết, xem lại nhiều lần: trạng thái thật trở lại y nguyên', () => {
    const u = ui('T08'), before = full(u.e);
    u.U.play(true); u.run(3); assert.equal(u.U.full(), true); assert.notEqual(full(u.e), before); u.U.stop(); assert.equal(full(u.e), before);
    for (let i = 0; i < 2; i++) { u.U.play(true); const t = u.run(90); assert.equal(u.U.active(), false, 'tự kết thúc'); assert.ok(t > 5); assert.equal(full(u.e), before); assert.equal(u.e.snapshot().won, false); }
    u.U.play(false); u.run(90); assert.equal(full(u.e), before); u.U.tick(1 / 60, false); assert.equal(u.el.tutText.textContent, 'Đến lượt bạn!');
  });
  it('giữ checkpoint thật; chơi lại từ checkpoint sau khi xem vẫn đúng chỗ', () => {
    const u = ui('T01'); u.e.run('bear.x=610;tiger.x=650'); u.sec(.5); u.U.tick(1 / 60, false); assert.equal(u.e.snapshot().checkpoint, true);
    const core = () => u.e.run('JSON.stringify([snapshot(),cpSnap,ledger])'), before = core(); u.U.play(true); u.run(2); u.U.stop(); assert.equal(core(), before); u.e.retry(); assert.equal(u.e.snapshot().checkpoint, true); assert.ok(u.e.snapshot().bear.x > 500);
  });
  it('trong lúc chiếu không khung hình nào báo thắng (không lưu tiến trình); đổi màn thì ngừng', () => {
    const u = ui('T03'); u.U.play(true); let won = false; while (u.U.active()) { u.U.tick(1 / 60, false); won ||= u.e.snapshot().won; } assert.equal(won, false);
    u.U.play(true); u.run(1); u.U.stop(); u.e.setLevel(3); u.U.begin(); u.U.tick(1 / 60, false); assert.equal(u.U.active(), false); assert.equal(u.U.info().v.id, 'squeeze');
  });
  it('Online: chỉ bóng mờ, không đổi trạng thái, không thả phím, không gửi gì', () => {
    const u = ui('T02', 'online'); u.sent.length = 0; const before = full(u.e);
    u.U.play(true); assert.equal(u.U.active(), true); assert.equal(u.U.full(), false); u.run(90); assert.equal(u.U.active(), false); assert.equal(full(u.e), before); assert.deepEqual([...u.sent], []);
  });
  it('module hướng dẫn không gọi mạng, không hẹn giờ / vòng lặp riêng, không lưu gì', () => {
    for (const f of ['tutorial.js', 'tutorial-ui.js']) assert.ok(!/\b(fetch|api|sendInput|postFrames|XMLHttpRequest|localStorage|sessionStorage|setTimeout|setInterval|requestAnimationFrame|savePersist)\s*\(/.test(read(f)), f);
  });
});

describe('Tutorial V2 · tiến trình', () => {
  const src = read('app.js'), code = src.slice(src.indexOf("const PROGRESS_KEY = 'twoPawsProgress'"), src.indexOf('// Mã bí mật (nội bộ, không ghi trong Hướng dẫn)'));
  function load(saved, store = {}) {
    if (saved !== undefined) store.twoPawsProgress = typeof saved === 'string' ? saved : JSON.stringify(saved);
    const ctx = vm.createContext({ levels: LEVELS, location: { search: '' }, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } } });
    vm.runInContext(code + ';this.api={open:()=>levels.slice(0,8).filter((l,i)=>isOpen(i)).map(l=>l.id).join(" "),done:()=>levels.slice(0,8).filter((l,i)=>levelDone(i)).map(l=>l.id).join(" "),win:saveWin,p:()=>progress,isOpen}', ctx);
    return { ...ctx.api, store };
  }
  const all = IDS.join(' ');
  it('người mới: chỉ T01 mở; thắng lần lượt tới hết; MỞ T08 khác với ĐÃ QUA T08', () => {
    const g = load(); assert.equal(g.open(), 'T01'); assert.equal(g.done(), '');
    for (let i = 0; i < 7; i++) g.win(i);
    assert.equal(g.open(), all); assert.ok(!g.done().includes('T08')); assert.ok(!g.p().cleared.tutorial);
    g.win(7); assert.equal(g.done(), all); assert.equal(g.p().cleared.tutorial, true);
    assert.equal(load(undefined, g.store).done(), all, 'tải lại vẫn giữ');
  });
  it('đã xong 8 màn cũ: không phải chơi lại', () => { const g = load({ cleared: { tutorial: true }, tutorial: 7, adventure: 0 }); assert.equal(g.done(), all); assert.equal(g.open(), all); });
  for (const [old, open, done] of [[0, 'T01', ''], [3, 'T01 T02 T03 T04', 'T01 T02 T03'], [4, 'T01 T02 T03 T04 T05 T08', 'T01 T02 T03 T04'], [5, 'T01 T02 T03 T04 T05 T08', 'T01 T02 T03 T04 T08'], [6, 'T01 T02 T03 T04 T05 T06 T08', 'T01 T02 T03 T04 T05 T08'], [7, 'T01 T02 T03 T04 T05 T06 T07 T08', 'T01 T02 T03 T04 T05 T06 T08']])
    it(`bản lưu cũ mở tới T0${old + 1} cũ: không khóa lại nội dung đã mở`, () => {
      const g = load({ cleared: {}, tutorial: old, adventure: 2 }); assert.equal(g.open(), open); assert.equal(g.done(), done); assert.equal(g.p().adventure, 2);
      const again = load(undefined, g.store); assert.equal(again.open(), open, 'tải lại không đổi thêm lần nữa');
      g.win(8 + 2); assert.equal(load(undefined, g.store).open(), open, 'lưu rồi tải lại vẫn thế');
    });
  it('đang ở T05 cũ (nay là T08): thắng T08 chỉ ghi T08; đi nốt T05–T07 thì tính là xong cả Tutorial', () => {
    const g = load({ cleared: {}, tutorial: 4 }); g.win(7); assert.ok(!g.p().cleared.tutorial); assert.equal(g.open(), 'T01 T02 T03 T04 T05 T08'); assert.equal(g.done(), 'T01 T02 T03 T04 T08');
    for (const i of [4, 5, 6]) g.win(i); assert.equal(g.p().cleared.tutorial, true); assert.equal(g.done(), all);
  });
  it('World 1–4 đã mở và đã qua giữ nguyên; không bắt chơi Tutorial', () => {
    const cleared = { adventure: true, w2: true, w3: true }, g = load({ cleared, tutorial: 0, adventure: 4, w2: 4, w3: 4, w4: 2 });
    for (let i = 8; i < LEVELS.length && !/lab/.test(LEVELS[i].group); i++) { const l = LEVELS[i], k = LEVELS.filter((q) => q.group === l.group).indexOf(l); assert.equal(g.isOpen(i), l.group !== 'w4' || k <= 2, l.id); }
    assert.equal(load().isOpen(8), true, 'W1-01 mở sẵn cho người mới');
  });
  it('bản lưu rất cũ, thiếu, hỏng: không lỗi', () => {
    assert.equal(load({ openLevel: 2 }).open(), 'T01 T02 T03'); assert.equal(load({ tutorial: 99 }).open(), 'T01'); assert.equal(load('{hỏng').open(), 'T01'); assert.equal(load({ adventure: 3 }).p().adventure, 3); assert.equal(load({ tv: 2, tutorial: 5, t08: 9 }).open(), 'T01 T02 T03 T04 T05 T06');
  });
});
