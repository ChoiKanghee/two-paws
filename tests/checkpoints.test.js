'use strict';
// Luật checkpoint: muốn qua màn phải mở HẾT checkpoint (cả hai cùng đứng trong vùng cờ); hồi sinh ở checkpoint đã mở xa nhất.
// Mỗi bài chạy song song game-core (Online) và public/game.js (Local/Solo) và so sánh snapshot sau từng tick.
// Màn có nhiều checkpoint được dựng riêng cho test (createGame(levels) và createClientEngine({ levels })); 5 màn thật chỉ có một cờ mỗi màn.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');

const pair = (levels) => new Driver(levels ? [createGame(levels), createClientEngine({ levels })] : [createGame(), createClientEngine()]);
// Hổ tới vùng cờ cx trước, Gấu bước vào: đủ hai người thì cờ bật.
const openCheckpoint = (d, cx, i) => {
  d.until('', 'R', (s) => s.tiger.x + 20 >= cx - 20, `Hổ tới cờ ${i + 1}`);
  d.until('R', '', (s) => s.cpHit[i], `Gấu bước vào cờ ${i + 1}`);
};

describe('5 màn thật: một checkpoint mỗi màn, phải mở mới qua màn', () => {
  it('màn 1: về tới nhà mà chưa mở cờ thì chưa thắng, có thông báo; mở cờ rồi về lại thì thắng', () => {
    const d = pair();
    // các bước đầu của lời giải màn 1 (gạt cần), nhưng bỏ qua cờ
    d.hold('R', '', 1.0);
    d.hold('', 'R', 0.3);
    d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
    d.until('', 'R', (s) => s.leverOn, 'Hổ bật lên bục và chạm cần gạt', { max: 3, jt: true });
    assert.equal(d.s.checkpoint, false);
    // cả hai chạy thẳng về nhà, không dừng ở cờ
    d.until('R', 'R', (s) => s.notice.startsWith('Chưa mở hết checkpoint'), 'cả hai tới nhà', { max: 15 });
    assert.equal(d.s.won, false, 'chưa mở cờ thì không được thắng');
    assert.equal(d.s.notice, 'Chưa mở hết checkpoint (0/1)!');
    d.hold('', '', 1.0);
    assert.equal(d.s.won, false, 'đứng đợi ở nhà cũng không thắng');
    // quay lại cờ: Hổ tới trước, Gấu bước vào
    d.until('', 'L', (s) => s.tiger.x + 20 <= 700, 'Hổ quay lại vùng cờ');
    d.until('L', '', (s) => s.checkpoint, 'Gấu quay lại: cờ bật');
    assert.deepEqual(d.s.cpHit, [true]);
    d.until('R', 'R', (s) => s.won, 'cả hai về nhà lần nữa', { max: 15 });
    assert.equal(d.s.deathCount, 0);
  });
});

describe('màn nhiều checkpoint (màn dựng riêng cho test)', () => {
  const flat = { name: 'test-phẳng', hint: '', cp: [200, 450, 700] };

  it('đếm cờ, báo tiến độ, và chỉ thắng khi mở đủ', () => {
    const d = pair([flat]);
    assert.deepEqual(d.s.cpHit, [false, false, false]);
    openCheckpoint(d, 200, 0);
    assert.equal(d.s.notice, 'Checkpoint 1/3 đã kích hoạt!');
    openCheckpoint(d, 450, 1);
    assert.equal(d.s.notice, 'Checkpoint 2/3 đã kích hoạt!');
    assert.deepEqual(d.s.cpHit, [true, true, false]);
    // còn thiếu cờ thứ ba: cả hai về nhà (đi qua và không dừng ở cờ 3 cùng nhau) vẫn chưa thắng
    d.until('', 'R', (s) => s.tiger.x + 20 >= 880, 'Hổ về nhà');
    d.until('R', '', (s) => s.bear.x + 31 >= 845, 'Gấu về nhà', { max: 15 });
    assert.equal(d.s.won, false);
    assert.equal(d.s.notice, 'Chưa mở hết checkpoint (2/3)!');
    // quay lại mở cờ thứ ba rồi về nhà
    d.until('', 'L', (s) => s.tiger.x + 20 <= 720, 'Hổ quay lại cờ 3');
    d.until('L', '', (s) => s.cpHit[2], 'Gấu bước vào cờ 3', { max: 10 });
    assert.deepEqual(d.s.cpHit, [true, true, true]);
    d.until('R', 'R', (s) => s.won, 'về nhà khi đã đủ cờ', { max: 15 });
  });

  it('hồi sinh ở checkpoint đã mở xa nhất, và cờ vẫn giữ nguyên sau khi chết', () => {
    const pit = { name: 'test-vực', hint: '', cp: [200, 450], pit: { x: 600, w: 80 } };
    const d = pair([pit]);
    openCheckpoint(d, 200, 0);
    openCheckpoint(d, 450, 1);
    // Hổ chạy xuống vực
    d.until('', 'R', (s) => s.tiger.dead > 0, 'Hổ rơi xuống vực', { max: 6 });
    assert.equal(d.s.deathCount, 1);
    d.hold('', '', 1.2);
    const s = d.s;
    assert.equal(s.tiger.dead, 0, 'Hổ đã hồi sinh');
    assert.ok(Math.abs(s.tiger.x - 460) < 2, `Hổ hồi sinh ở cờ thứ hai (x≈460), thực tế x=${s.tiger.x}`);
    assert.deepEqual(s.cpHit, [true, true], 'cờ không bị mất khi chết');
  });

  it('chỉ mới mở cờ đầu thì hồi sinh ở cờ đầu', () => {
    const pit = { name: 'test-vực', hint: '', cp: [200, 450], pit: { x: 600, w: 80 } };
    const d = pair([pit]);
    openCheckpoint(d, 200, 0);
    d.until('', 'R', (s) => s.tiger.dead > 0, 'Hổ rơi xuống vực', { max: 6 });
    d.hold('', '', 1.2);
    assert.ok(Math.abs(d.s.tiger.x - 210) < 2, `Hổ hồi sinh ở cờ đầu (x≈210), thực tế x=${d.s.tiger.x}`);
    assert.deepEqual(d.s.cpHit, [true, false]);
  });
});
