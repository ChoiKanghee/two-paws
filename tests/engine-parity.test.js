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
    it(`lời giải cả 9 màn (${mode})`, () => {
      const d = pair({ solo: mode === 'solo' });
      levels(mode).forEach((lv, i) => {
        if (i > 0) d.next();
        lv.run(d);
        d.expectWon(i);
      });
    });
  }

  it('input ngẫu nhiên 1 phút mỗi màn trên cả 9 màn (có chết, hồi sinh, nhảy, cõng, đẩy hộp, nhảy kép, dash, dậm, retry)', () => {
    // PRNG cố định để lỗi tái hiện được
    let seed = 20241205;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const pick = () => ['', 'L', 'R', 'R', 'L'][Math.floor(rnd() * 5)];
    for (let level = 0; level < require('../public/levels.js').length; level++) {
      const d = pair();
      d.go(level);
      assert.equal(d.s.index, level);
      let b = '', t = '';
      const ticks = Math.round(60 / DT);
      for (let i = 0; i < ticks; i++) {
        if (i % 30 === 0) { b = pick(); t = pick(); }
        d.tick(b, t, rnd() < 0.02, rnd() < 0.03, rnd() < 0.02, rnd() < 0.03);
        if (i % 4000 === 3999) d.retry();   // thỉnh thoảng Retry Checkpoint
      }
    }
  });
});
