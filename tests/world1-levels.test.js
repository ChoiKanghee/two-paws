'use strict';
// W1-02 … W1-05: chất lượng thiết kế — không lách được câu đố phối hợp, không kẹt (softlock), không vòng chết, Retry đúng.
// Cùng phương pháp với world1.test.js: engine client (run() để đặt vị trí thử); engine server là cùng file, so khớp ở engine-parity.test.js.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const { levels } = require('./helpers/solutions');
const LEVELS = require('../public/levels.js');

const IDX = Object.fromEntries(['W1-02', 'W1-03', 'W1-04', 'W1-05'].map((id) => [id, LEVELS.findIndex((l) => l.id === id)]));
const fresh = (i) => createClientEngine({ startIndex: i });
function place(e, { hit = 0, bear, tiger }) {
  e.run(`cpHit = cpList().map((_, i) => i < ${hit}); checkpoint = ${hit > 0}`);
  const put = (who, x, floor, h) => e.run(`${who}.x = ${x}; ${who}.y = ${floor - h}; ${who}.vy = 0; ${who}.grounded = true; ${who}.dead = false`);
  if (bear) put('bear', bear[0], bear[1] ?? 400, 88);
  if (tiger) put('tiger', tiger[0], tiger[1] ?? 400, 48);
}
const sim = (e, who, held, sec, ev = {}) => {
  const n = Math.round(sec * 120), other = who === 'bear' ? 'tiger' : 'bear';
  const at = (list, i) => (list || []).some((t) => Math.round(t * 120) === i);
  for (let i = 0; i < n; i++) {
    e.input(who, [held.includes('L'), held.includes('R'), false], at(ev.j, i), at(ev.s, i));
    e.input(other, [false, false, false], false, false);
    e.step(1 / 120);
  }
};
// Lưới thử của Hổ: nhảy ở j, nhảy kép sau j2, Dash ở d (giây). Trả về số lần `ok(snapshot)` đúng.
function tigerGrid(i, setup, ok, sec = 3.5) {
  let hits = 0, tried = 0;
  for (let a = 0; a <= 3; a++) for (let b = 1; b <= 5; b++) for (let c = 0; c <= 12; c++) {   // 4 × 5 × 13 = 260 tổ hợp
    const j = a / 10, j2 = b / 10, d = c / 10;
    const e = fresh(i); setup(e);
    sim(e, 'tiger', 'R', sec, { j: [j, j + j2], s: [j + d] });
    tried++; if (ok(e.snapshot())) hits++;
  }
  return { hits, tried };
}
const spam = (sec) => { const ev = { j: [], s: [] }; for (let t = 0; t < sec; t += 1.3) { ev.j.push(t, t + 0.35); ev.s.push(t + 0.7); } return ev; };

describe('W1-02…W1-05: chung cho mỗi màn', () => {
  for (const [id, i] of Object.entries(IDX)) {
    const L = LEVELS[i];
    it(`${id}: mỗi vị trí hồi sinh nằm trong khung nhìn đoạn đó, trên đất, không trên cầu/gai/nước`, () => {
      const list = (v) => (v ? (Array.isArray(v) ? v : [v]) : []);
      const bad = [...list(L.spikes), ...list(L.water), ...list(L.bridges)];
      assert.equal(L.spawns.length, L.cp.length);
      L.spawns.forEach(([bx, tx], k) => {
        const [lo, hi] = [L.cams[k + 1], L.cams[k + 1] + 960];
        assert.ok(bx >= lo && tx >= lo && bx + 62 <= hi && tx + 40 <= hi, `spawn ${k + 1} ngoài khung [${lo},${hi}]`);
        for (const [x, w] of [[bx, 62], [tx, 40]]) {
          assert.ok(L.floors.some((f) => x >= f.x && x + w <= f.x + f.w), `spawn ${k + 1} không trên đất`);
          assert.ok(!bad.some((z) => x < z.x + z.w && x + w > z.x), `spawn ${k + 1} chạm cầu/gai/nước`);
        }
      });
    });
    it(`${id}: không vòng chết — đứng yên 6 giây ở đầu màn và ở từng chỗ hồi sinh không chết`, () => {
      const starts = [null, ...L.spawns];
      starts.forEach((sp, k) => {
        const e = fresh(i);
        if (sp) place(e, { hit: k, bear: [sp[0]], tiger: [sp[1]] });
        sim(e, 'bear', '', 6);
        assert.equal(e.snapshot().deathCount, 0, `chết khi đứng yên ở chỗ ${k}`);
      });
    });
    it(`${id}: Hổ một mình (nhảy + nhảy kép + Dash liên tục 60 giây) không mở hết checkpoint, không thắng`, () => {
      const e = fresh(i);
      sim(e, 'tiger', 'R', 60, spam(60));
      const s = e.snapshot();
      assert.equal(s.won, false); assert.ok(!s.cpHit.every(Boolean));
    });
    it(`${id}: Gấu một mình (nhảy + dậm liên tục 60 giây) không mở hết checkpoint, không thắng`, () => {
      const e = fresh(i);
      sim(e, 'bear', 'R', 60, spam(60));
      const s = e.snapshot();
      assert.equal(s.won, false); assert.ok(!s.cpHit.every(Boolean));
    });
    // Chèn Retry Checkpoint ngay khi checkpoint k vừa mở, rồi chạy tiếp lời giải: vẫn thắng.
    for (const mode of ['coop', 'solo']) for (let k = 0; k < L.cp.length; k++) {
      it(`${id} ${mode}: Retry ngay sau checkpoint ${k + 1} vẫn thắng`, () => {
        const d = new Driver([fresh(i)], { solo: mode === 'solo' });
        const orig = d.until.bind(d); let done = false;
        d.until = (...a) => { orig(...a); if (!done && d.s.cpHit[k]) { done = true; d.retry(); } };
        levels(mode)[i].run(d);
        d.expectWon(i);
      });
    }
  }
});

describe('W1-02 "Hổ đừng nhảy!": không có đường tắt', () => {
  const i = IDX['W1-02'];
  it('khu A: Gấu không chui lọt khe hẹp khi chưa gạt cần', () => {
    const e = fresh(i);
    sim(e, 'bear', 'R', 6, { j: [0.5, 1.5, 2.5, 3.5, 4.5] });
    assert.ok(e.snapshot().bear.x + 62 <= 331, `Gấu lọt khe: ${e.snapshot().bear.x}`);
  });
  it('khu B: Gấu một mình đứng trên bệ không đi được (bệ chỉ chạy khi có người giữ nút)', () => {
    const e = fresh(i);
    place(e, { hit: 1, bear: [1040, 400], tiger: [870, 400] });
    sim(e, 'bear', '', 3);
    assert.ok(e.snapshot().bear.x < 1100 && !e.snapshot().cpHit[1]);
  });
  it('khu C: Hổ không nhảy/Dash qua dải chông dưới trần thấp khi không ai giữ nút', () => {
    const { hits, tried } = tigerGrid(i, (e) => place(e, { hit: 2, bear: [1715], tiger: [1858] }),
      (s) => s.tiger.x > 2260 && s.deathCount === 0);
    assert.ok(tried > 200); assert.equal(hits, 0, `${hits}/${tried} lần lọt`);
  });
  it('khu D: Hổ không qua cửa khi chưa có hộp và Gấu trên hai nút', () => {
    const e = fresh(i);
    place(e, { hit: 3, bear: [2565], tiger: [3190] });
    e.run('lvOn[1] = true');
    sim(e, 'tiger', 'R', 4, spam(4));
    assert.ok(e.snapshot().tiger.x + 40 <= 3291, `Hổ lọt cửa: ${e.snapshot().tiger.x}`);
  });
});

describe('W1-03 "Gấu dậm nhẹ thôi!": không có đường tắt, sàn gỗ', () => {
  const i = IDX['W1-03'];
  it('khu A: Gấu dậm trên sàn gỗ thì sàn vỡ, Gấu rơi và hồi sinh (không kẹt)', () => {
    const e = fresh(i);
    place(e, { bear: [430], tiger: [60] });
    e.run('bear.y = 400 - 88');
    sim(e, 'bear', '', 0.6, { j: [0.01] }); sim(e, 'bear', '', 0.01, { s: [0] }); sim(e, 'bear', '', 4);
    const s = e.snapshot();
    assert.ok(s.deathCount >= 1 && !s.bear.dead);
  });
  it('khu A: Gấu không qua cổng khi Hổ chưa gạt cần (bục cần gạt quá cao cho Gấu)', () => {
    const e = fresh(i);
    place(e, { bear: [725], tiger: [60] });
    sim(e, 'bear', 'R', 5, spam(5));
    const s = e.snapshot();
    assert.ok(!s.lv[0] && s.bear.x + 62 <= 801, `Gấu lọt cổng: ${s.bear.x}`);
  });
  it('khu B: Hổ trong giếng tự nhảy kép không với tới cần gạt (cần Gấu dậm bập bênh)', () => {
    const e = fresh(i);
    place(e, { hit: 1, bear: [865], tiger: [1379] });
    for (let k = 0; k < 6; k++) sim(e, 'tiger', '', 1, { j: [0.05, 0.3], s: [0.5] });
    assert.equal(e.snapshot().lv[1], false);
  });
  it('khu D: lỡ chuyến bệ (bệ đang ở bờ xa) mà vẫn bước tới thì rơi, hồi sinh ở checkpoint 3, không kẹt', () => {
    const e = fresh(i);
    place(e, { hit: 3, bear: [2565], tiger: [2600] });
    e.run('obs[9].t = 1; obs[9].wait = 99');
    sim(e, 'bear', 'R', 3);
    sim(e, 'bear', '', 3);
    const s = e.snapshot();
    assert.ok(s.deathCount >= 1 && !s.bear.dead && s.bear.x < 2660, `Gấu: ${JSON.stringify(s.bear)}`);
  });
});

describe('W1-04 "Đợi nhau một chút": không có đường tắt', () => {
  const i = IDX['W1-04'];
  it('khu A: Gấu không qua khe 300 khi chưa có cầu', () => {
    const e = fresh(i);
    sim(e, 'bear', 'R', 4, { j: [1.0, 1.3, 1.6] });
    assert.ok(e.snapshot().deathCount >= 1 || e.snapshot().bear.x < 330);
  });
  it('khu B: Hổ một mình không lên nổi vách cao 300 (nhảy kép + Dash)', () => {
    const { hits, tried } = tigerGrid(i, (e) => { place(e, { hit: 1, bear: [865], tiger: [1180] }); e.run('obs[0].wait = 99'); },
      (s) => s.tiger.x > 1300 && s.tiger.y + 48 <= 101);
    assert.equal(hits, 0, `${hits}/${tried} lần Hổ lên vách`);
  });
  it('khu B: Gấu một mình đứng thang không lên (cần Hổ giữ nút)', () => {
    const e = fresh(i);
    place(e, { hit: 1, bear: [1175], tiger: [870] });
    sim(e, 'bear', '', 3);
    assert.ok(e.snapshot().bear.y + 88 > 390);
  });
  it('khu C: Gấu một mình không qua cầu 1 (rời nút là cầu biến mất)', () => {
    const e = fresh(i);
    place(e, { hit: 2, bear: [1830], tiger: [1720] });
    sim(e, 'bear', 'R', 3, { j: [0.6] });
    assert.ok(e.snapshot().deathCount >= 1 || e.snapshot().bear.x < 2140);
  });
  it('khu D: Gấu không leo lên gờ cao nếu không đẩy hộp làm bậc', () => {
    const e = fresh(i);
    place(e, { hit: 3, bear: [2950], tiger: [2565] });
    e.run('boxObj.x = 2680');
    sim(e, 'bear', 'R', 4, { j: [0.1, 0.8, 1.5, 2.2, 2.9] });
    assert.equal(e.snapshot().pad[6], false);
  });
  it('khu D: Hổ không qua cửa khi Gấu chưa đứng GẤU NẶNG', () => {
    const e = fresh(i);
    place(e, { hit: 3, bear: [2565], tiger: [3150] });
    sim(e, 'tiger', 'R', 4, spam(4));
    assert.ok(e.snapshot().tiger.x + 40 <= 3301);
  });
});

describe('W1-05 "Không ai bị bỏ lại": không có đường tắt', () => {
  const i = IDX['W1-05'];
  it('khu A: Hổ không tự qua nước 520 bằng nhảy kép + Dash (mọi thời điểm, nhiều chỗ lấy đà)', () => {
    let hits = 0;
    for (const start of [20, 120, 205]) {
      hits += tigerGrid(i, (e) => place(e, { bear: [0], tiger: [start] }), (s) => s.tiger.x > 770 && s.deathCount === 0).hits;
    }
    assert.equal(hits, 0, `${hits} lần Hổ tự qua nước`);
  });
  it('khu B: Hổ một mình không bay qua vực 680 (cầu chỉ hiện khi có người giữ nút)', () => {
    const { hits, tried } = tigerGrid(i, (e) => place(e, { hit: 1, bear: [865], tiger: [905] }),
      (s) => s.tiger.x > 1690 && s.deathCount === 0);
    assert.equal(hits, 0, `${hits}/${tried}`);
  });
  it('khu C: Hổ không qua cổng khi Gấu chưa dậm công tắc', () => {
    const e = fresh(i);
    place(e, { hit: 2, bear: [1715], tiger: [2200] });
    sim(e, 'tiger', 'R', 4, spam(4));
    assert.ok(e.snapshot().tiger.x + 40 <= 2451);
  });
  it('khu D: Gấu không qua khe 160 khi Hổ chưa gạt cần', () => {
    let crossed = 0;
    for (let j = 0; j <= 0.4; j += 0.05) {
      const e = fresh(i);
      place(e, { hit: 3, bear: [2930], tiger: [2565] });
      sim(e, 'bear', 'R', 2.5, { j: [j] });
      if (e.snapshot().bear.x > 3165 && e.snapshot().deathCount === 0) crossed++;
    }
    assert.equal(crossed, 0);
  });
  it('khu E: Hổ không qua cửa khi Gấu chưa đứng GẤU GIỮ', () => {
    const e = fresh(i);
    place(e, { hit: 4, bear: [3415], tiger: [3860, 220] });
    sim(e, 'tiger', 'R', 4, spam(4));
    assert.ok(e.snapshot().tiger.x + 40 <= 3951);
  });
});
