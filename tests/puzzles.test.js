'use strict';
// Gameplay v2 · M3: Puzzle System — P01 Mật mã (code), P02 Cân trọng lượng (scale), P03 Ghi nhớ (memory).
// Mỗi test chạy HAI engine song song (server game-core + client public/*.js) với cùng input, so snapshot sau mỗi tick.
// Kiểm tra: lời giải bằng input thật (đi / nhảy lên nút, tải thật trên bệ cân); sai thì thử lại, không chết; latch; quyền nhập theo vai;
// thưởng đội và "Bộ não" chỉ một lần mỗi lượt (kể cả giải lại sau Retry); Retry/Restart; không softlock; giải được V02–V04 từ đầu tới lửa trại.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const LEVELS = require('../public/levels.js');

const ALL = ['slam', 'dj', 'dash'];
const lv = (extra = {}) => ({ id: 'PZ', group: 'tutorial', name: 'puzzle', hint: '', cp: 880, skills: ALL, ...extra });
function pair(levels, startIndex = 0, opt) { return new Driver([createGame(levels, startIndex), createClientEngine({ levels, startIndex })], opt); }
const W = { bear: 62, tiger: 40 };
const cx = (s, who) => s[who].x + W[who] / 2;
// Đi bộ (không nhảy) tới khi tâm nhân vật qua x.
function walk(d, who, x, max = 8) {
  const right = cx(d.s, who) < x, k = right ? 'R' : 'L';
  d.until(who === 'bear' ? k : '', who === 'tiger' ? k : '', (s) => (right ? cx(s, who) >= x : cx(s, who) <= x), `${who} tới x=${x}`, { max });
  d.hold('', '', .1);
}
// Hổ nhảy theo hướng k, thả phím hướng khi tâm qua x (như người chơi canh chỗ đáp), rồi chờ chạm đất.
function hop(d, k, x) {
  d.until('', k, (s) => (k === 'R' ? cx(s, 'tiger') >= x : cx(s, 'tiger') <= x), `Hổ nhảy tới x=${x}`, { max: 3, jt: true });
  d.until('', '', (s) => s.tiger.grounded, 'Hổ chạm đất', { max: 3 });
  d.hold('', '', .1);
}
const P = (d) => d.s.pz[0];
const G = (d) => d.s.ledger;

// P01: nút sq(470) tri(580) cir(690), mã ▲ ● ■ = tri, cir, sq; bảng mã ở 290–410 (Gấu đọc), Hổ nhập; cửa 790.
const CODE = { id: 'c1', type: 'code', clue: { x: 290, w: 120, who: 'bear' }, input: 'tiger', seq: ['tri', 'cir', 'sq'],
  pads: [{ x: 470, w: 60, sym: 'sq' }, { x: 580, w: 60, sym: 'tri' }, { x: 690, w: 60, sym: 'cir' }] };
const codeLevel = (extra = {}) => lv({ puzzles: [CODE], walls: [{ x: 790, y: 0, w: 26, h: 400, on: '!z0' }], ...extra });
// Lời giải P01 bằng input thật của Hổ: nhảy qua ■ đáp ▲, đi sang ●, nhảy ngược qua ▲ đáp ■.
function solveCode(d) {
  walk(d, 'tiger', 440); hop(d, 'R', 606);
  walk(d, 'tiger', 720);
  walk(d, 'tiger', 655); hop(d, 'L', 512);
}

describe('P01 Mật mã', () => {
  it('bảng mã chỉ sáng khi Gấu (vai được giao) đứng đọc; Hổ đứng đó không làm sáng', () => {
    const d = pair([codeLevel({ start: [130, 50] })]);
    assert.equal(P(d)?.lit ?? false, false);
    walk(d, 'tiger', 350);
    assert.equal(P(d).lit, false, 'Hổ làm sáng bảng mã của Gấu');
    walk(d, 'bear', 350);
    assert.equal(P(d).lit, true);
  });

  it('sai thứ tự: xóa input, báo sai, không chết, cửa vẫn đóng; thử lại đúng thì mở, thưởng đội 100 một lần, "Bộ não" Hổ +3', () => {
    const d = pair([codeLevel()]);
    walk(d, 'tiger', 500); walk(d, 'tiger', 610); walk(d, 'tiger', 720);   // ■ ▲ ● (đi bộ qua cả ba)
    assert.equal(P(d).in, ''); assert.ok(P(d).err > 0); assert.equal(P(d).ok, false);
    assert.equal(d.s.deathCount, 0);
    walk(d, 'tiger', 770);   // cửa còn đóng: không qua được
    assert.ok(cx(d.s, 'tiger') < 790, 'Hổ đi xuyên cửa khi chưa giải');
    assert.equal(P(d).in, '', 'chạm cửa đóng không nhập gì');
    walk(d, 'tiger', 610); assert.equal(P(d).in, '21');  // quay lại: ● ▲
    walk(d, 'tiger', 500); assert.equal(P(d).in, '');    // ■ → ● ▲ ■ sai lần nữa → xóa
    solveCode(d);                                        // nhảy qua ■ đáp ▲, sang ●, nhảy ngược qua ▲ đáp ■
    assert.equal(P(d).ok, true);
    assert.deepEqual(G(d).score, { bear: 0, tiger: 0, team: 100 });
    assert.deepEqual(G(d).solved, { c1: 1 });
    assert.deepEqual(G(d).brain, { bear: 0, tiger: 3 });
  });

  it('nút chỉ nhận vai được phép nhập (input: tiger): Gấu bước qua cả ba nút không nhập gì', () => {
    const d = pair([codeLevel()]);
    walk(d, 'bear', 740);
    assert.equal(P(d).in, '');
  });

  it('latch: đã mở thì giữ mở dù rời nút / bước lại nút; nhập thêm không đổi gì', () => {
    const d = pair([codeLevel()]);
    solveCode(d);
    assert.equal(P(d).ok, true);
    walk(d, 'tiger', 200); walk(d, 'tiger', 720); walk(d, 'tiger', 500);
    assert.equal(P(d).ok, true); assert.equal(G(d).score.team, 100);
    walk(d, 'tiger', 900); assert.ok(cx(d.s, 'tiger') >= 900, 'cửa đóng lại sau khi đã giải');
  });

  it('Retry khi đang nhập dở: input bị xóa', () => {
    const d = pair([codeLevel()]);
    walk(d, 'tiger', 500); assert.equal(P(d).in, '0');
    d.retry(); d.hold('', '', .1);
    assert.equal(P(d).in, ''); assert.equal(P(d).ok, false);
  });

  it('giải SAU checkpoint rồi Retry: puzzle về lúc mở checkpoint (chưa giải), giải lại mở cửa nhưng KHÔNG thưởng lần hai', () => {
    const d = pair([codeLevel({ cp: [250, 880] })]);
    walk(d, 'bear', 250); walk(d, 'tiger', 250);
    assert.deepEqual(d.s.cpHit, [true, false]);
    solveCode(d);
    assert.equal(G(d).score.team, 100);
    d.retry(); d.hold('', '', .1);
    assert.equal(P(d).ok, false, 'Retry không trả puzzle về lúc mở checkpoint');
    assert.equal(G(d).score.team, 100, 'Retry làm mất điểm đội đã kiếm');
    solveCode(d);
    assert.equal(P(d).ok, true);
    assert.equal(G(d).score.team, 100, 'giải lại sau Retry được thưởng lần hai');
    assert.deepEqual(G(d).brain, { bear: 0, tiger: 3 }, '"Bộ não" bị tính trùng sau Retry');
  });

  it('giải TRƯỚC checkpoint: Retry giữ cửa mở (không bắt giải lại, không kẹt sau cửa)', () => {
    const d = pair([codeLevel({ cp: [840, 900], goal: 930 })]);
    solveCode(d);
    walk(d, 'bear', 840); walk(d, 'tiger', 840);
    assert.deepEqual(d.s.cpHit, [true, false]);
    d.retry(); d.hold('', '', .1);
    assert.equal(P(d).ok, true);
    walk(d, 'tiger', 700); assert.ok(cx(d.s, 'tiger') <= 700, 'Hổ bị kẹt sau cửa sau Retry');
  });

  it('Chơi lại màn = lượt mới: puzzle chưa giải, giải lại được thưởng lại; snapshot dựng lại (loadState) giữ puzzle', () => {
    const levels = [codeLevel()];
    const d = pair(levels);
    solveCode(d);
    const snap = d.s, c = createClientEngine({ levels, startIndex: 0 });
    c.run(`loadState(${JSON.stringify(snap)})`);
    assert.deepEqual(c.snapshot().pz, snap.pz);
    for (const e of d.engines) e.reset();
    assert.equal(P(d).ok, false); assert.equal(G(d).score.team, 0);
    solveCode(d); assert.equal(G(d).score.team, 100);
  });
});

// P02: bệ trái 230–370, bệ phải 500–650, hộp ở 410; cửa 760.
const SCALE = { id: 's1', type: 'scale', a: { x: 230, w: 140 }, b: { x: 500, w: 150 }, need: 3 };
const scaleLevel = (extra = {}) => lv({ box: { x: 410, y: 350, w: 50, h: 50 }, puzzles: [SCALE], walls: [{ x: 760, y: 0, w: 26, h: 400, on: '!z0' }], ...extra });
function pushBoxToB(d) { d.until('R', '', (s) => s.boxObj.x + 25 >= 575, 'Gấu đẩy hộp tới bệ phải', { max: 6 }); d.hold('', '', .1); }

describe('P02 Cân trọng lượng (tải thật trên bệ)', () => {
  it('Gấu một bên (3), Hổ + hộp bên kia (1 + 2) giữ 0,5 giây → giải; rời bệ trước đó thì không', () => {
    const d = pair([scaleLevel()]);
    pushBoxToB(d);
    walk(d, 'bear', 300);
    assert.deepEqual([P(d).la, P(d).lb], [3, 2]);
    assert.equal(P(d).ok, false, 'chưa cân đã mở');
    walk(d, 'tiger', 515);
    assert.deepEqual([P(d).la, P(d).lb], [3, 3]);
    walk(d, 'tiger', 450);   // rời bệ ngay: chưa đủ 0,5 giây
    assert.equal(P(d).ok, false, 'mở khi chưa giữ cân đủ lâu');
    walk(d, 'tiger', 515); d.hold('', '', .5);
    assert.equal(P(d).ok, true);
    assert.equal(G(d).score.team, 100);
    assert.deepEqual(G(d).brain, { bear: 1, tiger: 1 });
  });

  it('Hổ đứng TRÊN hộp đặt trên bệ cũng tính tải (1 + 2)', () => {
    const d = pair([scaleLevel()]);
    pushBoxToB(d); walk(d, 'bear', 300);
    walk(d, 'tiger', 470); hop(d, 'R', 572);
    assert.ok(Math.abs(d.s.tiger.y + 48 - d.s.boxObj.y) < 2, 'Hổ không đứng trên hộp');
    d.hold('', '', .6);
    assert.equal(P(d).lb, 3); assert.equal(P(d).ok, true);
  });

  it('Gấu cõng Hổ = 4: một mình đứng một bên không cân được với hộp (2)', () => {
    const d = pair([scaleLevel()]);
    pushBoxToB(d); walk(d, 'bear', 300);
    walk(d, 'tiger', 230);
    d.until('', 'R', (s) => cx(s, 'tiger') >= 295, 'Hổ nhảy về phía Gấu', { max: 2, jt: true });
    d.until('', '', (s) => s.riding, 'Hổ lên đầu Gấu', { max: 2 });
    d.hold('', '', .8);
    assert.deepEqual([P(d).la, P(d).lb], [4, 2]);
    assert.equal(P(d).ok, false);
  });

  it('sau khi giải: cả hai rời bệ đi qua cửa tới lửa trại (không ai bị bỏ lại)', () => {
    const d = pair([scaleLevel()]);
    pushBoxToB(d); walk(d, 'bear', 300); walk(d, 'tiger', 515); d.hold('', '', .6);
    d.until('R', 'R', (s) => s.won, 'cả hai về lửa trại', { max: 10 });
    assert.equal(d.s.deathCount, 0);
  });
});

// P03: đá XEM 250–330 hiện chuỗi 4 giây; nút sun(400) gem(500) moon(600) flower(700); chuỗi moon, sun, flower, gem.
const MEM = { id: 'm1', type: 'memory', show: { x: 250, w: 80 }, time: 4, input: 'any', seq: ['moon', 'sun', 'flower', 'gem'],
  pads: [{ x: 400, w: 60, sym: 'sun' }, { x: 500, w: 60, sym: 'gem' }, { x: 600, w: 60, sym: 'moon' }, { x: 700, w: 60, sym: 'flower' }] };
const memLevel = () => lv({ puzzles: [MEM], walls: [{ x: 790, y: 0, w: 26, h: 400, on: '!z0' }] });

describe('P03 Ghi nhớ', () => {
  it('bước lên đá XEM: chuỗi hiện 4 giây rồi ẩn; bước lại thì hiện lại (xem lại không phạt)', () => {
    const d = pair([memLevel()]);
    walk(d, 'bear', 290);
    assert.ok(P(d).t > 3.5);
    d.hold('', '', 4);
    assert.equal(P(d).t, 0, 'chuỗi không ẩn đi');
    walk(d, 'bear', 360); walk(d, 'bear', 290);
    assert.ok(P(d).t > 3.5, 'không xem lại được');
    assert.deepEqual(G(d).score, { bear: 0, tiger: 0, team: 0 });
  });

  it('hai người chia nhau nửa chuỗi khi chuỗi đã ẩn (Hổ ☀ ◆ từ trái, Gấu ✿ ☾ từ phải) → giải; "Bộ não" chia đều', () => {
    const SPLIT = { ...MEM, show: { x: 150, w: 80 }, seq: ['sun', 'gem', 'flower', 'moon'],
      pads: [{ x: 300, w: 60, sym: 'sun' }, { x: 400, w: 60, sym: 'gem' }, { x: 500, w: 60, sym: 'moon' }, { x: 600, w: 60, sym: 'flower' }] };
    const d = pair([lv({ start: [700, 50], puzzles: [SPLIT], walls: [{ x: 790, y: 0, w: 26, h: 400, on: '!z0' }] })]);
    walk(d, 'tiger', 190); assert.ok(P(d).t > 3.5); d.hold('', '', 4.2); assert.equal(P(d).t, 0);
    walk(d, 'tiger', 480); assert.equal(P(d).in, '01');   // Hổ: ☀ ◆, dừng ở khe giữa ◆ và ☾
    walk(d, 'bear', 530);  assert.equal(P(d).ok, true);    // Gấu đi từ phải: ✿ rồi ☾
    assert.deepEqual(G(d).brain, { bear: 2, tiger: 2 });
    assert.equal(G(d).score.team, 100);
  });
});

describe('Lab V02–V04 giải được bằng input thật tới lửa trại (không chết, không kẹt)', () => {
  const at = (id) => LEVELS.findIndex((l) => l.id === id);
  it('V02 Mật mã (hai người): Gấu đọc bảng, Hổ nhập', () => {
    const d = pair(LEVELS, at('V02'));
    walk(d, 'bear', 350); assert.equal(P(d).lit, true);
    solveCode(d); assert.equal(P(d).ok, true);
    d.until('R', 'R', (s) => s.won, 'về lửa trại', { max: 10 });
    d.expectWon(at('V02'));
    assert.equal(G(d).score.team, 100);
  });
  it('V03 Cân đá (hai người)', () => {
    const d = pair(LEVELS, at('V03'));
    pushBoxToB(d); walk(d, 'bear', 300); walk(d, 'tiger', 515); d.hold('', '', .6);
    assert.equal(P(d).ok, true);
    d.until('R', 'R', (s) => s.won, 'về lửa trại', { max: 10 });
    d.expectWon(at('V03'));
  });
  it('V04 Ghi nhớ (Chơi một mình: mỗi lúc một nhân vật)', () => {
    const d = new Driver([createGame(LEVELS, at('V04')), createClientEngine({ levels: LEVELS, startIndex: at('V04') })], { solo: true });
    walk(d, 'bear', 290); d.hold('', '', 4.2); assert.equal(P(d).t, 0);
    walk(d, 'tiger', 375); hop(d, 'R', 630); assert.equal(P(d).in, '2');
    walk(d, 'tiger', 582); hop(d, 'L', 430); assert.equal(P(d).in, '20');
    walk(d, 'tiger', 478); hop(d, 'R', 730); assert.equal(P(d).in, '203');
    walk(d, 'tiger', 682); hop(d, 'L', 530);
    assert.equal(P(d).ok, true);
    walk(d, 'bear', 870); d.until('', 'R', (s) => s.won, 'Hổ tới lửa trại', { max: 6 });
    d.expectWon(at('V04'));
  });
  it('màn cũ (Tutorial, World 1) không có puzzle mới: snapshot không mang `pz`', () => {
    const d = pair(LEVELS, 0);
    assert.equal('pz' in d.s, false);
  });
});
