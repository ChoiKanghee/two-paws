'use strict';
// Nạp phía client (public/levels.js + public/engine.js + public/game.js) trong vm với DOM giả — đúng thứ tự như index.html —
// rồi bọc lại bằng cùng giao diện như game-core (input / release / step / next / retry / reset / snapshot).
// Engine là cùng một file với server; test này kiểm tra cách client ghép engine + phần vẽ không làm lệch kết quả.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const PUB = path.join(__dirname, '..', '..', 'public');

module.exports = function createClientEngine({ levels, startIndex = 0 } = {}) {
  const noop = () => {};
  const ctx2d = new Proxy({ createLinearGradient: () => ({ addColorStop: noop }) }, { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => ((t[k] = v), true) });
  const canvas = { getContext: () => ctx2d, width: 960, height: 470 };
  const context = vm.createContext({ document: { querySelector: () => canvas }, performance: { now: () => 0 }, self: {} });
  context.self = context;
  for (const f of ['levels.js', 'engine.js', 'game.js']) vm.runInContext(fs.readFileSync(path.join(PUB, f), 'utf8'), context, { filename: 'public/' + f });
  const run = (code) => vm.runInContext(code, context);
  if (levels) run(`levels.splice(0,levels.length,...${JSON.stringify(levels)})`);   // chỉ cho test: thay dữ liệu màn
  run(`setLevel(${startIndex})`);
  return {
    step: run('step'), next: run('next'), retry: run('retry'), reset: run('reset'), setLevel: run('setLevel'),
    input: run('input'), release: run('release'),
    snapshot: () => JSON.parse(run('JSON.stringify(snapshot())')),
    run,
  };
};
