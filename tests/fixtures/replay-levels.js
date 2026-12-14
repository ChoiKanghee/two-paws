'use strict';
// Màn cho tests/online-replay.test.js: W1-03, W1-05 và W2-02 thật (có puzzle random hóa) đặt ở đầu danh sách để server cho tạo phòng ngay tại đó
// (server chỉ cho tạo phòng ở màn đầu nhóm). Dữ liệu màn giữ nguyên, chỉ đổi thứ tự và nhóm.
const LV = require('../../public/levels.js');
const pick = (id, group) => ({ ...LV.find((l) => l.id === id), group });
module.exports = [pick('W1-03', 'rp1'), pick('W1-05', 'rp2'), pick('W2-02', 'rp3'), pick('W3-02', 'rp4')];   // W3-02: gương + ghép tinh thể (obstacle random hóa)   // W2-02: mã ghép đôi + cân + ghi nhớ + Memory Battle
