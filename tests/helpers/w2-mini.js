'use strict';
// Chơi mini game trong màn World 2 bằng input thật (dùng chung cho mọi màn): vào ván, tùy chọn thoát giữa ván rồi vào lại, chơi tới khi chốt.
// play: 'idle' (đứng yên) | 'best' (memory: cả hai nhập đúng, Gấu trước; survival: đứng yên như idle; race: Gấu chạy hết làn rồi tới Hổ).
// v: khu có hai ván (L.mini.alts) → chọn biển thứ v (mặc định 0).
const assert = require('node:assert/strict');
const HT = { bear: 88, tiger: 48 };

function playMini(d, L, K, { leave = false, play = 'idle', v = 0 } = {}) {
  const m0 = L.mini.alts ? L.mini.alts[v] : L.mini, { walk } = K;
  const pvk = (d.s.pv || {})[m0.vkey || m0.id] || 0, m = pvk && m0.vary ? { ...m0, ...m0.vary[pvk - 1] } : m0;   // biến thể của lượt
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
    // Replayability: Memory Battle có biến thể (chuỗi + ký hiệu nút) do engine chọn theo lượt → đọc theo snapshot.pv
    const v = (d.s.pv || {})[m.vkey || m.id] || 0, mv = v ? { ...m, ...m.vary[v - 1] } : m;
    for (const [who, pads] of [['bear', mv.padsB], ['tiger', mv.padsT]]) {
      for (const sym of mv.seq) {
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
      for (let n = 0; n < (m.oneway ? 1 : 2) * (m.laps || 2); n++) {   // oneway (Ice Race v2 đổ dốc): lượt nào cũng chạy tới cờ, thang kéo đưa về đỉnh
        walk(d, who, m.arena + x0 + (m.oneway || n % 2 === 0 ? 430 : 10), `${who} chặng ${n + 1}`, { hopOn: true, stop: (s) => s.mn.ph !== 'run' || s.mn[r] > n });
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
