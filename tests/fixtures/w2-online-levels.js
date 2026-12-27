'use strict';
// Màn cho tools/online-w2.js: năm màn World 2 thật, mỗi màn một nhóm để server cho tạo phòng thẳng tại đó. Dữ liệu màn giữ nguyên.
module.exports = require('../../public/levels.js').filter((l) => l.group === 'w2').map((l) => ({ ...l, group: 'on-' + l.id }));
