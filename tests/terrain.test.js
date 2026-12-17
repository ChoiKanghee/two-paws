'use strict';
// Terrain System (R01–R06): lời giải bằng input thật ở chế độ co-op và solo (server + client engine so snapshot mỗi tick),
// vật lý cơ bản (dốc đứng không đứng lại được, hộp reset/rơi), các màn cũ không có terrain không bị ảnh hưởng.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver, DT } = require('./helpers/driver');
const { terrainLevels, terrainIndex } = require('./helpers/terrain-solutions');
const LEVELS = require('../public/levels.js');

describe('Terrain Lab: lời giải bằng input thật', () => {
  for (const mode of ['coop', 'solo']) {
    for (const lv of terrainLevels(mode)) {
      it(`${lv.id} (${mode}): thắng, không chết, server và client khớp`, () => {
        const i = terrainIndex(lv.id);
        assert.ok(i >= 0, 'màn tồn tại');
        const d = new Driver([createGame(undefined, i), createClientEngine({ startIndex: i })], { solo: mode === 'solo' });
        lv.run(d);
        assert.equal(d.s.won, true);
        assert.equal(d.s.deathCount, 0);
      });
    }
  }
  it('đủ 6 màn R01–R06', () => {
    assert.deepEqual(LEVELS.filter((l) => /^R0\d$/.test(l.id)).map((l) => l.id), ['R01', 'R02', 'R03', 'R04', 'R05', 'R06']);
  });
});

describe('Terrain: vật lý', () => {
  it('R06: Gấu một mình không lên được đồi dốc đứng (đi bộ và nhảy đều không)', () => {
    const i = terrainIndex('R06');
    const d = new Driver([createGame(undefined, i)]);
    for (let k = 0; k < 20 * 120; k++) d.tick('R', '', k % 60 === 0, false);
    assert.equal(d.s.pad[0], false, 'không tới được nút GỌI BỆ trên đồi');
    assert.equal(d.s.won, false);
  });
  it('R06: không ai đứng lại được trên sườn dốc đứng (không kẹt)', () => {
    const i = terrainIndex('R06');
    const d = new Driver([createGame(undefined, i)]);
    for (let k = 0; k < 20 * 120; k++) {
      d.tick('R', 'R', k % 90 === 0, k % 70 === 0);
      for (const w of ['bear', 'tiger']) assert.ok(Number.isFinite(d.s[w].x) && Number.isFinite(d.s[w].y), 'toạ độ hữu hạn');
    }
  });
  it('R05: hộp bị đẩy ra khỏi màn thì về chỗ cũ, không mất vĩnh viễn', () => {
    const i = terrainIndex('R05');
    const d = new Driver([createGame(undefined, i)]);
    for (let k = 0; k < 30 * 120; k++) d.tick(k < 15 * 120 ? 'R' : '', '', false, false);
    assert.ok(d.s.boxObj && Number.isFinite(d.s.boxObj.x) && d.s.boxObj.y < 600);
  });
  it('fuzz: input ngẫu nhiên trên mọi màn Terrain không sinh NaN và server/client luôn khớp', () => {
    let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (const id of ['R01', 'R02', 'R03', 'R04', 'R05', 'R06']) {
      const i = terrainIndex(id);
      const d = new Driver([createGame(undefined, i), createClientEngine({ startIndex: i })]);
      let b = '', t = '';
      for (let k = 0; k < 8 * 120; k++) {
        if (k % 30 === 0) { const p = () => ['', 'L', 'R'][Math.floor(rnd() * 3)]; b = p(); t = p(); }
        d.tick(b, t, rnd() < .02, rnd() < .02, rnd() < .01, rnd() < .01);
        for (const w of ['bear', 'tiger']) assert.ok(Number.isFinite(d.s[w].x) && Number.isFinite(d.s[w].y), `${id}: NaN`);
      }
    }
  });
});

describe('Terrain: không ảnh hưởng màn cũ', () => {
  it('chỉ R01–R06, màn World 2, World 3 và World 4 có terrain (W2-01 dốc vào hang bắt buộc có; World 4 chỉ ở đấu trường Raft Race)', () => {
    for (const l of LEVELS) if (!/^R0\d$/.test(l.id) && !['w2', 'w3', 'w4'].includes(l.group)) assert.ok(!l.terrain, l.id);
    for (const l of LEVELS.filter((x) => x.group === 'w4')) for (const t of l.terrain || []) assert.ok(t.pts[0][0] >= (l.mini.alts || [l.mini])[0].arena, l.id + ': terrain ngoài đấu trường');
    for (const l of LEVELS) if (/^R0\d$/.test(l.id) || l.id === 'W2-01') assert.ok(l.terrain, l.id);
  });
});
