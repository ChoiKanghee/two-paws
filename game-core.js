'use strict';
// Engine phía server (Online). Logic nằm trong public/engine.js — cùng file mà client dùng cho Chơi cùng thiết bị / Chơi một mình —
// và dữ liệu màn trong public/levels.js, nên server và client không thể lệch luật chơi. File này chỉ nạp chúng thành một ván riêng cho mỗi phòng.
const fs = require('node:fs'), path = require('node:path');
const SRC = fs.readFileSync(path.join(__dirname, 'public', 'engine.js'), 'utf8');
// TWO_PAWS_TEST_LEVELS: CHỈ cho test (tests/online-camp.test.js): đường dẫn file màn dựng riêng. Không đặt biến này thì luôn dùng public/levels.js.
const LEVELS = process.env.TWO_PAWS_TEST_LEVELS ? require(path.resolve(process.env.TWO_PAWS_TEST_LEVELS)) : require('./public/levels.js');
const API = '{step,reset,next,retry,input,release,snapshot,setLevel,cancelMini,setSolo,warpGoal,setSeed,seedEntropy,forceVariant}';
const make = new Function('levels', SRC + '\nreset();\nreturn ' + API + ';');

// levelsOverride chỉ dùng cho test (màn dựng riêng); startIndex: màn bắt đầu (Tutorial hoặc Adventure khi tạo phòng).
module.exports = function createGame(levelsOverride, startIndex = 0) {
  const g = make(levelsOverride || LEVELS);
  if (startIndex) g.setLevel(startIndex);
  return g;
};
module.exports.LEVELS = LEVELS;
