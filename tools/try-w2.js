'use strict';
// Thử nhanh lời giải World 2 / World 3 bằng input thật trên engine client: node tools/try-w2.js W2-02 [coop|solo] [extras] [khu bắt đầu] [biến thể]
// Khu bắt đầu > 1: đặt cả hai ở chỗ hồi sinh đầu khu đó (chỉ để dò lỗi nhanh, không phải bằng chứng chơi trọn màn).
const createClientEngine = require('../tests/helpers/client-engine'), { Driver } = require('../tests/helpers/driver'), LEVELS = require('../public/levels.js');
const [id, mode = 'coop', extras = '', from = 1, r = -1] = process.argv.slice(2), I = LEVELS.findIndex((l) => l.id === id), L = LEVELS[I], SOL = require(`../tests/helpers/w${L.world}-solutions`);
const g = createClientEngine({ startIndex: I }), d = new Driver([g], { solo: mode === 'solo' }), S = SOL[id.replace('-', '_').toLowerCase()]({ extras: extras === 'extras' });
if (+r >= 0) g.run(`forceVariant(${JSON.stringify(Object.fromEntries([...(L.puzzles || []), ...(L.obstacles || []), ...(L.signs || [])].filter((q) => q.vary).map((q) => [q.vkey || q.id, +r % (1 + q.vary.length)])))})`);
d.go(I);
if (+from > 1) {   // giả lập đã qua các khu trước
  const k = +from - 1, s = g.snapshot(), n = (a) => (a || []).filter((x) => x < 850 * k + 100).length;
  s.cpHit = s.cpHit.map((_, i) => i < n(L.cp)); if (s.ps) s.ps = s.ps.map((_, i) => i < n(L.pass)); s.checkpoint = s.cpHit.some(Boolean);
  Object.assign(s.bear, { x: 850 * k + 15, y: 312 }); Object.assign(s.tiger, { x: 850 * k + 50, y: 352 }); g.run('loadState(' + JSON.stringify(s) + ')');
}
let t = 0; const tick = d.tick.bind(d); d.tick = (...a) => { t++; tick(...a); };
for (let k = +from - 1; k < S.zones.length; k++) { const t0 = t; try { S.zones[k](d); console.log('khu', k + 1, L.zoneNames[k], 'ok', ((t - t0) / 120).toFixed(1) + 's', d.s.deathCount ? 'CHẾT ' + d.s.deathCount : ''); } catch (e) { console.log('LỖI khu', k + 1, L.zoneNames[k], String(e.message).slice(0, 420)); process.exitCode = 1; break; } }
console.log(d.s.won ? 'THẮNG' : 'chưa thắng', 'giờ máy', (t / 120).toFixed(0) + 's', 'vật phẩm', Object.keys(d.s.ledger.got).length + '/' + L.items.length, 'chết', d.s.deathCount);
