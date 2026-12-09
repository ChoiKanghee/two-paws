'use strict';
// Chạy thử nhanh mọi màn Obstacle Lab: đứng yên 20 giây trên cả hai engine, in trạng thái obstacle cuối.
const createGame = require('../game-core');
const createClientEngine = require('../tests/helpers/client-engine');
const LEVELS = require('../public/levels.js');
for (let i = 0; i < LEVELS.length; i++) {
  if (!/lab$/.test(LEVELS[i].group)) continue;
  const a = createGame(undefined, i), b = createClientEngine({ startIndex: i });
  for (let k = 0; k < 2400; k++) { a.step(1 / 120); b.step(1 / 120); }
  const sa = JSON.stringify(a.snapshot()), sb = JSON.stringify(b.snapshot());
  const s = a.snapshot();
  console.log(LEVELS[i].id, 'deaths', s.deathCount, 'parity', sa === sb, JSON.stringify(s.ob).slice(0, 160));
}
