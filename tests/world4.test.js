'use strict';
// World 4 "Đầm lầy ngập nước" (W4-01 … W4-05): kiểm tra chung cho mọi màn + kiểm tra chống lách theo MẪU KHU (bùn, bè, van, dòng chảy, giếng nâng, cống …).
// Cùng khuôn tests/world3.test.js: lời giải bằng input thật ở tests/helpers/w4-solutions.js, chạy HAI engine song song (server game-core + client public/*.js),
// so snapshot sau mỗi tick. Chung: cấu trúc; về lửa trại ở coop và solo, không ai hồi sinh, mọi câu đố thưởng đội đúng một lần; đi cả đường phụ Gấu = Hổ;
// Retry sau từng checkpoint / cửa chuyển khu; mini game (vào / thoát / chơi hết) không chặn đường, không cộng lại; một nhân vật một mình không thắng; không vòng chết.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const SOL = require('./helpers/w4-solutions');
const { playMini } = require('./helpers/w2-mini');
const LEVELS = require('../public/levels.js');

const W4 = LEVELS.filter((l) => l.group === 'w4');
const BW = 62, TW = 40;
const TPL_NEW = (id) => SOL.TPL[id].indexOf('new');   // khu mở rộng đầu tiên
const ITEM_SCORE = { berry: 10, coin: 20, honey: 50, crystal: 100, chest: 200, piece: 0, flake: 100, lotus: 100 };   // như engine
const pts = (it) => it.score ?? ITEM_SCORE[it.kind];
const puzzlesOf = (L) => L.puzzles || [];
// câu đố tính thưởng đội: chướng ngại có id (World 4: dòng chảy tới bánh xe), thưởng reward ?? 100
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
// Khu mở rộng: [khu (từ 0), ai đi một mình, mép không được vượt (theo khu), vì sao]. Có hồ thì mép là bờ BÊN KIA (nhảy ra giữa hồ rồi rơi không tính là qua).
const SOLO_LIMIT = {
  'W4-01': [[7, 'bear', 192, 'lá sen không đỡ Gấu'], [9, 'bear', 240, 'bậc rễ của Hổ'], [9, 'tiger', 805, 'thiếu cú dậm'], [10, 'bear', 805, 'cần gạt trên cành'], [10, 'tiger', 805, 'thiếu thùng kê bậc'],
    [11, 'bear', 335, 'bè ở bờ kia'], [11, 'tiger', 805, 'thiếu thùng'], [12, 'bear', 815, 'cần gạt trong tổ chim'], [12, 'tiger', 815, 'thiếu người giữ cành'], [13, 'bear', 805, 'cần gạt cuối lạch'], [13, 'tiger', 805, 'nước đẩy ngược'],
    [14, 'bear', 170, 'thiếu người giữ cầu'], [15, 'bear', 340, 'thiếu người mở cổng'], [15, 'tiger', 460, 'thiếu người mở cổng'], [16, 'bear', 805, 'Hổ nhập mã']],
  'W4-02': [[7, 'bear', 382, 'van của Hổ'], [8, 'bear', 250, 'ống dưới đang ngập'], [8, 'tiger', 700, 'thiếu cú dậm'], [9, 'bear', 353, 'hồ trái cạn'], [10, 'bear', 713, 'vũng ngập'], [11, 'bear', 300, 'cửa 1 của Hổ'], [11, 'tiger', 620, 'cửa 2 của Gấu'],
    [12, 'bear', 650, 'thiếu người mở van'], [13, 'bear', 703, 'rời bệ là bè gỗ chìm'], [14, 'bear', 718, 'van của Hổ'], [15, 'bear', 215, 'khe thấp'], [15, 'tiger', 805, 'thiếu Gấu'], [16, 'bear', 728, 'ngã ống trên bục']],
  'W4-03': [[8, 'bear', 678, 'bè ở bờ kia'], [9, 'bear', 650, 'cầu của Hổ'], [9, 'tiger', 650, 'thiếu người thả bè'], [10, 'bear', 805, 'cần gạt trên cành'], [10, 'tiger', 805, 'thiếu người giữ cọc'], [11, 'bear', 728, 'neo của Hổ'],
    [12, 'bear', 430, 'cẩu của Hổ'], [12, 'tiger', 805, 'thiếu thùng'], [13, 'bear', 728, 'cầu của Hổ'], [14, 'bear', 708, 'bè ở bờ kia'], [15, 'bear', 805, 'thanh chắn của Hổ'], [15, 'tiger', 805, 'thiếu thùng'], [16, 'bear', 440, 'cửa âu của Hổ'], [17, 'tiger', 805, 'thiếu Gấu']],
  'W4-04': [[8, 'bear', 805, 'cần gạt trên cành'], [8, 'tiger', 770, 'vũng sâu với Hổ'], [9, 'bear', 700, 'gió thổi cả Gấu'], [9, 'tiger', 400, 'gió ngược'], [10, 'bear', 728, 'cầu của Hổ'], [10, 'tiger', 770, 'hồ quá rộng khi không có gió'],
    [11, 'bear', 805, 'cần hai người'], [11, 'tiger', 805, 'cần hai người'], [12, 'bear', 805, 'cần gạt trên cành'], [12, 'tiger', 805, 'dòng nước quá rộng'], [13, 'bear', 200, 'cửa hầm thấp'], [13, 'tiger', 400, 'ngăn 1 ngập'],
    [14, 'bear', 735, 'nước dâng nhanh hơn Gấu lội'], [14, 'tiger', 805, 'thiếu cú dậm'], [15, 'bear', 805, 'cần gạt trên cành'], [15, 'tiger', 805, 'thiếu thùng'], [16, 'bear', 565, 'dòng lũ'], [16, 'tiger', 815, 'thiếu Gấu']],
  'W4-05': [[9, 'bear', 638, 'bè ở bờ kia'], [9, 'tiger', 815, 'thiếu thùng'], [10, 'bear', 805, 'van của Hổ'], [10, 'tiger', 805, 'van của Gấu'], [11, 'bear', 500, 'thiếu Hổ và thùng'], [11, 'tiger', 500, 'thiếu thùng'], [12, 'bear', 805, 'cần gạt trong ống'], [12, 'tiger', 805, 'cửa trong ống'],
    [13, 'bear', 738, 'phao chìm khi thôi bơm'], [14, 'bear', 805, 'không biết mã'], [14, 'tiger', 805, 'Gấu nhập mã'], [15, 'bear', 805, 'cần gạt sàn trên'], [15, 'tiger', 805, 'thiếu cú dậm'], [16, 'bear', 400, 'khóa của Hổ'], [16, 'tiger', 225, 'thiếu cú dậm'],
    [17, 'bear', 260, 'luồng nước xiết'], [17, 'tiger', 812, 'thiếu cú dậm'], [18, 'bear', 812, 'thiếu Hổ'], [18, 'tiger', 812, 'thiếu Gấu']],
};
for (const L of W4) {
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
    it('thuộc World 4, mở đủ 3 kỹ năng, có tên và gợi ý cho từng khu; rơi hồ báo "Rơi xuống nước!"', () => {
      assert.equal(L.group, 'w4'); assert.equal(L.world, 4); assert.equal(L.lakeMsg, 'Rơi xuống nước!');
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
    it('vật phẩm id riêng; hoa sen riêng chia đều Gấu = Hổ (cùng số, cùng điểm); mỗi khu đường đi có một 🐻 và một 🐯', () => {
      assert.equal(new Set(L.items.map((it) => it.id)).size, L.items.length);
      assert.equal(new Set(solved.map((p) => p.id)).size, solved.length);
      const sum = (who) => L.items.filter((it) => it.who === who).reduce((a, it) => a + pts(it), 0);
      assert.equal(L.items.filter((it) => it.who === 'bear').length, L.items.filter((it) => it.who === 'tiger').length);
      assert.equal(sum('bear'), sum('tiger'));
      for (let k = 0; k < L.cams.length - 1; k++) for (const who of ['bear', 'tiger']) assert.equal(L.items.filter((it) => it.kind === 'lotus' && it.who === who && it.x >= 850 * k && it.x < 850 * k + 960).length >= 1, true, `khu ${k} thiếu hoa sen ${who}`);
    });
    it('id vật phẩm / câu đố / mini game không trùng với màn khác (World 2 + World 3 + World 4)', () => {
      const others = LEVELS.filter((o) => o !== L && ['w2', 'w3', 'w4'].includes(o.group));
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
        const chest = L.items.filter((it) => it.who === 'both' && d.s.ledger.got[it.id]).reduce((a, it) => a + pts(it), 0);   // rương nằm ngay trên đường chính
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
    (L.boxes || []).forEach((b, i) => {   // thùng đẩy nhầm chỗ: bấm GỌI THÙNG là về chỗ cũ, không khóa màn
      const m = /^p(\d+)$/.exec(b.reset || ''), pad = m && L.pads[+m[1]], k = Math.floor(b.x / 850); if (!pad || k < TPL_NEW(id)) return;
      it(`khu ${k + 1} "${L.zoneNames[k]}": GỌI THÙNG đưa thùng về chỗ cũ`, () => {
        const e = fresh(); place(e, { stage: k, bear: [850 * k + 15], tiger: [850 * k + 70] });
        e.run(`xb[${i}].x -= 60`); sim(e, 'tiger', '', 0.5); assert.ok(Math.abs(e.snapshot().xb[i].x - b.x) > 50, 'thùng chưa dời');
        const s = e.snapshot(); Object.assign(s.tiger, { x: pad.x + pad.w / 2 - 20, y: (pad.y ?? 400) - 48, vy: 0 }); e.run('loadState(' + JSON.stringify(s) + ')');
        sim(e, 'tiger', '', 1); assert.ok(Math.abs(e.snapshot().xb[i].x - b.x) < 2, 'thùng chưa về chỗ cũ');
      });
    });
    const extra = bypass()[id];
    if (extra) extra({ fresh, place, sim, spam, L });
  });
}

// ---- kiểm tra chống lách theo MẪU KHU (toạ độ khu: Z(k, x) = 850k + x). World 4 dựng từ mẫu dùng chung nên luật được kiểm ở MỌI khu cùng mẫu của mọi màn.
function bypass() {
  const { Z, TPL, obsIn, padIn, leverIn, boxIn } = SOL;
  const KIND = {
    mud: ({ fresh, place, sim, spam, L }, k) => {
      it(`khu ${k + 1} (bùn): Hổ trong bùn không nhảy được và đi chậm; Gấu nhảy thấp hơn nhưng vẫn nhảy được`, () => {
        const e = fresh(); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 400)] }); sim(e, 'tiger', '', 0.4, { j: [0.05] });
        assert.ok(e.snapshot().tiger.grounded && Math.abs(e.snapshot().tiger.y + 48 - 400) < 1, 'Hổ nhảy được trong bùn');
        const x0 = e.snapshot().tiger.x; sim(e, 'tiger', 'R', 1); assert.ok(e.snapshot().tiger.x - x0 < 240 * 0.5, 'Hổ đi trong bùn không chậm');
        const e2 = fresh(); place(e2, { stage: k, bear: [Z(k, 400)], tiger: [Z(k, 20)] }); let top = 400;
        e2.input('bear', [false, false, false], true, false); e2.input('tiger', [false, false, false], false, false); e2.step(1 / 120);
        for (let n = 0; n < 90; n++) { sim(e2, 'bear', '', 1 / 120); top = Math.min(top, e2.snapshot().bear.y + 88); }
        assert.ok(400 - top > 40 && 400 - top < 70, `Gấu nhảy trong bùn cao ${400 - top}`);
      });
      it(`khu ${k + 1} (bùn): Hổ một mình không gạt được CỔNG ĐẦM; Gấu một mình không qua cổng`, () => {
        const lv = leverIn(L, k);
        const e = fresh(); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e, 'tiger', 'R', 15, spam(15));
        assert.equal(e.snapshot().lv[lv], false, 'Hổ một mình gạt được cần');
        const e2 = fresh(); place(e2, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e2, 'bear', 'R', 15, spam(15));
        assert.ok(e2.snapshot().bear.x + BW <= Z(k, 830));
      });
    },
    bridge: ({ fresh, place, sim, spam, L }, k) => it(`khu ${k + 1} (cầu gỗ nổi): Gấu một mình không qua hồ; Hổ một mình không nhảy qua hồ 680`, () => {
      const e = fresh(); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e, 'bear', 'R', 12, spam(12));
      assert.ok(e.snapshot().bear.x + BW <= Z(k, 830)); assert.equal(e.snapshot().lv[leverIn(L, k)], false);
      const e2 = fresh(); place(e2, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e2, 'tiger', 'R', 12, spam(12));
      assert.ok(e2.snapshot().tiger.x < Z(k, 830));
    }),
    cargo: ({ fresh, place, sim, spam }, k) => it(`khu ${k + 1} (thùng hàng): Gấu một mình (đẩy thùng, nhảy liên tục) không qua cổng đầm`, () => {
      const e = fresh(); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e, 'bear', 'R', 20, spam(20));
      assert.ok(e.snapshot().bear.x + BW <= Z(k, 830));
    }),
    cargoOpt: ({ fresh, place, sim, L }, k) => it(`khu ${k + 1} (kho báu): tùy chọn — đường chính đi thẳng qua gầm hốc tới trạm; cửa hốc chỉ mở khi thùng vào bệ`, () => {
      const e = fresh(); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); e.run(`xb[${boxIn(L, k)}].x = ${Z(k, 150)}`);
      sim(e, 'bear', 'R', 10, { j: [2.6] });
      assert.ok(e.snapshot().bear.x + BW >= Z(k, 880), 'Gấu không tới trạm khi chưa mở kho báu');
    }),
    sunken: ({ fresh, place, sim, L }, k) => it(`khu ${k + 1} (đường chìm): mọi đoạn, tầng SAI chìm dưới Gấu (rơi hồ → hồi sinh), tầng ĐÚNG không chìm (mẫu gốc)`, () => {
      const fr = obsIn(L, k, 'fragile'), pat = L.obstacles[fr[0]].ans;
      [180, 345, 510, 675].forEach((x, j) => {
        for (const up of [false, true]) {
          const safe = (pat[j] === 'T') === up, e = fresh(true);
          place(e, { stage: k, bear: [Z(k, x + 29), up ? 290 : 400], tiger: [Z(k, 60)] }); sim(e, 'bear', '', 2.5);
          const dead = e.snapshot().deathCount > 0;
          assert.equal(dead, !safe, `đoạn ${j + 1} ${up ? 'trên' : 'dưới'}: ${safe ? 'ván chắc lại chìm' : 'ván mỏng không chìm'}`);
        }
      });
    }),
    valve: ({ fresh, place, sim, spam, L }, k) => it(`khu ${k + 1} (van): chỉ đúng tổ hợp trên BẢNG VAN mới mở (7 tổ hợp sai đều đóng); Gấu một mình không mở (van C của Hổ)`, () => {
      const [a, b, c] = obsIn(L, k, 'dial'), lt = obsIn(L, k, 'latch')[0], pat = L.obstacles[lt].ans;
      for (let m = 0; m < 8; m++) {
        const v = [(m >> 2) & 1, (m >> 1) & 1, m & 1], ok = v.every((x, j) => x === (pat[j] === 'M' ? 1 : 0));
        const e = fresh(true); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] });
        e.run(`obs[${a}].v = ${v[0]}; obs[${b}].v = ${v[1]}; obs[${c}].v = ${v[2]}`); sim(e, 'bear', '', 0.2);
        assert.equal(e.snapshot().ob[lt].out, ok, `tổ hợp ${v.join('')} (đáp án ${pat})`);
      }
      const e = fresh(true); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e, 'bear', 'R', 15, spam(15));
      assert.equal(e.snapshot().ob[lt].out, false); assert.ok(e.snapshot().bear.x + BW <= Z(k, 830));
    }),
    flow: ({ fresh, place, sim, spam, L }, k) => it(`khu ${k + 1} (dòng chảy): chỉ đúng hướng hai ngã ống mới tới bánh xe; ban đầu chưa tới; Gấu một mình không giải`, () => {
      const [d1, d2] = obsIn(L, k, 'dial'), bm = obsIn(L, k, 'beam')[0];
      const e0 = fresh(true); place(e0, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e0, 'bear', '', 0.3); assert.equal(e0.snapshot().ob[bm].ok, false, 'trạng thái đầu đã là đáp án');
      let right = 0;
      for (let m = 0; m < 4; m++) {
        const e = fresh(true); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); e.run(`obs[${d1}].v = ${m >> 1}; obs[${d2}].v = ${m & 1}`); sim(e, 'bear', '', 0.2);
        right += e.snapshot().ob[bm].ok ? 1 : 0;
      }
      assert.equal(right, 1, 'không phải đúng một tổ hợp dẫn nước tới bánh xe');
      const e = fresh(true); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e, 'bear', 'R', 15, spam(15));
      assert.equal(e.snapshot().ob[bm].ok, false);
    }),
    raft: ({ fresh, place, sim, L }, k) => it(`khu ${k + 1} (bè gỗ): bè chở cả Gấu + Hổ (tải 4) không chìm và sang bờ xa`, () => {
      const r = obsIn(L, k, 'mover')[0], c = L.obstacles[r], e = fresh();
      place(e, { stage: k, bear: [c.a[0] + 10], tiger: [c.a[0] + 70] }); e.run(`obs[${r}].wait = 0`); sim(e, 'bear', '', 9);
      const s = e.snapshot(); assert.equal(s.deathCount, 0); assert.ok(s.ob[r].t > 0.5, 'bè không chạy');
    }),
    raftCargo: ({ fresh, place, sim, L }, k) => it(`khu ${k + 1} (bè chở thùng): bè neo tới khi gạt NHỔ NEO; Gấu + thùng (5) đi được; thêm Hổ (6) là bè chìm`, () => {
      const r = obsIn(L, k, 'mover')[0], lv = leverIn(L, k), b = boxIn(L, k), c = L.obstacles[r];
      const e = fresh(); place(e, { stage: k, bear: [c.a[0] + 10], tiger: [Z(k, 40)] }); sim(e, 'bear', '', 2.5);
      assert.equal(e.snapshot().ob[r].t, 0, 'bè chạy khi còn neo');
      const e2 = fresh(); place(e2, { stage: k, bear: [c.a[0] + 4], tiger: [Z(k, 40)] }); e2.run(`lvOn[${lv}] = true; xb[${b}].x = ${c.a[0] + 80}; xb[${b}].y = 350`); sim(e2, 'bear', '', 6);
      assert.equal(e2.snapshot().deathCount, 0); assert.ok(e2.snapshot().ob[r].t > 0.5, 'bè chở Gấu + thùng không chạy');
      const e3 = fresh(); place(e3, { stage: k, bear: [c.a[0] + 4], tiger: [c.a[0] + 90] }); e3.run(`lvOn[${lv}] = true; xb[${b}].x = ${c.a[0] + 70}; xb[${b}].y = 350`); sim(e3, 'bear', '', 3);
      assert.ok(e3.snapshot().deathCount > 0, 'quá tải mà bè không chìm');
      sim(e3, 'bear', '', 4); assert.equal(e3.snapshot().ob[r].gone, 0, 'bè không nổi lại');
    }),
    lift: ({ fresh, place, sim, spam }, k) => it(`khu ${k + 1} (giếng nâng): một nhân vật một mình không lên được bờ cao 260`, () => {
      for (const who of ['bear', 'tiger']) {
        const e = fresh(); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 60)] }); sim(e, who, 'R', 15, spam(15));
        const p = e.snapshot()[who]; assert.ok(p.x < Z(k, 420) || p.y > 200, `${who} lên bờ cao một mình`);
      }
    }),
    tide: ({ fresh, place, sim, L }, k) => {
      const w = obsIn(L, k, 'wind')[0], hold = !!L.obstacles[w].on;
      if (hold) it(`khu ${k + 1} (dòng xiết mạnh): Gấu không lội qua khi Hổ chưa CHẶN DÒNG; Hổ đứng CHẶN DÒNG thì qua được`, () => {
        const e = fresh(); place(e, { stage: k, bear: [Z(k, 160)], tiger: [Z(k, 40)] }); sim(e, 'bear', 'R', 6);
        assert.ok(e.snapshot().bear.x + BW / 2 < Z(k, 300), 'Gấu lội được dòng xiết mạnh');
        const e2 = fresh(); place(e2, { stage: k, bear: [Z(k, 160)], tiger: [Z(k, 435), 320] }); sim(e2, 'bear', 'R', 5);
        assert.ok(e2.snapshot().bear.x + BW / 2 > Z(k, 700), 'Hổ chặn dòng mà Gấu vẫn không qua');
      });
      else it(`khu ${k + 1} (dòng xiết theo nhịp): lúc xiết Hổ bị đẩy lùi, Gấu vẫn lội tới chậm; không ai chết`, () => {
        const e = fresh(); place(e, { stage: k, bear: [Z(k, 300)], tiger: [Z(k, 500)] }); e.run(`obs[${w}].on = true; obs[${w}].t = 9`);
        const t0 = e.snapshot().tiger.x; sim(e, 'tiger', 'R', 1); assert.ok(e.snapshot().tiger.x < t0, 'Hổ không bị đẩy lùi');
        const b0 = e.snapshot().bear.x; sim(e, 'bear', 'R', 1); const s = e.snapshot(); assert.ok(s.bear.x > b0, 'Gấu không lội tới được'); assert.equal(s.deathCount, 0);
      });
    },
    rising: ({ fresh, place, sim, L }, k) => it(`khu ${k + 1} (nước dâng): báo trước rồi mới dâng; đứng dưới nước dâng thì gặp nạn; giữ VAN XẢ thì nước không dâng`, () => {
      const t = obsIn(L, k, 'tank')[0];
      const e = fresh(); place(e, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 450)] }); e.run(`obs[${t}].ph = 0; obs[${t}].t = 0.05`); sim(e, 'tiger', '', 0.5);
      let s = e.snapshot(); assert.equal(s.ob[t].ph, 1, 'không báo trước'); assert.equal(s.deathCount, 0);
      sim(e, 'tiger', '', 4); assert.ok(e.snapshot().deathCount > 0, 'đứng dưới nước dâng mà không sao');
      const e2 = fresh(); place(e2, { stage: k, bear: [Z(k, 470)], tiger: [Z(k, 20)] }); sim(e2, 'tiger', '', 12);
      s = e2.snapshot(); assert.ok(s.deathCount > 0, 'Gấu đứng giữa đầm cả chu kỳ (không ai giữ VAN XẢ) mà không sao');
      const e4 = fresh(); place(e4, { stage: k, bear: [Z(k, 450)], tiger: [Z(k, 105)] }); sim(e4, 'bear', '', 12);
      assert.equal(e4.snapshot().deathCount, 0, 'Hổ giữ VAN XẢ mà nước vẫn dâng');
    }),
    sluice: ({ fresh, place, sim, L }, k) => it(`khu ${k + 1} (cống): chưa đóng VAN VÀO thì không xả; LIÊN KẾT sai thì không nạp; một người không chốt được cửa`, () => {
      const [inl, link] = obsIn(L, k, 'dial'), [t1, t2] = obsIn(L, k, 'tank'), lt = obsIn(L, k, 'latch')[0];
      const e = fresh(true); place(e, { stage: k, bear: [Z(k, 89)], tiger: [Z(k, 40)] }); sim(e, 'bear', '', 2);
      let s = e.snapshot(); assert.equal(s.ob[t1].lv, 400, 'xả được khi VAN VÀO còn mở'); assert.match(s.notice, /VAN VÀO/);
      e.run(`obs[${inl}].v = 0`); sim(e, 'bear', '', 2); assert.equal(e.snapshot().ob[t1].lv, 460, 'đóng van rồi mà không xả');
      const ok = L.obstacles[link].ok, e2 = fresh(true); place(e2, { stage: k, bear: [Z(k, 20)], tiger: [Z(k, 705)] }); e2.run(`obs[${link}].v = 1`); sim(e2, 'tiger', '', 2);
      s = e2.snapshot(); assert.equal(s.ob[t2].lv, 600, 'LIÊN KẾT sai mà vẫn nạp'); assert.match(s.notice, /LIÊN KẾT/);
      e2.run(`obs[${link}].v = ${ok}`); sim(e2, 'tiger', '', 3); assert.ok(e2.snapshot().ob[t2].out, 'LIÊN KẾT đúng mà không nạp');
      const e3 = fresh(true); place(e3, { stage: k, bear: [Z(k, 749)], tiger: [Z(k, 40)] }); sim(e3, 'bear', '', 1.5);
      assert.equal(e3.snapshot().ob[lt].out, false, 'một mình Gấu chốt được cửa cống');
    }),
  };
  const out = {};
  for (const id of Object.keys(TPL)) out[id] = (ctx) => TPL[id].forEach((t, k) => { if (KIND[t]) KIND[t](ctx, k); });
  return out;
}

describe('Bè chở thùng: người đứng TRÊN THÙNG (sửa lỗi engine: trước đây bị bỏ lại giữa hồ và không tính vào tải)', () => {
  const I = LEVELS.findIndex((l) => l.id === 'W4-03'), L = LEVELS[I], K = 9, Z = 850 * K, R = SOL.obsIn(L, K, 'mover')[0], B = SOL.boxIn(L, K);
  const setup = (bear) => {   // thùng nằm trên bè, Hổ đứng trên thùng, Gấu ở `bear`
    const e = createClientEngine({ startIndex: I }); place(e, { stage: K, bear, tiger: [Z + 385, 350] });
    e.run(`xb[${B}].x = ${Z + 380}`); e.step(1 / 120); return e;
  };
  it('bè chạy thì Hổ đi theo thùng, không trượt, không rơi', () => {
    const e = setup([Z + 160]); sim(e, 'bear', '', 4);
    const s = e.snapshot(), dx = s.xb[B].x - (Z + 380);
    assert.ok(dx > 150, 'bè chưa chạy: ' + dx); assert.ok(Math.abs(s.tiger.x - (Z + 385) - dx) < 2, `Hổ lệch thùng ${s.tiger.x - (Z + 385) - dx}`); assert.equal(s.deathCount, 0);
  });
  it('tải tính cả người đứng trên thùng: thùng 2 + Hổ 1 = 3 (đúng sức bè); thêm Gấu là quá tải, bè chìm', () => {
    assert.equal(setup([Z + 50]).run(`obLoad(${R}, 0)`), 3);
    const e = setup([Z + 340]); e.step(1 / 120); assert.equal(e.run(`obLoad(${R}, 0)`), 6);
    sim(e, 'bear', '', 3); assert.ok(e.snapshot().deathCount > 0, 'quá tải mà bè không chìm');
  });
});

it('World 4 mở rộng: 5 màn, 95 khu, 55 điểm hẹn, tổng quãng đường 80600', () => {
  assert.deepEqual(W4.map((l) => [l.cams.length, l.cp.length, l.goal]), [[18, 10, 15270], [18, 10, 15270], [19, 11, 16120], [19, 11, 16120], [21, 13, 17820]]);
});
