'use strict';
// Chơi mini game trong màn World 2 bằng input thật (dùng chung cho mọi màn): vào ván, tùy chọn thoát giữa ván rồi vào lại, chơi tới khi chốt.
// play: 'idle' (đứng yên) | 'best' (memory: cả hai nhập đúng, Gấu trước; survival: đứng yên như idle; race: Gấu chạy hết làn rồi tới Hổ).
// v: khu có hai ván (L.mini.alts) → chọn biển thứ v (mặc định 0).
const assert = require('node:assert/strict');
const HT = { bear: 88, tiger: 48 };

function playMini(d, L, K, { leave = false, play = 'idle', v = 0 } = {}) {
  const m = L.mini.alts ? L.mini.alts[v] : L.mini, { walk } = K;
  const enter = () => {
    const stop = (s) => s.mn.ph !== 'idle';
    walk(d, 'bear', m.x + 25, 'Gấu vào vùng mini game', { hopOn: false, stop });
    walk(d, 'tiger', m.x + m.w - 25, 'Hổ vào vùng mini game', { hopOn: false, stop });
    d.until('', '', (s) => s.mn.ph === 'run', 'vào ván, hết đếm ngược', { max: 9 });
    assert.ok(d.s.bear.x >= m.arena && d.s.tiger.x >= m.arena, 'không ở đấu trường');
  };
  enter();
  if (leave && (m.exit || m.exits)) {
    const [eb, et] = m.exit ? [m.exit.x + 40, m.exit.x + 70] : [m.exits[0][0] + 30, m.exits[1][0] + 30];
    walk(d, 'bear', m.arena + eb, 'Gấu ra ô THOÁT', { hopOn: true, stop: (s) => s.mn.ph === 'idle' });
    walk(d, 'tiger', m.arena + et, 'Hổ ra ô THOÁT', { hopOn: true, stop: (s) => s.mn.ph === 'idle' });
    d.until('', '', (s) => s.mn.ph === 'idle', 'thoát ván', { max: 3 });
    assert.equal(d.s.ledger.minis[m.id], undefined, 'thoát mà vẫn ghi kết quả');
    walk(d, 'bear', m.x - 60, 'Gấu bước ra khỏi vùng', { hopOn: false }); d.hold('', '', 0.1);
    enter();
  }
  if (play === 'best' && m.type === 'memory') {
    for (const [who, pads] of [['bear', m.padsB], ['tiger', m.padsT]]) {
      for (const sym of m.seq) {
        const q = pads.find((p) => p.sym === sym), c = m.arena + q.x + q.w / 2;
        const feet = (s) => s[who].y + HT[who], onGround = (s) => s[who].grounded && feet(s) > 399;
        if (!onGround(d.s)) walk(d, who, c, `${who} xuống đất giữa hai bục`, { hopOn: false, stop: onGround });   // xuống khe, không bước sang bục khác
        walk(d, who, c, `${who} dưới bục ${sym}`, { hopOn: false });
        if (who === 'bear') d.hold('', '', 0.01, true); else d.hold('', '', 0.01, false, true);
        d.until('', '', (s) => s[who].grounded && s[who].y + HT[who] < 345, `${who} đứng trên bục ${sym}`, { max: 2 });
      }
    }
  }
  if (play === 'best' && m.type === 'race') {   // chặng chẵn: tới cờ (phải); chặng lẻ: về vạch đầu (trái); vướng rào thấp thì nhảy qua
    for (const [who, r, x0] of [['bear', 'sb', 20], ['tiger', 'st', 510]]) {
      for (let n = 0; n < 2 * (m.laps || 2); n++) {
        walk(d, who, m.arena + x0 + (n % 2 === 0 ? 430 : 10), `${who} chặng ${n + 1}`, { hopOn: true, stop: (s) => s.mn.ph !== 'run' || s.mn[r] > n });
      }
    }
  }
  d.until('', '', (s) => s.mn.ph === 'end', 'chơi tới khi chốt', { max: (m.time ?? 30) + 5 });
  d.until('', '', (s) => s.mn.ph === 'idle', 'về chỗ vào', { max: 5 });
  const r = d.s.ledger.minis[m.id];
  assert.ok(r, 'chưa ghi kết quả mini game');
  const c = d.s.bear.x + 31;
  assert.ok(c >= m.x && c <= m.x + m.w, 'không về đúng chỗ vào');
  // bước ra khỏi vùng vào để đi tiếp
  walk(d, 'bear', m.x - 40, 'Gấu rời vùng mini game', { hopOn: false });
  walk(d, 'tiger', m.x - 90, 'Hổ rời vùng mini game', { hopOn: false });
  return r;
}

module.exports = { playMini };
