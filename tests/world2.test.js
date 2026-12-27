'use strict';
// World 2 hoàn chỉnh (W2-01 … W2-05): kiểm tra chung cho mọi màn + kiểm tra riêng chống lách từng màn.
// Lời giải bằng input thật ở tests/helpers/w2-solutions.js, chạy HAI engine song song (server game-core + client public/*.js), so snapshot sau mỗi tick.
// Chung: cấu trúc (khu, trạm, khung nhìn, vật phẩm chia đều, đấu trường mini game ngoài khung nhìn); về lửa trại ở coop và solo, không ai hồi sinh;
// đi cả đường phụ thì Gấu = Hổ; Retry ngay sau từng checkpoint vẫn thắng, sổ điểm không đổi; Retry sau cửa chuyển khu về checkpoint trước;
// mini game (vào / thoát / chơi hết) không chặn đường; một nhân vật một mình không thắng; không vòng chết ở mọi chỗ hồi sinh.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const SOL = require('./helpers/w2-solutions');
const { playMini } = require('./helpers/w2-mini');
const LEVELS = require('../public/levels.js');

const W2 = LEVELS.filter((l) => l.group === 'w2');
const BW = 62, TW = 40;
const ITEM_SCORE = { berry: 10, coin: 20, honey: 50, crystal: 100, chest: 200, piece: 0 };   // như engine
const pts = (it) => it.score ?? ITEM_SCORE[it.kind];

// thứ tự trạm (checkpoint + cửa chuyển khu) theo x — khớp stops() trong engine
const stopsOf = (L) => [...L.cp.map((x, k) => ({ x, cp: k, ps: -1 })), ...(L.pass || []).map((x, k) => ({ x, cp: -1, ps: k }))].sort((a, b) => a.x - b.x);
const spawnsOf = (L) => stopsOf(L).map((s) => (s.cp >= 0 ? L.spawns[s.cp] : L.passSpawns[s.ps]));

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
// Đặt trạng thái: đã qua `stage` trạm đầu, câu đố `solved` đã giải, đặt Gấu/Hổ (x trái, mặt đất y).
function place(e, { stage = 0, bear, tiger, solved = [] }) {
  e.run(`stops().forEach((s, i) => { if (i < ${stage}) { if (s.cp >= 0) cpHit[s.cp] = true; else psHit[s.ps] = true; } }); checkpoint = cpHit.some(Boolean)`);
  for (const k of solved) e.run(`pz[${k}].ok = true`);
  const put = (who, x, floor, h) => e.run(`${who}.x = ${x}; ${who}.y = ${floor - h}; ${who}.vy = 0; ${who}.grounded = true; ${who}.dead = false`);
  if (bear) put('bear', bear[0], bear[1] ?? 400, 88);
  if (tiger) put('tiger', tiger[0], tiger[1] ?? 400, 48);
}

for (const L of W2) {
  const I = LEVELS.indexOf(L), id = L.id, solve = SOL[id.replace('-', '_').toLowerCase()];
  const pair = (opt) => new Driver([createGame(undefined, I), createClientEngine({ startIndex: I })], opt);
  const fresh = () => createClientEngine({ startIndex: I });
  const views = L.cams.map((x) => [x, x + 960]);
  const st = stopsOf(L);
  const cpZone = (k) => st.findIndex((s) => s.cp === k);   // khu kết thúc bằng checkpoint k

  describe(`${id} "${L.name}": cấu trúc màn`, () => {
    it('thuộc World 2, mở đủ 3 kỹ năng, có tên và gợi ý cho từng khu', () => {
      assert.equal(L.group, 'w2'); assert.equal(L.world, 2);
      assert.deepEqual(L.skills, ['slam', 'dj', 'dash']);
      assert.equal(L.zoneNames.length, L.cams.length); assert.equal(L.hints.length, L.cams.length);
    });
    it('mỗi khu kết thúc bằng một trạm (checkpoint hoặc cửa chuyển khu), khu cuối là lửa trại; trạm nằm trong khung nhìn hai khu kề', () => {
      assert.equal(st.length, L.cams.length - 1);
      assert.equal(L.spawns.length, L.cp.length);
      st.forEach((s, k) => {
        for (const [lo, hi] of [views[k], views[k + 1]]) assert.ok(s.x - 48 <= hi - 43 && s.x + 48 >= lo + 43, `trạm ${k + 1} ngoài khung`);
      });
      const v = views[views.length - 1];
      assert.ok(L.goal >= v[0] && L.goal + 31 <= v[1], 'đích ngoài khung cuối');
    });
    it('vật phẩm và câu đố id riêng; pha lê riêng chia đều Gấu = Hổ (cùng số viên, cùng điểm)', () => {
      assert.equal(new Set(L.items.map((it) => it.id)).size, L.items.length);
      assert.equal(new Set(L.puzzles.map((p) => p.id)).size, L.puzzles.length);
      const sum = (who) => L.items.filter((it) => it.who === who).reduce((a, it) => a + pts(it), 0);
      assert.equal(L.items.filter((it) => it.who === 'bear').length, L.items.filter((it) => it.who === 'tiger').length);
      assert.equal(sum('bear'), sum('tiger'));
    });
    it('id vật phẩm / câu đố / mini game không trùng với màn khác của World 2', () => {
      const others = W2.filter((o) => o !== L);
      const ids = (o) => [...o.items.map((x) => x.id), ...o.puzzles.map((x) => x.id), ...(o.mini ? [o.mini.id] : [])];
      const mine = new Set(ids(L));
      for (const o of others) for (const x of ids(o)) assert.ok(!mine.has(x), `trùng id ${x} với ${o.id}`);
    });
    if (L.mini) it('mini game: vùng vào trong một khu, không chạm trạm; đấu trường nằm ngoài mọi khung nhìn đường chính', () => {
      const m = L.mini;
      const k = views.findIndex(([lo, hi]) => m.x >= lo && m.x + m.w <= hi);
      assert.ok(k >= 0, 'vùng vào không nằm gọn trong khung nhìn nào');
      for (const s of st) assert.ok(m.x + m.w < s.x - 48 || m.x > s.x + 48, 'vùng vào chạm trạm');
      for (const [, hi] of views) assert.ok(m.arena > hi, 'đấu trường lọt vào khung nhìn đường chính');
    });
    it('mỗi chỗ hồi sinh nằm trong khung nhìn khu sau trạm, không chạm vùng mini game hay nút câu đố', () => {
      const bad = [...(L.mini ? [{ x: L.mini.x, w: L.mini.w }] : []), ...L.puzzles.flatMap((p) => p.pads || [])];
      spawnsOf(L).forEach(([bx, tx], k) => {
        const [lo, hi] = views[k + 1];
        assert.ok(bx >= lo + 12 && tx >= lo + 12 && bx + BW <= hi - 12 && tx + TW <= hi - 12, `spawn ${k + 1} ngoài khung`);
        for (const [x, w] of [[bx, BW], [tx, TW]]) assert.ok(!bad.some((z) => x < z.x + z.w && x + w > z.x), `spawn ${k + 1} chạm vùng mini game / nút`);
      });
    });
  });

  describe(`${id}: lời giải bằng input thật (server + client cùng kết quả mỗi tick)`, () => {
    for (const mode of ['coop', 'solo']) {
      it(`${mode}: đường chính tới lửa trại, không ai hồi sinh, mọi câu đố thưởng đội đúng một lần`, () => {
        const d = pair({ solo: mode === 'solo' });
        solve().zones.forEach((f) => f(d));
        d.expectWon(I);
        assert.equal(d.s.deathCount, 0);
        assert.deepEqual(Object.keys(d.s.ledger.solved).sort(), L.puzzles.map((p) => p.id).sort());
      });
      it(`${mode}: đi cả đường phụ: nhặt hết vật phẩm, Gấu = Hổ`, () => {
        const d = pair({ solo: mode === 'solo' });
        solve({ extras: true }).zones.forEach((f) => f(d));
        d.expectWon(I);
        assert.equal(Object.keys(d.s.ledger.got).length, L.items.length);
        assert.equal(d.s.ledger.score.bear, d.s.ledger.score.tiger);
      });
    }
    for (let k = 0; k < L.cp.length; k++) {
      it(`Retry ngay sau checkpoint ${k + 1} vẫn thắng; Retry không đổi sổ điểm, không cộng lại thưởng`, () => {
        const d = pair();
        const z = cpZone(k);
        solve({ extras: true }).zones.slice(0, z + 1).forEach((f) => f(d));
        const before = JSON.stringify(d.s.ledger);
        d.retry();
        assert.equal(JSON.stringify(d.s.ledger), before, 'Retry làm đổi sổ điểm');
        d.hold('', '', 0.2);
        solve().zones.slice(z + 1).forEach((f) => f(d));   // vật phẩm đã nhặt không hiện lại: đi tiếp bằng đường chính
        assert.equal(d.s.won, true);
        const was = JSON.parse(before), now = d.s.ledger;
        assert.ok(now.score.bear >= was.score.bear && now.score.tiger >= was.score.tiger, 'điểm bị mất sau Retry');
        const team = L.puzzles.length * 100 + L.items.filter((it) => it.who === 'both' && now.got[it.id]).reduce((a, it) => a + pts(it), 0);   // rương chung chỉ tính rương đã mở
        assert.equal(now.score.team, team, 'thưởng đội bị cộng lại hoặc mất');
      });
    }
    (L.pass || []).forEach((_, k) => {
      it(`Retry sau cửa chuyển khu ${k + 1}: về checkpoint gần nhất, chơi lại khu đó vẫn thắng`, () => {
        const d = pair();
        const z = st.findIndex((s) => s.ps === k);
        const zs = solve().zones;
        zs.slice(0, z + 1).forEach((f) => f(d));
        const before = JSON.stringify(d.s.ledger);
        d.retry();
        assert.equal(JSON.stringify(d.s.ledger), before);
        assert.equal(d.s.ps[k], false, 'cửa chuyển khu vẫn tính là đã qua');
        let back = z; while (back > 0 && st[back - 1].cp < 0) back--;   // khu ngay sau checkpoint gần nhất
        d.hold('', '', 0.2);
        zs.slice(back).forEach((f) => f(d));
        assert.equal(d.s.won, true);
      });
    });
  });

  if (L.mini) describe(`${id}: mini game tùy chọn (${L.mini.type || 'coin'})`, () => {
    const zoneOf = views.findIndex(([lo, hi]) => L.mini.x >= lo && L.mini.x + L.mini.w <= hi);
    it('vào ván, (thoát giữa ván nếu có ô THOÁT,) chơi hết; ghi kết quả một lần, về đúng chỗ vào rồi đi tiếp tới lửa trại', () => {
      const d = pair();
      let rec = null;
      const S = solve({ mini: (dd) => { rec = playMini(dd, L, S.kit, { leave: true, play: 'best' }); } });
      S.zones.forEach((f) => f(d));
      d.expectWon(I);
      assert.ok(rec);
      const g = d.s.ledger;
      assert.equal(g.mini.bear + g.mini.tiger > 0 || (L.mini.type || 'coin') === 'coin', true);
      assert.ok(g.wins.bear + g.wins.tiger <= 1, 'một ván chỉ tính tối đa một trận thắng');
    });
    it('Retry sau khi chơi mini game không cho chơi lại / cộng lại điểm mini game', () => {
      const d = pair();
      const S = solve({ mini: (dd) => playMini(dd, L, S.kit) });
      let z = zoneOf; while (z < st.length && st[z].cp < 0) z++;   // tới checkpoint đầu tiên sau mini game
      S.zones.slice(0, z + 1).forEach((f) => f(d));
      const before = JSON.stringify(d.s.ledger);
      d.retry(); d.hold('', '', 0.5);
      assert.equal(JSON.stringify(d.s.ledger), before);
      assert.equal(d.s.mn.ph, 'idle');
    });
  });

  describe(`${id}: không lách, không kẹt`, () => {
    for (const who of ['bear', 'tiger']) it(`${who === 'bear' ? 'Gấu' : 'Hổ'} một mình (nhảy + kỹ năng liên tục 60 giây) không qua hết trạm, không thắng`, () => {
      const e = fresh(); sim(e, who, 'R', 60, spam(60));
      const s = e.snapshot(); assert.equal(s.won, false); assert.ok(!s.cpHit.every(Boolean));
    });
    it('không vòng chết: đứng yên 8 giây ở đầu màn và ở từng chỗ hồi sinh (checkpoint và cửa chuyển khu) không chết', () => {
      for (let k = 0; k <= st.length; k++) {
        const e = fresh();
        if (k) { place(e, { stage: k }); e.run('spawn(bear, true); spawn(tiger, true)'); }
        sim(e, 'bear', '', 8);
        assert.equal(e.snapshot().deathCount, 0, `chết khi đứng yên ở chỗ hồi sinh ${k}`);
      }
    });
    const extra = bypass()[id];
    if (extra) extra({ fresh, place, sim, spam, L });
  });
}

// ---- kiểm tra chống lách riêng từng màn (toạ độ khu: Z(k, x) = 850k + x) ----
function bypass() {   // khai báo hàm (hoisted): dùng được trong vòng lặp ở trên
  const { Z } = SOL;
  return {
  'W2-01': ({ fresh, place, sim, spam }) => {
    it('Hầm mỏ có 16 khu, 9 cờ và gợi ý cho từng khu', () => {
      const map = W2.find(l => l.id === 'W2-01');
      assert.equal(map.cams.length, 16);
      assert.equal(map.cp.length, 9);
      assert.equal(map.nudges.length, map.cams.length);
      assert.equal(map.goal, 13570);
    });
    it('Hầm mỏ: Hổ không thể lướt qua cổng nếu Gấu chưa giữ nút', () => {
      const e = fresh();
      place(e, { stage: 10, bear: [Z(10, 20)], tiger: [Z(10, 95)] });
      sim(e, 'tiger', 'R', 5, spam(5));
      assert.ok(e.snapshot().tiger.x + TW <= Z(10, 360));
    });
    it('Hầm mỏ: Gấu không qua cổng cuối khi thiếu đèn của Hổ', () => {
      const e = fresh();
      place(e, { stage: 15, bear: [Z(15, 400)], tiger: [Z(15, 65)] });
      sim(e, 'bear', 'R', 5, spam(5));
      assert.ok(e.snapshot().bear.x + BW <= Z(15, 675));
    });
    it('A: Gấu không qua cổng khi Hổ chưa gạt cần (đẩy hộp, nhảy liên tục 20 giây)', () => {
      const e = fresh(); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(0, 830));
    });
    it('B: Gấu không qua vách khi chưa giải mật mã', () => {
      const e = fresh(); place(e, { stage: 1, bear: [Z(1, 60)], tiger: [Z(1, 20)] }); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(1, 380));
    });
    it('D: Hổ không gạt được TẮT ĐÁ nếu không qua cụm đá dày (đá vẫn rơi khi cần chưa gạt)', () => {
      const e = fresh(); place(e, { stage: 3, bear: [Z(3, 20)], tiger: [Z(3, 60)] });
      sim(e, 'bear', '', 3);
      const s = e.snapshot(); assert.equal(s.lv[1], false);
    });
    it('E: Hổ một mình không mở giếng (thang đối trọng khóa tới khi cân bằng)', () => {
      const e = fresh(); place(e, { stage: 4, bear: [Z(4, 20)], tiger: [Z(4, 60)] }); sim(e, 'tiger', 'R', 20, spam(20));
      const s = e.snapshot(); assert.equal(s.lv[2], false); assert.equal(s.pz[1].ok, false);
    });
    it('F: Gấu không qua cửa đá khi chưa nhớ đúng chuỗi', () => {
      const e = fresh(); place(e, { stage: 5, bear: [Z(5, 20)], tiger: [Z(5, 70)] }); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(5, 645));
    });
    it('G: Hổ một mình trên tầng trên không xuống hầm (sàn nứt chỉ vỡ khi Gấu dậm)', () => {
      const e = fresh(); place(e, { stage: 6, bear: [Z(6, 20)], tiger: [Z(6, 480), 260], solved: [0, 1, 2] });
      sim(e, 'tiger', 'R', 15, spam(15));
      const s = e.snapshot(); assert.equal(s.crk[0], false); assert.ok(s.tiger.y + 48 <= 262, 'Hổ lọt xuống hầm');
    });
  },
  'W2-02': ({ fresh, place, sim, spam }) => {
    it('A: Gấu một mình không qua cửa hành lang dưới (Hổ chưa giữ nút)', () => {
      const e = fresh(); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(0, 470));
    });
    it('A: Hổ một mình không qua vách hành lang trên, cũng không lách xuống hành lang dưới', () => {
      const e = fresh(); place(e, { tiger: [Z(0, 380), 260] }); sim(e, 'tiger', 'R', 20, spam(20));
      assert.ok(e.snapshot().tiger.x + TW <= Z(0, 590));
    });
    it('B: cổng đá chặn khi chưa ghép đúng mật mã', () => {
      const e = fresh(); place(e, { stage: 1, bear: [Z(1, 20)], tiger: [Z(1, 60)] }); sim(e, 'tiger', 'R', 20, spam(20));
      assert.ok(e.snapshot().tiger.x + TW <= Z(1, 828));
    });
    it('D: Gấu không qua vực 300 khi cân chưa bằng (nhảy liên tục)', () => {
      const e = fresh(); place(e, { stage: 3, bear: [Z(3, 440)], tiger: [Z(3, 60)] }); sim(e, 'bear', 'R', 15, spam(15));
      const s = e.snapshot(); assert.ok(s.bear.x + BW < Z(3, 830)); assert.equal(s.pz[1].ok, false);
    });
    it('E: Gấu không qua cửa đá khi Hổ chưa gạt cần', () => {
      const e = fresh(); place(e, { stage: 4, bear: [Z(4, 520)], tiger: [Z(4, 20)] }); sim(e, 'bear', 'R', 10, spam(10));
      assert.ok(e.snapshot().bear.x + BW <= Z(4, 570));
    });
    it('F: cửa đá chặn khi chưa nhớ đúng chuỗi', () => {
      const e = fresh(); place(e, { stage: 5, bear: [Z(5, 20)], tiger: [Z(5, 60)] }); sim(e, 'bear', 'R', 15, spam(15));
      assert.ok(e.snapshot().bear.x + BW <= Z(5, 640));
    });
    it('G: Hổ một mình không vượt suối (rơi nước, về chỗ hồi sinh)', () => {
      const e = fresh(); place(e, { stage: 6, bear: [Z(6, 20)], tiger: [Z(6, 60)] });
      sim(e, 'tiger', 'R', 12, { j: [0.2, 0.5, 4.2, 4.5, 8.2, 8.5], s: [0.6, 4.6, 8.6] });
      const s = e.snapshot(); assert.equal(s.won, false); assert.ok(s.deathCount > 0); assert.ok(s.tiger.x < Z(6, 790));
    });
    it('có 16 khu, 9 cờ, mỗi khu một gợi ý nhẹ', () => { assert.equal(LEVELS.find((l) => l.id === 'W2-02').cams.length, 16); assert.equal(LEVELS.find((l) => l.id === 'W2-02').cp.length, 9); assert.equal(LEVELS.find((l) => l.id === 'W2-02').nudges.length, 16); });
    it('H: bia chỉ sáng khi có đèn (Hổ đứng đọc mà Gấu không giữ đèn thì không thấy mã)', () => {
      const e = fresh(); place(e, { stage: 7, bear: [Z(7, 130)], tiger: [Z(7, 255)] }); sim(e, 'bear', '', .5);
      const i = LEVELS.find((l) => l.id === 'W2-02').puzzles.findIndex((q) => q.id === 'w2b-light'); assert.ok(!e.snapshot().pz[i].lit);
      e.run('bear.x = ' + Z(7, 60)); sim(e, 'bear', '', .5); assert.ok(e.snapshot().pz[i].lit);
    });
    for (const [k, who, x, why] of [[7, 'tiger', 790, 'H: cổng chặn khi chưa nhập mã'], [8, 'bear', 330, 'I: Gấu không qua cửa hành lang dưới khi Hổ chưa nhập'], [9, 'bear', 450, 'J: Gấu không lọt khe giữa hai phòng'],
      [10, 'bear', 744, 'K: Gấu không qua gờ khi chưa bật đèn'], [12, 'tiger', 828, 'M: cổng chặn khi chưa ghép mã'], [13, 'bear', 500, 'N: cổng giữa suối chặn khi chưa bật đèn'], [14, 'bear', 760, 'O: cổng chặn khi chưa nhớ đúng'], [15, 'bear', 776, 'P: cổng cuối chặn khi chưa đủ mã']])
      it(why + ' (nhảy + kỹ năng liên tục 20 giây)', () => {
        const e = fresh(); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e, who, 'R', 20, spam(20));
        assert.ok(e.snapshot()[who].x + (who === 'bear' ? BW : TW) <= Z(k, x));
      });
  },
  'W2-03': ({ fresh, place, sim, spam }) => {
    it('A: Gấu một mình (đẩy hộp, nhảy liên tục) không qua cổng khi Hổ chưa gạt cần', () => {
      const e = fresh(); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(0, 720));
    });
    it('B: cổng chặn khi cân chưa bằng (cân rỗng không mở)', () => {
      const e = fresh(); place(e, { stage: 1, bear: [Z(1, 20)], tiger: [Z(1, 60)] }); sim(e, 'tiger', 'R', 20, spam(20));
      const s = e.snapshot(); assert.ok(s.tiger.x + TW <= Z(1, 780)); assert.equal(s.pz[0].ok, false);
    });
    it('C: Hổ một mình không lên được tầng trên (nhảy kép + Dash liên tục)', () => {
      const e = fresh(); place(e, { stage: 2, bear: [Z(2, 20)], tiger: [Z(2, 60)] }); sim(e, 'tiger', 'R', 20, spam(20));
      assert.ok(e.snapshot().tiger.x + TW <= Z(2, 600));
    });
    it('D: Hổ một mình không chạm cần gạt; Gấu một mình không qua cổng', () => {
      for (const who of ['tiger', 'bear']) {
        const e = fresh(); place(e, { stage: 3, bear: [Z(3, 20)], tiger: [Z(3, 60)] }); sim(e, who, 'R', 15, spam(15));
        const s = e.snapshot(); assert.equal(s.lv[1], false); assert.ok(s[who].x + (who === 'bear' ? BW : TW) <= Z(3, 640));
      }
    });
    it('E: Gấu một mình không qua cổng hẹn giờ (thiếu NÚT CAO)', () => {
      const e = fresh(); place(e, { stage: 4, bear: [Z(4, 20)], tiger: [Z(4, 60)] }); sim(e, 'bear', 'R', 15, spam(15));
      assert.ok(e.snapshot().bear.x + BW <= Z(4, 200));
    });
    it('G: Hổ một mình không vào buồng nút (cửa chỉ mở khi Gấu giữ nút trong hốc)', () => {
      const e = fresh(); place(e, { stage: 6, bear: [Z(6, 20)], tiger: [Z(6, 60)] }); sim(e, 'tiger', 'R', 15, spam(15));
      assert.ok(e.snapshot().tiger.x + TW <= Z(6, 300));
    });
    it('có 16 khu, 9 cờ; mọi hộp có nút RESET', () => {
      const L = LEVELS.find((l) => l.id === 'W2-03');
      assert.equal(L.cams.length, 16); assert.equal(L.cp.length, 9); assert.equal(L.nudges.length, 16);
      for (const b of L.boxes) assert.ok(b.reset, 'hộp x ' + b.x + ' thiếu RESET');
    });
    it('công tắc ⚖ chỉ bật khi ĐÚNG tải: Gấu trên hộp = 5 bật, thêm Hổ = 6 thì tắt', () => {
      const L = LEVELS.find((l) => l.id === 'W2-03'), p = L.pads.findIndex((q) => q.load === 5), P = L.pads[p], x = P.x + 20;
      const b = L.boxes.findIndex((q) => q.x > Z(7, 0) && q.x < Z(7, 850)), e = fresh();
      place(e, { stage: 7, bear: [x - 6, 350], tiger: [Z(7, 60)] }); e.run('xb[' + b + '].x = ' + x); sim(e, 'bear', '', .3);
      assert.equal(e.snapshot().pad[p], true);
      e.run('tiger.x = ' + (P.x + P.w - 30)); sim(e, 'bear', '', .3); assert.equal(e.snapshot().pad[p], false);
    });
    for (const [k, who, x, why] of [[7, 'bear', 770, 'H'], [7, 'tiger', 770, 'H'], [8, 'bear', 775, 'I'], [8, 'tiger', 775, 'I'], [10, 'bear', 790, 'K'], [10, 'tiger', 790, 'K'], [11, 'bear', 500, 'L'],
      [12, 'bear', 495, 'M'], [12, 'tiger', 495, 'M'], [13, 'bear', 590, 'N'], [13, 'tiger', 590, 'N'], [14, 'bear', 540, 'O'], [14, 'tiger', 665, 'O'], [15, 'bear', 776, 'P'], [15, 'tiger', 776, 'P']])
      it(why + ': ' + (who === 'bear' ? 'Gấu' : 'Hổ') + ' một mình (nhảy + kỹ năng liên tục 20 giây) không qua cửa', () => {
        const e = fresh(); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e, who, 'R', 20, spam(20));
        assert.ok(e.snapshot()[who].x + (who === 'bear' ? BW : TW) <= Z(k, x), 'x = ' + (e.snapshot()[who].x - Z(k, 0)));
      });
  },
  'W2-04': ({ fresh, place, sim, spam }) => {
    it('A: Hổ một mình không mở vách (ô ĐÁNH DẤU chỉ nhận cú dậm của Gấu)', () => {
      const e = fresh(); sim(e, 'tiger', 'R', 20, spam(20));
      assert.ok(e.snapshot().tiger.x + TW <= Z(0, 780));
    });
    it('B: đá rơi có báo trước; trú dưới mái đá 15 giây không chết', () => {
      const e = fresh(); place(e, { stage: 1, bear: [Z(1, 189)], tiger: [Z(1, 200)] });
      let warned = false;
      for (let i = 0; i < 15 * 120; i++) { sim(e, 'bear', '', 1 / 120); if (e.snapshot().ob[8].ph === 1) warned = true; }
      assert.ok(warned); assert.equal(e.snapshot().deathCount, 0);
    });
    it('C: cửa thoát hiểm chặn khi chưa nhập đúng mật mã', () => {
      const e = fresh(); place(e, { stage: 2, bear: [Z(2, 20)], tiger: [Z(2, 60)] }); sim(e, 'tiger', 'R', 15, spam(15));
      assert.ok(e.snapshot().tiger.x + TW <= Z(2, 780));
    });
    it('D: Gấu một mình không lên được tầng trên', () => {
      const e = fresh(); place(e, { stage: 3, bear: [Z(3, 20)], tiger: [Z(3, 700)] }); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(3, 660));
    });
    it('F: Gấu một mình (kích hoạt nước, lội qua) không qua cửa thoát khi Hổ chưa gạt cần MỞ CỬA', () => {
      const e = fresh(); place(e, { stage: 5, bear: [Z(5, 20)], tiger: [Z(5, 60)] }); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(5, 740));
    });
    it('G: Hổ một mình không qua vực 640 (nhảy kép + Dash không tới)', () => {
      const e = fresh(); place(e, { stage: 6, bear: [Z(6, 600), 400], tiger: [Z(6, 60)] });
      e.run('bear.x = 600 + 850 * 6 - 600; bear.y = 312');
      sim(e, 'tiger', 'R', 10, { j: [0.2, 0.5, 4.2, 4.5], s: [0.6, 4.6] });
      const s = e.snapshot(); assert.equal(s.won, false); assert.ok(s.tiger.x < Z(6, 760));
    });
    it('có 17 khu, 10 cờ, mỗi khu một gợi ý nhẹ', () => {
      const L = LEVELS.find((l) => l.id === 'W2-04'); assert.equal(L.cams.length, 17); assert.equal(L.cp.length, 10); assert.equal(L.nudges.length, 17);
    });
    it('H…Q: chỗ hồi sinh an toàn: đứng yên 25 giây (đủ mọi chu kỳ đá rơi, đá lăn, chông) không ai gặp nạn', () => {
      for (let k = 7; k < 17; k++) {
        const e = fresh(); place(e, { stage: k, bear: [Z(k, 15)], tiger: [Z(k, 50)] }); sim(e, 'bear', '', 25);
        assert.equal(e.snapshot().deathCount, 0, 'khu ' + (k + 1));
      }
    });
    it('J: đứng trên bệ trú 20 giây không bị đá lăn trúng; đứng dưới đất giữa đường thì trúng', () => {
      const e = fresh(); place(e, { stage: 9, bear: [Z(9, 410), 330], tiger: [Z(9, 60)] }); sim(e, 'bear', '', 20); assert.equal(e.snapshot().deathCount, 0);
      const f = fresh(); place(f, { stage: 9, bear: [Z(9, 410)], tiger: [Z(9, 60)] }); sim(f, 'bear', '', 10); assert.ok(f.snapshot().deathCount > 0);
    });
    it('P: chỉ khi có người bước lên phiến ⚠ đá mới đổ, và luôn báo trước', () => {
      const L = LEVELS.find((l) => l.id === 'W2-04'), i = L.obstacles.findIndex((q) => q.kind === 'boulder' && q.trig);
      const e = fresh(); place(e, { stage: 15, bear: [Z(15, 15)], tiger: [Z(15, 50)] }); sim(e, 'bear', '', 6); assert.equal(e.snapshot().ob[i].ph, 0);
      e.run('bear.x = ' + Z(15, 205)); sim(e, 'bear', '', .1); assert.equal(e.snapshot().ob[i].ph, 1); assert.ok(L.obstacles[i].warn >= 1);
    });
    for (const [k, who, x, why] of [[7, 'bear', 795, 'H: chưa gạt CHỐT TRẦN'], [10, 'tiger', 520, 'K: Hổ không phá được vách'], [11, 'bear', 720, 'L: chưa hạ cầu đá'], [14, 'tiger', 440, 'O: Hổ không phá được vách'], [16, 'tiger', 500, 'Q: Hổ không phá được vách']])
      it(why + ' (nhảy + kỹ năng liên tục 20 giây)', () => {
        const e = fresh(); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e, who, 'R', 20, spam(20));
        assert.ok(e.snapshot()[who].x + (who === 'bear' ? BW : TW) <= Z(k, x));
      });
  },
  'W2-05': ({ fresh, place, sim, spam }) => {
    const L5 = LEVELS.find((l) => l.id === 'W2-05'), code = L5.puzzles.findIndex((q) => q.id === 'w2e-code');
    it('A: Gấu một mình (đẩy hộp, nhảy liên tục) không qua cửa lối thấp khi Hổ chưa gạt cần', () => {
      const e = fresh(); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(0, 520));
    });
    it('A: Hổ một mình không qua vách lối cao khi hộp chưa vào ĐẶT HỘP', () => {
      const e = fresh(); place(e, { tiger: [Z(0, 180), 230] }); sim(e, 'tiger', 'R', 10, spam(10));
      assert.ok(e.snapshot().tiger.x + TW <= Z(0, 470));
    });
    it('B: cầu chưa hạ thì Gấu không qua vực (Hổ qua được nhưng Gấu kẹt)', () => {
      const e = fresh(); place(e, { stage: 3, bear: [Z(3, 20)], tiger: [Z(3, 60)] }); sim(e, 'bear', 'R', 15, spam(15));
      const s = e.snapshot(); assert.ok(s.bear.x + BW <= Z(3, 140) || s.deathCount > 0); assert.equal(s.pz[code].ok, false);
    });
    it('B: Gấu không nhập được mật mã (chỉ Hổ nhập)', () => {
      const e = fresh(); place(e, { stage: 3, bear: [Z(3, 600)], tiger: [Z(3, 60)], solved: [] });
      e.run('bear.x = ' + Z(3, 600) + '; bear.y = 312'); sim(e, 'bear', 'R', 8, spam(8));
      assert.equal(e.snapshot().pz[code].in, '');
    });
    it('C: cổng chặn khi Hổ chưa gạt cần tầng trên', () => {
      const e = fresh(); place(e, { stage: 6, bear: [Z(6, 20)], tiger: [Z(6, 60)] }); sim(e, 'tiger', 'R', 15, spam(15));
      assert.ok(e.snapshot().tiger.x + TW <= Z(6, 700));
    });
    it('D: Gấu một mình không qua cửa lối dưới', () => {
      const e = fresh(); place(e, { stage: 7, bear: [Z(7, 20)], tiger: [Z(7, 60)] }); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(7, 640));
    });
    it('F: cửa đá chặn khi chưa nhớ đúng chuỗi 5 ký hiệu', () => {
      const e = fresh(); place(e, { stage: 5, bear: [Z(5, 20)], tiger: [Z(5, 60)] }); sim(e, 'tiger', 'R', 15, spam(15));
      assert.ok(e.snapshot().tiger.x + TW <= Z(5, 680));
    });
    it('G: không kích hoạt nước thì không lên được lối thoát (vách 250 px)', () => {
      const e = fresh(); place(e, { stage: 14, bear: [Z(14, 20)], tiger: [Z(14, 600)] }); sim(e, 'tiger', 'L', 1); sim(e, 'tiger', 'R', 15, spam(15));
      assert.ok(e.snapshot().tiger.x + TW <= Z(14, 640) || e.snapshot().tiger.y > 100);
      const t = e.snapshot().tiger; assert.ok(t.x < Z(14, 640));
    });
    it('H: cổng hẹn giờ không mở khi chỉ có NÚT NẶNG', () => {
      const e = fresh(); place(e, { stage: 12, bear: [Z(12, 690)], tiger: [Z(12, 664)] }); sim(e, 'tiger', 'R', 10, spam(10));
      const s = e.snapshot(); assert.equal(s.won, false); assert.ok(s.tiger.x + TW <= Z(12, 768));
    });
    it('có 18 khu, 10 cờ, mỗi khu một gợi ý nhẹ; ba mảnh chìa nằm cùng khu với cửa (không thể bỏ sót rồi kẹt)', () => {
      assert.equal(L5.cams.length, 18); assert.equal(L5.cp.length, 10); assert.equal(L5.nudges.length, 18);
      const keys = L5.items.filter((q) => q.kind === 'piece'); assert.equal(keys.length, 3);
      for (const q of keys) assert.ok(q.x > Z(1, 0) && q.x < Z(1, 790));
    });
    it('Cầu kho báu: Gấu không tự nhảy qua vực 240 khi không ai giữ cầu', () => {
      const e = fresh(); place(e, { stage: 12, bear: [Z(12, 20)], tiger: [Z(12, 80)] });
      for (let j = .3; j < .8; j += 1 / 60) { e.run('bear.x = ' + Z(12, 20) + '; bear.y = 312; bear.vy = 0; bear.dead = 0; bear.grounded = true; br = br.map(() => ({ on: false, warn: 0 }))'); const n = e.snapshot().deathCount; for (let i = 0; i < 300 && e.snapshot().deathCount === n; i++) { sim(e, 'bear', 'R', 1 / 120, i === Math.round(j * 120) ? { j: [0] } : {}); const b = e.snapshot().bear; assert.ok(!(b.grounded && !b.dead && b.y < 330 && b.x + BW > Z(12, 352)), 'Gấu đáp sang bờ, nhảy lúc ' + j); } }
    });
    it('Thoát hiểm: chỗ hồi sinh ở mọi khu mới an toàn khi đứng yên 25 giây', () => {
      for (const k of [1, 2, 4, 8, 9, 11, 13, 15, 16, 17]) {
        const e = fresh(); place(e, { stage: k, bear: [Z(k, 15)], tiger: [Z(k, 50)] }); sim(e, 'bear', '', 25);
        assert.equal(e.snapshot().deathCount, 0, 'khu ' + (k + 1));
      }
    });
    for (const [k, who, x, why] of [[1, 'bear', 790, 'Lối mật: thiếu mảnh'], [1, 'tiger', 790, 'Lối mật: thiếu mảnh của Gấu'], [2, 'bear', 720, 'Sàn mục: thiếu cần gạt'], [2, 'tiger', 720, 'Sàn mục: thiếu hộp'], [4, 'tiger', 790, 'Hai hành lang: cổng chờ đèn của Gấu'],
      [4, 'bear', 790, 'Hai hành lang: cổng chờ Hổ'], [8, 'bear', 650, 'Thang cân: Gấu không tự lên vách'], [9, 'tiger', 470, 'Búa đá: Hổ không phá được vách'], [9, 'bear', 470, 'Búa đá: Gấu cần Hổ nâng'], [11, 'tiger', 590, 'Kho báu: Hổ không qua lớp 2'], [11, 'bear', 320, 'Kho báu: Gấu không qua lớp 1'],
      [17, 'bear', 540, 'Lối ra: cần cả hai'], [17, 'tiger', 540, 'Lối ra: cần cả hai']])
      it(why + ' (' + (who === 'bear' ? 'Gấu' : 'Hổ') + ' một mình nhảy + kỹ năng liên tục 20 giây)', () => {
        const e = fresh(); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e, who, 'R', 20, spam(20));
        assert.ok(e.snapshot()[who].x + (who === 'bear' ? BW : TW) <= Z(k, x), 'x = ' + (e.snapshot()[who].x - Z(k, 0)));
      });
  },
  };
}
