'use strict';
// Màn dựng riêng cho tests/online-camp.test.js: Gấu và Hổ xuất phát ngay trong vùng đích, không checkpoint → thắng ngay tick đầu.
// Nhóm 'tut' (không phải World, giữ luật cũ) và 'wt' (World 1 giả, 3 màn) để thử Ready System của Campsite v2 trên server thật.
const base = (id, group, world) => ({ id, group, ...(world ? { world } : {}), name: 'Camp test ' + id, hint: '', start: [100, 130], cp: [], goal: 60 });
module.exports = [base('T1', 'tut'), base('T2', 'tut'), base('X1', 'wt', 1), base('X2', 'wt', 1), base('X3', 'wt', 1)];
