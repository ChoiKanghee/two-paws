'use strict';
// Tutorial V2 — bộ não của phần hướng dẫn (docs/TUTORIAL-V2.md). Chỉ ĐỌC trạng thái engine (bear, tiger, lvOn, checkpoint…), không có luật chơi riêng, không DOM, không vẽ (tutorial-ui.js lo).
//   OBJ[id]   danh sách mục tiêu của từng màn; mục tiêu hiện tại = mục đầu tiên chưa xong theo trạng thái thật (Hổ rơi khỏi đầu Gấu thì tự quay về bước trước).
//   update()  đồng hồ "không tiến triển" + đếm thất bại theo từng mục tiêu → view(): câu nhắc, vật cần chỉ, phím cần bấm, mức gợi ý.
//   record()  chạy lời giải mẫu bằng CHÍNH engine rồi trả lại nguyên trạng thái: dùng cho quỹ đạo, bóng mờ và Xem mẫu. Không thắng được thì trả null (không có mẫu sai).
const Tutor = (() => {
  const HINT_1 = 8, HINT_2 = 15, FAIL_HOW = 3, FAIL_DEMO = 5, GAIN = 40, REPLAY_SLOW = 2.5;
  const ROLES2 = ['bear', 'tiger'], NAME = { bear: 'Gấu', tiger: 'Hổ' };
  const P = (r) => (r === 'bear' ? bear : tiger), mid = (p) => p.x + p.w / 2, feet = (p) => p.y + p.h;
  const missing = (x, w) => ROLES2.filter((r) => !inZone(P(r), x, w));
  const near = (r, x, d = 110) => Math.abs(mid(P(r)) - x) < d;
  const hopOver = (r, x) => { const g = x - (P(r).x + P(r).w); return g > -8 && g < 70 ? 'jump' : 'go'; };   // tới sát vật cản bên phải thì nhắc nhảy
  const onPlat = (p, q) => mid(p) > q.x - 20 && mid(p) < q.x + q.w + 20 && feet(p) <= q.y + 2;   // đang trên bục hoặc bay phía trên nó
  const R = (x, y, w, h) => ({ x, y, w, h });

  // Một mục tiêu: done() đã xong? · who() ai phải làm (rỗng: không ai) · text / how: câu ngắn / cách làm ({go} {jump} {skill} = tên phím theo thiết bị) · wait: câu cho người đang chờ (Online)
  // at() vật cần chỉ · key(role) phím kế tiếp · link: công tắc nối tới đâu · tries: vùng tính một cú nhảy hụt · demo: lời giải mẫu 'b345js' = Gấu tới x 345, j nhảy ngay, d nhảy lần hai, s kỹ năng
  const both = (id, x, w, text, how, at, done, demo, key, waitAt) => ({ id, done, how, at, demo, key, who: () => missing(x(), w),
    text: () => { const m = missing(x(), w); return m.length === 1 ? NAME[m[0] === 'bear' ? 'tiger' : 'bear'] + ' đang đợi ' + waitAt + '. ' + NAME[m[0]] + ' tới nữa nhé!' : text; } });
  const flag = (demo, key) => both('flag', () => L.cp - 48, 96, 'Cùng đứng ở điểm hẹn', 'Cả hai dừng cạnh điểm hẹn để lưu chỗ này. Lỡ rơi thì hồi sinh tại đây.', () => R(L.cp - 40, 318, 80, 82), () => checkpoint, demo, key, 'ở điểm hẹn');
  const goal = (demo, key) => both('goal', goalX, 120, 'Cùng về lửa trại', 'Cả hai cùng đứng cạnh lửa trại là qua màn.', () => R(goalX() + 8, 330, 62, 70), () => won, demo, key, 'bên lửa trại');
  const one = (role) => () => [role];
  const mount = (demo) => ({ id: 'mount', who: one('tiger'), at: () => R(bear.x + 4, bear.y - 8, bear.w - 8, 26), demo, tries: ['tiger', 0, 300],
    key: (r) => (near(r, mid(bear)) ? 'jump' : 'go'), text: 'Hổ nhảy lên đầu Gấu', how: 'Đưa Hổ lại gần Gấu, {jump} để nhảy và đáp xuống giữa đầu Gấu.', wait: 'Đứng yên để Hổ nhảy lên đầu nhé!' });
  const OBJ = {
    T01: [
      { id: 'move', lead: true, who: (f, x) => (x.mode === 'local' ? ROLES2.filter((r) => !f.moved[r]) : [x.role]), done: (f, x) => (x.mode === 'local' ? f.moved.bear && f.moved.tiger : f.moved[x.role] || (x.mode === 'solo' && (f.moved.bear || f.moved.tiger))),
        at: () => R(410, 365, 68, 35), key: () => 'go', text: 'Đi sang phải', how: '{go} để đi sang phải.', demo: ['b340'] },
      { id: 'hop', lead: true, who: (f, x) => { const m = ROLES2.filter((r) => P(r).x < 470); return x.mode === 'local' || !m.includes(x.role) ? m : [x.role]; }, done: (f, x) => (x.mode === 'local' ? bear.x > 470 && tiger.x > 470 : x.mode === 'solo' ? bear.x > 470 || tiger.x > 470 : P(x.role).x > 470),
        at: () => R(410, 365, 68, 35), key: (r) => hopOver(r, 410), text: 'Nhảy qua bậc đá', how: 'Đi sát bậc đá rồi {jump}, vẫn giữ hướng sang phải.', demo: ['b640j'] },
      { id: 'swap', lead: true, only: 'solo', who: (f) => [f.first === 'bear' ? 'tiger' : 'bear'], done: (f) => f.swapped, at: () => R(tiger.x, tiger.y, tiger.w, tiger.h), key: () => 'go', text: 'Đưa bạn còn lại đi cùng', how: 'Một mình bạn điều khiển cả hai, mỗi lúc một bạn.', demo: [] },
      flag(['t345', 't640j'], (r) => (P(r).x < 470 ? hopOver(r, 410) : 'go')), goal(['b840', 't870']),
    ],
    T02: [
      { ...mount(['t95', 't141j']), done: () => riding || (tiger.x > 625 && !tiger.dead) },
      { id: 'cross', who: one('bear'), done: () => checkpoint, at: () => R(300, 384, 330, 16), key: () => 'go', text: 'Gấu cõng Hổ qua sông', how: 'Gấu {go} để lội qua sông. Hổ ngồi yên trên đầu, đừng nhảy.', wait: 'Ngồi yên, Gấu đang đưa bạn qua sông!', demo: ['b661'] },
      goal(['b840']),
    ],
    T03: [
      { id: 'pin', who: one('tiger'), done: () => lvOn[0], at: () => R(620, 361, 32, 39), key: (r) => (P(r).x < 350 ? hopOver(r, boxObj.x) : 'go'), tries: ['tiger', 180, 420], link: [636, 372, 363, 372],
        text: 'Hổ nhảy qua hộp, gạt cần', how: 'Chạy tới sát hộp rồi {jump}. Chạm cần gạt là chốt chặn hộp mở ra.', wait: 'Chốt gỗ đang chặn hộp. Đợi Hổ mở nhé!', demo: ['t245', 't620j'] },
      { id: 'push', who: one('bear'), done: () => plateOn, at: () => (near('bear', boxObj.x, 160) ? R(510, 390, 66, 10) : R(boxObj.x, boxObj.y, boxObj.w, boxObj.h)), key: (r) => (P(r).x > boxObj.x ? hopOver(r, 0) : 'go'), link: [543, 392, 701, 300],
        text: () => (bear.x > boxObj.x ? 'Gấu vòng ra bên trái hộp' : 'Gấu đẩy hộp lên nút vàng'), how: 'Đứng bên trái hộp rồi {go} để đẩy. Hộp nằm trên nút vàng thì cổng mở.', wait: 'Gấu đang đẩy hộp. Đợi cổng mở nhé!', demo: ['b430'] },
      flag(['b710', 't720']), goal(['b830', 't845']),
    ],
    T04: [
      { id: 'squeeze', who: one('tiger'), done: () => leverOn, at: () => (tiger.x < 440 ? R(345, 342, 140, 58) : R(535, 361, 32, 39)), key: () => 'go', link: [551, 370, 415, 330],
        text: 'Hổ chui qua khe hẹp', how: 'Gấu to quá không vừa. Hổ {go} chui qua khe, tới chạm cần gạt.', wait: 'Khe này nhỏ quá! Đợi Hổ mở đường nhé.', demo: ['t400', 't540'] },
      flag(['t630', 'b620']), goal(['b840', 't870']),
    ],
    T05: [
      { id: 'climb', who: one('bear'), done: () => swOn[0] || onPlat(bear, L.plat[0]), at: () => R(360, 335, 150, 16), key: (r) => hopOver(r, 360), text: 'Gấu nhảy lên bục', how: 'Đi sát bục rồi {jump}, vẫn giữ hướng sang phải.', wait: 'Gấu sắp dậm một cú. Đứng xem nhé!', demo: ['b294', 'b405j'] },
      { id: 'slam', who: one('bear'), done: () => swOn[0], at: () => R(400, 325, 70, 14), key: () => (bear.grounded ? 'jump' : bear.slam ? null : 'skill'), tries: ['bear', 330, 540, true], link: [435, 327, 712, 300], always: true,
        text: () => (bear.grounded ? 'Nhảy tại chỗ trên công tắc' : 'Đang bay: dậm xuống!'), how: '{jump}, rồi {skill} khi Gấu còn ở trên không.', wait: 'Gấu sắp dậm một cú. Đứng xem nhé!', demo: ['b405js'] },
      flag(['b608', 't630']), goal(['b840', 't870']),
    ],
    T06: [
      { id: 'squeeze', who: one('tiger'), done: () => lvOn[0] || tiger.x > 325, at: () => R(230, 342, 100, 58), key: () => 'go', text: 'Hổ chui qua khe', how: 'Gấu đợi bên này. Hổ {go} chui qua khe thấp.', wait: 'Khe này nhỏ quá! Đợi Hổ mở đường nhé.', demo: ['t420'] },
      { id: 'dj', who: one('tiger'), done: () => lvOn[0] || (tiger.grounded && feet(tiger) < 210), at: () => R(480, 203, 150, 18), tries: ['tiger', 330, 760], always: true,
        key: (r) => (tiger.grounded ? (near(r, 520, 130) ? 'jump' : 'go') : !tiger.aj && tiger.vy > -200 ? 'jump' : null),
        text: () => (tiger.grounded || tiger.aj ? 'Hổ nhảy hai lần lên bục' : 'Đang bay: nhảy lần nữa!'), how: '{jump}. Gần tới đỉnh cú nhảy thì {jump} thêm lần nữa.', wait: 'Hổ đang tập nhảy hai lần. Cổ vũ nào!', demo: ['t520jd'] },
      { id: 'lever', who: one('tiger'), done: () => lvOn[0], at: () => R(585, 166, 32, 39), key: () => 'go', link: [600, 185, 280, 330], text: 'Hổ chạm cần gạt', how: '{go} tới cần gạt trên bục. Khe hẹp sẽ mở cho Gấu.', wait: 'Sắp được rồi! Khe hẹp chuẩn bị mở.', demo: ['t590'] },
      flag(['b690', 't700']), goal(['b840', 't870']),
    ],
    T07: [
      { id: 'dash', who: one('tiger'), done: (f) => f.dashed || lvOn[0], at: () => R(tiger.x - 6, tiger.y - 6, tiger.w + 12, tiger.h + 12), key: () => 'skill', lead: true, text: 'Hổ tập lướt trên đất', how: '{skill} để Hổ lao nhanh về phía trước.', wait: 'Hổ đang tập lướt nhanh. Cổ vũ nào!', demo: ['t200s'] },
      { id: 'cross', who: one('tiger'), done: () => lvOn[0] || (tiger.grounded && tiger.x > 630), at: () => (tiger.grounded ? R(300, 392, 50, 8) : R(670, 392, 60, 8)), tries: ['tiger', 180, 670], always: true,
        key: () => (tiger.grounded ? (tiger.x > 262 ? 'jump' : 'go') : tiger.ad || tiger.dash > 0 ? null : 'skill'),
        text: () => (tiger.grounded || tiger.ad ? 'Hổ nhảy sang bờ bên kia' : 'Đang bay: lướt!'), how: 'Chạy sát mép vực, {jump} sang phải, rồi {skill} khi đang bay.', wait: 'Hổ đang tìm cách sang bờ bên kia.', demo: ['t335', 't690js'] },
      { id: 'lever', who: one('tiger'), done: () => lvOn[0], at: () => R(725, 361, 32, 39), key: () => 'go', link: [735, 372, 600, 404], text: 'Hổ chạm cần gạt', how: '{go} tới cần gạt. Cầu sẽ hiện ra cho Gấu.', wait: 'Cầu sắp hiện ra cho bạn rồi!', demo: ['t735'] },
      flag(['b750', 't765']), goal(['b840', 't870']),
    ],
    T08: [
      { ...mount(['t95', 't141j']), done: () => leverOn || riding || (tiger.grounded && feet(tiger) < 220) },
      { id: 'lever', who: one('tiger'), done: () => leverOn, at: () => R(245, 175, 32, 39), key: () => (riding ? (near('bear', 215, 90) ? 'jump' : null) : 'go'), tries: ['tiger', 100, 340], link: [262, 195, 440, 404],
        text: 'Hổ bật lên bục, gạt cần', how: 'Khi Gấu đứng cạnh bục, Hổ {jump} từ đầu Gấu lên bục rồi chạm cần gạt.', wait: 'Đứng cạnh bục cao để Hổ bật lên nhé!', demo: ['t240j'] },
      flag(['t600', 'b580']),
      { ...both('plate', () => 760, 118, 'Nhảy qua gai, cùng lên nút vàng', 'Đi sát gai rồi {jump}. Cả hai cùng đứng trên nút vàng.', () => R(760, 390, 118, 10), () => plateOn, ['b625', 'b790j', 't655', 't800j'], (r) => (P(r).x < 704 ? hopOver(r, 704) : 'go'), 'trên nút vàng'), tries: ['tiger', 0, 0] },
      goal(['b840', 't870']),
    ],
  };

  // ---- Trạng thái của lượt chơi hiện tại ----
  let lv = null, f = null, cur = 0, top = 0, idle = {}, fails = {}, best = {}, deaths = 0, hadCp = false, age = 0, popT = 0, popAt = null, replayed = false, air = {};
  const list = (x) => (OBJ[L.id] || []).filter((o) => !o.only || o.only === x.mode);
  const val = (v, x) => (typeof v === 'function' ? v(f, x) : v);
  function begin(done = false) {   // vào màn / chơi lại từ đầu; done: màn này đã qua từ trước (hướng dẫn tự động thưa đi)
    lv = L; cur = top = age = popT = 0; idle = {}; fails = {}; best = {}; deaths = deathCount; hadCp = checkpoint; replayed = done; air = {};
    f = { x0: { bear: bear.x, tiger: tiger.x }, moved: {}, dashed: false, first: null, swapped: false };
  }
  // x: { mode: 'solo' | 'local' | 'online', role: vai đang cầm (null khi hai người một máy), done } · gọi mỗi khung hình khi game đang chạy thật (không gọi lúc tạm dừng, ẩn tab, xem mẫu)
  function update(dt, x) {
    if (lv !== L || deathCount < deaths || (hadCp && !checkpoint)) begin(lv !== L ? !!x.done : replayed);
    hadCp = checkpoint;
    for (const r of ROLES2) if (!P(r).dead && Math.abs(P(r).x - f.x0[r]) > 60) f.moved[r] = true;
    if (tiger.dash > 0) f.dashed = true;
    if (f.first === null) f.first = x.role; else if (x.role !== f.first) f.swapped = true;
    const all = list(x), was = all[Math.min(cur, all.length - 1)];
    if (!was) return;
    // thất bại: chết một lần (kể cả hai người cùng rơi) hoặc nhảy rồi rơi lại xuống đất trong vùng thử thách
    if (deathCount > deaths) fails[was.id] = (fails[was.id] || 0) + 1;
    deaths = deathCount;
    let n = all.findIndex((o) => !o.done(f, x)); if (n < 0) n = all.length - 1;
    for (const r of ROLES2) {
      const p = P(r), a = air[r] || (air[r] = { t: 0, slam: false });
      if (p.dead) a.t = 0; else if (!p.grounded) { a.t += dt; a.slam = a.slam || p.slam; }
      else {
        const t = was.tries;
        if (a.t > .3 && n === cur && t && t[0] === r && mid(p) > t[1] && mid(p) < t[2] && !(r === 'tiger' && riding) && (t[3] ? true : Math.abs(feet(p) - ground) < 2)) fails[was.id] = (fails[was.id] || 0) + 1;
        a.t = 0; a.slam = false;
      }
    }
    if (n !== cur) { if (n > cur) { popT = .9; popAt = was.at(); } cur = n; age = 0; }
    if (n > top) { top = n; idle[all[n].id] = 0; }
    age += dt; popT = Math.max(0, popT - dt);
    const o = all[n], T = o.at(), who = o.who(f, x);
    idle[o.id] = (idle[o.id] || 0) + dt;
    for (const r of who) {   // tiến triển thật = lại gần mục tiêu hơn mọi lần trước; đi qua đi lại không tính
      const k = o.id + r, d = Math.abs(T.x + T.w / 2 - mid(P(r)));
      if (best[k] === undefined) best[k] = d; else if (d < best[k] - GAIN) { best[k] = d; idle[o.id] = 0; }
    }
  }
  function view(x, help) {
    const o = lv === L && list(x)[cur]; if (!o || won) return null;
    const who = o.who(f, x), slow = replayed ? REPLAY_SLOW : 1, t = (idle[o.id] || 0) / slow, bad = fails[o.id] || 0, calm = replayed || L.id === 'T08';
    const lvl = help || t >= HINT_2 || bad >= FAIL_HOW ? 2 : t >= HINT_1 ? 1 : 0;
    const mine = x.mode === 'local' ? who : who.filter((r) => r === x.role), swap = x.mode === 'solo' && who.length > 0 && !mine.length, wait = x.mode === 'online' && who.length > 0 && !mine.length;
    const T = o.at(), keys = [];
    for (const r of mine) {
      const p = P(r), d = Math.abs(T.x + T.w / 2 - mid(p)); let k = p.dead ? null : o.key ? o.key(r) : 'go';
      const show = lvl > 0 || (!calm && (o.lead || o.always || (d < 170 && k !== 'go')));
      if (k === 'go') k = d < 12 ? null : T.x + T.w / 2 > mid(p) ? 'right' : 'left';
      if (r === 'tiger' && riding && (k === 'right' || k === 'left')) k = 'jump';   // ngồi trên đầu Gấu thì trái / phải không có tác dụng: phải nhảy xuống trước
      if (k && show) keys.push([r, k]);
    }
    const close = who.some((r) => Math.abs(T.x + T.w / 2 - mid(P(r))) < 190);
    let text = val(o.text, x);
    if (swap) text += ' · đổi sang ' + NAME[who[0]];
    if (wait && o.wait) text = o.wait;
    return { id: o.id, lvl, text, how: o.how, who, swap, wait, keys, at: T, offer: bad >= FAIL_DEMO, glow: lvl > 0 || (!calm && (close || o.lead)), arrow: lvl > 0 || (!calm && !!o.lead), path: lvl > 1 && o.demo.length > 0 && o.id !== 'flag' && o.id !== 'goal',
      link: (lvl > 0 || (!calm && close)) && o.link, show: help || lvl > 0 || !calm || age < 5, pop: popT > 0 ? [popAt, popT / .9] : null, hasDemo: o.demo.length > 0 };
  }
  function calmDown() { const o = OBJ[L.id] && lv === L ? idle : null; if (o) for (const k in idle) idle[k] = 0; }   // vừa xem mẫu xong: cho người chơi tự thử trước khi nhắc lại

  // ---- Lời giải mẫu ----
  // Giữ / trả lại toàn bộ trạng thái engine (snapshot không mang cpSnap, sổ điểm và phím): dùng khi ghi mẫu và khi Xem mẫu ở Solo / cùng thiết bị.
  function hold() { return { s: JSON.parse(JSON.stringify(snapshot())), cp: cpSnap, led: ledger, k: [...keys], p: [...pressed] }; }
  function restore(h) { loadState(h.s); cpSnap = h.cp; ledger = h.led; keys.clear(); pressed.clear(); for (const k of h.k) keys.add(k); for (const k of h.p) pressed.add(k); }
  const films = new Map();
  function record(id = L.id) {
    if (films.has(id)) return films.get(id);
    const li = levels.findIndex((l) => l.id === id), h = hold(), frames = [], segs = {}, quiet = typeof resetMotion === 'function' ? resetMotion : null;
    let ok = false, n = 0;
    if (quiet) resetMotion = () => {};   // không đụng animation của ván đang chơi
    const mot = [bear.motion, tiger.motion].map((m) => m && [m, m.x, m.impact]);
    try {
      index = li; reset(true);
      for (const o of OBJ[id]) {
        const a = frames.length;
        for (const st of o.demo) {
          const r = st[0] === 'b' ? 'bear' : 'tiger', p = P(r), to = parseInt(st.slice(1)), act = st.replace(/^.\d+/, '');
          let ev = null;
          for (let i = 0; i < 700 && !won; i++) {
            const dx = to - p.x, d = Math.abs(dx) < 2 ? 0 : Math.sign(dx);
            const j = (act.includes('j') && i === 0) || (act.includes('d') && i === 44), s = act.includes('s') && i === (act.includes('j') ? 28 : 0);
            if (j || s) ev = j ? 'jump' : 'skill';
            input(r, [d < 0, d > 0, j], j, s); step(1 / 120);
            if (n++ % 2 === 0) { const q = snapshot(); q.won = false; q.notice = ''; q.keys = []; frames.push({ s: q, r, key: ev || (d ? (d > 0 ? 'right' : 'left') : null), press: !!ev }); ev = null; }
            if (!d && p.grounded && i > 15 && !(p.dash > 0)) break;
          }
          release(r);
        }
        segs[o.id] = [a, frames.length];
      }
      ok = won;
    } finally {
      if (quiet) resetMotion = quiet;
      restore(h);
      for (const m of mot) if (m) { m[0].x = m[1]; m[0].impact = m[2]; }
    }
    const film = ok ? { id, frames, segs } : null;
    films.set(id, film);
    return film;
  }
  // Đường đi của nhân vật chính trong một mục tiêu (điểm dưới chân), lấy từ bản ghi nên luôn đúng vật lý
  function path(id) {
    const m = record(), g = m && m.segs[id]; if (!g || g[1] - g[0] < 2) return null;
    if (!g.path) { const r = m.frames[g[0]].r; g.path = { r, pts: m.frames.slice(g[0], g[1]).filter((q, i) => i % 3 === 0 && q.r === r).map((q) => [q.s[r].x + P(r).w / 2, q.s[r].y + P(r).h]) }; }
    return g.path;
  }
  return { OBJ, begin, update, view, calmDown, hold, restore, record, path, debug: () => ({ cur, top, idle, fails, best, f, replayed }) };
})();
