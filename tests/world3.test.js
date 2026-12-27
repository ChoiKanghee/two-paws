'use strict';
// World 3 "Thung lũng băng giá" (W3-01 … W3-05): kiểm tra chung cho mọi màn + kiểm tra riêng chống lách từng màn.
// Cùng khuôn tests/world2.test.js: lời giải bằng input thật ở tests/helpers/w3-solutions.js, chạy HAI engine song song (server game-core + client public/*.js),
// so snapshot sau mỗi tick. Chung: cấu trúc; về lửa trại ở coop và solo, không ai hồi sinh, mọi câu đố thưởng đội đúng một lần; đi cả đường phụ Gấu = Hổ;
// Retry sau từng checkpoint / cửa chuyển khu; mini game (vào / thoát / chơi hết) không chặn đường, không cộng lại; một nhân vật một mình không thắng; không vòng chết.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const SOL = require('./helpers/w3-solutions');
const { playMini } = require('./helpers/w2-mini');
const LEVELS = require('../public/levels.js');

const W3 = LEVELS.filter((l) => l.group === 'w3');
const BW = 62, TW = 40;
const ITEM_SCORE = { berry: 10, coin: 20, honey: 50, crystal: 100, chest: 200, piece: 0, flake: 100 };   // như engine
const pts = (it) => it.score ?? ITEM_SCORE[it.kind];
const puzzlesOf = (L) => L.puzzles || [];
// câu đố tính thưởng đội: puzzle cũ + chướng ngại World 3 có id (ánh sáng, tinh thể, cầu tuyết …), thưởng reward ?? 100
const solvedOf = (L) => [...puzzlesOf(L).map((p) => ({ id: p.id, r: 100 })), ...L.obstacles.filter((o) => o.id).map((o) => ({ id: o.id, r: o.reward ?? 100 }))];
const minisOf = (L) => (L.mini ? L.mini.alts || [L.mini] : []);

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
function place(e, { stage = 0, bear, tiger }) {
  e.run(`stops().forEach((s, i) => { if (i < ${stage}) { if (s.cp >= 0) cpHit[s.cp] = true; else psHit[s.ps] = true; } }); checkpoint = cpHit.some(Boolean)`);
  const put = (who, x, floor, h) => e.run(`${who}.x = ${x}; ${who}.y = ${floor - h}; ${who}.vy = 0; ${who}.vx = 0; ${who}.grounded = true; ${who}.dead = false`);
  if (bear) put('bear', bear[0], bear[1] ?? 400, 88);
  if (tiger) put('tiger', tiger[0], tiger[1] ?? 400, 48);
}

// Bấm ngẫu nhiên (hạt giống cố định): đổi hướng mỗi 0,2–1 giây (thiên phải), nhảy, nhảy kép và kỹ năng xen kẽ.
function wander(e, who, sec, seed) {
  let a = seed, hold = 0, dir = true; const r = () => ((a = Math.imul(a ^ (a >>> 15), 2246822519) + 0x6d2b79f5 | 0) >>> 0) / 4294967296, other = who === 'bear' ? 'tiger' : 'bear';
  for (let i = 0; i < sec * 120; i++) {
    if (--hold <= 0) { dir = r() < 0.8; hold = 24 + r() * 96; }
    e.input(who, [!dir, dir, false], r() < 0.02, r() < 0.01); e.input(other, [false, false, false], false, false); e.step(1 / 120);
  }
}
// Khu mở rộng: [khu (từ 0), ai đi một mình, mép không được vượt (theo khu), vì sao].
const SOLO_LIMIT = {
  'W3-01': [[7, 'bear', 805, 'thiếu cần gạt trên cao'], [7, 'tiger', 805, 'thiếu cú dậm'], [8, 'bear', 225, 'khe thấp'], [8, 'tiger', 626, 'thiếu người giữ cửa'], [9, 'tiger', 790, 'thiếu cú dậm'],
    [10, 'bear', 822, 'cần gạt của Hổ'], [11, 'bear', 455, 'thiếu người giữ cầu'], [11, 'tiger', 839, 'thiếu cú dậm'], [12, 'bear', 545, 'bậc còn ẩn'], [12, 'tiger', 802, 'thiếu cú dậm'],
    [13, 'bear', 565, 'cần gạt trên bệ'], [13, 'tiger', 565, 'thiếu người giữ cửa'], [14, 'bear', 753, 'khe thấp']],
  'W3-02': [[7, 'bear', 805, 'gương trên bục'], [7, 'tiger', 805, 'gương của Gấu'], [8, 'bear', 660, 'tia chưa bật'], [8, 'tiger', 807, 'thiếu cú dậm'], [9, 'bear', 797, 'gương trên bục'], [9, 'tiger', 797, 'nguồn chưa sáng'],
    [10, 'bear', 480, 'chốt trên kệ'], [10, 'tiger', 480, 'thiếu người giữ cửa'], [11, 'bear', 801, 'gương trên bục'], [11, 'tiger', 801, 'gương của Gấu'], [12, 'bear', 500, 'thiếu người giữ cầu'], [12, 'tiger', 818, 'thiếu cú dậm'],
    [13, 'bear', 540, 'bậc còn ẩn'], [13, 'tiger', 807, 'thiếu cú dậm'], [14, 'bear', 812, 'gương trên bục'], [14, 'tiger', 812, 'gương của Gấu'], [15, 'bear', 820, 'gương trên bục'], [15, 'tiger', 820, 'nguồn chưa sáng']],
  'W3-03': [[7, 'bear', 650, 'đèn trên cao'], [7, 'tiger', 805, 'thiếu cú dậm'], [8, 'bear', 823, 'cần gạt của Hổ'], [9, 'bear', 635, 'rời nút là cầu thu'], [9, 'tiger', 229, 'thiếu người giữ cầu'], [10, 'bear', 805, 'cần gạt của Hổ'], [10, 'tiger', 805, 'thiếu cú dậm'],
    [11, 'bear', 455, 'thiếu người giữ cầu'], [11, 'tiger', 805, 'thiếu cú dậm'], [12, 'bear', 205, 'khe thấp'], [12, 'tiger', 584, 'thiếu người giữ cửa'], [13, 'bear', 774, 'gương trên bục'], [13, 'tiger', 820, 'gương của Gấu'],
    [14, 'bear', 805, 'đèn trên cao'], [15, 'bear', 537, 'bậc còn ẩn'], [15, 'tiger', 805, 'thiếu cú dậm'], [16, 'bear', 822, 'cần gạt của Hổ'], [16, 'tiger', 822, 'thiếu cú dậm']],
  'W3-04': [[8, 'bear', 604, 'rời nút là cửa đóng'], [8, 'tiger', 604, 'thiếu người giữ cửa'], [9, 'tiger', 740, 'nút của Gấu'], [10, 'bear', 805, 'đèn trên cao'], [10, 'tiger', 805, 'thiếu cú dậm'], [11, 'bear', 805, 'cần gạt của Hổ'],
    [12, 'bear', 480, 'chốt trên kệ'], [12, 'tiger', 480, 'thiếu người giữ cửa'], [13, 'bear', 740, 'chốt an toàn trên bệ'], [13, 'tiger', 740, 'thiếu cú dậm'], [14, 'bear', 684, 'khe thấp'], [15, 'bear', 805, 'đèn trên cao'], [15, 'tiger', 805, 'thiếu cú dậm'],
    [16, 'bear', 743, 'đèn trên cao'], [16, 'tiger', 805, 'thiếu cú dậm']],
  'W3-05': [[9, 'bear', 665, 'rời nút là cửa đóng'], [9, 'tiger', 665, 'thiếu người giữ cửa'], [10, 'bear', 805, 'gương trên bục'], [10, 'tiger', 805, 'gương của Gấu'], [11, 'bear', 462, 'thiếu người giữ cầu'], [11, 'tiger', 826, 'thiếu cú dậm'],
    [12, 'bear', 549, 'bậc còn ẩn'], [12, 'tiger', 805, 'nguồn chưa sáng'], [13, 'bear', 746, 'rời nút là cầu thu'], [13, 'tiger', 345, 'gió ngược mạnh'], [14, 'tiger', 740, 'thiếu cú dậm'], [15, 'bear', 721, 'cầu chưa gọi'], [15, 'tiger', 826, 'thiếu cú dậm'],
    [16, 'bear', 632, 'đèn trên cao'], [16, 'tiger', 805, 'thiếu cú dậm'], [17, 'bear', 805, 'gương trên bục'], [17, 'tiger', 805, 'nguồn chưa sáng']],
};

for (const L of W3) {
  const I = LEVELS.indexOf(L), id = L.id, solve = SOL[id.replace('-', '_').toLowerCase()];
  const pair = (opt) => new Driver([createGame(undefined, I), createClientEngine({ startIndex: I })], opt);
  // orig: ép mọi nhóm random hóa của màn về biến thể 0 (mẫu gốc) — các test chống lách dưới đây kiểm luật trên đáp án gốc; mọi biến thể khác: tests/replay.test.js
  const VKEYS = [...new Set([...(L.puzzles || []), ...(L.obstacles || []), ...(L.signs || []), ...(L.mini ? [L.mini, ...(L.mini.alts || [])] : [])].filter((o) => o && o.vary).map((o) => o.vkey || o.id))];
  const fresh = (orig) => { const e = createClientEngine({ startIndex: I }); if (orig) e.run(`forceVariant(${JSON.stringify(Object.fromEntries(VKEYS.map((k) => [k, 0])))}); setLevel(${I})`); return e; };
  const views = L.cams.map((x) => [x, x + 960]);
  const st = stopsOf(L);
  const cpZone = (k) => st.findIndex((s) => s.cp === k);
  const solved = solvedOf(L);

  describe(`${id} "${L.name}": cấu trúc màn`, () => {
    it('thuộc World 3, mở đủ 3 kỹ năng, có tên và gợi ý cho từng khu', () => {
      assert.equal(L.group, 'w3'); assert.equal(L.world, 3);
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
    it('vật phẩm id riêng; bông tuyết riêng chia đều Gấu = Hổ (cùng số, cùng điểm)', () => {
      assert.equal(new Set(L.items.map((it) => it.id)).size, L.items.length);
      assert.equal(new Set(solved.map((p) => p.id)).size, solved.length);
      const sum = (who) => L.items.filter((it) => it.who === who).reduce((a, it) => a + pts(it), 0);
      assert.equal(L.items.filter((it) => it.who === 'bear').length, L.items.filter((it) => it.who === 'tiger').length);
      assert.equal(sum('bear'), sum('tiger'));
    });
    it('id vật phẩm / câu đố / mini game không trùng với màn khác (World 2 + World 3)', () => {
      const others = LEVELS.filter((o) => o !== L && (o.group === 'w2' || o.group === 'w3'));
      const ids = (o) => [...o.items.map((x) => x.id), ...(o.puzzles || []).map((x) => x.id), ...o.obstacles.filter((x) => x.id).map((x) => x.id), ...(o.mini ? [o.mini.id] : [])];
      const mine = new Set(ids(L));
      for (const o of others) for (const x of ids(o)) assert.ok(!mine.has(x), `trùng id ${x} với ${o.id}`);
    });
    if (L.mini) it('mini game: vùng vào trong một khu, không chạm trạm; đấu trường nằm ngoài mọi khung nhìn đường chính, các ván không chồng nhau', () => {
      const ms = minisOf(L);
      for (const m of ms) {
        assert.ok(views.some(([lo, hi]) => m.x >= lo && m.x + m.w <= hi), 'vùng vào không nằm gọn trong khung nhìn nào');
        for (const s of st) assert.ok(m.x + m.w < s.x - 48 || m.x > s.x + 48, 'vùng vào chạm trạm');
        for (const [, hi] of views) assert.ok(m.arena > hi, 'đấu trường lọt vào khung nhìn đường chính');
      }
      for (let a = 0; a < ms.length; a++) for (let b = a + 1; b < ms.length; b++) {
        assert.ok(Math.abs(ms[a].arena - ms[b].arena) >= 960, 'hai đấu trường chồng nhau');
        assert.ok(ms[a].x + ms[a].w < ms[b].x || ms[b].x + ms[b].w < ms[a].x, 'hai biển vào chồng nhau');
      }
    });
    it('mỗi chỗ hồi sinh nằm trong khung nhìn khu sau trạm, không chạm vùng mini game, nút, hồ băng', () => {
      const bad = [...minisOf(L).map((m) => ({ x: m.x, w: m.w })), ...puzzlesOf(L).flatMap((p) => p.pads || []), ...(L.pads || []).filter((p) => p.y === undefined), ...(L.lakes || [])];   // nút trên mặt đất (nút trên bục cao không bị đứng lên khi hồi sinh)
      spawnsOf(L).forEach(([bx, tx], k) => {
        const [lo, hi] = views[k + 1];
        assert.ok(bx >= lo + 12 && tx >= lo + 12 && bx + BW <= hi - 12 && tx + TW <= hi - 12, `spawn ${k + 1} ngoài khung`);
        for (const [x, w] of [[bx, BW], [tx, TW]]) assert.ok(!bad.some((z) => x < z.x + z.w && x + w > z.x), `spawn ${k + 1} chạm vùng mini game / nút / hồ`);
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
        assert.deepEqual(Object.keys(d.s.ledger.solved).sort(), solved.map((p) => p.id).sort());
        const chest = L.items.filter((it) => it.who === 'both' && d.s.ledger.got[it.id]).reduce((a, it) => a + pts(it), 0);   // rương chung nằm ngay trên đường chính (khu mở rộng): tính đúng một lần
        assert.equal(d.s.ledger.score.team, solved.reduce((a, p) => a + p.r, 0) + chest);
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
        solve().zones.slice(z + 1).forEach((f) => f(d));
        assert.equal(d.s.won, true);
        const was = JSON.parse(before), now = d.s.ledger;
        assert.ok(now.score.bear >= was.score.bear && now.score.tiger >= was.score.tiger, 'điểm bị mất sau Retry');
        const team = solved.reduce((a, p) => a + p.r, 0) + L.items.filter((it) => it.who === 'both' && now.got[it.id]).reduce((a, it) => a + pts(it), 0);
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
        let back = z; while (back > 0 && st[back - 1].cp < 0) back--;
        d.hold('', '', 0.2);
        zs.slice(back).forEach((f) => f(d));
        assert.equal(d.s.won, true);
      });
    });
  });

  if (L.mini) describe(`${id}: mini game tùy chọn (${minisOf(L).map((m) => m.title || m.type || 'coin').join(' / ')})`, () => {
    const m0 = minisOf(L)[0], zoneOf = views.findIndex(([lo, hi]) => m0.x >= lo && m0.x + m0.w <= hi);
    minisOf(L).forEach((m, v) => {
      it(`ván ${v + 1} (${m.title || m.type}): vào, thoát giữa ván, vào lại, chơi hết; ghi kết quả một lần, về đúng chỗ vào rồi đi tiếp tới lửa trại`, () => {
        const d = pair();
        let rec = null;
        const S = solve({ mini: (dd) => { rec = playMini(dd, L, S.kit, { leave: true, play: 'best', v }); } });
        S.zones.forEach((f) => f(d));
        d.expectWon(I);
        assert.ok(rec);
        if (L.mini.alts) assert.equal(rec.v, v, 'ghi sai ván');
        if (m.type === 'race') { const legs = (m.oneway ? 1 : 2) * (m.laps || 2); assert.equal(rec.b, legs); assert.equal(rec.t, legs); assert.ok(rec.fb >= 0 && rec.ft >= 0); }
        const g = d.s.ledger;
        assert.ok(g.wins.bear + g.wins.tiger <= 1, 'một ván chỉ tính tối đa một trận thắng');
      });
    });
    if (L.mini.alts) it('khu có hai ván: chơi xong một ván thì biển còn lại không mở ván mới (thưởng một lần)', () => {
      const d = pair();
      const S = solve({ mini: (dd) => {
        playMini(dd, L, S.kit, { v: 0 });
        const b = L.mini.alts[1], before = JSON.stringify(dd.s.ledger);
        S.kit.walk(dd, 'bear', b.x + 25, 'Gấu vào biển thứ hai', { hopOn: false });
        S.kit.walk(dd, 'tiger', b.x + b.w - 25, 'Hổ vào biển thứ hai', { hopOn: false });
        dd.hold('', '', 2);
        assert.equal(dd.s.mn.ph, 'idle'); assert.equal(JSON.stringify(dd.s.ledger), before);
      } });
      S.zones.forEach((f) => f(d));
      d.expectWon(I);
    });
    it('Retry sau khi chơi mini game không cho chơi lại / cộng lại điểm mini game', () => {
      const d = pair();
      const S = solve({ mini: (dd) => playMini(dd, L, S.kit) });
      let z = zoneOf; while (z < st.length && st[z].cp < 0) z++;
      if (z >= st.length) z = st.length - 1;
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
    it('không vòng chết: đứng yên 8 giây ở đầu màn và ở từng chỗ hồi sinh không chết', () => {
      for (let k = 0; k <= st.length; k++) {
        const e = fresh();
        if (k) { place(e, { stage: k }); e.run('spawn(bear, true); spawn(tiger, true)'); }
        sim(e, 'bear', '', 8);
        assert.equal(e.snapshot().deathCount, 0, `chết khi đứng yên ở chỗ hồi sinh ${k}`);
      }
    });
    for (const [k, who, wall, why] of SOLO_LIMIT[id] || []) it(`khu ${k + 1} "${L.zoneNames[k]}": ${who === 'bear' ? 'Gấu' : 'Hổ'} một mình không qua được x ${wall} (${why})`, () => {
      for (let seed = 0; seed < 4; seed++) {   // 0: chạy phải + nhảy + kỹ năng đều nhịp; 1–3: bấm ngẫu nhiên có hạt giống, thiên về bên phải
        const e = fresh(); place(e, { stage: k, bear: [850 * k + 15], tiger: [850 * k + 50] });
        if (seed) wander(e, who, 15, seed * 97 + k); else sim(e, who, 'R', 15, spam(15));
        const p = e.snapshot()[who], sinking = p.y + (who === 'bear' ? 88 : 48) > 402;   // đang rơi xuống hồ (dưới mặt đất) thì chưa phải đã qua
        assert.ok(p.x <= 850 * k + wall || sinking, `hạt giống ${seed}: x ${Math.round(p.x - 850 * k)}`);
      }
    });
    (L.boxes || []).forEach((b, i) => {   // khối tinh thể đẩy nhầm chỗ: bấm GỌI KHỐI là về chỗ cũ, không khóa màn
      const m = b.skin === 'crystal' && /^p(\d+)$/.exec(b.reset || ''), pad = m && L.pads[+m[1]]; if (!pad || pad.label !== 'GỌI KHỐI') return;
      it(`khu ${Math.floor(b.x / 850) + 1} "${L.zoneNames[Math.floor(b.x / 850)]}": GỌI KHỐI đưa khối tinh thể về chỗ cũ`, () => {
        const k = Math.floor(b.x / 850), e = fresh(); place(e, { stage: k, bear: [850 * k + 15], tiger: [850 * k + 70] });
        e.run(`xb[${i}].x -= 60`); sim(e, 'tiger', '', 0.5); assert.ok(Math.abs(e.snapshot().xb[i].x - b.x) > 50, 'khối chưa dời');
        const s = e.snapshot(); Object.assign(s.tiger, { x: pad.x + pad.w / 2 - 20, y: pad.y - 48, vy: 0 }); e.run('loadState(' + JSON.stringify(s) + ')');
        sim(e, 'tiger', '', 1); assert.ok(Math.abs(e.snapshot().xb[i].x - b.x) < 2, 'khối chưa về chỗ cũ');
      });
    });
    L.obstacles.forEach((o, i) => {   // tuyết lở một lần: vách đã vỡ thì dậm / đứng nút lại không lăn nữa, cả sau Chơi lại
      if (o.type !== 'avalanche' || !o.once) return;
      it(`${o.id}: tuyết lở chỉ lăn một lần (kể cả sau Chơi lại)`, () => {
        const k = Math.floor(o.x0 / 850);   // nối thẳng vào tín hiệu kích hoạt của quả cầu: tắt 0,3 giây rồi bật (đúng sườn lên như khi dậm / đứng nút)
        const run = (e, sec) => { e.run(`if (!globalThis.cond0) globalThis.cond0 = cond; cond = (x) => (x === '${o.trig}' ? !!globalThis.fire : cond0(x))`); let rolled = false; for (let t = 0; t < sec; t += 0.1) { e.run(`globalThis.fire = ${t > 0.3}`); sim(e, 'bear', '', 0.1); if (e.snapshot().ob[i].ph === 2) rolled = true; } return rolled; };
        const e = fresh(); place(e, { stage: k, bear: [850 * k + 15], tiger: [850 * k + 60] }); assert.equal(run(e, 5), true, 'lần đầu phải lăn');
        const f = fresh(); place(f, { stage: k, bear: [850 * k + 15], tiger: [850 * k + 60] }); f.run(`obs[${i}].out = true`); assert.equal(run(f, 5), false, 'vách đã vỡ mà vẫn lăn');
        f.run('cpSnap = puzzleState(); retry()');   // checkpoint kế tiếp đã lưu sau khi vách vỡ
        assert.equal(f.snapshot().ob[i].out, true); assert.equal(run(f, 5), false, 'lăn lại sau Chơi lại');
      });
    });
    const extra = bypass()[id];
    if (extra) extra({ fresh, place, sim, spam, L });
  });
}

describe('World 3 mở rộng: quy mô', () => {
  it('90 khu, 49 checkpoint, 85 trạm; khu mới nằm ngay trước lửa trại; tổng tới đích 76.350 px', () => {
    assert.deepEqual(W3.map((L) => [L.id, L.cams.length, L.cp.length, L.goal]), [['W3-01', 17, 9, 14420], ['W3-02', 17, 9, 14420], ['W3-03', 18, 10, 15270], ['W3-04', 18, 10, 15270], ['W3-05', 20, 11, 16970]]);
    assert.equal(W3.reduce((n, L) => n + stopsOf(L).length, 0), 85); assert.equal(W3.reduce((n, L) => n + L.goal, 0), 76350);
  });
});

// ---- kiểm tra riêng từng màn (toạ độ khu: Z(k, x) = 850k + x) ----
function bypass() {
  const { Z } = SOL;
  return {
  'W3-01': ({ fresh, place, sim, spam }) => {
    it('A: Gấu một mình (đẩy hộp, nhảy liên tục) không qua cổng băng khi Hổ chưa gạt cần', () => {
      const e = fresh(); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(0, 830));
    });
    it('B: Gấu một mình không qua hồ băng khi chưa bắc cầu (rơi hồ thì về chỗ hồi sinh, không thắng)', () => {
      const e = fresh(); place(e, { stage: 1, bear: [Z(1, 20)], tiger: [Z(1, 60)] }); sim(e, 'bear', 'R', 15, spam(15));
      const s = e.snapshot(); assert.ok(s.bear.x + BW <= Z(1, 800)); assert.equal(s.lv[1], false);
    });
    it('C: Hổ một mình không vượt hồ 680 (nhảy kép + Dash không tới), cầu chỉ hạ khi Gấu giữ nút', () => {
      const e = fresh(); place(e, { stage: 2, bear: [Z(2, 20)], tiger: [Z(2, 60)] }); sim(e, 'tiger', 'R', 12, spam(12));
      const s = e.snapshot(); assert.ok(s.tiger.x < Z(2, 830)); assert.equal(s.lv[2], false);
    });
    it('D: ô băng mỏng chịu được Hổ (không vỡ), vỡ dưới Gấu đứng lâu', () => {
      const e = fresh(); place(e, { stage: 3, bear: [Z(3, 20)], tiger: [Z(3, 240)] }); sim(e, 'tiger', '', 3);
      assert.equal(e.snapshot().ob[0].out, false, 'ô băng vỡ dưới Hổ');
      const e2 = fresh(); place(e2, { stage: 3, bear: [Z(3, 240)], tiger: [Z(3, 60)] }); sim(e2, 'bear', '', 3);
      const s = e2.snapshot(); assert.ok(s.deathCount > 0, 'Gấu đứng lâu trên băng mỏng mà không rơi');
    });
    it('E: Gấu một mình không phá được tường băng (đĩa xoay chỉ Hổ bật), nút GỌI CẦU đưa quả cầu tuyết về chỗ cũ', () => {
      const e = fresh(); place(e, { stage: 4, bear: [Z(4, 20)], tiger: [Z(4, 60)] }); sim(e, 'bear', 'R', 20, spam(20));
      const s = e.snapshot(); assert.ok(s.bear.x + BW <= Z(4, 720)); assert.equal(s.ob[5].out, false);
    });
    it('F: ô sai trên hồ vỡ dưới Gấu (rơi hồ → hồi sinh), ô đúng theo bản đồ không vỡ', () => {
      const e = fresh(true); place(e, { stage: 5, bear: [Z(5, 280), 290], tiger: [Z(5, 60)] }); sim(e, 'bear', '', 1);   // ô 1 trên (sai) → vỡ
      assert.equal(e.snapshot().ob[7].out, true, 'ô sai không vỡ');
      const e3 = fresh(true); place(e3, { stage: 5, bear: [Z(5, 470)], tiger: [Z(5, 60)] }); sim(e3, 'bear', '', 3);   // ô 2 dưới (sai) → rơi hồ
      assert.ok(e3.snapshot().deathCount > 0, 'ô sai không vỡ / không rơi hồ');
      const e2 = fresh(true); place(e2, { stage: 5, bear: [Z(5, 280), 400], tiger: [Z(5, 60)] }); sim(e2, 'bear', '', 2);   // ô 1 dưới (đúng)
      assert.equal(e2.snapshot().deathCount, 0, 'ô đúng lại vỡ');
    });
  },
  'W3-02': ({ fresh, place, sim, spam }) => {
    it('A: Gấu một mình (dậm vỡ nắp, đứng nút rồi đi) không qua cổng băng: rời nút là cổng đóng khi chưa có chốt của Hổ', () => {
      const e = fresh(); place(e, { bear: [270, 330], tiger: [40] }); sim(e, 'bear', '', 0.3, { s: [0.05] }); sim(e, 'bear', 'R', 15, spam(15));
      const s = e.snapshot(); assert.ok(s.bear.x + BW <= Z(0, 450)); assert.equal(s.ob[0].out, false);
    });
    it('B: Gấu một mình đẩy khối vào bệ vẫn không qua cổng (mảnh nhỏ chỉ Hổ lấy được)', () => {
      const e = fresh(); place(e, { stage: 1, bear: [Z(1, 20)], tiger: [Z(1, 60)] }); sim(e, 'bear', 'R', 20, spam(20));
      const s = e.snapshot(); assert.ok(s.bear.x + BW <= Z(1, 780)); assert.equal(s.ob[1].ok, false);
    });
    it('C: Gấu một mình không đưa được tia sáng tới đầu nhận (gương trên chỉ Hổ xoay)', () => {
      const e = fresh(); place(e, { stage: 2, bear: [Z(2, 20)], tiger: [Z(2, 60)] }); sim(e, 'bear', 'R', 15, spam(15));
      const s = e.snapshot(); assert.equal(s.ob[5].ok, false); assert.ok(s.bear.x + BW <= Z(2, 830));
    });
    it('D: Gấu một mình không qua cổng ra (cần gạt trên gờ cao chỉ Hổ tới được)', () => {
      const e = fresh(); place(e, { stage: 3, bear: [Z(3, 20)], tiger: [Z(3, 60)] }); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(3, 830));
    });
    it('E: Gấu một mình không leo được vách (nhũ bậc chỉ rơi khi Hổ dẫm RUNG BĂNG); nhũ nguy hiểm báo trước rồi mới rơi', () => {
      const e = fresh(); place(e, { stage: 4, bear: [Z(4, 20)], tiger: [Z(4, 60)] }); sim(e, 'bear', 'R', 15, spam(15));
      assert.ok(e.snapshot().bear.x + BW <= Z(4, 565));
      const e2 = fresh(); place(e2, { stage: 4, bear: [Z(4, 440)], tiger: [Z(4, 90), 240] });
      sim(e2, 'bear', '', 0.5); const w = e2.snapshot(); assert.equal(w.ob[8].ph, 1, 'không báo trước'); assert.equal(w.deathCount, 0);
      sim(e2, 'bear', '', 2); assert.ok(e2.snapshot().deathCount > 0, 'đứng dưới nhũ nguy hiểm mà không sao');
    });
    it('F: mảnh sai hình tự ra khỏi ổ và về chỗ cũ (không khóa vĩnh viễn); Hổ một mình không ghép đủ', () => {
      const e = fresh(); place(e, { stage: 5, bear: [Z(5, 20)], tiger: [Z(5, 380)] }); sim(e, 'tiger', '', 0.2);   // Hổ nhặt mảnh tam giác
      assert.equal(e.snapshot().ob[10].h2, 2);
      e.run(`tiger.x = ${Z(5, 735)}; tiger.y = 345 - 48 - 30; tiger.vy = 0`); sim(e, 'tiger', '', 0.6);   // rơi xuống bệ ổ tròn (sai hình)
      assert.equal(e.snapshot().ob[10].h2, 12, 'chưa vào ổ');
      sim(e, 'tiger', '', 1.5); assert.equal(e.snapshot().ob[10].h2, -1, 'mảnh sai không về chỗ cũ');
      const e2 = fresh(); place(e2, { stage: 5, bear: [Z(5, 20)], tiger: [Z(5, 60)] }); sim(e2, 'tiger', 'R', 20, spam(20));
      assert.equal(e2.snapshot().ob[10].ok, false);
    });
    it('G: Hổ một mình không mở cổng ánh sáng (gương dưới chỉ Gấu xoay; mạng 2 chờ mạng 1)', () => {
      const e = fresh(); place(e, { stage: 6, bear: [Z(6, 20)], tiger: [Z(6, 60)] }); sim(e, 'tiger', 'R', 15, spam(15));
      const s = e.snapshot(); assert.equal(s.ob[14].ok, false); assert.equal(s.ob[15].ok, false); assert.ok(s.tiger.x + TW <= Z(6, 830));
    });
  },
  'W3-03': ({ fresh, place, sim, spam }) => {
    it('A: Hổ đứng lên ô băng thì lộ chắc / mỏng mà không làm vỡ; Gấu đứng ô mỏng thì rơi hồ', () => {
      const e = fresh(true); place(e, { bear: [20], tiger: [280] }); sim(e, 'tiger', '', 2);
      const s = e.snapshot(); assert.equal(s.ob[0].pr, true); assert.equal(s.ob[0].ph, 0);
      const e2 = fresh(true); place(e2, { bear: [280], tiger: [40] }); sim(e2, 'bear', '', 2);
      assert.ok(e2.snapshot().deathCount > 0);
    });
    it('B: Gấu một mình không qua hồ cuối (cầu chung chỉ hiện khi Hổ gạt cần)', () => {
      const e = fresh(); place(e, { stage: 1, bear: [Z(1, 630)], tiger: [Z(1, 60)] }); sim(e, 'bear', 'R', 10, spam(10));
      const s = e.snapshot(); assert.equal(s.lv[0], false); assert.ok(s.bear.x + BW <= Z(1, 860));
    });
    it('C: Gấu một mình không đẩy hộp qua cổng dưới (Hổ phải giữ GIỮ CỔNG)', () => {
      const e = fresh(); place(e, { stage: 2, bear: [Z(2, 450)], tiger: [Z(2, 20)] }); e.run(`xb[0].x = ${Z(2, 500)}; xb[0].y = 350`);
      sim(e, 'bear', 'R', 10, spam(10));
      const s = e.snapshot(); assert.ok(s.xb[0].x + 50 <= Z(2, 580)); assert.ok(s.bear.x + BW <= Z(2, 830));
    });
    it('D: Gấu + Hổ cùng một bè là quá tải: bè chìm, cả hai rơi hồ rồi hồi sinh; bè nổi lại chỗ cũ', () => {
      const e = fresh(); place(e, { stage: 3, bear: [Z(3, 170)], tiger: [Z(3, 210)] }); sim(e, 'bear', '', 2.5);
      const s = e.snapshot(); assert.ok(s.deathCount > 0); sim(e, 'bear', '', 3); assert.equal(e.snapshot().ob[12].gone, 0);
    });
    it('E: Gấu một mình không qua cầu (rời nút là cầu thu, cầu dài 640)', () => {
      const e = fresh(); place(e, { stage: 4, bear: [Z(4, 20)], tiger: [Z(4, 60)] }); sim(e, 'bear', 'R', 12, spam(12));
      assert.ok(e.snapshot().bear.x + BW <= Z(4, 790));
    });
    it('F: Hổ không vào được hầm kho báu khi mái băng chưa vỡ (cần MỞ CỬA BĂNG nằm trong hầm)', () => {
      const e = fresh(); place(e, { stage: 5, bear: [Z(5, 20)], tiger: [Z(5, 60)] }); sim(e, 'tiger', 'R', 12, spam(12));
      assert.equal(e.snapshot().lv[2], false);
    });
  },
  'W3-04': ({ fresh, place, sim, spam }) => {
    it('B: Hổ một mình không đi ngược gió mạnh (phải nấp sau / ngồi trên đầu Gấu)', () => {
      const e = fresh(); place(e, { stage: 1, bear: [Z(1, 20)], tiger: [Z(1, 160)] }); sim(e, 'tiger', 'R', 8, spam(8));
      const s = e.snapshot(); assert.equal(s.lv[1], false); assert.ok(s.tiger.x < Z(1, 600), 'Hổ không vượt được gió');
    });
    it('C: Gấu một mình không lên vách cao (bệ nâng cần Hổ giữ GIỮ THANG)', () => {
      const e = fresh(); place(e, { stage: 2, bear: [Z(2, 20)], tiger: [Z(2, 60)] }); sim(e, 'bear', 'R', 12, spam(12));
      assert.ok(e.snapshot().bear.x + BW <= Z(2, 830));
    });
    it('D: gạt DỪNG NHŨ thì nhũ băng ngừng rơi hẳn (không còn vòng chết khi Gấu đi qua)', () => {
      const e = fresh(); place(e, { stage: 3, bear: [Z(3, 20)], tiger: [Z(3, 700)] }); e.run('lvOn[2] = true'); sim(e, 'bear', '', 6);
      const s = e.snapshot(); assert.ok([4, 5, 6].every((k) => s.ob[k].ph === 0), 'mọi nhũ đứng yên ở pha treo');
    });
    it('E: bè chưa cập bờ xa thì cổng chốt chưa mở; Gấu một mình không qua vực', () => {
      const e = fresh(); place(e, { stage: 4, bear: [Z(4, 20)], tiger: [Z(4, 60)] }); sim(e, 'bear', 'R', 10, spam(10));
      const s = e.snapshot(); assert.equal(s.ob[8].out, false); assert.ok(s.bear.x + BW <= Z(4, 830));
    });
    it('F: thả tuyết lở khi thanh chắn còn đóng: quả cầu tan ở thanh chắn, vách băng còn nguyên; thả lại được', () => {
      const e = fresh(); place(e, { stage: 5, bear: [Z(5, 85), 310], tiger: [Z(5, 20)] }); sim(e, 'bear', '', 5);
      let s = e.snapshot(); assert.equal(s.ob[10].out, false);
      e.run(`bear.x = ${Z(5, 20)}; bear.y = 312`); sim(e, 'bear', '', 1);
      e.run(`obs[9].v = 1; bear.x = ${Z(5, 85)}; bear.y = 222; bear.vy = 0`); sim(e, 'bear', '', 5);
      s = e.snapshot(); assert.equal(s.ob[10].out, true); assert.equal(s.ledger.solved['w3d-aval'], 1);
    });
    it('H: một nhân vật không mở cổng cuối (cần CÔNG TẮC 1 của Gấu và CÔNG TẮC 2 của Hổ)', () => {
      const e = fresh(); place(e, { stage: 7, bear: [Z(7, 20)], tiger: [Z(7, 60)] }); sim(e, 'bear', 'R', 8, spam(8));
      assert.equal(e.snapshot().ob[12].out, false);
      const e2 = fresh(); place(e2, { stage: 7, bear: [Z(7, 20)], tiger: [Z(7, 60)] }); sim(e2, 'tiger', 'R', 10, spam(10));
      assert.equal(e2.snapshot().ob[12].out, false);
    });
  },
  'W3-05': ({ fresh, place, sim, spam }) => {
    it('B: thanh chắn đóng thì hộp không qua đường dưới; Gấu một mình không mở cổng', () => {
      const e = fresh(); place(e, { stage: 1, bear: [Z(1, 20)], tiger: [Z(1, 60)] }); sim(e, 'bear', 'R', 10, spam(10));
      const s = e.snapshot(); assert.equal(s.pad[2], false); assert.ok(s.xb[1].x + 50 <= Z(1, 440)); assert.ok(s.bear.x + BW <= Z(1, 830));
    });
    it('C: đứng nút sai không mở cổng mê cung; cổng đúng đã mở thì chốt mãi', () => {
      const e = fresh(true); place(e, { stage: 2, bear: [Z(2, 165)], tiger: [Z(2, 60)] }); sim(e, 'bear', '', 1);
      assert.equal(e.snapshot().ob[1].out, false);
      e.run(`bear.x = ${Z(2, 229)}`); sim(e, 'bear', '', 1); e.run(`bear.x = ${Z(2, 100)}`); sim(e, 'bear', '', 1);
      assert.equal(e.snapshot().ob[1].out, true);
      e.run(`bear.x = ${Z(2, 470)}`); sim(e, 'bear', '', 1); assert.equal(e.snapshot().ob[2].out, false, 'nút ● ở ngã 2 là sai');
    });
    it('D: nguồn sáng khóa khi chưa có tinh thể: xoay đúng cả hai gương vẫn tối', () => {
      const e = fresh(); place(e, { stage: 3, bear: [Z(3, 20)], tiger: [Z(3, 60)] }); e.run('obs[3].v = 1; obs[4].v = 1'); sim(e, 'bear', '', 1);
      assert.equal(e.snapshot().ob[5].ok, false);
    });
    it('E: một người trên đảo không bật được cầu chốt (cần CHỐT 🐻 và CHỐT 🐯 cùng lúc)', () => {
      const e = fresh(); place(e, { stage: 4, bear: [Z(4, 455)], tiger: [Z(4, 60)] }); sim(e, 'bear', '', 1.5);
      assert.equal(e.snapshot().ob[7].out, false);
    });
    it('G: kho báu là tùy chọn: đường chính đi thẳng qua gầm hốc tới trạm', () => {
      const e = fresh(); place(e, { stage: 6, bear: [Z(6, 20)], tiger: [Z(6, 60)] }); sim(e, 'bear', 'R', 8);
      const s = e.snapshot(); assert.equal(s.ob[10].out, false); assert.ok(s.bear.x + BW >= Z(6, 880), 'Gấu tới trạm CP6 mà không cần mở kho báu');
    });
    it('I: một nhân vật không mở được cổng cuối (ba chốt cần cả hai)', () => {
      for (const who of ['bear', 'tiger']) {
        const e = fresh(); place(e, { stage: 8, bear: [Z(8, 20)], tiger: [Z(8, 60)] }); sim(e, who, 'R', 12, spam(12));
        const s = e.snapshot(); assert.equal(s.ob[18].out, false, who);
      }
    });
  },
  };
}
