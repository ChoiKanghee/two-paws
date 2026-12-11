'use strict';
// Gameplay v2 · M5: W2-01 "Bí mật dưới lòng đất" (vertical slice). Lời giải bằng input thật ở tests/helpers/w2-solution.js.
// Lời giải chạy HAI engine song song (server game-core + client public/*.js), so snapshot sau mỗi tick.
// Kiểm tra: cấu trúc màn (3 checkpoint, đủ 3 puzzle, vật phẩm, mini game tùy chọn); về lửa trại ở coop và solo; đường phụ và cân bằng điểm;
// Retry ngay sau từng checkpoint vẫn thắng và không nhân điểm; Coin Rush trong màn (hủy, chơi hết, không chặn đường); không lách được câu đố bắt buộc;
// không vòng chết ở chỗ hồi sinh.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const { w2Solution } = require('./helpers/w2-solution');
const LEVELS = require('../public/levels.js');

const I = LEVELS.findIndex((l) => l.id === 'W2-01');
const L = LEVELS[I];
const pair = (opt) => new Driver([createGame(undefined, I), createClientEngine({ startIndex: I })], opt);
const fresh = () => createClientEngine({ startIndex: I });
const views = () => L.cams.map((x) => [x, x + 960]);

describe('W2-01: cấu trúc màn', () => {
  it('thuộc World 2 (nhóm w2), là màn đầu nhóm, mở đủ 3 kỹ năng', () => {
    assert.equal(L.group, 'w2'); assert.equal(L.world, 2);
    assert.equal(LEVELS.findIndex((l) => l.group === 'w2'), I);
    assert.deepEqual(L.skills, ['slam', 'dj', 'dash']);
  });
  it('3 checkpoint, mỗi cờ nằm trong khung nhìn của đoạn trước và đoạn sau; đích trong khung cuối', () => {
    assert.equal(L.cp.length, 3); assert.equal(L.cams.length, 4); assert.equal(L.spawns.length, 3);
    const v = views();
    L.cp.forEach((x, k) => {
      for (const [lo, hi] of [v[k], v[k + 1]]) assert.ok(x - 48 <= hi - 43 && x + 48 >= lo + 43, `cờ ${k + 1} ngoài khung`);   // vùng cờ (±48) chạm khoảng tâm Gấu đứng được
    });
    assert.ok(L.goal >= v[3][0] && L.goal + 31 <= v[3][1], 'đích ngoài khung cuối');
  });
  it('đủ 3 loại puzzle (mật mã, cân, ghi nhớ), id riêng; vật phẩm id riêng, có rương chung và mảnh ghép mở đường phụ', () => {
    assert.deepEqual(L.puzzles.map((p) => p.type), ['code', 'scale', 'memory']);
    assert.equal(new Set(L.puzzles.map((p) => p.id)).size, 3);
    assert.equal(new Set(L.items.map((it) => it.id)).size, L.items.length);
    assert.ok(L.items.some((it) => it.kind === 'chest' && it.who === 'both'));
    const pi = L.items.findIndex((it) => it.kind === 'piece');
    assert.ok(L.bridges.some((b) => b.show === 'g' + pi), 'mảnh ghép phải mở một cầu');
  });
  it('pha lê riêng chia đều: Gấu và Hổ mỗi vai 4 viên, cùng tổng điểm', () => {
    const sum = (who) => L.items.filter((it) => it.who === who).reduce((a, it) => a + (it.score ?? 100), 0);
    assert.equal(L.items.filter((it) => it.who === 'bear').length, 4);
    assert.equal(L.items.filter((it) => it.who === 'tiger').length, 4);
    assert.equal(sum('bear'), sum('tiger'));
  });
  it('Coin Rush: vùng vào ở khu C (trước cờ 3); đấu trường nằm sau đích, ngoài mọi khung nhìn của đường chính', () => {
    const m = L.mini, v = views();
    assert.ok(m.x >= v[2][0] && m.x + m.w <= v[2][1] && m.x + m.w < L.cp[2] - 48, 'vùng vào phải ở khu C, không chạm vùng cờ 3');
    for (const [, hi] of v) assert.ok(m.arena > hi, 'đấu trường lọt vào khung nhìn đường chính');
  });
  it('mỗi chỗ hồi sinh nằm trong khung nhìn, trên đất, không ở làn đá rơi, vùng Coin Rush hay nút puzzle', () => {
    const v = views(), rocks = L.obstacles.find((o) => o.type === 'rocks');
    const bad = [...rocks.lanes.map((x) => ({ x: x - 17, w: 34 })), { x: L.mini.x, w: L.mini.w }, ...L.puzzles.flatMap((p) => p.pads || [])];
    L.spawns.forEach(([bx, tx], k) => {
      const [lo, hi] = v[k + 1];
      assert.ok(bx >= lo + 12 && tx >= lo + 12 && bx + 62 <= hi - 12 && tx + 40 <= hi - 12, `spawn ${k + 1} ngoài khung`);
      for (const [x, w] of [[bx, 62], [tx, 40]]) assert.ok(!bad.some((z) => x < z.x + z.w && x + w > z.x), `spawn ${k + 1} chạm vùng nguy hiểm/nút`);
    });
  });
});

describe('W2-01: lời giải bằng input thật (server + client cùng kết quả mỗi tick)', () => {
  for (const mode of ['coop', 'solo']) {
    it(`${mode}: đường chính tới lửa trại, không ai hồi sinh, ba puzzle đều thưởng đội một lần`, () => {
      const d = pair({ solo: mode === 'solo' });
      w2Solution(mode).segs.forEach((f) => f(d));
      d.expectWon(I);
      const g = d.s.ledger;
      assert.deepEqual(Object.keys(g.solved).sort(), ['w2a-code', 'w2a-mem', 'w2a-scale']);
      assert.equal(g.score.team, 300);
      assert.equal(g.score.bear, 400, 'pha lê 🐻 nằm trên đường chính');
    });
    it(`${mode}: đi cả đường phụ: Gấu 400 = Hổ 400, rương chung + 3 puzzle = 500 điểm đội`, () => {
      const d = pair({ solo: mode === 'solo' });
      w2Solution(mode, { extras: true }).segs.forEach((f) => f(d));
      d.expectWon(I);
      assert.deepEqual(d.s.ledger.score, { bear: 400, tiger: 400, team: 500 });
      assert.equal(Object.keys(d.s.ledger.got).length, L.items.length);
    });
  }
  for (const mode of ['coop', 'solo']) for (let k = 0; k < 3; k++) {
    it(`${mode}: Retry ngay sau checkpoint ${k + 1} vẫn thắng; điểm không đổi qua Retry`, () => {
      const d = pair({ solo: mode === 'solo' });
      const segs = w2Solution(mode, { extras: true }).segs;
      segs.slice(0, k + 1).forEach((f) => f(d));
      const before = JSON.stringify(d.s.ledger);
      d.retry();
      assert.equal(JSON.stringify(d.s.ledger), before, 'Retry làm đổi sổ điểm');
      d.hold('', '', 0.2);
      const opt = w2Solution(mode).segs;   // vật phẩm đã nhặt không hiện lại: đi tiếp bằng đường chính
      opt.slice(k + 1).forEach((f) => f(d));
      assert.equal(d.s.won, true);
      const was = JSON.parse(before).score, now = d.s.ledger.score;
      assert.ok(now.bear >= was.bear && now.tiger >= was.tiger, 'điểm bị mất sau Retry');
      assert.equal(now.team, k >= 1 ? 500 : 300, 'thưởng đội bị cộng lại hoặc mất');   // rương chung nằm ở khu B (đường phụ)
    });
  }
});

describe('W2-01: Coin Rush tùy chọn trong màn', () => {
  // Vào ván ở khu C: cả hai đứng trong vùng vào; thoát bằng ô THOÁT (không thưởng), bước ra rồi vào lại, đứng yên hết 30 giây.
  const rush = (d) => {
    const m = L.mini;
    const enter = () => { const sol = w2Solution('coop'), stop = (s) => s.mn.ph !== 'idle'; sol.walk(d, 'bear', m.x + 25, 'Gấu vào vùng Coin Rush', { hopOn: false, stop }); sol.walk(d, 'tiger', m.x + m.w - 25, 'Hổ vào vùng Coin Rush', { hopOn: false, stop }); };
    enter();
    d.until('', '', (s) => s.mn.ph === 'run', 'vào ván, hết đếm ngược', { max: 6 });
    assert.ok(d.s.bear.x >= m.arena && d.s.tiger.x >= m.arena, 'không ở đấu trường');
    const sol = w2Solution('coop');
    sol.walk(d, 'bear', m.arena + m.exit.x + 40, 'Gấu ra ô THOÁT', { hopOn: false, stop: (s) => s.mn.ph === 'idle' });
    sol.walk(d, 'tiger', m.arena + m.exit.x + 70, 'Hổ ra ô THOÁT', { hopOn: false, stop: (s) => s.mn.ph === 'idle' });
    d.until('', '', (s) => s.mn.ph === 'idle', 'thoát ván', { max: 3 });
    assert.equal(d.s.ledger.minis['w2a-rush'], undefined, 'thoát mà vẫn ghi kết quả');
    assert.ok(d.s.bear.x >= m.x && d.s.bear.x < m.x + m.w, 'không về lại chỗ vào');
    sol.walk(d, 'bear', m.x - 60, 'Gấu bước ra khỏi vùng', { hopOn: false }); d.hold('', '', 0.1);
    enter();
    d.until('', '', (s) => s.mn.ph === 'end', 'chơi hết 30 giây', { max: 40 });
    d.until('', '', (s) => s.mn.ph === 'idle', 'về chỗ vào', { max: 5 });
    const r = d.s.ledger.minis['w2a-rush'], g = d.s.ledger;   // đứng yên: Gấu xuất hiện ngay trên xu 🐻 nên vẫn có vài xu
    assert.ok(r && r.solo === 0);
    assert.deepEqual(g.mini, { bear: r.b * 10, tiger: r.t * 10 });
    assert.deepEqual(g.wins, { bear: Number(r.b > r.t), tiger: Number(r.t > r.b) });
  };
  it('coop: vào ván sau khi mở giếng, thoát rồi chơi lại hết giờ; về đúng khu C rồi đi tiếp tới lửa trại', () => {
    const d = pair();
    w2Solution('coop', { rush }).segs.forEach((f) => f(d));
    d.expectWon(I);
    assert.equal(d.s.cpHit.length, 3);
  });
  it('không vào Coin Rush vẫn thắng (đã kiểm ở lời giải đường chính); sau cờ 3 vùng vào nằm ngoài khung nhìn', () => {
    const d = pair();
    const segs = w2Solution('coop').segs;
    segs.slice(0, 3).forEach((f) => f(d));
    const [lo] = [L.cams[3]];
    assert.ok(L.mini.x + L.mini.w < lo + 12, 'vùng vào còn trong khung nhìn khu D');
  });
});

// ---- không lách được câu đố bắt buộc ----
const sim = (e, who, held, sec, ev = {}) => {
  const n = Math.round(sec * 120), other = who === 'bear' ? 'tiger' : 'bear';
  const at = (list, i) => (list || []).some((t) => Math.round(t * 120) === i);
  for (let i = 0; i < n; i++) {
    e.input(who, [held.includes('L'), held.includes('R'), false], at(ev.j, i), at(ev.s, i));
    e.input(other, [false, false, false], false, false);
    e.step(1 / 120);
  }
};
const spam = (sec) => { const ev = { j: [], s: [] }; for (let t = 0; t < sec; t += 1.3) { ev.j.push(t, t + 0.35); ev.s.push(t + 0.7); } return ev; };
function place(e, { hit = 0, bear, tiger, solved = [] }) {
  e.run(`cpHit = cpList().map((_, i) => i < ${hit}); checkpoint = ${hit > 0}`);
  for (const k of solved) e.run(`pz[${k}].ok = true`);
  const put = (who, x, floor, h) => e.run(`${who}.x = ${x}; ${who}.y = ${floor - h}; ${who}.vy = 0; ${who}.grounded = true; ${who}.dead = false`);
  if (bear) put('bear', bear[0], bear[1] ?? 400, 88);
  if (tiger) put('tiger', tiger[0], tiger[1] ?? 400, 48);
}

describe('W2-01: không lách, không kẹt', () => {
  it('Hổ một mình (nhảy + nhảy kép + Dash liên tục 60 giây) không mở hết checkpoint, không thắng', () => {
    const e = fresh(); sim(e, 'tiger', 'R', 60, spam(60));
    const s = e.snapshot(); assert.equal(s.won, false); assert.ok(!s.cpHit.every(Boolean));
  });
  it('Gấu một mình (nhảy + dậm liên tục 60 giây) không mở hết checkpoint, không thắng', () => {
    const e = fresh(); sim(e, 'bear', 'R', 60, spam(60));
    const s = e.snapshot(); assert.equal(s.won, false); assert.ok(!s.cpHit.every(Boolean));
  });
  it('A: Gấu không qua cổng khi Hổ chưa gạt cần (đẩy hộp, nhảy liên tục 20 giây)', () => {
    const e = fresh(); sim(e, 'bear', 'R', 20, spam(20));
    assert.ok(e.snapshot().bear.x + 62 <= 830, 'Gấu lọt qua cổng');
  });
  it('B: Gấu không qua vách hai phòng khi chưa giải mật mã', () => {
    const e = fresh(); place(e, { hit: 1, bear: [1100], tiger: [1700] }); sim(e, 'bear', 'R', 20, spam(20));
    assert.ok(e.snapshot().bear.x + 62 <= 1230);
  });
  it('C: Hổ trong giếng không chạm được cần gạt bằng nhảy/nhảy kép/Dash (cân chưa giải: thang khóa; giải rồi nhưng không ai đứng bệ trái)', () => {
    for (const solved of [[], [1]]) {
      let hits = 0;
      for (let a = 0; a <= 3; a++) for (let b = 1; b <= 6; b++) for (let c = 0; c <= 8; c++) {
        const e = fresh(); place(e, { hit: 2, tiger: [2367], bear: [1760], solved });
        const j = a / 10, j2 = b / 10;
        sim(e, 'tiger', ['', 'L', 'R'][c % 3], 2.5, { j: [j, j + j2], s: [j + c / 10] });
        if (e.snapshot().lv[1]) hits++;
      }
      assert.equal(hits, 0, `Hổ tự chạm cần gạt giếng (solved=${solved})`);
    }
  });
  it('C: cân chưa giải thì Gấu đứng bệ trái không nâng được Hổ (thang khóa)', () => {
    const e = fresh(); place(e, { hit: 2, bear: [2249, 330], tiger: [2367] });
    sim(e, 'bear', '', 6);
    const s = e.snapshot(); assert.equal(s.lv[1], false); assert.equal(s.ob[1].t, 0);
  });
  it('C: cân chỉ giải khi Gấu một bên, Hổ bên có tảng đá (đổi chỗ / cõng nhau không giải)', () => {
    const tries = [[2160, 2040], [2030, 2045], [2140, 2150]];   // [x Gấu, x Hổ]: đổi chỗ · cả hai bên trái · cả hai bên phải
    for (const [bx, tx] of tries) {
      const e = fresh(); place(e, { hit: 2, bear: [bx], tiger: [tx] }); sim(e, 'bear', '', 2);
      assert.equal(e.snapshot().pz[1].ok, false, `giải sai cách: Gấu ${bx}, Hổ ${tx}`);
    }
    const e = fresh(); place(e, { hit: 2, bear: [2024], tiger: [2145] }); sim(e, 'bear', '', 1);
    assert.equal(e.snapshot().pz[1].ok, true);
  });
  it('D: Gấu không lên được tầng trên khi Hổ chưa gạt cần (nhảy liên tục 20 giây, cửa ghi nhớ đã mở)', () => {
    const e = fresh(); place(e, { hit: 3, bear: [3110], tiger: [2600], solved: [2] }); sim(e, 'bear', 'R', 20, spam(20));
    const s = e.snapshot(); assert.equal(s.crk[0], false); assert.ok(s.bear.y + 88 > 300, 'Gấu lên tầng trên');
  });
  it('D: Hổ một mình trên tầng trên không xuống hầm, không tới lửa trại (sàn nứt chỉ vỡ khi Gấu dậm)', () => {
    const e = fresh(); place(e, { hit: 3, bear: [2600], tiger: [3240, 260], solved: [2] });
    sim(e, 'tiger', 'R', 15, spam(15));
    const s = e.snapshot(); assert.equal(s.crk[0], false); assert.ok(s.tiger.y + 48 <= 262, 'Hổ lọt xuống hầm');
  });
  it('không vòng chết: đứng yên 8 giây ở đầu màn và ở từng chỗ hồi sinh không chết', () => {
    [null, ...L.spawns].forEach((sp, k) => {
      const e = fresh();
      if (sp) place(e, { hit: k, bear: [sp[0]], tiger: [sp[1]] });
      sim(e, 'bear', '', 8);
      assert.equal(e.snapshot().deathCount, 0, `chết khi đứng yên ở chỗ ${k}`);
    });
  });
  it('đá rơi: có báo trước; trú dưới mái đá suốt 15 giây không chết', () => {
    const e = fresh(); place(e, { hit: 2, bear: [1869], tiger: [1880] });
    let warned = false;
    for (let i = 0; i < 15 * 120; i++) { sim(e, 'bear', '', 1 / 120); if (e.snapshot().ob[0].ph === 1) warned = true; }
    assert.ok(warned); assert.equal(e.snapshot().deathCount, 0);
  });
});
