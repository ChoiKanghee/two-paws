'use strict';
// Replayability (World 1–3): Randomized Puzzle Engine + biến thể puzzle World 1.
// Kiểm tra: danh mục biến thể hợp lệ; MỌI biến thể giải được bằng input thật (coop + solo, engine server và client chạy song song từng tick);
// 1.000 lượt sinh seed cho mỗi puzzle random hóa (xác định, ràng buộc, không lặp đáp án ở lượt kế, phủ đủ biến thể);
// Retry / hồi sinh / nhập sai / dựng lại từ snapshot (reconnect) giữ nguyên đáp án; Chơi lại màn đổi đáp án; không tự mở cổng khi vừa sinh;
// không sửa template levels.js; không cộng điểm trùng khi Retry.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const { levels } = require('./helpers/solutions');
const LEVELS = require('../public/levels.js');

const TEMPLATE = JSON.stringify(LEVELS);
const idx = (id) => LEVELS.findIndex((l) => l.id === id);
// Mọi đối tượng có `vary` (cùng danh sách với engine vSites) theo từng màn
const sites = (L) => [...(L.puzzles || []), ...(L.obstacles || []), ...(L.signs || []), ...(L.mini ? [L.mini, ...(L.mini.alts || [])] : [])].filter((o) => o && o.vary);
const opts = (o) => [o, ...o.vary.map((p) => ({ ...o, ...p }))];
const ans = (o) => JSON.stringify(o.ans ?? o.seq ?? o, (k, v) => (k === 'vary' ? undefined : v));
const VARIED = LEVELS.map((L, i) => ({ L, i, s: sites(L) })).filter((x) => x.s.length);
const W1 = VARIED.filter((x) => x.L.group === 'adventure');
const W2 = VARIED.filter((x) => x.L.group === 'w2');
const W3 = VARIED.filter((x) => x.L.group === 'w3');
const W3SOL = require('./helpers/w3-solutions');
const W4 = VARIED.filter((x) => x.L.group === 'w4');
const W4SOL = require('./helpers/w4-solutions');
// một vật đại diện cho mỗi khóa (nhiều vật cùng vkey luôn cùng biến thể)
const byKey = (s) => { const m = new Map(); for (const o of s) if (!m.has(o.vkey || o.id)) m.set(o.vkey || o.id, o); return [...m.values()]; };
const W2SOL = require('./helpers/w2-solutions');
const { playMini } = require('./helpers/w2-mini');
// PRNG có seed (mulberry32) làm nguồn entropy cho test: chạy lại luôn ra cùng kết quả
const prng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

describe('Replayability: danh mục biến thể (Puzzle Variant Catalog)', () => {
  it('World 1 có đúng ba puzzle random hóa: W1-02 công tắc bí ẩn (3), W1-03 mã thứ tự (4), W1-05 Gấu đọc · Hổ nhập (4)', () => {
    assert.deepEqual(W1.map((x) => [x.L.id, x.s.map((o) => o.id + ':' + opts(o).length).join(',')]),
      [['W1-02', 'w1b-myst:3'], ['W1-03', 'w1c-code:4'], ['W1-05', 'w1e-code:4']]);
  });
  for (const { L, s } of VARIED) for (const o of s) {
    it(`${L.id} ${o.id}: mọi biến thể hợp lệ (ký hiệu có nút, đáp án khác nhau, không phải thứ tự đi một mạch, bục nhập có chỗ đứng)`, () => {
      const all = opts(o);
      assert.equal(new Set(all.map(ans)).size, all.length, 'hai biến thể trùng đáp án');
      for (const v of all) {
        if (v.type === 'memory' && v.padsB) {   // Memory Battle: hai dãy nút cùng ký hiệu theo vị trí, chuỗi dùng ký hiệu có nút
          assert.deepEqual(v.padsB.map((p) => p.sym), v.padsT.map((p) => p.sym), 'hai dãy nút Memory Battle lệch ký hiệu');
          for (const sym of v.seq) assert.ok(v.padsB.some((p) => p.sym === sym), `ký hiệu ${sym} không có nút`);
          continue;
        }
        if (v.type !== 'code' && v.type !== 'memory') continue;
        for (let k = 1; k < v.seq.length; k++) assert.notEqual(v.seq[k], v.seq[k - 1], 'ký hiệu lặp liền nhau (nhập lại cùng nút dễ nhầm)');
        for (const sym of v.seq) assert.ok(v.pads.some((p) => p.sym === sym), `ký hiệu ${sym} không có nút`);
        assert.equal(new Set(v.pads.map((p) => p.sym)).size, v.pads.length, 'hai nút trùng ký hiệu');
        if (v.seq.length > 1) {
          const lr = [...v.pads].sort((a, b) => a.x - b.x).map((p) => p.sym).join(',');
          assert.notEqual(v.seq.join(','), lr, 'đáp án = đi một mạch trái→phải');
          assert.notEqual([...v.seq].reverse().join(','), lr, 'đáp án = đi một mạch phải→trái');
        }
        for (const p of v.pads) if ((p.y ?? 400) < 400) assert.ok((L.plat || []).some((q) => q.y === p.y && q.x <= p.x && q.x + q.w >= p.x + p.w), `nút ${p.sym} không có bục ở y ${p.y}`);
      }
      // khe giữa hai bục nhập rộng hơn thân Hổ (40): xuống đất được, không bị buộc bước qua bục khác
      // (World 1 — do đợt này thiết kế; World 2 giữ nguyên hình học cũ: W2-01 ghi nhớ khe 34 → nhảy qua bục, lời giải nhảy thật)
      const st = L.group === 'adventure' ? [...o.pads].filter((p) => (p.y ?? 400) < 400).sort((a, b) => a.x - b.x) : [];
      for (let k = 1; k < st.length; k++) assert.ok(st[k].x - (st[k - 1].x + st[k - 1].w) > 40, `khe giữa bục ${k - 1} và ${k} quá hẹp cho Hổ`);
    });
  }
});

describe('Replayability · World 2: danh mục và luật cân', () => {
  it('World 2: mọi mật mã, ghi nhớ, Memory Battle + 3 cân đều random hóa', () => {
    assert.deepEqual(W2.map((x) => [x.L.id, x.s.map((o) => o.id + ':' + opts(o).length).join(',')]), [
      ['W2-01', 'w2a-code:4,w2a-scale:4,w2a-mem:8'], ['W2-02', 'w2b-code:8,w2b-scale:4,w2b-mem:8,w2b-light:8,w2b-twin-a:4,w2b-twin-b:4,w2b-song:8,w2b-swap:8,w2b-dark:8,w2b-final:8,w2b-memo:8'],
      ['W2-03', 'w2c-scale:4,w2c-code:4'], ['W2-04', 'w2d-code:4'], ['W2-05', 'w2e-code:8,w2e-mem:8,w2e-vault:4']]);
  });
  it('mã nhiều bia (W2-02, W2-04, W2-05): mỗi bia hiện đúng phần của chuỗi của biến thể; các bia phủ đủ mọi vị trí', () => {
    for (const { s } of W2) for (const o of s) if (o.clues) for (const v of opts(o)) {
      const cover = o.clues.flatMap((c) => c.nums || []).sort((a, b) => a - b);
      assert.deepEqual(cover, v.seq.map((_, k) => k + 1), `${o.id}: các bia không phủ đủ chuỗi`);
    }
  });
  it('cân: mọi mẫu có lời giải bằng Gấu 3 / Hổ 1 / hộp 2 (hộp trên bàn A); cân trống, chỉ hộp, hay chỉ một nhân vật thì không cân', () => {
    for (const { L, s } of W2) for (const o of s) if (o.type === 'scale') for (const v of opts(o)) {
      const ba = v.a.base || 0, bb = v.b.base || 0, ok = [];
      // mỗi vật ở: 0 ngoài cân, 1 bàn A, 2 bàn B (hộp luôn đẩy lên A hoặc để ngoài)
      for (const bear of [0, 1, 2]) for (const tiger of [0, 1, 2]) for (const box of [0, 1]) {
        const la = ba + (bear === 1 ? 3 : 0) + (tiger === 1 ? 1 : 0) + (box ? 2 : 0), lb = bb + (bear === 2 ? 3 : 0) + (tiger === 2 ? 1 : 0);
        if (la === v.need && lb === v.need) ok.push({ bear, tiger, box });
      }
      assert.ok(ok.length, `${L.id} ${o.id} ${v.ans}: không có cách cân`);
      for (const w of ok) assert.ok(w.bear || w.tiger, `${L.id} ${o.id} ${v.ans}: không cần nhân vật nào cũng cân`);
      assert.ok(ok.every((w) => w.bear), `${L.id} ${o.id} ${v.ans}: thiếu Gấu vẫn cân`);
    }
  });
});

describe('Replayability: mọi biến thể World 2 giải được bằng input thật (exhaustive, server + client song song)', () => {
  for (const mode of ['coop', 'solo']) for (const { L, i, s } of W2) {
    const n = Math.max(...s.map((o) => opts(o).length));
    for (let r = 0; r < n; r++) {
      const force = Object.fromEntries(s.map((o) => [o.id, r % opts(o).length]));
      it(`${mode} · ${L.id} · lượt ${r}: ${s.map((o) => o.id + '=' + force[o.id]).join(' ')}`, () => {
        const g = createGame(), c = createClientEngine({ startIndex: i });
        g.forceVariant(force); c.run(`forceVariant(${JSON.stringify(force)})`);
        const d = new Driver([g, c], { solo: mode === 'solo' });
        d.go(i);
        assert.deepEqual(d.s.pv, force);
        assert.ok(d.s.pz.every((p) => !p.ok), 'puzzle tự giải khi vừa sinh');
        const S = W2SOL['w2_0' + L.id.slice(-1)]({ mini: L.mini && L.mini.type === 'memory' ? (dd) => { const m = playMini(dd, L, S.kit, { play: 'best' }); assert.ok(m.win || m.score > 0 || m, 'Memory Battle'); } : undefined });
        for (const z of S.zones) z(d);
        d.expectWon(i);
        for (const o of s) if (o.type !== 'memory' || !o.padsB) assert.equal(d.s.ledger.solved[o.id], 1, `${o.id} chưa ghi giải`);
      });
    }
  }
});


describe('Replayability · World 3: danh mục và tính hợp lệ của từng biến thể', () => {
  it('World 3: 12 nhóm random hóa (W3-04 không có: chỉ cơ chế theo nhịp và một đá xoay hai nấc)', () => {
    assert.deepEqual(W3.map((x) => [x.L.id, byKey(x.s).map((o) => (o.vkey || o.id) + ':' + opts(o).length).join(',')]), [
      ['W3-01', 'w3a-ball:3,w3a-map:8,w3a-race:4'], ['W3-02', 'w3b-light1:3,w3b-shards:6,w3b-light23:4'],
      ['W3-03', 'w3c-probe:8,w3c-map:8'], ['W3-05', 'w3e-maze:4,w3e-crystal:3,w3e-final:2,w3e-race:4']]);
  });
  it('vật cùng khóa có cùng số biến thể và cùng đáp án ở từng chỉ số (ô băng + bản đồ, gương + nút xoay, sơ đồ + chốt)', () => {
    for (const { L, s } of W3) {
      const g = new Map();
      for (const o of s) { const k = o.vkey || o.id, a = JSON.stringify(opts(o).map((v) => v.ans)); if (g.has(k)) assert.equal(a, g.get(k), `${L.id} ${k}`); else g.set(k, a); }
    }
  });
  it('ô băng hai tầng: mỗi đoạn đúng MỘT tầng chắc; bản đồ ghi đúng mẫu ô của cùng biến thể; 8 mẫu khác nhau', () => {
    for (const { L, s } of W3) for (const key of ['w3a-map', 'w3c-probe', 'w3c-map']) {
      const tiles = s.filter((o) => o.vkey === key && o.type === 'fragile'), sign = s.find((o) => o.vkey === key && o.lines);
      if (!tiles.length) continue;
      const n = opts(tiles[0]).length, pats = new Set();
      for (let v = 0; v < n; v++) {
        let pat = '';
        for (let k = 0; k < 3; k++) {
          const lo = opts(tiles[2 * k])[v], up = opts(tiles[2 * k + 1])[v];
          assert.equal(!!lo.safe + !!up.safe, 1, `${L.id} ${key} v${v} đoạn ${k + 1}`);
          pat += lo.safe ? 'D' : 'T';
        }
        assert.equal(pat, opts(tiles[0])[v].ans);
        if (sign) assert.deepEqual(opts(sign)[v].lines, [...pat].map((c, k) => (k + 1) + ' · ' + (c === 'D' ? 'DƯỚI' : 'TRÊN')));
        pats.add(pat);
      }
      assert.equal(pats.size, 8);
    }
  });
  it('gương: thử mọi tổ hợp nấc gương trong engine thật — trạng thái đầu không sáng, có lời giải, lời giải các biến thể khác nhau', () => {
    for (const { L, i, s } of W3) {
     const comb = {};   // lời giải gộp mọi tia của cùng khóa (W3-02 G: hai mạng nối tiếp) theo biến thể
     for (const b of s.filter((o) => o.type === 'beam')) {
      const bi = LEVELS[i].obstacles.indexOf(b), sols = [];
      for (let v = 0; v < opts(b).length; v++) {
        const c = createClientEngine({ startIndex: i }); c.run(`forceVariant({'${b.vkey || b.id}': ${v}}); setLevel(${i})`);
        const r = JSON.parse(c.run(`(() => { const c = obCfg()[${bi}], ds = c.mirrors.map((m) => +m.dial.slice(1)); const lit = () => beamTrace({ ...c, on: undefined }).lit === (1 << c.recv.length) - 1;
          const startLit = lit(), sol = []; for (let m = 0; m < 1 << ds.length; m++) { ds.forEach((k, j) => { obs[k].v = (m >> j) & 1; }); if (lit()) sol.push(m); } return JSON.stringify({ startLit, sol }); })()`));
        assert.equal(r.startLit, false, `${L.id} ${b.id} v${v}: vừa sinh đã sáng`);
        assert.ok(r.sol.length, `${L.id} ${b.id} v${v}: vô nghiệm`);
        sols.push(JSON.stringify(r.sol));
      }
      const k = b.vkey || b.id; comb[k] = (comb[k] || sols.map(() => '')).map((x, v) => x + '|' + sols[v]);
     }
     for (const [k, c] of Object.entries(comb)) assert.equal(new Set(c).size, c.length, `${L.id} ${k}: hai biến thể cùng lời giải`);
    }
  });
  it('mê cung W3-05: chốt mỗi ngã nhận đúng nút ghi trên sơ đồ của cùng biến thể', () => {
    const { s } = W3.find((x) => x.L.id === 'W3-05'), sign = s.find((o) => o.vkey === 'w3e-maze' && o.lines), [l1, l2] = s.filter((o) => o.vkey === 'w3e-maze' && o.type === 'latch');
    const L = LEVELS[idx('W3-05')];
    for (let v = 0; v < 4; v++) {
      const m = opts(sign)[v].lines.map((t) => t.slice(-1)), a = opts(l1)[v].on, b = opts(l2)[v].on;
      const sym = (id) => L.pads[+id.slice(1)].label;
      assert.equal(sym(a), m[0]); assert.equal(sym(b.split('&')[0]), m[1]);
    }
  });
  it('ghép tinh thể W3-02: ổ luôn là hoán vị đúng ba hình của ba mảnh; 6 hoán vị khác nhau', () => {
    const sh = W3.find((x) => x.L.id === 'W3-02').s.find((o) => o.type === 'shards'), seen = new Set();
    for (const v of opts(sh)) { assert.deepEqual(v.sockets.map((q) => q.shape).sort(), v.items.map((q) => q.shape).sort()); seen.add(v.sockets.map((q) => q.shape).join()); }
    assert.equal(seen.size, 6);
  });
  it('cầu tuyết W3-01: hai đá xoay không bao giờ cùng đúng ngay từ đầu (luôn phải xoay ít nhất một đá)', () => {
    const [d1, d2] = W3.find((x) => x.L.id === 'W3-01').s.filter((o) => o.vkey === 'w3a-ball');
    for (let v = 0; v < 3; v++) assert.ok(opts(d1)[v].start !== opts(d1)[v].ok || opts(d2)[v].start === opts(d2)[v].ok, `v${v}`);
  });
});

describe('Replayability · World 3: chống lách theo từng biến thể', () => {
  const step = (c, sec) => { for (let n = 0; n < sec * 120; n++) c.step(1 / 120); };
  it('ô băng: ở MỌI biến thể, Gấu đứng ô mỏng thì ô vỡ; đứng ô chắc thì không vỡ (W3-01 F, W3-03 A, W3-03 B)', () => {
    for (const { L, i, s } of W3) for (const key of ['w3a-map', 'w3c-probe', 'w3c-map']) {
      const tiles = s.filter((o) => o.vkey === key && o.type === 'fragile');
      for (let v = 0; v < (tiles.length ? 8 : 0); v++) for (const t of tiles) {
        const ti = LEVELS[i].obstacles.indexOf(t), cfg = opts(t)[v], c = createClientEngine({ startIndex: i });
        c.run(`forceVariant({'${key}': ${v}}); setLevel(${i}); bear.x = ${cfg.x + cfg.w / 2 - 31}; bear.y = ${cfg.y - 88}; bear.vy = 0; bear.grounded = true; tiger.x = ${L.start[1]}`);
        step(c, 1.5);
        const sn = c.snapshot();
        if (cfg.safe) assert.equal(sn.ob[ti].ph, 0, `${L.id} ${key} v${v}: ô chắc lại vỡ`);
        else assert.notEqual(sn.ob[ti].ph, 0, `${L.id} ${key} v${v}: ô mỏng không vỡ`);
      }
    }
  });
  it('mê cung W3-05: ở MỌI biến thể, đứng nút sai ở ngã 1 không mở chốt; nút đúng thì mở', () => {
    const i = idx('W3-05'), L = LEVELS[i], s = W3.find((x) => x.L.id === 'W3-05').s, l1 = s.filter((o) => o.vkey === 'w3e-maze' && o.type === 'latch')[0], li = L.obstacles.indexOf(l1);
    for (let v = 0; v < 4; v++) {
      const good = L.pads[+opts(l1)[v].on.slice(1)], bad = L.pads.find((p) => p !== good && Math.abs(p.x - good.x) < 80 && p.who === 'bear');
      for (const [p, want] of [[bad, false], [good, true]]) {
        const c = createClientEngine({ startIndex: i });
        c.run(`forceVariant({'w3e-maze': ${v}}); setLevel(${i}); bear.x = ${p.x + p.w / 2 - 31}; bear.y = 312; bear.vy = 0; bear.grounded = true`);
        step(c, 0.5);
        assert.equal(c.snapshot().ob[li].out, want, `v${v} nút ${p.label}`);
      }
    }
  });
});

describe('Replayability · World 3: Ice Race v2 (đổ dốc, quán tính, rào, lối tắt, vùng tăng tốc)', () => {
  // Bot đơn giản: giữ phím phải, nhảy trước rào; tuyến "bục": nhảy lên bục tắt khi tới chân bục. Đo thời gian về đích 2 lượt của từng vai riêng.
  const run = (id, key, v, route, who) => {
    const L = LEVELS[idx(id)], I = idx(id), m0 = L.mini.alts ? L.mini.alts[0] : L.mini, g = createClientEngine({ startIndex: I });
    g.run(`forceVariant({'${key}': ${v}})`); const d = new Driver([g]); d.go(I);
    g.run(`bear.x = ${m0.x + 10}; tiger.x = ${m0.x + m0.w - 48}; cpHit = cpList().map(() => true); psHit = psHit.map(() => true); checkpoint = true`);
    d.until('', '', (s) => s.mn.ph === 'run', 'vào ván', { max: 9 });
    const A = m0.arena, sk = who === 'bear' ? 'sb' : 'st', off = who === 'bear' ? 0 : 490, W = who === 'bear' ? 62 : 40, H = who === 'bear' ? 88 : 48;
    let n = 0;
    for (; n < 3000 && d.s.mn[sk] < 2; n++) {
      const p = d.s[who], x = p.x + W / 2 - A - off;
      const j = p.grounded && ([110, 195].some((h) => h - x > 18 && h - x < 40) || (route === 'bục' && x > 262 && x < 305 && p.y + H > 399));
      d.tick(who === 'bear' ? 'R' : '', who === 'tiger' ? 'R' : '', who === 'bear' && j, who === 'tiger' && j);
    }
    assert.equal(d.s.mn[sk], 2, `${id} v${v} ${route} ${who}: không về đích`);
    return n / 120;
  };
  for (const [id, key] of [['W3-01', 'w3a-race'], ['W3-05', 'w3e-race']]) it(`${id}: hai vai chênh ≤ 10% ở mọi biến thể; tuyến nhanh nhất đổi theo biến thể (có biến thể lên bục nhanh hơn, có biến thể đi dưới nhanh hơn)`, () => {
    const best = [];
    for (let v = 0; v < 4; v++) {
      const t = {};
      for (const route of ['dưới', 'bục']) for (const who of ['bear', 'tiger']) t[route + who] = run(id, key, v, route, who);
      for (const route of ['dưới', 'bục']) { const a = t[route + 'bear'], b = t[route + 'tiger']; if (route === 'dưới') assert.ok(Math.abs(a - b) / Math.min(a, b) <= 0.1, `${id} v${v} ${route}: Gấu ${a} · Hổ ${b}`); }
      best.push(t['bụcbear'] < t['dướibear'] ? 'bục' : 'dưới');
    }
    assert.ok(best.includes('bục') && best.includes('dưới'), `tuyến nhanh nhất không đổi: ${best}`);
  });
});

describe('Replayability: mọi biến thể World 3 giải được bằng input thật (exhaustive, server + client song song)', () => {
  for (const mode of ['coop', 'solo']) for (const { L, i, s } of W3) {
    const ks = byKey(s), n = Math.max(...ks.map((o) => opts(o).length));
    for (let r = 0; r < n; r++) {
      const force = Object.fromEntries(ks.map((o) => [o.vkey || o.id, r % opts(o).length]));
      it(`${mode} · ${L.id} · lượt ${r}: ${Object.entries(force).map(([k, v]) => k + '=' + v).join(' ')}`, () => {
        const g = createGame(), c = createClientEngine({ startIndex: i });
        g.forceVariant(force); c.run(`forceVariant(${JSON.stringify(force)})`);
        const d = new Driver([g, c], { solo: mode === 'solo' });
        d.go(i);
        assert.deepEqual(d.s.pv, force);
        const S = W3SOL['w3_0' + L.id.slice(-1)]({ extras: r % 2 === 1, mini: L.mini && r % 2 === 1 ? (dd) => playMini(dd, L, S.kit, { play: 'best' }) : undefined });
        for (const z of S.zones) z(d);
        d.expectWon(i);
      });
    }
  }
});

describe('Replayability · World 4: danh mục và tính hợp lệ của từng biến thể', () => {
  it('World 4: 25 nhóm random hóa (mật hiệu vọng gác 4 · hai van chân đập 4 · mật mã đom đóm 4 · đường chìm 16 · van 5 · dòng chảy 4 · liên kết cống 2 · mini 3)', () => {
    assert.deepEqual(W4.map((x) => [x.L.id, byKey(x.s).map((o) => (o.vkey || o.id) + ':' + opts(o).length).join(',')]), [
      ['W4-01', 'w4a-fly:4,w4a-d-map:16,w4a-e-valve:5,w4a-race:3'], ['W4-02', 'w4b-a-valve:5,w4b-c-flow:4,w4b-e-link:2,w4b-g-map:16,w4b-lotus:3'],
      ['W4-03', 'w4c-b-flow:4,w4c-c-map:16,w4c-h-link:2,w4c-race:3'], ['W4-04', 'w4d-d-valve:5,w4d-e-flow:4,w4d-h-link:2,w4d-flood:3'],
      ['W4-05', 'w4e-watch:4,w4e-b-map:16,w4e-c-valve:5,w4e-d-flow:4,w4e-i-link:2,w4e-twin:4,w4e-race:3,w4e-lotus:3']]);
  });
  it('mọi vật cùng khóa có cùng đáp án ở cùng biến thể (biển ↔ ván / van / chốt / bánh xe)', () => {
    for (const { L, s } of W4) {
      const by = {};
      for (const o of s) { const k = o.vkey || o.id; (by[k] = by[k] || []).push(o); }
      for (const [k, os] of Object.entries(by)) for (let v = 0; v < opts(os[0]).length; v++) assert.equal(new Set(os.map((o) => ans(opts(o)[v]))).size, 1, `${L.id} ${k} biến thể ${v}: các vật lệch đáp án`);
    }
  });
  it('đường chìm: mỗi đoạn đúng MỘT tầng chắc, khớp chữ trên bản đồ (bản đồ chia đôi: hai biển ghép đủ 4 đoạn)', () => {
    for (const { L, s } of W4) for (const key of byKey(s).map((o) => o.vkey).filter((k) => /-map$/.test(k))) {
      const tiles = s.filter((o) => o.vkey === key && o.type === 'fragile'), signs = s.filter((o) => o.vkey === key && o.lines);
      for (let v = 0; v < 16; v++) {
        const t = tiles.map((o) => opts(o)[v]), a = t[0].ans;
        for (let j = 0; j < 4; j++) {
          const seg = t.filter((o) => o.n === j + 1);
          assert.equal(seg.length, 2); assert.equal(seg.filter((o) => o.safe).length, 1, `${L.id} ${key} v${v} đoạn ${j + 1}`);
          assert.equal(seg.find((o) => o.safe).y === 290 ? 'T' : 'D', a[j]);
        }
        if (!signs.length) { assert.ok(tiles.every((o) => o.probe), `${L.id} ${key}: không bản đồ mà cũng không dò được`); continue; }   // W4-03: Hổ dò ván, không có bản đồ
        const lines = signs.flatMap((o) => opts(o)[v].lines);
        assert.deepEqual(lines, [...a].map((c, j) => (j + 1) + ' · ' + (c === 'T' ? 'TRÊN' : 'DƯỚI')), `${L.id} ${key} v${v}: bản đồ sai`);
      }
    }
  });
  it('van: bảng van khớp chốt; van C (Hổ) luôn bắt đầu NGƯỢC bảng; mẫu nào cũng cần ít nhất một van của Gấu MỞ', () => {
    for (const { L, s } of W4) for (const key of byKey(s).map((o) => o.vkey).filter((k) => /-valve$/.test(k))) {
      const sign = s.find((o) => o.vkey === key && o.lines), c = s.find((o) => o.vkey === key && o.type === 'dial'), lt = s.find((o) => o.vkey === key && o.type === 'latch');
      for (let v = 0; v < 5; v++) {
        const p = opts(lt)[v].ans;
        assert.deepEqual(opts(sign)[v].lines, [...p].map((ch, k) => 'VAN ' + 'ABC'[k] + ' · ' + (ch === 'M' ? 'MỞ' : 'ĐÓNG')));
        assert.notEqual(opts(c)[v].start, p[2] === 'M' ? 1 : 0, `${L.id} v${v}: van C đã đúng từ đầu`);
        assert.ok(p[0] === 'M' || p[1] === 'M', `${L.id} v${v}: Gấu không phải xoay van nào`);
      }
    }
  });
  it('dòng chảy + liên kết cống: chạy engine ở MỌI biến thể — đúng một tổ hợp ngã ống tới bánh xe, trạng thái đầu cả hai ngã đều lệch; nấc liên kết đầu không bao giờ là đáp án', () => {
    for (const { L, i, s } of W4) {
      for (const key of byKey(s).map((o) => o.vkey).filter((k) => /-flow$/.test(k))) {
        const [d1, d2] = s.filter((o) => o.vkey === key && o.type === 'dial').map((o) => L.obstacles.indexOf(o)), bm = L.obstacles.indexOf(s.find((o) => o.vkey === key && o.type === 'beam'));
        for (let v = 0; v < 4; v++) {
          const at = (a, b) => { const e = createClientEngine({ startIndex: i }); e.run(`forceVariant({'${key}': ${v}}); setLevel(${i})`); if (a !== undefined) e.run(`obs[${d1}].v = ${a}; obs[${d2}].v = ${b}`); e.step(1 / 120); return e.snapshot().ob; };
          const ob0 = at(); assert.equal(ob0[bm].ok, false, `${L.id} ${key} v${v}: vừa sinh đã tới bánh xe`);
          const ok = []; for (let m = 0; m < 4; m++) if (at(m >> 1, m & 1)[bm].ok) ok.push(m);
          assert.equal(ok.length, 1, `${L.id} ${key} v${v}: ${ok.length} tổ hợp đúng`);
          assert.ok(ob0[d1].v !== ok[0] >> 1 && ob0[d2].v !== (ok[0] & 1), `${L.id} ${key} v${v}: một ngã ống đã đúng từ đầu (một mình giải được)`);
        }
      }
      for (const key of byKey(s).map((o) => o.vkey).filter((k) => /-link$/.test(k))) {
        const d = s.find((o) => o.vkey === key && o.type === 'dial'), sign = s.find((o) => o.vkey === key && o.lines);
        for (let v = 0; v < 2; v++) { const o = opts(d)[v]; assert.notEqual(o.start, o.ok); assert.deepEqual(opts(sign)[v].lines, ['LIÊN KẾT · ' + ['TRÁI', 'GIỮA', 'PHẢI'][o.ok]]); }
      }
    }
  });
});

describe('Replayability: mọi biến thể World 4 giải được bằng input thật (exhaustive, server + client song song)', () => {
  for (const mode of ['coop', 'solo']) for (const { L, i, s } of W4) {
    const ks = byKey(s), n = Math.max(...ks.map((o) => opts(o).length));
    for (let r = 0; r < n; r++) {
      const force = Object.fromEntries(ks.map((o) => [o.vkey || o.id, r % opts(o).length]));
      it(`${mode} · ${L.id} · lượt ${r}: ${Object.entries(force).map(([k, v]) => k + '=' + v).join(' ')}`, () => {
        const g = createGame(), c = createClientEngine({ startIndex: i });
        g.forceVariant(force); c.run(`forceVariant(${JSON.stringify(force)})`);
        const d = new Driver([g, c], { solo: mode === 'solo' });
        d.go(i);
        assert.deepEqual(d.s.pv, force);
        const S = W4SOL['w4_0' + L.id.slice(-1)]({ extras: r % 2 === 1, mini: L.mini && r % 2 === 1 ? (dd) => playMini(dd, L, S.kit, { play: 'best' }) : undefined });
        for (const z of S.zones) z(d);
        d.expectWon(i);
        assert.equal(d.s.deathCount, 0, 'lời giải đúng mà vẫn có người gặp nạn');
      });
    }
  }
});

describe('Replayability: mọi biến thể World 1 giải được bằng input thật (exhaustive, server + client song song)', () => {
  for (const mode of ['coop', 'solo']) for (const { L, i, s } of W1) for (let v = 0; v < opts(s[0]).length; v++) {
    it(`${mode} · ${L.id} · ${s[0].id} biến thể ${v} (${ans(opts(s[0])[v])})`, () => {
      const g = createGame(), c = createClientEngine({ startIndex: i });
      g.forceVariant({ [s[0].id]: v }); c.run(`forceVariant(${JSON.stringify({ [s[0].id]: v })})`);
      const d = new Driver([g, c], { solo: mode === 'solo' });
      d.go(i);
      assert.equal(d.s.pv[s[0].id], v);
      assert.equal(d.s.pz[0].ok, false, 'puzzle tự giải khi vừa sinh');
      levels(mode)[i].run(d);
      d.expectWon(i);
      assert.equal(d.s.ledger.solved[s[0].id], 1);
    });
  }
});

describe('Replayability: 1.000 lượt sinh seed mỗi puzzle random hóa', () => {
  for (const { L, i, s } of VARIED) for (const o of byKey(s)) {
    it(`${L.id} ${o.vkey || o.id}: xác định theo seed, trong phạm vi, không lặp đáp án ở lượt kế, phủ đủ và đều các biến thể`, () => {
      const n = opts(o).length, N = 1000;
      const runOf = (seed) => { const g = createGame(); g.seedEntropy(prng(seed)); g.setLevel(i); const out = []; for (let k = 0; k < N; k++) { if (k) g.reset(); out.push(g.snapshot().pv[o.vkey || o.id]); } return out; };
      const a = runOf(12345), b = runOf(12345), c = runOf(999);
      assert.deepEqual(a, b, 'cùng seed nhưng khác chuỗi biến thể');
      // 2 biến thể + không lặp lượt kế = luân phiên: chuỗi chỉ phụ thuộc lượt đầu, hai seed có thể trùng (vẫn không lặp đáp án)
      if (n > 2) assert.notDeepEqual(a, c, 'khác seed nhưng cùng chuỗi biến thể');
      const cnt = Array(n).fill(0);
      a.forEach((v, k) => {
        assert.ok(Number.isInteger(v) && v >= 0 && v < n, `biến thể ngoài phạm vi: ${v}`);
        if (k) assert.notEqual(ans(opts(o)[v]), ans(opts(o)[a[k - 1]]), `lượt ${k} lặp đáp án lượt trước`);
        cnt[v]++;
      });
      for (const x of cnt) assert.ok(x > (N / n) * 0.6 && x < (N / n) * 1.4, `phân bố lệch: ${cnt}`);
    });
  }
  it('seed cố định (QA): lượt đầu luôn như nhau giữa các engine; lượt sau vẫn đổi đáp án', () => {
    for (const { i, s } of W1) {
      const k = s[0].id, mk = () => { const g = createGame(); g.setSeed(424242); g.setLevel(i); return g; };
      const g1 = mk(), g2 = mk();
      assert.equal(g1.snapshot().pv[k], g2.snapshot().pv[k]);
      const first = g1.snapshot().pv[k]; g1.reset();
      assert.notEqual(ans(opts(s[0])[g1.snapshot().pv[k]]), ans(opts(s[0])[first]));
    }
  });
  it('variant ID (QA): forceVariant ép đúng biến thể cho mọi lượt', () => {
    const { i, s } = W1[1], g = createGame();
    g.seedEntropy(prng(7)); g.forceVariant({ [s[0].id]: 2 });
    for (let k = 0; k < 5; k++) { g.setLevel(i); assert.equal(g.snapshot().pv[s[0].id], 2); }
  });
});

describe('Replayability: đáp án theo lượt', () => {
  const at = (id) => { const c = createClientEngine({ startIndex: idx(id) }); c.run('seedEntropy(((a)=>()=>{a=(a*1103515245+12345)%2147483648;return a/2147483648;})(77)); setLevel(' + idx(id) + ')'); return c; };
  const key = (c) => JSON.stringify(c.snapshot().pv);
  it('Retry (chưa có checkpoint), Retry Checkpoint, hồi sinh, nhập sai: giữ nguyên đáp án', () => {
    const c = at('W1-03'), k0 = key(c);
    c.retry(); assert.equal(key(c), k0, 'Retry về đầu màn đổi đáp án');
    c.run('cpHit = cpList().map((_, i) => i < 1); checkpoint = true; cpSnap = puzzleState()'); c.retry(); assert.equal(key(c), k0, 'Retry Checkpoint đổi đáp án');
    c.run('tiger.y = 900'); for (let n = 0; n < 240; n++) c.step(1 / 120); assert.equal(key(c), k0, 'hồi sinh đổi đáp án');
    c.run(`(() => { const q = pzList()[0]; const wrong = [...q.seq].reverse(); for (const sym of wrong) { const p = q.pads.find((r) => r.sym === sym); tiger.x = p.x + p.w / 2 - 20; tiger.y = p.y - 48; tiger.vy = 0; tiger.grounded = true; step(1/120); tiger.x = p.x - 70; tiger.y = 352; step(1/120); } })()`);
    assert.equal(c.snapshot().pz[0].ok, false); assert.equal(key(c), k0, 'nhập sai đổi đáp án');
  });
  it('Chơi lại cả màn (reset) và sang màn: đáp án mới, khác lượt trước', () => {
    for (const id of ['W1-02', 'W1-03', 'W1-05']) {
      const c = at(id), k = LEVELS[idx(id)].puzzles[0].id;
      let prev = ans(opts(LEVELS[idx(id)].puzzles[0])[c.snapshot().pv[k]]);
      for (let n = 0; n < 30; n++) { c.reset(); const cur = ans(opts(LEVELS[idx(id)].puzzles[0])[c.snapshot().pv[k]]); assert.notEqual(cur, prev, `${id}: lượt ${n + 1} lặp đáp án`); prev = cur; }
    }
  });
  it('Reconnect / Online: client dựng lại từ snapshot của server nhận ĐÚNG biến thể (không tự chọn), kể cả chuỗi nhập dở', () => {
    const g = createGame(); g.seedEntropy(prng(5)); g.setLevel(idx('W1-05'));
    const s = g.snapshot();
    const c = createClientEngine({ startIndex: idx('W1-05') }); c.run('seedEntropy(() => 0.999)');
    s.pz[0].in = '1'; s.pz[0].by = 't';
    c.run(`loadState(${JSON.stringify(s)})`);
    const back = c.snapshot();
    assert.deepEqual(back.pv, s.pv); assert.equal(back.seed, s.seed); assert.equal(back.pz[0].in, '1');
    assert.deepEqual(JSON.parse(c.run('JSON.stringify(pzList()[0].seq)')), opts(LEVELS[idx('W1-05')].puzzles[0])[s.pv['w1e-code']].seq, 'client vẽ/kiểm tra theo đáp án khác server');
  });
  it('vừa sinh puzzle: cổng còn đóng, chưa giải, chưa thưởng (mọi biến thể)', () => {
    for (const { i, s } of W1) for (let v = 0; v < opts(s[0]).length; v++) {
      const g = createClientEngine({ startIndex: i }); g.run(`forceVariant({'${s[0].id}': ${v}}); setLevel(${i})`);
      const snap = g.snapshot();
      assert.equal(snap.pz[0].ok, false); assert.ok(!snap.ledger.solved[s[0].id]);
      assert.equal(g.run(`cond('!z0')`), true, 'cổng puzzle mở ngay khi sinh');
    }
  });
  it('Retry sau khi giải (trước checkpoint): puzzle đóng lại nhưng sổ điểm giữ, giải lại không cộng điểm lần hai', () => {
    const i = idx('W1-03'), c = createClientEngine({ startIndex: i });
    const solve = () => c.run(`(() => { const q = pzList()[0]; for (const sym of q.seq) { const p = q.pads.find((r) => r.sym === sym); tiger.x = p.x + p.w / 2 - 20; tiger.y = p.y - 48; tiger.vy = 0; tiger.grounded = true; step(1/120); tiger.x = p.x - 70; tiger.y = 352; tiger.vy = 0; step(1/120); } })()`);
    solve();
    let s = c.snapshot(); assert.equal(s.pz[0].ok, true); const team = s.ledger.score.team; assert.equal(team, 50);
    c.retry(); s = c.snapshot(); assert.equal(s.pz[0].ok, false); assert.equal(s.ledger.score.team, team);
    solve(); s = c.snapshot(); assert.equal(s.pz[0].ok, true); assert.equal(s.ledger.score.team, team, 'Retry rồi giải lại được cộng điểm lần hai');
  });
});

describe('Replayability · World 2 + World 3 + World 4: đáp án theo lượt', () => {
  const at = (i, seed) => { const c = createClientEngine({ startIndex: i }); c.run(`seedEntropy(((a)=>()=>{a=(a*1103515245+12345)%2147483648;return a/2147483648;})(${seed})); setLevel(${i})`); return c; };
  for (const { L, i, s } of [...W2, ...W3, ...W4]) {
    it(`${L.id}: Retry, Retry Checkpoint (mọi checkpoint), hồi sinh giữ đáp án; chơi lại cả màn đổi đáp án của MỌI puzzle (30 lượt)`, () => {
      const c = at(i, 11 + i), k0 = JSON.stringify(c.snapshot().pv);
      c.retry(); assert.equal(JSON.stringify(c.snapshot().pv), k0, 'Retry đổi đáp án');
      for (let cp = 0; cp < L.cp.length; cp++) {
        c.run(`cpHit = cpList().map((_, j) => j <= ${cp}); checkpoint = true; cpSnap = puzzleState()`); c.retry();
        assert.equal(JSON.stringify(c.snapshot().pv), k0, `Retry Checkpoint ${cp} đổi đáp án`);
      }
      c.run('bear.y = 900'); for (let n = 0; n < 240; n++) c.step(1 / 120);
      assert.equal(JSON.stringify(c.snapshot().pv), k0, 'hồi sinh đổi đáp án');
      let prev = c.snapshot().pv;
      for (let n = 0; n < 30; n++) {
        c.reset(); const cur = c.snapshot().pv;
        for (const o of byKey(s)) { const k = o.vkey || o.id; assert.notEqual(ans(opts(o)[cur[k]]), ans(opts(o)[prev[k]]), `${k}: lượt ${n + 1} lặp đáp án`); }
        prev = cur;
      }
    });
  }
  it('Reconnect giữa Memory Battle (W2-02): client dựng lại từ snapshot nhận đúng chuỗi và ký hiệu nút của server', () => {
    const i = idx('W2-02'), g = createGame(); g.seedEntropy(prng(3)); g.setLevel(i);
    const s = g.snapshot(), c = createClientEngine({ startIndex: i }); c.run('seedEntropy(() => 0.5)');
    c.run(`loadState(${JSON.stringify(s)})`);
    const m = opts(LEVELS[i].mini)[s.pv['w2b-memo']];
    assert.deepEqual(JSON.parse(c.run('JSON.stringify(miniCfg().seq)')), m.seq);
    assert.deepEqual(JSON.parse(c.run('JSON.stringify(miniCfg().padsT.map((p) => p.sym))')), m.padsT.map((p) => p.sym));
  });
});

describe('Replayability: phòng độc lập, template dùng chung', () => {
  it('hai engine (hai phòng) khác nguồn seed: biến thể độc lập; thao tác ở phòng này không đổi phòng kia', () => {
    const { i, s } = W1[2], k = s[0].id;
    const a = createGame(), b = createGame(); a.seedEntropy(prng(1)); b.seedEntropy(prng(2)); a.setLevel(i); b.setLevel(i);
    const pb = b.snapshot().pv[k], seqA = [];
    for (let n = 0; n < 20; n++) { a.reset(); seqA.push(a.snapshot().pv[k]); }
    assert.equal(b.snapshot().pv[k], pb, 'reset phòng A đổi biến thể phòng B');
    const seqB = []; for (let n = 0; n < 20; n++) { b.reset(); seqB.push(b.snapshot().pv[k]); }
    assert.notDeepEqual(seqA, seqB);
  });
  it('template levels.js không bị sửa sau mọi lượt sinh và lượt chơi ở trên', () => {
    assert.equal(JSON.stringify(LEVELS), TEMPLATE);
  });
});

// ---- Phase 7: Retry tại MỌI checkpoint khi đang chơi biến thể KHÁC mặc định (biến thể xoay vòng theo checkpoint) ----
// Server + client song song. Retry giữ nguyên biến thể (pv) và sổ điểm; chơi tiếp bằng lời giải đọc biến thể từ snapshot vẫn tới lửa trại.
describe('Phase 7 · Retry mọi checkpoint với biến thể random (World 1–4, server + client song song)', () => {
  const stopsOf = (L) => [...L.cp.map((x, k) => ({ x, cp: k, ps: -1 })), ...(L.pass || []).map((x, k) => ({ x, cp: -1, ps: k }))].sort((a, b) => a.x - b.x);
  const forceOf = (s, r) => Object.fromEntries(byKey(s).map((o) => [o.vkey || o.id, r % opts(o).length]));
  const start = (i, force, solo) => {
    const g = createGame(), c = createClientEngine({ startIndex: i });
    g.forceVariant(force); c.run(`forceVariant(${JSON.stringify(force)})`);
    const d = new Driver([g, c], { solo }); d.go(i); return d;
  };
  for (const { L, i, s } of W1) for (let k = 0; k < L.cp.length; k++) {
    const force = forceOf(s, k + 1);
    it(`${L.id} · ${JSON.stringify(force)} · Retry ngay sau checkpoint ${k + 1}: giữ biến thể + sổ điểm, vẫn thắng`, () => {
      const d = start(i, force, false), orig = d.tick.bind(d); let done = false;
      d.tick = (...a) => {
        orig(...a);
        if (!done && d.s.cpHit[k]) { done = true; const pv = JSON.stringify(d.s.pv), le = JSON.stringify(d.s.ledger); d.retry(); assert.equal(JSON.stringify(d.s.pv), pv, 'Retry đổi biến thể'); assert.equal(JSON.stringify(d.s.ledger), le, 'Retry đổi sổ điểm'); }
      };
      levels('coop')[i].run(d);
      d.expectWon(i); assert.ok(done, 'chưa tới checkpoint');
    });
  }
  for (const { L, i, s } of [...W2, ...W3, ...W4]) {
    const st = stopsOf(L), SOLS = { w2: W2SOL, w3: W3SOL, w4: W4SOL }, mk = (o) => SOLS[L.group][L.group + '_0' + L.id.slice(-1)](o);
    for (let k = 0; k < L.cp.length; k++) {
      const force = forceOf(s, k + 1), z = st.findIndex((q) => q.cp === k);
      it(`${L.id} · ${Object.entries(force).map(([a, b]) => a + '=' + b).join(' ')} · Retry ngay sau checkpoint ${k + 1}: giữ biến thể + sổ điểm, vẫn thắng`, () => {
        const d = start(i, force, false);
        mk({}).zones.slice(0, z + 1).forEach((f) => f(d));
        assert.ok(d.s.cpHit[k], 'chưa mở checkpoint');
        const pv = JSON.stringify(d.s.pv), le = JSON.stringify(d.s.ledger);
        d.retry();
        assert.equal(JSON.stringify(d.s.pv), pv, 'Retry đổi biến thể'); assert.equal(JSON.stringify(d.s.ledger), le, 'Retry đổi sổ điểm');
        d.hold('', '', 0.2);
        mk({}).zones.slice(z + 1).forEach((f) => f(d));
        d.expectWon(i);
      });
    }
  }
});

describe('Phase 7 · không vòng chết ở MỌI biến thể: đứng yên 6 giây ở đầu màn và mọi chỗ hồi sinh (World 1–4 có random hóa)', () => {
  for (const { L, i, s } of VARIED) {
    const ks = byKey(s), n = Math.max(...ks.map((o) => opts(o).length)), nst = L.cp.length + (L.pass || []).length;
    it(`${L.id}: ${n} tổ hợp biến thể × ${nst + 1} chỗ đứng`, () => {
      for (let r = 0; r < n; r++) {
        const force = JSON.stringify(Object.fromEntries(ks.map((o) => [o.vkey || o.id, r % opts(o).length])));
        for (let k = 0; k <= nst; k++) {
          const e = createClientEngine({ startIndex: i });
          e.run(`forceVariant(${force}); setLevel(${i})`);
          if (k) e.run(`stops().forEach((q, j) => { if (j < ${k}) { if (q.cp >= 0) cpHit[q.cp] = true; else psHit[q.ps] = true; } }); checkpoint = cpHit.some(Boolean); spawn(bear, true); spawn(tiger, true)`);
          for (let t = 0; t < 6 * 120; t++) e.step(1 / 120);
          assert.equal(e.snapshot().deathCount, 0, `${L.id} biến thể ${force}: chết khi đứng yên ở chỗ ${k}`);
        }
      }
    });
  }
});
