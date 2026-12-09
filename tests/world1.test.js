'use strict';
// W1-01 "Tin nhau nào!": chất lượng thiết kế — không lách được câu đố, không kẹt (softlock), hồi sinh và Retry đúng.
// Chạy trên engine client (có run() để đặt vị trí thử); engine server là cùng một file nên đã được so khớp ở engine-parity.test.js.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const { levels } = require('./helpers/solutions');

const W1 = 8;
const W1_SOLUTION = (mode) => levels(mode)[W1].run;
const fresh = () => createClientEngine({ startIndex: W1 });
// Đặt trạng thái thử: hit = số checkpoint đã mở; bear/tiger = [x, đứng trên sàn y]
function place(e, { hit = 0, bear, tiger }) {
  e.run(`cpHit = cpList().map((_, i) => i < ${hit}); checkpoint = ${hit > 0}`);
  const put = (who, x, floor, h) => e.run(`${who}.x = ${x}; ${who}.y = ${floor - h}; ${who}.vy = 0; ${who}.grounded = true; ${who}.dead = false`);
  if (bear) put('bear', bear[0], bear[1] ?? 400, 88);
  if (tiger) put('tiger', tiger[0], tiger[1] ?? 400, 48);
}
const sim = (e, who, held, sec, ev = {}) => {
  // ev: { t: [jump times], s: [skill times] } (giây) cho nhân vật `who`; nhân vật kia đứng yên.
  const n = Math.round(sec * 120), other = who === 'bear' ? 'tiger' : 'bear';
  const at = (list, i) => (list || []).some((t) => Math.round(t * 120) === i);
  for (let i = 0; i < n; i++) {
    e.input(who, [held.includes('L'), held.includes('R'), false], at(ev.j, i), at(ev.s, i));
    e.input(other, [false, false, false], false, false);
    e.step(1 / 120);
  }
};
const dead = (e) => e.snapshot().deathCount;

describe('W1-01: không có đường tắt', () => {
  it('Gấu một mình không qua được tường cao đầu màn (cần Hổ gạt cần hiện bậc)', () => {
    const e = fresh();
    for (const jt of [0, 0.3, 0.6, 1.0]) {   // thử nhiều nhịp nhảy khi đi tới tường
      e.setLevel(W1);
      const ev = { j: [jt, jt + 0.6, jt + 1.2, jt + 1.8, jt + 2.4, jt + 3, jt + 3.6, jt + 4.2] };
      sim(e, 'bear', 'R', 8, ev);
      assert.ok(e.snapshot().bear.x < 425, `Gấu lọt qua tường: x=${e.snapshot().bear.x}`);
    }
  });
  it('Hổ một mình lên được bục cao nhưng không mở được checkpoint hay thắng', () => {
    const e = fresh();
    // chạy phải, nhảy + nhảy kép + dash luân phiên liên tục trong 60 giây
    const ev = { j: [], s: [] };
    for (let t = 0; t < 60; t += 1.3) { ev.j.push(t, t + 0.35); ev.s.push(t + 0.7); }
    sim(e, 'tiger', 'R', 60, ev);
    const s = e.snapshot();
    assert.equal(s.won, false);
    assert.ok(!s.cpHit.every(Boolean), 'một nhân vật không thể mở hết checkpoint');
  });
  it('khu B: Hổ một mình không bay qua nổi vực 680 dù dùng nhảy kép + Dash (cầu chỉ hiện khi có người giữ nút)', () => {
    let crossed = 0, tried = 0;
    for (let j = 0; j <= 0.3; j += 0.05) for (let d = 0.3; d <= 0.9; d += 0.05) for (let j2 = 0.1; j2 <= 0.4; j2 += 0.1) {
      const e = fresh();
      place(e, { hit: 1, bear: [775, 400], tiger: [893, 400] });
      sim(e, 'tiger', 'R', 3.5, { j: [j, j + j2], s: [d] });
      const s = e.snapshot(); tried++;
      if (s.tiger.x > 1595 && !s.tiger.dead && s.deathCount === 0) crossed++;
    }
    assert.ok(tried > 100);
    assert.equal(crossed, 0, `${crossed}/${tried} lần Hổ tự bay qua vực`);
  });
  it('khu B: Gấu một mình không qua nổi vực (cầu không hiện nếu không ai giữ nút)', () => {
    const e = fresh();
    place(e, { hit: 1, bear: [850, 400], tiger: [775, 400] });
    sim(e, 'bear', 'R', 3, { j: [0.25, 0.9, 1.6] });
    assert.ok(e.snapshot().deathCount >= 1 && e.snapshot().bear.x < 1000);
  });
  it('khu C: Hổ không tự qua được nước 520 chỉ bằng nhảy thường hoặc nhảy kép (cần Gấu cõng)', () => {
    const attempt = (events) => {
      const e = fresh();
      place(e, { hit: 2, bear: [1612, 400], tiger: [1925, 400] });
      sim(e, 'tiger', 'R', 3.5, events);
      const s = e.snapshot();
      return s.tiger.x > 2490 && s.deathCount === 0;
    };
    for (let j = 0; j <= 0.25; j += 0.05) {
      assert.equal(attempt({ j: [j] }), false, 'nhảy thường qua được nước?');
      for (let j2 = 0.1; j2 <= 0.5; j2 += 0.1) assert.equal(attempt({ j: [j, j + j2] }), false, 'nhảy kép qua được nước?');
      for (let d = 0.1; d <= 0.9; d += 0.1) assert.equal(attempt({ j: [j], s: [j + d] }), false, 'nhảy + Dash qua được nước?');
    }
  });
  it('khu C: tổ hợp nhảy + nhảy kép + Dash (mọi thứ tự/thời điểm, có và không có đà) cũng không qua được nước 520', () => {
    const attempt = (events, start) => {
      const e = fresh();
      place(e, { hit: 2, bear: [1612, 400], tiger: [start, 400] });
      sim(e, 'tiger', 'R', 3.5, events);
      const s = e.snapshot();
      return s.tiger.x > 2490 && s.deathCount === 0;
    };
    let n = 0;
    for (const start of [1700, 1850, 1925]) for (let j = 0; j <= 0.3; j += 0.1) for (let j2 = 0.1; j2 <= 0.5; j2 += 0.1) for (let d = 0; d <= 1.2; d += 0.1) {
      n++;
      assert.equal(attempt({ j: [j, j + j2], s: [j + d] }, start), false, `vượt nước: start=${start} j=${j} j2=${j2} dash=${j + d}`);
    }
    assert.ok(n > 500);
  });
  it('khu D: cổng chỉ mở khi Gấu dậm công tắc — Hổ không nhảy qua nổi cổng cao', () => {
    const e = fresh();
    place(e, { hit: 3, bear: [2490, 400], tiger: [2750, 335] });
    const ev = { j: [0, 0.5, 1.0, 1.5], s: [0.3, 0.8, 1.3] };
    sim(e, 'tiger', 'R', 2.5, ev);
    assert.ok(e.snapshot().tiger.x < 2800, `Hổ lọt qua cổng: ${e.snapshot().tiger.x}`);
  });
  it('khu D: Gấu một mình không qua khe 160 (không có cầu khi cần gạt chưa gạt)', () => {
    let crossed = 0;
    for (let j = 0; j <= 0.4; j += 0.05) {
      const e = fresh();
      place(e, { hit: 3, bear: [2830, 400], tiger: [2490, 400] });
      e.run('swOn[0] = true');   // coi như cổng đã mở
      sim(e, 'bear', 'R', 2.5, { j: [j] });
      const s = e.snapshot();
      if (s.bear.x > 3070 && s.deathCount === 0) crossed++;
    }
    assert.equal(crossed, 0);
  });
});

describe('W1-01: không kẹt (softlock) và hồi sinh', () => {
  // Chạy lời giải đầy đủ nhưng chèn `inject(d, k)` ngay khi checkpoint thứ k vừa mở (k = 0, 1, 2).
  const runWith = (inject, mode = 'coop') => {
    const d = new Driver([fresh()], { solo: mode === 'solo' });
    const done = new Set();
    const origUntil = d.until.bind(d);
    d.until = (...a) => {
      origUntil(...a);
      const hits = d.s.cpHit;
      hits.forEach((h, k) => { if (h && !done.has(k)) { done.add(k); inject(d, k); } });
    };
    W1_SOLUTION(mode)(d);
    return d;
  };
  for (const k of [0, 1, 2]) {
    it(`Retry Checkpoint ngay sau checkpoint ${k + 1}: vẫn chơi tiếp và thắng, không tăng số lần chết`, () => {
      const d = runWith((dd, i) => {
        if (i !== k) return;
        dd.retry();
        // Sau Retry ở checkpoint 3 Hổ hồi sinh phía trước Gấu: cho Hổ đi tới sát cổng trước để lời giải (vốn bắt đầu với Hổ ngồi trên đầu Gấu) khỏi vô tình cõng
        if (k === 2) dd.until('', 'R', (s) => s.tiger.x >= 2750, 'Hổ đi tới trước', { max: 3 });
      });
      d.expectWon(W1);
    });
  }
  it('Gấu rơi xuống vực (cầu không hiện) → hồi sinh ở checkpoint, màn vẫn hoàn thành được', () => {
    const d = runWith((dd, k) => {
      if (k !== 0) return;
      dd.until('R', '', (s) => s.deathCount === 1, 'Gấu rơi xuống vực', { max: 8 });   // không ai giữ nút → không có cầu
      dd.until('', '', (s) => !s.bear.dead && s.bear.x < 905 && s.tiger.x < 905, 'cả hai hồi sinh ở khu A', { max: 4 });
    });
    const s = d.s;
    assert.equal(s.won, true);
    assert.equal(s.deathCount, 1);
  });
  it('Hổ rơi xuống nước → hồi sinh trên bờ trái, màn vẫn hoàn thành được', () => {
    const d = runWith((dd, k) => {
      if (k !== 1) return;
      dd.until('', 'R', (s) => s.deathCount === 1, 'Hổ rơi xuống nước', { max: 10 });
      dd.until('', '', (s) => !s.tiger.dead && s.tiger.x < 1700, 'Hổ hồi sinh', { max: 4 });
    });
    assert.equal(d.s.won, true);
  });
  it('mỗi vị trí hồi sinh nằm trong khung nhìn đoạn đó và trên đất', () => {
    const e = fresh();
    const L = e.run('L');
    L.spawns.forEach(([bx, tx], k) => {
      const [lo, hi] = [L.cams[k + 1], L.cams[k + 1] + 960];
      assert.ok(bx >= lo && tx >= lo && bx + 62 <= hi && tx + 40 <= hi, `spawn ${k + 1} nằm ngoài khung nhìn [${lo},${hi}]`);
      const onFloor = (x) => L.floors.some((f) => x >= f.x && x + 40 <= f.x + f.w);
      assert.ok(onFloor(bx) && onFloor(tx), `spawn ${k + 1} không đứng trên đất`);
    });
  });
  it('camera chia đoạn: nhân vật không quay lại được khu trước khi checkpoint đã mở', () => {
    const e = fresh();
    place(e, { hit: 2, bear: [1650, 400], tiger: [1700, 400] });
    sim(e, 'bear', 'L', 4);
    assert.ok(e.snapshot().bear.x >= 1590, `Gấu lùi ra khỏi khung: ${e.snapshot().bear.x}`);
  });
  it('khóa cầu: Hổ rời nút khi Gấu đang trên cầu thì Gấu chỉ rơi và hồi sinh (không kẹt vĩnh viễn)', () => {
    const e = fresh();
    place(e, { hit: 1, bear: [850, 400], tiger: [872, 400] });   // Hổ đứng lên nút trái
    const d = new Driver([e]);
    d.until('R', '', (s) => s.pad[0] && s.bear.x > 1100, 'Gấu ra giữa cầu', { max: 6 });
    d.until('', 'L', (s) => !s.pad[0], 'Hổ rời nút', { max: 3 });
    d.until('', '', (s) => s.deathCount >= 1, 'Gấu rơi và hồi sinh', { max: 6 });
    d.until('', '', (s) => !s.bear.dead && s.bear.x < 905, 'Gấu quay lại bờ trái', { max: 3 });
  });
});

describe('W1-01: camera (phần vẽ trong public/game.js)', () => {
  it('sau khi mở checkpoint, khung vẽ trượt dần sang đoạn mới rồi dừng đúng mép (không đứng yên ở đoạn cũ)', () => {
    const e = createClientEngine({ startIndex: W1 });
    e.run('var __t = 1000; performance.now = () => __t;');   // đồng hồ giả: mỗi khung hình 16,7 ms
    const frame = () => e.run('__t += 16.7; step(1/120); step(1/120); updateMotion(1/60); draw();');
    for (let i = 0; i < 20; i++) frame();
    assert.equal(e.run('camX'), 0);
    e.run('bear.x = 770; tiger.x = 800;');   // cả hai vào vùng cờ 1
    const seen = [];
    for (let i = 0; i < 120; i++) { frame(); seen.push(e.run('camX')); }
    assert.ok(e.run('cpHit[0]'), 'cờ 1 đã mở');
    assert.ok(seen[5] > 0 && seen[5] < 755, `đang trượt (camX=${seen[5]})`);
    assert.ok(seen.every((v, i) => i === 0 || v >= seen[i - 1]), 'trượt một chiều, không giật lùi');
    assert.equal(seen[119], 755, 'dừng đúng mép trái của khung đoạn 2');
  });
});
