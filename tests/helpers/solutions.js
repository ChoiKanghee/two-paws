'use strict';
// Lời giải 5 màn. Cùng một kịch bản vật lý, hai biến thể:
//   'coop' – hai người cùng bấm (Online / Chơi cùng thiết bị).
//   'solo' – mỗi lúc chỉ một nhân vật nhận input (Chơi một mình, Tab để đổi); Driver { solo:true } sẽ báo lỗi nếu vi phạm.
// Chỉ ba chỗ khác nhau: đoạn về nhà cuối màn 1, 3, 4 (coop: cùng đi; solo: lần lượt từng người).
const assert = require('node:assert/strict');
const LEVELS = require('../../public/levels.js');
// Replayability: cấu hình puzzle của LƯỢT (biến thể theo snapshot.pv) — cùng cách ghép như engine (gốc + patch), không đọc cấu hình cố định.
const pzOf = (s, i) => { const q = LEVELS[s.index].puzzles[i], k = q.vkey || q.id, v = (s.pv || {})[k] || 0; return v ? { ...q, ...q.vary[v - 1] } : q; };
// Hổ nhập mã trên các gốc cây (bục cao `y`): đang đứng trên gốc thì đi xuống đất trước (khe giữa hai gốc rộng hơn thân Hổ), rồi đứng dưới gốc cần nhập và nhảy thẳng lên.
// Nhập sai (vd. Hổ lỡ đáp lên một gốc trước đó) thì engine xóa chuỗi: nhập lại từ đầu, tối đa 3 lần.
function tigerCode(d, i, what) {
  const tc = (s) => s.tiger.x + 20, tf = (s) => s.tiger.y + 48;
  const go = (x, stop, label) => {
    for (let n = 0; n < 8 * 120; n++) { const s = d.s; if (stop(s)) return; d.tick('', tc(s) < x ? 'R' : 'L', false, false); }
    assert.fail(`${what}: không đạt "${label}": ${JSON.stringify(d.s.tiger)}`);
  };
  for (let attempt = 0; attempt < 3 && !d.s.pz[i].ok; attempt++) {
    const q = pzOf(d.s, i);
    for (const sym of q.seq) {
      if (d.s.pz[i].ok) break;
      const pad = q.pads.find((p) => p.sym === sym), x = pad.x + pad.w / 2, y = pad.y ?? 400;
      const floor = (s) => s.tiger.grounded && tf(s) > 399;
      const onPad = (s) => s.tiger.grounded && Math.abs(tf(s) - y) < 2 && Math.abs(tc(s) - x) <= pad.w / 2 - 2;
      if (onPad(d.s)) go(pad.x - 60, floor, 'bước khỏi gốc (sang trái, xuống khe)');   // đang đứng đúng gốc (lần nhập trước): bước ra rồi lên lại
      go(x, (s) => onPad(s) || floor(s), 'xuống đất hoặc đi thẳng sang gốc ' + sym);   // đang trên gốc khác: đi sang (rơi xuống khe, hoặc bước thẳng vào gốc đích)
      if (onPad(d.s)) continue;
      go(x, (s) => Math.abs(tc(s) - x) <= 2, 'tới dưới gốc ' + sym);
      d.hold('', '', 0.01, false, true);
      d.until('', '', onPad, `${what}: Hổ nhảy lên gốc ${sym}`, { max: 2 });
    }
    d.until('', '', (s) => s.pz[i].ok || s.pz[i].in === '', `${what}: chốt chuỗi`, { max: 1 });
  }
  assert.ok(d.s.pz[i].ok, `${what}: chưa giải được (${JSON.stringify(d.s.pz[i])})`);
}

function levels(mode) {
  const solo = mode === 'solo';
  // Luật: phải mở hết checkpoint mới qua được màn. Cờ chỉ bật khi CẢ HAI cùng đứng trong vùng cờ (và Gấu đứng trên đất):
  // Hổ chạy tới trước rồi đứng chờ, Gấu bước vào. Dùng cho màn mà lời giải không tự đi qua cờ cùng nhau.
  const reachCheckpoint = (d, x) => {
    d.until('', 'R', (s) => s.tiger.x + 20 >= x - 20, 'Hổ tới vùng cờ');
    d.until('R', '', (s) => s.checkpoint, 'Gấu bước vào vùng cờ: checkpoint bật');
  };
  // Về nhà: coop cùng bấm R; solo cho nhân vật đi trước tới cửa, rồi đổi sang nhân vật kia.
  const goHome = (d, first, goal = 830) => {
    if (!solo) return d.until('R', 'R', (s) => s.won, 'cả hai về nhà', { max: 15 });
    const [fb, ft] = first === 'tiger' ? ['', 'R'] : ['R', ''];
    d.until(fb, ft, (s) => (first === 'tiger' ? s.tiger.x + 20 : s.bear.x + 31) >= goal + 15, `${first} tới lửa trại`, { max: 15 });
    d.until(first === 'tiger' ? 'R' : '', first === 'tiger' ? '' : 'R', (s) => s.won, 'nhân vật còn lại về nhà', { max: 15 });
  };
  // Nhảy rồi nhấn Skill (Slam) khi đang ở trên không: dùng khi Gấu đã đứng trên công tắc dậm / sàn nứt.
  const slam = (d) => {
    d.hold('', '', 0.01, true); d.hold('', '', 0.2);
    d.hold('', '', 0.01, false, false, true);
    d.until('', '', (s) => s.swAny !== false && (s.sw.some(Boolean) || s.crk.some(Boolean)), 'Slam chạm công tắc', { max: 2 });
  };
  // Đi sang phải, gặp vật cản thấp (gờ, hộp, bục) thì nhảy — như người chơi bấm nhảy khi bị chặn. who: 'bear' | 'tiger'.
  const hop = (d, who, cond, what, max = 6) => {
    let lastX = null, stuck = 0;
    for (let i = 0; i < max * 120; i++) {
      const s = d.s;
      if (cond(s)) return;
      const p = s[who];
      stuck = lastX !== null && Math.abs(p.x - lastX) < 0.5 && p.grounded ? stuck + 1 : 0;
      lastX = p.x;
      if (who === 'tiger') d.tick('', 'R', false, stuck >= 2); else d.tick('R', '', stuck >= 2, false);
    }
    assert.ok(cond(d.s), `không đạt "${what}" sau ${max}s: ${JSON.stringify(d.s)}`);
  };
  // Hổ nhảy, rồi nhấn nhảy lần nữa khi đang bay (Double Jump) và giữ → cho tới khi cond đúng.
  // wait: giây giữ → sau cú nhảy đầu; keep: giây còn giữ → sau cú nhảy kép (null = giữ tới khi đáp), rồi thả để hạ đúng chỗ.
  const doubleJump = (d, cond, what, wait = 0.4, keep = null) => {
    d.hold('', 'R', 0.01, false, true); d.hold('', 'R', wait);
    d.hold('', 'R', 0.01, false, true);
    if (keep === null) d.until('', 'R', cond, what, { max: 3 });
    else { d.hold('', 'R', keep); d.until('', '', cond, what, { max: 3 }); }
  };
  return [
    {
      name: 'màn 1 – Cùng nhau về nhà: Hổ bật từ đầu Gấu lên bục, gạt cần, cùng về nhà',
      run(d) {
        d.hold('R', '', 1.0); // Gấu đứng ở x≈315
        d.hold('', 'R', 0.3);
        d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
        d.until('', 'R', (s) => s.leverOn, 'Hổ bật lên bục và chạm cần gạt', { max: 3, jt: true });
        reachCheckpoint(d, 670);
        goHome(d, 'tiger');
      },
    },
    {
      name: 'màn 2 – Cõng nhau qua sông: Gấu cõng Hổ qua nước',
      run(d) {
        d.until('R', '', (s) => s.bear.x >= 250, 'Gấu đứng trước sông');
        d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
        d.until('R', '', (s) => s.won, 'Gấu cõng Hổ về nhà', { max: 15 });
      },
    },
    {
      name: 'màn 3 – Gấu khỏe quá: Gấu đẩy hộp lên nút, Hổ nhảy qua hộp',
      run(d) {
        d.until('R', '', (s) => s.plateOn, 'hộp nằm trên nút vàng');
        d.hold('', '', 0.2);
        d.until('', 'R', (s) => s.tiger.x >= s.boxObj.x - 70, 'Hổ chạy tới sát hộp');
        d.until('', 'R', (s) => s.tiger.x > s.boxObj.x + s.boxObj.w, 'Hổ nhảy qua hộp', { max: 3, jt: true });
        reachCheckpoint(d, 740);
        goHome(d, 'bear');   // Gấu đẩy hộp đi trước; Hổ đi sau
      },
    },
    {
      name: 'màn 4 – Hổ đi trước nhé: Hổ chui qua khe, chạm cần gạt, Gấu đi theo',
      run(d) {
        d.until('', 'R', (s) => s.leverOn, 'Hổ chạm cần gạt', { max: 6 });
        reachCheckpoint(d, 650);
        goHome(d, 'tiger');
      },
    },
    {
      name: 'màn 5 – Không bỏ ai lại phía sau: cần gạt, cầu, gai, nút đôi',
      run(d) {
        // Hổ bật từ đầu Gấu lên bục để gạt cần, cầu bắc qua vực
        d.until('R', '', (s) => s.bear.x >= 230, 'Gấu đứng dưới bục');
        d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
        d.until('', '', (s) => !s.riding, 'Hổ bật khỏi đầu Gấu', { max: 1.5, jt: true });
        d.hold('', '', 0.9);
        assert.equal(d.s.leverOn, true, 'cần gạt chưa mở sau khi Hổ lên bục');
        // Hổ bước khỏi bục và rơi xuống đầu Gấu
        d.until('R', '', (s) => s.bear.x >= 295, 'Gấu dịch sang phải');
        d.until('', 'R', (s) => s.tiger.x >= 303, 'Hổ bước khỏi mép bục');
        d.until('', '', (s) => s.riding, 'Hổ rơi xuống đầu Gấu', { max: 3 });
        // Gấu cõng Hổ qua cầu, nhảy qua gai, cùng đứng lên nút đôi
        d.until('R', '', (s) => s.bear.x >= 600, 'Gấu tới mép cầu');
        d.hold('R', '', 0.01, true);
        d.until('R', '', (s) => s.bear.x >= 725 && s.bear.grounded, 'Gấu cõng Hổ nhảy qua gai');
        d.until('R', '', (s) => s.won, 'cả hai đứng trên nút đôi và về nhà');
      },
    },
    {
      name: 'T06 – Gấu dậm một cái: nhảy lên bục, nhảy rồi Slam xuống công tắc, cổng mở',
      run(d) {
        d.until('R', '', (s) => s.bear.x >= 290, 'Gấu tới chân bục');
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 335) < 2, 'Gấu nhảy lên bục', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.x + 31 >= 425, 'Gấu đứng trên công tắc dậm');
        slam(d);
        reachCheckpoint(d, 640);
        goHome(d, 'tiger');
      },
    },
    {
      name: 'T07 – Hổ nhảy thêm lần nữa: nhảy kép lên bục cao, gạt cần, cổng mở cho Gấu',
      run(d) {
        d.until('', 'R', (s) => s.tiger.x >= 330, 'Hổ tới chân bục');
        doubleJump(d, (s) => s.tiger.grounded && Math.abs(s.tiger.y + 48 - 205) < 2, 'Hổ lên bục cao', 0.4, 0);
        d.until('', 'R', (s) => s.lv[0], 'Hổ chạm cần gạt', { max: 4 });
        reachCheckpoint(d, 640);
        goHome(d, 'tiger');
      },
    },
    {
      name: 'T08 – Hổ nhanh như chớp: nhảy + Dash qua khe, gạt cần, Gấu qua cầu',
      run(d) {
        d.until('', 'R', (s) => s.tiger.x >= 290, 'Hổ tới mép khe');
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.15);
        d.hold('', 'R', 0.01, false, false, false, true);
        d.until('', 'R', (s) => s.tiger.grounded && s.tiger.x > 640, 'Hổ đáp xuống bờ bên kia', { max: 3 });
        d.until('', 'R', (s) => s.lv[0], 'Hổ gạt cần: cầu hiện ra', { max: 4 });
        reachCheckpoint(d, 780);
        goHome(d, 'tiger');
      },
    },
    {
      name: 'W1-01 – Tin nhau nào!: bục cao, cầu niềm tin, gai và nước, dậm + nhảy kép + dash, lửa trại',
      run(d) {
        // A. Hổ nhảy kép lên tường cao, gạt cần; Gấu leo bậc thang vừa hiện, xuống phía sau tường; cả hai tới CP1
        d.until('', 'R', (s) => s.tiger.x >= 300, 'Hổ tới chân tường');
        doubleJump(d, (s) => s.tiger.grounded && Math.abs(s.tiger.y + 48 - 250) < 2, 'Hổ lên đỉnh tường', 0.4, 0.3);
        d.until('', 'L', (s) => s.lv[0], 'Hổ gạt cần', { max: 4 });
        d.until('R', '', (s) => s.bear.x >= 225, 'Gấu tới chân bậc');
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 345) < 2, 'Gấu lên bậc 1', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 290) < 2, 'Gấu lên bậc 2', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 250) < 2, 'Gấu lên đỉnh tường', { max: 2, jb: true });
        d.until('', 'R', (s) => s.tiger.x + 20 >= 785, 'Hổ chờ ở vùng cờ 1', { max: 8 });
        d.until('R', '', (s) => s.cpHit[0], 'Gấu tới: checkpoint 1', { max: 8 });
        // B. cầu niềm tin: Hổ giữ nút trái, Gấu qua rồi giữ nút phải, Hổ qua
        d.until('', 'R', (s) => s.pad[0], 'Hổ đứng lên nút trái: cầu hiện ra', { max: 4 });
        d.until('R', '', (s) => s.pad[1] && s.bear.x + 31 >= 1610, 'Gấu qua cầu, đứng lên nút phải', { max: 14 });
        d.until('', 'R', (s) => s.cpHit[1], 'Hổ qua cầu: checkpoint 2', { max: 14 });
        // C. gai rồi nước: Hổ ngồi trên đầu Gấu
        d.until('R', '', (s) => s.bear.x >= 1690, 'Gấu đứng chờ Hổ');
        d.until('', 'L', (s) => s.tiger.x <= 1625, 'Hổ lùi lại một chút');
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.3);   // nhảy rồi thả phím để rơi xuống đầu Gấu
        d.until('', '', (s) => s.riding, 'Hổ đáp lên đầu Gấu', { max: 2 });
        d.until('R', '', (s) => s.bear.x >= 1705, 'Gấu tới chỗ nhảy qua gai');
        d.until('R', '', (s) => s.bear.grounded && s.bear.x > 1845, 'Gấu cõng Hổ nhảy qua gai', { max: 3, jb: true });
        d.until('R', '', (s) => s.cpHit[2], 'Gấu cõng Hổ qua nước: checkpoint 3', { max: 20 });
        // D. Hổ nhảy khỏi đầu Gấu; Gấu lên bục và dậm công tắc mở cổng
        d.until('R', '', (s) => s.bear.x >= 2530, 'Gấu lên bờ khô');
        d.hold('', '', 0.01, false, true); d.hold('', '', 0.5);   // Hổ nhảy khỏi đầu Gấu
        d.until('R', '', (s) => s.bear.x >= 2570, 'Gấu tới chân bục');
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 335) < 2, 'Gấu nhảy lên bục', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.x + 31 >= 2695, 'Gấu đứng trên công tắc dậm');
        slam(d);
        // Hổ: Dash qua khe dưới trần thấp, nhảy kép lên bục cao, gạt cần hạ cầu
        d.until('', 'R', (s) => s.tiger.x >= 2858, 'Hổ tới mép khe', { max: 8 });
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.15);
        d.hold('', 'R', 0.01, false, false, false, true);
        d.until('', 'R', (s) => s.tiger.grounded && s.tiger.x > 3060, 'Hổ đáp xuống bờ bên kia', { max: 3 });
        d.until('', 'R', (s) => s.tiger.x >= 3085, 'Hổ tới chân bục cao');
        doubleJump(d, (s) => s.tiger.grounded && Math.abs(s.tiger.y + 48 - 200) < 2, 'Hổ lên bục cao', 0.3, 0);
        d.until('', 'R', (s) => s.lv[1], 'Hổ gạt cần: cầu hiện ra', { max: 4 });
        // Gấu qua cầu; cả hai về lửa trại
        d.until('R', '', (s) => s.bear.x >= 3080, 'Gấu qua cầu', { max: 14 });
        goHome(d, 'tiger', 3260);
      },
    },
    {
      name: 'W1-02 – Hổ đừng nhảy!: khe hẹp, cầu tạm giữ nút, chông dưới trần thấp, hộp + công tắc nặng, lửa trại',
      run(d) {
        // A. Hổ chui khe, gạt cần; cả hai nhảy qua gai tới CP1
        d.until('', 'R', (s) => s.lv[0], 'Hổ chui khe, gạt cần', { max: 6 });
        d.until('', 'R', (s) => s.tiger.x >= 665, 'Hổ tới trước gai');
        d.until('', 'R', (s) => s.tiger.grounded && s.tiger.x > 780, 'Hổ nhảy qua gai', { max: 2, jt: true });
        d.until('', 'R', (s) => s.tiger.x + 20 >= 880, 'Hổ chờ ở vùng cờ 1');
        d.until('R', '', (s) => s.bear.x >= 645, 'Gấu qua khe, tới trước gai', { max: 8 });
        d.until('R', '', (s) => s.bear.grounded && s.bear.x > 775, 'Gấu nhảy qua gai', { max: 2, jb: true });
        d.until('R', '', (s) => s.cpHit[0], 'checkpoint 1', { max: 4 });
        // B. Gấu lên bệ, Hổ giữ nút trái; Gấu sang giữ nút phải, bệ về đón Hổ
        d.until('R', '', (s) => s.bear.on === 0 && s.bear.x >= 1040, 'Gấu đứng trên bệ', { max: 4 });
        d.until('', 'R', (s) => s.pad[0], 'Hổ giữ nút HỔ GIỮ', { max: 3 });
        d.until('', '', (s) => s.ob[0].t === 1, 'bệ chở Gấu qua vực', { max: 8 });
        d.until('R', '', (s) => s.pad[1], 'Gấu đứng nút GẤU GIỮ', { max: 3 });
        d.until('', 'L', (s) => !s.pad[0], 'Hổ rời nút (bệ vẫn ở bờ phải)', { max: 2 });
        d.until('R', '', (s) => !s.pad[1], 'Gấu bước khỏi nút: bệ quay về', { max: 2 });
        d.until('', '', (s) => s.ob[0].t === 0, 'bệ về bờ trái', { max: 8 });
        d.until('', 'R', (s) => s.tiger.on === 0 && s.tiger.x >= 1060, 'Hổ đứng trên bệ', { max: 3 });
        d.until('L', '', (s) => s.pad[1], 'Gấu giữ nút GẤU GIỮ: bệ chở Hổ', { max: 2 });
        d.until('', '', (s) => s.ob[0].t === 1, 'bệ chở Hổ qua vực', { max: 8 });
        d.until('', 'R', (s) => s.cpHit[1], 'Hổ lên bờ: checkpoint 2', { max: 3 });
        // C. Gấu giữ nút trái, Hổ qua chông và giữ nút phải, Gấu qua
        d.until('R', '', (s) => s.pad[2], 'Gấu giữ HẠ CHÔNG trái', { max: 3 });
        d.until('', 'R', (s) => s.pad[3], 'Hổ qua dải chông, giữ HẠ CHÔNG phải', { max: 6 });
        d.until('R', '', (s) => s.bear.x >= 2360, 'Gấu qua dải chông', { max: 6 });
        {   // Gấu đứng tránh dưới gốc cây đích (Hổ nhảy thẳng lên, đứng sai chỗ thì đáp lên đầu Gấu)
          const q = pzOf(d.s, 0), t = q.pads.find((p) => p.sym === q.seq[0]), far = [...q.pads].sort((a, b) => Math.abs(b.x - t.x) - Math.abs(a.x - t.x))[0], px = far.x + far.w / 2;
          d.until(d.s.bear.x + 31 < px ? 'R' : 'L', '', (s) => Math.abs(s.bear.x + 31 - px) < 4, 'Gấu đứng tránh gốc cây đích', { max: 3 });
        }
        tigerCode(d, 0, 'W1-02 công tắc bí ẩn');   // Replayability: gốc cây đúng đổi theo lượt
        d.until('', 'R', (s) => s.tiger.x + 20 >= 2580 && s.tiger.grounded, 'Hổ qua cổng gốc cây, chờ ở vùng cờ 3', { max: 4 });
        d.until('R', '', (s) => s.cpHit[2], 'checkpoint 3', { max: 4 });
        // D. Hổ nhảy kép lên bục gạt cần; Gấu nhảy gờ, đẩy hộp vào ĐẶT HỘP, nhảy sang GẤU NẶNG; cả hai qua cửa
        d.until('', 'L', (s) => s.tiger.x <= 2630, 'Hổ lùi lấy chỗ');
        doubleJump(d, (s) => s.tiger.grounded && Math.abs(s.tiger.y + 48 - 250) < 2, 'Hổ lên bục cần gạt', 0.3, 0.25);
        d.until('', 'R', (s) => s.lv[1], 'Hổ gạt cần: cổng mở', { max: 3 });
        d.until('R', '', (s) => s.bear.x >= 2720, 'Gấu tới gờ', { max: 4 });
        d.until('R', '', (s) => s.bear.grounded && s.bear.x > 2815, 'Gấu nhảy qua gờ', { max: 2, jb: true });
        d.until('R', '', (s) => s.pad[4] && s.boxObj.x >= 3110, 'Gấu đẩy hộp vào ĐẶT HỘP', { max: 6 });
        d.until('R', '', (s) => s.pad[5], 'Gấu nhảy qua hộp, đứng GẤU NẶNG', { max: 2, jb: true });
        d.until('', 'R', (s) => s.tiger.x >= 3060, 'Hổ xuống bục, tới sau hộp', { max: 6 });
        d.until('', 'R', (s) => s.tiger.x > 3170 && (s.tiger.grounded || s.riding), 'Hổ nhảy qua hộp (có thể đáp lên đầu Gấu)', { max: 2, jt: true });
        if (d.s.riding) d.until('', 'R', (s) => !s.riding && s.tiger.grounded && s.tiger.x > 3300, 'Hổ nhảy khỏi đầu Gấu qua cửa', { max: 2, jt: true });
        goHome(d, 'tiger', 3370);
      },
    },
    {
      name: 'W1-03 – Gấu dậm nhẹ thôi!: sàn gỗ dễ vỡ, bập bênh phóng Hổ, nước dâng, bệ tự chạy, lửa trại',
      run(d) {
        const ob = (s, i) => s.ob[i];
        // A. Hổ qua sàn gỗ, nhảy kép lên bục gạt cần; Gấu đi một mạch qua sàn gỗ
        d.until('', 'R', (s) => s.tiger.x >= 690 && s.tiger.grounded, 'Hổ qua sàn gỗ', { max: 5 });
        doubleJump(d, (s) => s.tiger.grounded && Math.abs(s.tiger.y + 48 - 230) < 2, 'Hổ lên bục cần gạt', 0.3, 0.1);
        d.until('', '', (s) => s.lv[0], 'Hổ gạt cần: cổng mở', { max: 2 });
        d.until('R', '', (s) => s.bear.x >= 725 && s.bear.grounded, 'Gấu đi một mạch qua sàn gỗ', { max: 6 });
        d.until('', 'R', (s) => s.tiger.x + 20 >= 880 && s.tiger.grounded, 'Hổ xuống bục, chờ ở vùng cờ 1', { max: 4 });
        d.until('R', '', (s) => s.cpHit[0], 'checkpoint 1', { max: 4 });
        // B. bập bênh (như L10, dời 850): Hổ vào giếng đứng đầu phải, Gấu nhảy lên đầu trái và dậm
        d.until('', 'R', (s) => s.tiger.x >= 1379, 'Hổ chui vào giếng', { max: 4 });
        d.until('', '', (s) => s.tiger.on === 6 * 8 + 1 && s.tiger.grounded, 'Hổ nhảy lên đầu phải trong giếng', { max: 3, jt: true });
        d.until('', '', (s) => ob(s, 6).tilt === -1, 'đầu phải hạ xuống', { max: 3 });
        d.until('R', '', (s) => s.bear.x >= 1150, 'Gấu tới dưới đầu trái', { max: 3 });
        d.hold('', '', 0.01, true); d.hold('', '', 0.37);
        d.hold('', '', 0.01, false, false, true);
        d.until('', '', (s) => s.lv[1], 'Slam: Hổ bay lên bục, gạt cần, giếng mở', { max: 3 });
        d.until('', 'R', (s) => s.tiger.x >= 1450 && s.tiger.grounded, 'Hổ xuống khỏi bục cần gạt', { max: 4 });
        tigerCode(d, 0, 'W1-03 mã thứ tự');   // Replayability: thứ tự trên bảng gỗ đổi theo lượt
        d.until('', 'R', (s) => s.tiger.x + 20 >= 1730 && s.tiger.grounded, 'Hổ qua cổng gỗ, chờ ở vùng cờ 2', { max: 4 });
        d.until('R', '', (s) => s.cpHit[1], 'checkpoint 2', { max: 6 });
        // C. Hổ ngồi lên đầu Gấu; Gấu bước qua KÍCH HOẠT và đi qua cửa thoát trước khi nước sâu
        d.until('R', '', (s) => s.bear.x >= 1790, 'Gấu đi lên trước', { max: 3 });
        d.until('', 'R', (s) => s.tiger.x >= s.bear.x - 60, 'Hổ tới sau lưng Gấu');
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.24);
        d.until('', '', (s) => s.riding, 'Hổ đáp lên đầu Gấu', { max: 2 });
        d.until('R', '', (s) => ob(s, 7).ph >= 1, 'Gấu bước qua KÍCH HOẠT', { max: 3 });
        d.until('R', '', (s) => s.bear.x > 2420, 'Gấu cõng Hổ qua cửa thoát', { max: 5 });
        d.until('R', '', (s) => s.cpHit[2], 'checkpoint 3', { max: 4 });
        // D. Gấu cõng Hổ lên bệ tự chạy lúc bệ vừa đỗ, sang bờ phải, về lửa trại
        if (!d.s.riding) {   // sau Retry ở checkpoint 3 hai bạn hồi sinh đứng cạnh nhau: Hổ ngồi lại lên đầu Gấu
          // Chỗ hồi sinh: Hổ đứng chồng lên nửa phải của Gấu, sát mép vực (bệ có thể đang ở bờ kia): Hổ nhảy thẳng lên đầu Gấu, Gấu không đi lên trước
          d.hold('', '', 0.01, false, true); d.hold('', '', 0.24);
          d.until('', '', (s) => s.riding, 'Hổ đáp lên đầu Gấu', { max: 2 });
        }
        d.until('R', '', (s) => s.bear.x >= 2585, 'Gấu tới mép vực', { max: 3 });
        d.until('', '', (s) => ob(s, 9).t === 0 && ob(s, 9).wait > 1.1, 'bệ vừa đỗ bờ trái', { max: 12 });
        d.until('R', '', (s) => s.bear.on === 9 * 8 && s.bear.x >= 2652, 'Gấu cõng Hổ bước lên bệ', { max: 1 });
        d.until('', '', (s) => ob(s, 9).t === 1, 'bệ tới bờ phải', { max: 8 });
        d.until('R', '', (s) => s.won, 'Gấu cõng Hổ về lửa trại', { max: 6 });
      },
    },
    {
      name: 'W1-04 – Đợi nhau một chút: khe Dash, thang nâng, hai cầu nối tiếp, hộp + công tắc đôi, lửa trại',
      run(d) {
        const ob = (s, i) => s.ob[i];
        // A. Hổ nhảy + Dash qua khe, gạt cần bắc cầu; Gấu qua cầu
        d.until('', 'R', (s) => s.tiger.x >= 290, 'Hổ tới mép khe');
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.15);
        d.hold('', 'R', 0.01, false, false, false, true);
        d.until('', 'R', (s) => s.tiger.grounded && s.tiger.x > 640, 'Hổ đáp xuống bờ bên kia', { max: 3 });
        d.until('', 'R', (s) => s.lv[0], 'Hổ gạt cần: cầu hiện ra', { max: 4 });
        d.until('', 'R', (s) => s.tiger.x + 20 >= 880, 'Hổ chờ ở vùng cờ 1', { max: 4 });
        d.until('R', '', (s) => s.cpHit[0], 'Gấu qua cầu: checkpoint 1', { max: 8 });
        // B. thang nâng: Hổ giữ nút dưới đất đưa Gấu lên; Gấu giữ nút trên đỉnh đưa Hổ lên
        d.until('R', '', (s) => s.bear.on === 0 && s.bear.x >= 1170, 'Gấu đứng lên thang', { max: 4 });
        d.until('', 'R', (s) => s.pad[0], 'Hổ giữ HỔ GIỮ', { max: 3 });
        d.until('', '', (s) => ob(s, 0).t === 1, 'thang nâng Gấu lên đỉnh vách', { max: 5 });
        d.until('R', '', (s) => s.pad[1], 'Gấu giữ nút trên đỉnh', { max: 3 });
        d.until('', 'L', (s) => !s.pad[0], 'Hổ rời nút', { max: 2 });
        d.until('R', '', (s) => !s.pad[1], 'Gấu bước khỏi nút: thang hạ', { max: 2 });
        d.until('', '', (s) => ob(s, 0).t === 0, 'thang về đáy giếng', { max: 5 });
        d.until('', 'R', (s) => s.tiger.on === 0 && s.tiger.x >= 1180, 'Hổ đứng lên thang', { max: 3 });
        d.until('L', '', (s) => s.pad[1], 'Gấu giữ nút trên đỉnh: thang nâng Hổ', { max: 2 });
        d.until('', '', (s) => ob(s, 0).t === 1, 'thang nâng Hổ lên', { max: 5 });
        d.until('', 'R', (s) => s.tiger.x >= 1440 && s.tiger.grounded && Math.abs(s.tiger.y + 48 - 400) < 2, 'Hổ qua đỉnh vách, xuống đất', { max: 4 });
        d.until('', 'R', (s) => s.tiger.x + 20 >= 1730, 'Hổ chờ ở vùng cờ 2', { max: 4 });
        d.until('R', '', (s) => s.cpHit[1], 'Gấu xuống vách: checkpoint 2', { max: 6 });
        // C. hai cầu: Gấu giữ CẦU 1 trái, Hổ qua đứng CẦU 1 trên đảo; Gấu qua đứng CẦU 2 trên đảo; Hổ qua đứng CẦU 2 phải; Gấu qua
        d.until('R', '', (s) => s.pad[2], 'Gấu giữ CẦU 1 bờ trái', { max: 3 });
        d.until('', 'R', (s) => s.pad[3], 'Hổ qua cầu 1, giữ CẦU 1 trên đảo', { max: 4 });
        d.until('R', '', (s) => s.pad[4], 'Gấu qua cầu 1, giữ CẦU 2 trên đảo', { max: 4 });
        d.until('', 'R', (s) => s.pad[5], 'Hổ qua cầu 2, giữ CẦU 2 bờ phải', { max: 4 });
        d.until('R', '', (s) => s.bear.x >= 2540 && s.bear.grounded, 'Gấu qua cầu 2', { max: 4 });
        d.until('', 'R', (s) => s.tiger.x + 20 >= 2580, 'Hổ chờ ở vùng cờ 3', { max: 3 });
        d.until('R', '', (s) => s.cpHit[2], 'checkpoint 3', { max: 4 });
        // D. Hổ nhảy qua gờ, hộp, gờ cao tới HỔ GIỮ; Gấu đẩy hộp sát gờ cao, leo lên GẤU NẶNG; cửa mở
        hop(d, 'tiger', (s) => s.tiger.x + 20 >= 3212 && s.tiger.grounded, 'Hổ tới nút HỔ GIỮ');
        d.until('', '', (s) => s.pad[7], 'Hổ đứng HỔ GIỮ', { max: 1 });
        d.until('R', '', (s) => s.bear.x >= 2575, 'Gấu tới gờ', { max: 2 });
        d.until('R', '', (s) => s.bear.grounded && s.bear.x > 2665, 'Gấu nhảy qua gờ', { max: 2, jb: true });
        d.until('R', '', (s) => s.boxObj.x >= 2949, 'Gấu đẩy hộp sát gờ cao', { max: 4 });
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 350) < 2, 'Gấu nhảy lên hộp', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 300) < 2, 'Gấu nhảy lên gờ cao', { max: 2, jb: true });
        d.until('R', '', (s) => s.pad[6], 'Gấu đứng GẤU NẶNG: cửa mở', { max: 2 });
        d.until('', '', (s) => s.ob[1].open, 'cửa mở', { max: 1 });
        goHome(d, 'tiger', 3370);
      },
    },
    {
      name: 'W1-05 – Không ai bị bỏ lại: cõng qua nước, cầu niềm tin, gai + dậm công tắc, Dash + nhảy kép, công tắc phối hợp, lửa trại',
      run(d) {
        // A. Hổ ngồi lên đầu Gấu, Gấu cõng Hổ qua nước tới CP1
        d.until('R', '', (s) => s.bear.x >= 170, 'Gấu đi lên trước');
        d.until('', 'R', (s) => s.tiger.x >= s.bear.x - 60, 'Hổ tới sau lưng Gấu');
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.24);
        d.until('', '', (s) => s.riding, 'Hổ đáp lên đầu Gấu', { max: 2 });
        d.until('R', '', (s) => s.cpHit[0], 'Gấu cõng Hổ qua nước: checkpoint 1', { max: 8 });
        // B. cầu niềm tin: Hổ nhảy khỏi đầu Gấu, giữ nút trái; Gấu qua giữ nút phải; Hổ qua
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.2);
        d.until('', '', (s) => !s.riding && s.tiger.grounded, 'Hổ nhảy khỏi đầu Gấu', { max: 2 });
        d.until('', d.s.tiger.x + 20 < 960 ? 'R' : 'L', (s) => s.pad[0], 'Hổ giữ nút trái: cầu hiện', { max: 3 });
        d.until('R', '', (s) => s.pad[1], 'Gấu qua cầu, giữ nút phải', { max: 6 });
        d.until('', 'R', (s) => s.tiger.x + 20 >= 1730 && s.tiger.grounded, 'Hổ qua cầu, chờ ở vùng cờ 2', { max: 6 });
        d.until('R', '', (s) => s.cpHit[1], 'Gấu bước vào vùng cờ: checkpoint 2', { max: 3 });
        // C. nhảy qua hai dải gai; Gấu lên bục dậm công tắc: cổng mở
        d.until('', 'R', (s) => s.tiger.x >= 1840, 'Hổ tới gai 1', { max: 3 });
        d.until('', 'R', (s) => s.tiger.x >= 1965, 'Hổ nhảy qua gai 1', { max: 2, jt: true });
        d.until('', '', (s) => s.tiger.grounded, 'Hổ thả phím, đáp giữa hai dải gai', { max: 2 });
        d.until('', 'R', (s) => s.tiger.x >= 2020, 'Hổ tới gai 2', { max: 2 });
        d.until('', 'R', (s) => s.tiger.x >= 2145, 'Hổ nhảy qua gai 2', { max: 2, jt: true });
        d.until('', '', (s) => s.tiger.grounded, 'Hổ đáp sau gai 2', { max: 2 });
        d.until('R', '', (s) => s.bear.x >= 1825, 'Gấu tới gai 1', { max: 3 });
        d.until('R', '', (s) => s.bear.grounded && s.bear.x > 1945, 'Gấu nhảy qua gai 1', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.x >= 2005, 'Gấu tới gai 2', { max: 2 });
        d.until('R', '', (s) => s.bear.grounded && s.bear.x > 2125, 'Gấu nhảy qua gai 2', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.x >= 2180, 'Gấu tới chân bục', { max: 2 });
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 335) < 2, 'Gấu nhảy lên bục', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.x + 31 >= 2305, 'Gấu đứng trên công tắc dậm', { max: 2 });
        slam(d);
        d.until('', 'R', (s) => s.tiger.x + 20 >= 2580, 'Hổ qua cổng, chờ ở vùng cờ 3', { max: 4 });
        d.until('R', '', (s) => s.cpHit[2], 'checkpoint 3', { max: 5 });
        // D. Hổ Dash qua khe dưới trần thấp, nhảy kép lên bục cao gạt cần; Gấu qua cầu
        d.until('', 'R', (s) => s.tiger.x >= 2963, 'Hổ tới mép khe', { max: 4 });
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.15);
        d.hold('', 'R', 0.01, false, false, false, true);
        d.until('', 'R', (s) => s.tiger.grounded && s.tiger.x > 3165, 'Hổ đáp xuống bờ bên kia', { max: 3 });
        d.until('', 'R', (s) => s.tiger.x >= 3190, 'Hổ tới chân bục cao');
        doubleJump(d, (s) => s.tiger.grounded && Math.abs(s.tiger.y + 48 - 200) < 2, 'Hổ lên bục cao', 0.3, 0);
        d.until('', 'R', (s) => s.lv[0], 'Hổ gạt cần: cầu hiện ra', { max: 4 });
        d.until('R', '', (s) => s.bear.x >= 3185, 'Gấu qua cầu', { max: 8 });
        d.until('', 'R', (s) => s.tiger.x + 20 >= 3430 && s.tiger.grounded, 'Hổ chờ ở vùng cờ 4', { max: 4 });
        d.until('R', '', (s) => s.cpHit[3], 'checkpoint 4', { max: 4 });
        // E. Gấu đọc bảng gỗ (chỉ Gấu đọc được), Hổ nhập trên gốc cây; Gấu đứng GẤU GIỮ, Hổ nhảy kép lên bục đứng HỔ GIỮ: cửa mở, cùng về lửa trại
        d.until(d.s.bear.x + 31 < 3450 ? 'R' : 'L', '', (s) => Math.abs(s.bear.x + 31 - 3450) < 4, 'Gấu đứng trước bảng gỗ', { max: 3 });
        d.until('', '', (s) => s.pz[0].lit, 'bảng gỗ sáng cho Gấu', { max: 1 });
        tigerCode(d, 0, 'W1-05 Gấu đọc, Hổ nhập');
        d.until('R', '', (s) => s.pad[2], 'Gấu đứng GẤU GIỮ', { max: 4 });
        d.until('', 'R', (s) => s.tiger.x >= 3706 && s.tiger.grounded && s.tiger.y + 48 > 399, 'Hổ xuống khỏi gốc cây, qua cổng', { max: 3 });
        d.until('', d.s.tiger.x < 3745 ? 'R' : 'L', (s) => s.tiger.x >= 3745 && s.tiger.x <= 3749, 'Hổ tới chân bục', { max: 3 });
        doubleJump(d, (s) => s.tiger.grounded && Math.abs(s.tiger.y + 48 - 220) < 2, 'Hổ lên bục HỔ GIỮ', 0.3, 0);
        d.until('', 'R', (s) => s.pad[3], 'Hổ đứng HỔ GIỮ', { max: 2 });
        d.until('', '', (s) => s.ob[0].open, 'cửa mở', { max: 1 });
        goHome(d, 'tiger', 4220);
      },
    },
  ];
}

module.exports = { levels };
