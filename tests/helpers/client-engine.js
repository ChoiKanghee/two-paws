'use strict';
// Nạp public/game.js (engine chạy ở client cho chế độ Chơi cùng thiết bị / Chơi một mình) trong vm với DOM giả,
// rồi bọc lại bằng cùng giao diện như game-core (input / release / step / next / reset / snapshot).
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const SRC = path.join(__dirname, '..', '..', 'public', 'game.js');
const CODES = { bear: ['KeyA', 'KeyD', 'KeyW'], tiger: ['ArrowLeft', 'ArrowRight', 'ArrowUp'] };

module.exports = function createClientEngine({ levels } = {}) {
  const noop = () => {};
  const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => ((t[k] = v), true) });
  const canvas = { getContext: () => ctx2d, width: 960, height: 470 };
  const context = vm.createContext({ document: { querySelector: () => canvas }, performance: { now: () => 0 } });
  vm.runInContext(fs.readFileSync(SRC, 'utf8'), context, { filename: 'public/game.js' });
  const run = (code) => vm.runInContext(code, context);
  if (levels) run(`levels.splice(0,levels.length,...${JSON.stringify(levels)})`);   // chỉ cho test: thay dữ liệu màn
  run('reset()');
  const { keys, pressed } = run('({keys,pressed})');
  const step = run('step'), next = run('next'), reset = run('reset');
  const SNAP = `(()=>{const q=p=>({x:p.x,y:p.y,vy:p.vy,face:p.face,grounded:p.grounded,dead:p.dead});
    return JSON.stringify({index,bear:q(bear),tiger:q(tiger),boxObj,leverOn,plateOn,riding,won,checkpoint,cpHit,deathCount,notice,noticeTime});})()`;
  function input(role, held, jump) {
    const c = CODES[role];
    for (let i = 0; i < 3; i++) (held[i] ? keys.add(c[i]) : keys.delete(c[i]));
    if (jump) pressed.add(c[2]);
  }
  function release(role) {
    input(role, [false, false, false], false);
    pressed.delete(CODES[role][2]);
    run(`${role}.jumpBuffer=0`);
  }
  return { step, next, reset, input, release, snapshot: () => JSON.parse(run(SNAP)) };
};
