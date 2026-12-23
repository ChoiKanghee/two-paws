'use strict';
// World 1 mở rộng (mockup V6, docs/WORLD1-EXPANSION-V6.md). Hai loại test, đọc kết quả riêng:
//   [chơi trọn]  chỉ input thật từ đầu màn tới lửa trại — không đặt vị trí, checkpoint, cổng hay trạng thái thắng.
//   [thành phần] có đặt trạng thái (bắt đầu ở một trạm) để thử một tình huống riêng — không chứng minh màn chơi được từ đầu.
// Chơi trọn bản thường, hai chế độ, hai engine song song: levels.test.js và engine-parity.test.js (cùng lời giải tests/helpers/solutions.js).
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const { levels } = require('./helpers/solutions');

const LEVELS = require('../public/levels.js');

const W1 = LEVELS.filter((l) => l.group === 'adventure'), at = (id) => LEVELS.findIndex((l) => l.id === id);
const stops = (L) => [...L.cp.map((x, i) => ({ x, spawn: L.spawns[i], save: true })), ...L.pass.map((x, i) => ({ x, spawn: L.passSpawns[i], save: false }))].sort((a, b) => a.x - b.x);
const SPEC = { 'W1-01': [12530, 14, 6], 'W1-02': [12370, 14, 8], 'W1-03': [12370, 14, 8], 'W1-04': [12370, 14, 8], 'W1-05': [13220, 15, 9] };
const nStage = (s) => s.cpHit.filter(Boolean).length + s.ps.filter(Boolean).length;
// Chạy lời giải trọn màn với móc sau mỗi tick.
function playAll(L, { mode = 'solo', gems = false, after, engine } = {}) {
  const i = LEVELS.indexOf(L), e = engine || createGame(undefined, i), d = new Driver([e], { solo: mode === 'solo' }), tick = d.tick.bind(d);
  if (after) d.tick = (...a) => { tick(...a); after(d); };
  levels(mode, { gems })[i].run(d);
  return d;
}
// Đứng ở trạm thứ k (đặt trạng thái: chỉ dùng cho test [thành phần]).
function atStop(L, k) {
  const e = createClientEngine({ startIndex: LEVELS.indexOf(L) });
  if (k) e.run(`{ const a = stops().slice(0, ${k}); a.forEach((q) => { if (q.cp >= 0) cpHit[q.cp] = true; else psHit[q.ps] = true; }); checkpoint = true; spawn(bear, true); spawn(tiger, true); cpSnap = puzzleState(); }`);
  return e;
}

describe('World 1 mở rộng: số liệu màn đúng bản duyệt', () => {
  it('5 màn · 71 khu · 39 checkpoint · 62.860 px', () => {
    const got = Object.fromEntries(W1.map((L) => [L.id, [Math.max(...L.floors.map((f) => f.x + f.w)), L.cams.length, L.cp.length]]));
    assert.deepEqual(got, SPEC);
    assert.deepEqual(Object.values(got).reduce((a, v) => a.map((x, i) => x + v[i]), [0, 0, 0]), [62860, 71, 39]);
  });
  for (const L of W1) it(`${L.id}: mỗi khu có tên, gợi ý, câu nhẹ; trạm xếp đúng thứ tự; id vật phẩm và puzzle không trùng`, () => {
    for (const k of ['zoneNames', 'hints', 'nudges']) { assert.equal(L[k].length, L.cams.length, k); assert.ok(L[k].every(Boolean), k); }
    const st = stops(L); assert.equal(st.length, L.cams.length - 1);
    st.forEach((q, k) => assert.ok(q.x - 48 < L.cams[k] + 948 && q.x > L.cams[k + 1], `trạm ${k + 1} phải với tới được từ khu ${k + 1} và nằm trong khu ${k + 2}`));
    for (const a of [L.items, L.puzzles || []]) assert.equal(new Set(a.map((q) => q.id)).size, a.length);
  });
  for (const L of W1) it(`${L.id}: mọi nút nhập mã và nút trên cao đều có mặt đứng đúng độ cao (mockup thiếu gốc cây ở hai khu mật mã)`, () => {
    const stand = (q) => [...L.plat, ...L.walls].some((p) => p.y === q.y && p.x < q.x + q.w && p.x + p.w > q.x);
    for (const q of [...(L.puzzles || []).flatMap((p) => p.pads), ...L.pads, ...L.slamPads]) if ((q.y ?? 400) !== 400) assert.ok(stand(q), JSON.stringify(q));
  });
});

describe('[chơi trọn] World 1: input thật từ đầu màn tới lửa trại', () => {
  for (const L of W1) {
    it(`${L.id}: nhặt đủ pha lê, giải đủ puzzle, không chết; tổng điểm đúng và không cộng lại`, () => {
      const d = playAll(L, { gems: true }), s = d.s, g = s.ledger;
      d.expectWon(LEVELS.indexOf(L));
      assert.deepEqual(Object.keys(g.got).sort(), L.items.map((q) => q.id).sort());
      assert.equal(g.score.bear + g.score.tiger, 100 * L.items.length);
      assert.equal(g.score.team, (L.puzzles || []).reduce((a, q) => a + q.reward, 0));
    });
    it(`${L.id}: Retry ngay sau MỖI checkpoint vẫn thắng, giữ điểm và vật phẩm, trạng thái cổng không mất`, () => {
      let n = 0, retried = 0;
      const d = playAll(L, { gems: true, after: (dd) => {
        const a = dd.s, k = a.cpHit.filter(Boolean).length;
        if (k <= n) return; n = k;
        dd.retry(); retried++;
        const b = dd.s; assert.deepEqual(b.ledger, a.ledger); assert.deepEqual([b.lv, b.sw, b.cpHit, b.ps, b.pz && b.pz.map((p) => p.ok)], [a.lv, a.sw, a.cpHit, a.ps, a.pz && a.pz.map((p) => p.ok)]);
      } });
      assert.equal(retried, L.cp.length); d.expectWon(LEVELS.indexOf(L));
      assert.equal(Object.keys(d.s.ledger.got).length, L.items.length);
    });
    it(`${L.id}: đi qua trạm không bị giật vị trí; trạm mở đúng thứ tự; không ai lọt vào vật rắn`, () => {
      let last = null, st = 0, n = 0;
      playAll(L, { after: (d) => {
        const s = d.s, k = nStage(s); assert.ok(k === st || k === st + 1, 'nhảy trạm'); st = k;
        if (last) for (const w of ['bear', 'tiger']) if (!(w === 'tiger' && s.riding !== last.riding)) { const dx = Math.abs(s[w].x - last[w].x); assert.ok(dx <= 6.5, `${w} dời ${dx.toFixed(1)} px trong một tick ở khu ${k + 1}`); }   // Dash 560/120 = 4,7 + bè 1,1
        last = s; n++;
      } });
      assert.equal(st, L.cams.length - 1); assert.ok(n > 5000);
    });
  }
});

describe('[thành phần] World 1: trạm, hồi sinh, không kẹt', () => {
  for (const L of W1) {
    it(`${L.id}: chỗ hồi sinh của mọi trạm nằm trên đất, trong khu, ngoài gai / nước / vật rắn; đứng yên 6 giây không chết`, () => {
      stops(L).forEach((q, k) => {
        const e = atStop(L, k + 1), lo = L.cams[k + 1];
        for (const [x, w, h] of [[q.spawn[0], 62, 88], [q.spawn[1], 40, 48]]) {
          assert.ok(x >= lo && x + w <= lo + 960, `trạm ${k + 1} ngoài khung`);
          assert.ok(L.floors.some((f) => x >= f.x && x + w <= f.x + f.w), `trạm ${k + 1} không trên đất`);
          const hit = (z) => x < z.x + z.w && x + w > z.x;
          assert.ok(![].concat(L.spikes || [], L.water || []).some(hit), `trạm ${k + 1} chạm gai / nước`);
          assert.ok(!L.walls.some((z) => hit(z) && z.y + z.h > 400 - h && z.y < 400), `trạm ${k + 1} trong vật rắn`);
        }
        for (let i = 0; i < 720; i++) e.step(1 / 120);
        assert.equal(e.snapshot().deathCount, 0, `chết khi đứng yên ở trạm ${k + 1}`);
      });
    });
    it(`${L.id}: không ai một mình mở được trạm kế (nhảy, kỹ năng liên tục 12 giây ở từng khu)`, () => {
      for (let k = 0; k < L.cams.length; k++) for (const who of ['bear', 'tiger']) {
        const e = atStop(L, k);
        for (let i = 0; i < 1440; i++) { e.input(who, [false, true, false], i % 156 === 0 || i % 156 === 42, i % 156 === 84); e.step(1 / 120); }
        const s = e.snapshot(); assert.equal(nStage(s), k, `${who} một mình qua khu ${k + 1}`); assert.equal(s.won, false);
      }
    });
    it(`${L.id}: chết sau trạm bất kỳ → hồi sinh ở đúng trạm đó, bạn đồng hành không bị kéo theo`, () => {
      for (let k = 1; k < L.cams.length; k++) {
        const e = atStop(L, k), bx = e.snapshot().bear.x;
        e.run("kill(tiger, 'thử')"); for (let i = 0; i < 150; i++) e.step(1 / 120);
        const s = e.snapshot(); assert.equal(s.tiger.dead, 0); assert.ok(s.tiger.x >= L.cams[k] - 1 && s.tiger.x < L.cams[k] + 960, `trạm ${k}`); assert.ok(Math.abs(s.bear.x - bx) < 1);
      }
    });
    it(`${L.id}: cố đi ngược lại thì dừng ở đầu khu, không rơi, không kẹt`, () => {
      for (let k = 1; k < L.cams.length; k++) {
        const e = atStop(L, k);
        for (let i = 0; i < 240; i++) { for (const w of ['bear', 'tiger']) e.input(w, [true, false, false], i % 90 === 0, false); e.step(1 / 120); }
        const s = e.snapshot(); assert.equal(s.deathCount, 0); assert.ok(s.bear.x >= L.cams[k] + 7 && s.tiger.x >= L.cams[k] + 7, `khu ${k + 1}: ${s.bear.x} / ${s.tiger.x}`);
      }
    });
  }
  // Mọi cửa hẹn giờ: một bạn qua rồi cửa đóng giữa hai người → bạn bên kia đứng nút MỞ LẠI là đón được (không cần Retry).
  for (const L of W1) L.obstacles.forEach((q, i) => {
    if (q.type !== 'tgate' || !/\|p\d+$/.test(q.open)) return;
    for (const first of ['bear', 'tiger']) it(`${L.id} cửa hẹn giờ o${i}: ${first} qua trước, cửa đóng, vẫn đón được bạn`, () => {
      const k = L.cams.filter((x) => x <= q.x).length - 1, e = atStop(L, k), other = first === 'bear' ? 'tiger' : 'bear', back = L.pads[+q.open.match(/\|p(\d+)$/)[1]];
      const fx = back.x + back.w + 10, fw = first === 'bear' ? 62 : 40, top = Math.min(400, ...L.walls.filter((z) => z.y > 200 && z.x < fx + fw && z.x + z.w > fx).map((z) => z.y));   // đứng ngay sau nút (trên khối thấp nếu có)
      e.run(`${other}.x = ${q.x - 88}; ${other}.y = ground - ${other}.h; ${first}.x = ${fx}; ${first}.y = ${top} - ${first}.h;`);
      for (let j = 0; j < 60; j++) e.step(1 / 120);
      assert.equal(e.snapshot().ob[i].open, false);
      const w = first === 'bear' ? 31 : 20, go = (who, dir) => { e.input(who, [dir < 0, dir > 0, false], false, false); };
      for (let j = 0; j < 240; j++) { const c = e.snapshot()[first].x + w, t = back.x + back.w / 2; go(first, Math.abs(c - t) < 3 ? 0 : t - c); go(other, 1); e.step(1 / 120); }
      assert.ok(e.snapshot()[other].x > q.x + q.w, `${other} không qua được: ${e.snapshot()[other].x - q.x}`);
    });
  });
});

describe('World 1: camera bám hai nhân vật (public/game.js, chỉ để vẽ)', () => {
  const cam = (i) => { const e = createClientEngine({ startIndex: i }); e.run('var __t = 1000; performance.now = () => __t;'); return e; };
  for (const L of W1) it(`${L.id} [chơi trọn]: không lộ ngoài map, không khuất nhân vật, không giật khung hình`, () => {
    const e = cam(LEVELS.indexOf(L)), end = L.cams.at(-1); let n = 0, last = 0;
    e.run('updateCam()');
    playAll(L, { gems: true, engine: e, after: () => {
      if (++n % 2) return;   // 60 khung/giây
      const [x, b, t, won] = JSON.parse(e.run('__t += 1000 / 60; updateCam(); JSON.stringify([camX, bear.x, tiger.x, won])'));
      assert.ok(x >= 0 && x <= end, `camera ra ngoài map: ${x}`);
      if (!won) assert.ok(Math.min(b, t) >= x && Math.max(b + 62, t + 40) <= x + 960, `nhân vật khuất: camera ${x}, Gấu ${b}, Hổ ${t}`);
      assert.ok(Math.abs(x - last) < 14, `camera giật ${x - last}`); last = x;
    } });
  });
  it('cuộn trước khi tới trạm, đứng yên khi hai bạn đứng yên, giữ cả hai khi đi ngược hướng', () => {
    const e = cam(at('W1-01')), sim = (sec, b, t) => { for (let i = 0; i < sec * 60; i++) { e.input('bear', [b < 0, b > 0, false], false, false); e.input('tiger', [t < 0, t > 0, false], false, false); e.run('__t += 1000/60; step(1/120); step(1/120); updateCam()'); } return e.run('camX'); };
    e.run('bear.x = tiger.x = 600');
    sim(2, 0, 0); const a = e.run('camX'); assert.ok(a > 100 && e.run('stage()') === 0, `chưa qua trạm đã cuộn: ${a}`);
    assert.equal(sim(1, 0, 0), a);
    sim(2.5, -1, 1); const [x, b, t] = JSON.parse(e.run('JSON.stringify([camX, bear.x, tiger.x])'));
    assert.ok(b < 470 && t > 780 && b >= x && t + 40 <= x + 960);
    assert.ok(sim(2, -1, -1) < x - 100, 'cả hai quay lại thì camera cuộn sang trái');
  });
  it('bảng nhập mã không che bảng mã (hai bảng rộng 150 px)', () => {
    for (const L of W1) for (const q of L.puzzles || []) if (q.clue && q.board) assert.ok(Math.abs(q.board.x - (q.clue.x + q.clue.w / 2)) >= 150 || Math.abs(q.board.y - 169) > 70, `${L.id} ${q.id}`);
  });
  it('nền menu (HERO_L mượn id của World 1) vẽ được, không cần dữ liệu khu', () => {
    const e = createClientEngine(); e.run("L = HERO_L; HERO_L.id = 'W1-01'; drawScene();");
  });
  it('màn ngoài World 1 giữ camera chia đoạn như cũ', () => {
    assert.ok(LEVELS.filter((l) => l.follow).every((l) => l.group === 'adventure'));
    const e = cam(at('W2-01')); e.run('bear.x = tiger.x = 700; for (let i = 0; i < 60; i++) { __t += 1000/60; updateCam(); }');
    assert.equal(e.run('camX'), 0);
  });
});

describe('World 1: điểm chung', () => {
  it('sharedTotal = Gấu + Hổ + đội; HUD chỉ hiện một con số', () => {
    const e = createClientEngine({ startIndex: at('W1-01') }), out = [];
    e.run('var __out = []; text = (s) => { __out.push(String(s)); }; ledger.score = { bear: 10, tiger: 20, team: 30 }; drawHud();');
    out.push(...JSON.parse(e.run('JSON.stringify(__out)')));
    assert.ok(out.includes('⭐ 60'), out.join(' / ')); assert.ok(!out.some((s) => /Đội|🐻|🐯/.test(s)), out.join(' / '));
  });
});
