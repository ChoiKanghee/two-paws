'use strict';
// public/game.js (client: Chơi cùng thiết bị / Chơi một mình) và game-core.js (server: Online) là hai bản của cùng một engine.
// Test này chạy hai bản song song với CÙNG input và so sánh snapshot sau mỗi tick (1/120 giây).
// Nếu ai đó sửa vật lý ở một bên mà quên bên kia, test này sẽ đỏ.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver, DT } = require('./helpers/driver');
const { levels } = require('./helpers/solutions');

const pair = (opts) => new Driver([createGame(), createClientEngine()], opts);

describe('engine client và server khớp nhau từng tick', () => {
  for (const mode of ['coop', 'solo']) {
    it(`lời giải 5 màn (${mode})`, () => {
      const d = pair({ solo: mode === 'solo' });
      levels(mode).forEach((lv, i) => {
        if (i > 0) d.next();
        lv.run(d);
        d.expectWon(i);
      });
    });
  }

  it('input ngẫu nhiên 5 phút trên cả 5 màn (có chết, hồi sinh, nhảy, cõng, đẩy hộp)', () => {
    // PRNG cố định để lỗi tái hiện được
    let seed = 20241205;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const pick = () => ['', 'L', 'R', 'R', 'L'][Math.floor(rnd() * 5)];
    for (let level = 0; level < 5; level++) {
      const d = pair();
      // đưa cả hai engine tới màn `level` bằng cách ép index: dùng lời giải các màn trước
      levels('coop').slice(0, level).forEach((lv, i) => { if (i > 0) d.next(); lv.run(d); });
      if (level > 0) d.next();
      assert.equal(d.s.index, level);
      let b = '', t = '';
      const ticks = Math.round(60 / DT); // 60 giây mỗi màn × 5 màn = 5 phút
      for (let i = 0; i < ticks; i++) {
        if (i % 30 === 0) { b = pick(); t = pick(); }
        d.tick(b, t, rnd() < 0.02, rnd() < 0.02);
      }
    }
  });
});
