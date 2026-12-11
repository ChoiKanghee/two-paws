'use strict';
// Gameplay v2 · M4: mini game Coin Rush — luồng idle → ready → count → run → end → về chỗ vào; đồng hồ theo tick; chốt kết quả MỘT lần;
// hủy (ô THOÁT, Retry, mất kết nối) không thưởng; không farm qua Retry; Chơi lại màn = lượt mới; Solo không tính thắng/thua; không bắt buộc.
// Mỗi test chạy HAI engine (server game-core + client public/*.js) với cùng input, so snapshot sau mỗi tick.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const LEVELS = require('../public/levels.js');

const A = 1300;   // mép trái đấu trường
const MINI = { id: 'r', x: 470, w: 200, arena: A, time: 6, coin: 10, spawn: [300, 640], exit: { x: 20, w: 110 },
  coins: [[200, 372, 0, 'bear'], [800, 372, 0, 'tiger'], [480, 372, 0], [560, 372, 3]] };
const lv = (extra = {}) => ({ id: 'MG', group: 'tutorial', name: 'mini', hint: '', cp: [250, 880], skills: ['slam', 'dj', 'dash'], mini: MINI, ...extra });
function pair(levels = [lv()], startIndex = 0) {
  const s = createGame(levels, startIndex), c = createClientEngine({ levels, startIndex });
  const d = new Driver([s, c]);
  d.call = (fn) => { s[fn](); c.run(fn + '()'); };
  d.solo = false;
  d.setSolo = (b) => { s.setSolo(b); c.run(`setSolo(${b})`); };
  return d;
}
const W = { bear: 62, tiger: 40 };
const cx = (s, who) => s[who].x + W[who] / 2;
function walk(d, who, x, max = 8) {
  const right = cx(d.s, who) < x, k = right ? 'R' : 'L';
  d.until(who === 'bear' ? k : '', who === 'tiger' ? k : '', (s) => (right ? cx(s, who) >= x : cx(s, who) <= x), `${who} tới x=${x}`, { max });
  d.hold('', '', .05);
}
const M = (d) => d.s.mn;
const G = (d) => d.s.ledger;
function enter(d) {   // qua cờ 1 rồi cùng đứng ở biển Coin Rush tới khi vào ván
  if (!d.s.cpHit[0]) { walk(d, 'bear', 250); walk(d, 'tiger', 260); }
  walk(d, 'bear', 520); walk(d, 'tiger', 610);
  d.until('', '', (s) => s.mn.ph === 'count', 'vào ván', { max: 2 });
}

describe('Coin Rush: luồng ván', () => {
  it('cả hai đứng ở biển 1 giây → vào đấu trường, đếm ngược 3 giây đứng yên, chạy `time` giây, tổng kết 3 giây, về chỗ vào', () => {
    const d = pair();
    walk(d, 'bear', 250); walk(d, 'tiger', 260);
    walk(d, 'bear', 520);
    d.hold('', '', 1.5);
    assert.equal(M(d).ph, 'idle', 'một người đã mở được mini game');
    walk(d, 'tiger', 610);
    assert.equal(M(d).ph, 'ready');
    d.until('', '', (s) => s.mn.ph === 'count', 'vào ván', { max: 1.2 });
    assert.equal(M(d).round, 1);
    assert.ok(d.s.bear.x >= A && d.s.tiger.x >= A, 'chưa đưa vào đấu trường');
    const bx = d.s.bear.x;
    d.hold('R', 'L', 1, true, true);   // đang đếm ngược: phím không có tác dụng
    assert.equal(d.s.bear.x, bx, 'nhân vật đi được khi đang đếm ngược');
    d.until('', '', (s) => s.mn.ph === 'run', 'bắt đầu chạy', { max: 2.2 });
    assert.ok(Math.abs(M(d).t - 6) < .02);
    d.until('', '', (s) => s.mn.ph === 'end', 'hết giờ', { max: 6.1 });
    d.until('', '', (s) => s.mn.ph === 'idle', 'về chỗ vào', { max: 3.1 });
    assert.ok(cx(d.s, 'bear') >= 470 && cx(d.s, 'bear') <= 670 && cx(d.s, 'tiger') >= 470 && cx(d.s, 'tiger') <= 670, 'không về đúng chỗ vào');
    assert.ok(d.s.bear.x < A);
  });

  it('rời vùng khi đang "ready" thì không vào ván', () => {
    const d = pair();
    walk(d, 'bear', 250); walk(d, 'tiger', 260); walk(d, 'bear', 520); walk(d, 'tiger', 610);
    assert.equal(M(d).ph, 'ready');
    walk(d, 'tiger', 760);
    d.hold('', '', 1.2);
    assert.equal(M(d).ph, 'idle');
  });

  it('xu: 🐻 chỉ Gấu, 🐯 chỉ Hổ, xu chung đúng một người nhận; xu hiện theo giây `t`; kết quả chốt một lần (điểm mini + điểm cá nhân + thắng)', () => {
    const d = pair([lv({ mini: { ...MINI, time: 10 } })]);
    enter(d); d.until('', '', (s) => s.mn.ph === 'run', 'chạy', { max: 3.2 });
    walk(d, 'tiger', A + 210);   // Hổ đi qua xu 🐻 và xu chung
    assert.equal(M(d).got[0], '.', 'Hổ nhặt được xu của Gấu');
    assert.equal(M(d).got[2], 't');
    walk(d, 'bear', A + 200); assert.equal(M(d).got[0], 'b');
    assert.equal(M(d).got[3], '.', 'xu giây 3 hiện sớm');
    d.hold('', '', 2.2);
    walk(d, 'bear', A + 560); assert.equal(M(d).got[3], 'b');
    assert.deepEqual([M(d).sb, M(d).st], [2, 1]);
    d.until('', '', (s) => s.mn.ph === 'end', 'hết giờ', { max: 10 });
    assert.deepEqual(G(d).mini, { bear: 20, tiger: 10 });
    assert.deepEqual(G(d).score, { bear: 20, tiger: 10, team: 0 });
    assert.deepEqual(G(d).wins, { bear: 1, tiger: 0 });
    assert.deepEqual(G(d).minis, { r: { b: 2, t: 1, solo: 0 } });
    d.hold('', '', 4);
    assert.deepEqual(G(d).mini, { bear: 20, tiger: 10 }, 'kết quả bị cộng lại');
  });

  it('chơi xong thì không vào lại được trong cùng lượt (không farm), kể cả bước ra rồi vào lại', () => {
    const d = pair();
    enter(d); d.until('', '', (s) => s.mn.ph === 'idle', 'xong ván', { max: 13 });
    walk(d, 'tiger', 760); walk(d, 'tiger', 610); d.hold('', '', 1.5);
    assert.equal(M(d).ph, 'idle'); assert.equal(M(d).round, 1);
  });

  it('hòa: không ai được tính thắng', () => {
    const d = pair();
    enter(d); d.until('', '', (s) => s.mn.ph === 'end', 'hết giờ (không ai nhặt)', { max: 10 });
    assert.deepEqual(G(d).wins, { bear: 0, tiger: 0 });
    assert.deepEqual(G(d).minis.r, { b: 0, t: 0, solo: 0 });
  });

  it('Solo: thử thách cá nhân — vẫn có điểm xu nhưng không tính thắng/thua', () => {
    const d = pair();
    d.setSolo(true);
    enter(d); d.until('', '', (s) => s.mn.ph === 'run', 'chạy', { max: 3.2 });
    walk(d, 'bear', A + 200);
    d.until('', '', (s) => s.mn.ph === 'end', 'hết giờ', { max: 6 });
    assert.deepEqual(G(d).wins, { bear: 0, tiger: 0 });
    assert.equal(G(d).mini.bear, 10); assert.equal(G(d).minis.r.solo, 1);
  });
});

describe('Coin Rush: hủy ván, Retry, Restart, mất kết nối', () => {
  it('cả hai đứng ô THOÁT 1 giây: hủy, không thưởng, về chỗ vào; phải bước ra rồi vào lại mới chơi lại được', () => {
    const d = pair();
    enter(d); d.until('', '', (s) => s.mn.ph === 'run', 'chạy', { max: 3.2 });
    walk(d, 'bear', A + 200); assert.equal(M(d).sb, 1);
    walk(d, 'bear', A + 75); walk(d, 'tiger', A + 85);
    d.until('', '', (s) => s.mn.ph === 'idle', 'thoát', { max: 1.5 });
    assert.deepEqual(G(d).mini, { bear: 0, tiger: 0 }); assert.deepEqual(G(d).minis, {});
    assert.ok(d.s.bear.x < A);
    d.hold('', '', 1.5);
    assert.equal(M(d).ph, 'idle', 'tự vào lại ngay sau khi thoát');
    walk(d, 'tiger', 760); walk(d, 'tiger', 610);
    d.until('', '', (s) => s.mn.ph === 'count', 'vào lại', { max: 1.5 });
    assert.equal(M(d).round, 2);
  });

  it('Retry (về cờ) giữa ván: hủy, không thưởng, về checkpoint; chơi lại được', () => {
    const d = pair();
    enter(d); d.until('', '', (s) => s.mn.ph === 'run', 'chạy', { max: 3.2 });
    walk(d, 'bear', A + 200);
    d.retry(); d.hold('', '', .1);
    assert.equal(M(d).ph, 'idle'); assert.deepEqual(G(d).mini, { bear: 0, tiger: 0 });
    assert.ok(d.s.bear.x < 400, 'không về checkpoint');
    enter(d); assert.equal(M(d).round, 2);
  });

  it('Retry sau khi đã chốt kết quả: không thưởng lần hai, không chơi lại được', () => {
    const d = pair();
    enter(d); d.until('', '', (s) => s.mn.ph === 'run', 'chạy', { max: 3.2 });
    walk(d, 'bear', A + 200);
    d.until('', '', (s) => s.mn.ph === 'end', 'hết giờ', { max: 6 });
    d.retry(); d.hold('', '', .1);
    assert.deepEqual(G(d).mini, { bear: 10, tiger: 0 });
    walk(d, 'bear', 520); walk(d, 'tiger', 610); d.hold('', '', 1.5);
    assert.equal(M(d).ph, 'idle');
    assert.deepEqual(G(d).mini, { bear: 10, tiger: 0 });
  });

  it('Chơi lại màn = lượt mới: điểm mini về 0, được chơi lại', () => {
    const d = pair();
    enter(d); d.until('', '', (s) => s.mn.ph === 'idle', 'xong ván', { max: 13 });
    for (const e of d.engines) e.reset();
    assert.deepEqual(G(d).minis, {}); assert.equal(M(d).round, 0);
    enter(d); assert.equal(M(d).round, 1);
  });

  it('mất kết nối lâu (server gọi cancelMini): hủy không thưởng, về chỗ vào; snapshot dựng lại giữ đúng phase và giờ', () => {
    const d = pair();
    enter(d); d.until('', '', (s) => s.mn.ph === 'run', 'chạy', { max: 3.2 });
    d.hold('', '', 1);
    const snap = d.s, c = createClientEngine({ levels: [lv()], startIndex: 0 });
    c.run(`loadState(${JSON.stringify(snap)})`);
    assert.deepEqual(c.snapshot().mn, snap.mn, 'nối lại không giữ đúng phase/giờ');
    d.call('cancelMini'); d.hold('', '', .1);
    assert.equal(M(d).ph, 'idle'); assert.deepEqual(G(d).minis, {});
    assert.ok(d.s.bear.x < A);
  });

  it('không bắt buộc: không vào mini game vẫn về lửa trại', () => {
    const d = pair();
    walk(d, 'bear', 250); walk(d, 'tiger', 260);
    d.until('R', 'R', (s) => s.won, 'về lửa trại', { max: 10 });
    assert.equal(M(d).round, 0);
  });
});

describe('Lab V05 và màn cũ', () => {
  it('V05: vào Coin Rush, chơi hết 30 giây, về lửa trại; 0 lần chết', () => {
    const i = LEVELS.findIndex((l) => l.id === 'V05');
    const d = pair(LEVELS, i);
    enter(d); d.until('', '', (s) => s.mn.ph === 'run', 'chạy', { max: 3.2 });
    walk(d, 'bear', A + 170); walk(d, 'tiger', A + 440);
    d.until('', '', (s) => s.mn.ph === 'idle', 'xong ván', { max: 34 });
    assert.ok(G(d).mini.bear > 0 && G(d).mini.tiger > 0);
    walk(d, 'bear', 860); d.until('', 'R', (s) => s.won, 'về lửa trại', { max: 6 });
    d.expectWon(i);
  });
  it('màn cũ không có mini game: snapshot không mang `mn`', () => {
    const d = pair(LEVELS, 0);
    assert.equal('mn' in d.s, false);
  });
});
