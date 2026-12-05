'use strict';
// Chạy thử lời giải một màn (chỉ số trong levels.js) ở chế độ coop|solo trên engine server: node tools/try-level.js 8 coop
const createGame = require('../game-core');
const { Driver } = require('../tests/helpers/driver');
const { levels } = require('../tests/helpers/solutions');
const [i, mode = 'coop'] = [Number(process.argv[2]), process.argv[3]];
const d = new Driver([createGame()], { solo: mode === 'solo' });
d.go(i);
try { levels(mode)[i].run(d); d.expectWon(i); console.log('OK', JSON.stringify({ deaths: d.s.deathCount })); }
catch (e) { console.log('FAIL', String(e.message).slice(0, 700)); }
