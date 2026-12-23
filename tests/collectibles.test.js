'use strict';
// Gameplay v2 · M2: vật phẩm, sổ điểm (ledger), luật nhặt cùng tick, chống farm (hồi sinh / Retry Checkpoint), lượt mới (chơi lại / sang màn), snapshot.
// Mỗi test chạy HAI engine song song (server game-core + client public/*.js) với cùng input và so snapshot sau mỗi tick: kết quả nhặt/điểm phải khớp từng tick.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');

const ALL = ['slam', 'dj', 'dash'];
const lv = (extra = {}) => ({ id: 'IT', group: 'tutorial', name: 'items', hint: '', cp: 860, skills: ALL, ...extra });
function pair(levels, startIndex = 0) {
  const d = new Driver([createGame(levels, startIndex), createClientEngine({ levels, startIndex })]);
  d.L = levels;
  return d;
}
const led = (d) => d.s.ledger;

describe('nhặt vật phẩm (engine/server quyết định)', () => {
  it('"any": ai chạm trước người đó nhận; nhặt một lần, vật phẩm biến mất', () => {
    const d = pair([lv({ items: [{ id: 'b1', kind: 'berry', x: 300, y: 380 }] })]);
    d.until('R', '', (s) => s.ledger.got.b1, 'Gấu chạm quả rừng', { max: 3 });
    assert.equal(led(d).got.b1, 'bear');
    assert.deepEqual(led(d).score, { bear: 10, tiger: 0, team: 0 });
    assert.deepEqual([led(d).items.bear, led(d).items.tiger], [1, 0]);
    d.hold('', 'R', 2);   // Hổ đi qua đúng chỗ đó: không còn gì để nhặt
    assert.deepEqual(led(d).score, { bear: 10, tiger: 0, team: 0 });
  });

  it('vật phẩm riêng vai: Gấu đi xuyên qua "tiger" không nhặt được, Hổ nhặt được; "bear" ngược lại', () => {
    const d = pair([lv({ items: [{ id: 'c', kind: 'crystal', x: 300, y: 380, who: 'tiger' }, { id: 'h', kind: 'honey', x: 500, y: 380, who: 'bear' }] })]);
    d.hold('', 'R', 1.6);   // Hổ đi trước qua cả hai
    d.hold('R', '', 3);     // rồi Gấu
    assert.equal(led(d).got.c, 'tiger');
    assert.equal(led(d).got.h, 'bear');
    assert.deepEqual(led(d).score, { bear: 50, tiger: 100, team: 0 });
  });

  it('kho báu chung "both": một người không mở được; đủ hai người thì điểm vào quỹ đội, không cộng điểm cá nhân', () => {
    const d = pair([lv({ items: [{ id: 'chest', kind: 'chest', x: 420, y: 380, who: 'both' }] })]);
    d.until('R', '', (s) => s.bear.x >= 390, 'Gấu đứng cạnh rương', { max: 3 });
    d.hold('', '', 1);
    assert.equal(led(d).got.chest, undefined, 'Gấu một mình đã mở được kho báu chung');
    d.until('', 'R', (s) => s.ledger.got.chest, 'Hổ tới: mở kho báu', { max: 4 });
    assert.equal(led(d).got.chest, 'team');
    assert.deepEqual(led(d).score, { bear: 0, tiger: 0, team: 200 });
    assert.equal(led(d).items.team, 1);
  });

  it('cùng một tick cả hai chạm: chỉ MỘT người nhận, người có tâm gần hơn; kết quả như nhau ở mọi lần chạy', () => {
    const level = lv({ start: [280, 285], items: [{ id: 'x', kind: 'coin', x: 300, y: 385 }] });
    for (let k = 0; k < 2; k++) {
      const d = pair([level]);
      d.tick('', '', false, false);
      assert.equal(led(d).got.x, 'tiger');   // tâm Hổ (305, 376) gần (300, 385) hơn tâm Gấu (311, 356)
      assert.deepEqual(led(d).score, { bear: 0, tiger: 20, team: 0 });
      assert.equal(led(d).items.bear + led(d).items.tiger, 1);
    }
  });

  it('cùng tick, khoảng cách bằng nhau: theo thứ tự vật phẩm (chẵn → Gấu, lẻ → Hổ), không thưởng đôi', () => {
    const it0 = { id: 'e', kind: 'coin', x: 300, y: 366 }, it1 = { id: 'o', kind: 'coin', x: 300, y: 366 };
    const d0 = pair([lv({ start: [269, 280], items: [it0] })]);
    d0.tick('', '', false, false);
    assert.equal(led(d0).got.e, 'bear');
    const d1 = pair([lv({ start: [269, 280], items: [{ id: 'far', kind: 'coin', x: 900, y: 380 }, it1] })]);
    d1.tick('', '', false, false);
    assert.equal(led(d1).got.o, 'tiger');
    assert.equal(led(d1).score.bear + led(d1).score.tiger, 20);
  });
});

describe('chống farm điểm', () => {
  it('hồi sinh: giữ điểm đã kiếm, vật phẩm không hiện lại; số lần chết tính riêng từng vai', () => {
    const d = pair([lv({ items: [{ id: 'b', kind: 'berry', x: 260, y: 385 }], water: { x: 330, w: 200 } })]);
    d.until('', 'R', (s) => s.ledger.got.b, 'Hổ nhặt quả', { max: 3 });
    d.until('', 'R', (s) => s.tiger.dead, 'Hổ rơi xuống nước', { max: 3 });
    d.until('', '', (s) => !s.tiger.dead, 'Hổ hồi sinh', { max: 3 });
    assert.deepEqual(led(d).score, { bear: 0, tiger: 10, team: 0 });
    assert.deepEqual(led(d).deaths, { bear: 0, tiger: 1 });
    d.hold('', 'R', .5);   // đi lại qua chỗ cũ: không nhặt lần hai
    assert.equal(led(d).score.tiger, 10);
  });

  it('Retry Checkpoint: vật phẩm nhặt trước và SAU checkpoint đều giữ, không nhặt lại được', () => {
    const d = pair([lv({ cp: [400, 860], items: [{ id: 'a', kind: 'coin', x: 250, y: 385 }, { id: 'b', kind: 'honey', x: 560, y: 385 }] })]);
    d.until('R', 'R', (s) => s.cpHit[0], 'cả hai tới checkpoint 1', { max: 5 });
    d.until('R', 'R', (s) => s.ledger.got.b, 'nhặt mật ong sau checkpoint', { max: 4 });
    const before = JSON.stringify(led(d).score);
    d.retry();
    assert.equal(JSON.stringify(led(d).score), before, 'Retry làm đổi điểm');
    assert.ok(led(d).got.a && led(d).got.b, 'Retry làm vật phẩm hiện lại');
    d.hold('R', 'R', 1.5);   // đi lại qua chỗ mật ong
    assert.equal(JSON.stringify(led(d).score), before, 'nhặt lại được sau Retry');
  });

  it('Retry khi chưa có checkpoint: về đầu màn nhưng giữ sổ, vật phẩm đã nhặt không hiện lại', () => {
    const d = pair([lv({ items: [{ id: 'b', kind: 'berry', x: 300, y: 380 }] })]);
    d.until('R', '', (s) => s.ledger.got.b, 'nhặt', { max: 3 });
    d.retry();
    assert.equal(d.s.bear.x, 130, 'không về đầu màn');
    assert.deepEqual(led(d).score, { bear: 10, tiger: 0, team: 0 });
    d.hold('R', '', 1.5);
    assert.equal(led(d).score.bear, 10, 'nhặt lại được sau Retry');
  });

  it('chơi lại cả màn (reset) là lượt mới: sổ về 0, vật phẩm hiện lại; sang màn mới cũng về 0', () => {
    const levels = [lv({ items: [{ id: 'b', kind: 'berry', x: 300, y: 380 }] }), lv({ id: 'IT2', items: [{ id: 'z', kind: 'coin', x: 600, y: 380 }] })];
    const d = pair(levels);
    d.until('R', '', (s) => s.ledger.got.b, 'nhặt', { max: 3 });
    for (const e of d.engines) e.reset();
    assert.deepEqual(led(d).score, { bear: 0, tiger: 0, team: 0 });
    assert.equal(led(d).got.b, undefined);
    d.until('R', '', (s) => s.ledger.got.b, 'nhặt lại sau khi chơi lại cả màn', { max: 3 });
    d.until('R', 'R', (s) => s.won, 'về đích', { max: 8 });
    d.next();
    assert.deepEqual(led(d).score, { bear: 0, tiger: 0, team: 0 });
  });

  it('thưởng đội theo cấu hình (checkpoint, về đích) chỉ trả một lần, Retry không trả lại', () => {
    const d = pair([lv({ cp: [400, 700], goal: 800, bonus: { cp: 30, win: 50 } })]);
    d.until('R', 'R', (s) => s.cpHit[0], 'checkpoint 1', { max: 5 });
    assert.equal(led(d).score.team, 30);
    d.retry(); d.hold('R', 'R', .3); d.retry();
    assert.equal(led(d).score.team, 30);
    d.until('R', '', (s) => s.bear.x >= 650, 'Gấu tới cờ 2', { max: 5 });
    d.until('', 'R', (s) => s.cpHit[1], 'Hổ tới cờ 2', { max: 5 });
    d.until('R', 'R', (s) => s.won, 'về đích', { max: 8 });
    assert.equal(led(d).score.team, 30 + 30 + 50);
  });
});

describe('snapshot, tín hiệu, màn cũ', () => {
  it('snapshot mang sổ điểm (bản sao, không chia sẻ tham chiếu) và loadState dựng lại đúng', () => {
    const levels = [lv({ items: [{ id: 'b', kind: 'berry', x: 300, y: 380 }] })];
    const d = pair(levels);
    d.until('R', '', (s) => s.ledger.got.b, 'nhặt', { max: 3 });
    const snap = d.s;
    snap.ledger.score.bear = 999;   // sửa bản sao không được ảnh hưởng engine
    assert.equal(led(d).score.bear, 10);
    const c = createClientEngine({ levels });
    c.run(`loadState(${JSON.stringify(d.s)})`);
    assert.deepEqual(c.snapshot().ledger, led(d));
  });

  it('tín hiệu "g0": mảnh ghép đã nhặt mở cửa đường bí mật (và giữ qua Retry)', () => {
    const d = pair([lv({ cp: [250, 860], items: [{ id: 'p', kind: 'piece', x: 400, y: 250 }], walls: [{ x: 600, y: 0, w: 24, h: 400, on: '!g0' }] })]);   // mảnh ghép lơ lửng: phải nhảy mới lấy được
    d.until('R', 'R', (s) => s.cpHit[0], 'checkpoint', { max: 4 });
    d.hold('', 'R', 2);
    assert.ok(!led(d).got.p && d.s.tiger.x + 40 <= 600.01, 'cửa chưa có mảnh ghép mà đã qua được');
    d.until('', 'L', (s) => s.tiger.x <= 385, 'Hổ quay lại dưới mảnh ghép', { max: 3 });
    d.hold('', '', .01, false, true); d.hold('', '', .6);
    assert.equal(led(d).got.p, 'tiger');
    d.retry();
    d.until('', 'R', (s) => s.tiger.x > 640, 'qua cửa sau khi có mảnh ghép (kể cả sau Retry)', { max: 4 });
  });

  // World 1 mở rộng: cả 5 màn có pha lê nên đều có sổ điểm; màn không có vật phẩm/puzzle/mini (Tutorial) vẫn không mang sổ.
  it('màn không tính điểm (Tutorial) không mang sổ trong snapshot; cả 5 màn World 1 có sổ', () => {
    const { levels } = require('./helpers/solutions');
    const LV = require('../public/levels.js');
    const d = new Driver([createGame()]);
    levels('coop').forEach((l, i) => {
      if (i > 0) d.next(); l.run(d); d.expectWon(i);
      const scoredLv = !!(LV[i].items || LV[i].puzzles || LV[i].mini || LV[i].bonus);
      assert.equal('ledger' in d.s, scoredLv, `${LV[i].id}: sổ điểm trong snapshot không khớp việc màn có tính điểm`);
    });
    assert.deepEqual(LV.slice(0, levels('coop').length).filter((L) => L.items).map((L) => L.id), ['W1-01', 'W1-02', 'W1-03', 'W1-04', 'W1-05']);
    assert.deepEqual(LV.slice(0, levels('coop').length).filter((L) => L.puzzles).map((L) => L.id), ['W1-02', 'W1-03', 'W1-05']);
  });
});
