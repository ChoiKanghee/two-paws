'use strict';
// Màn cho tools/online-w2.js: các màn World 2, World 3 thật, mỗi màn một nhóm để server cho tạo phòng thẳng tại đó. Dữ liệu màn giữ nguyên.
module.exports = require('../../public/levels.js').filter((l) => l.group === 'w2' || l.group === 'w3').map((l) => ({ ...l, group: 'on-' + l.id }));
