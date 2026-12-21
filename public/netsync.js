'use strict';
// Kuma & Tora — netsync: phần mạng phía client cho Online, KHÔNG chạm DOM và không biết engine (nên chạy được cả trong Node để test/benchmark).
//   · createNetView    bộ đệm snapshot + ước lượng đồng hồ/jitter + nội suy → "render state" tách khỏi "authoritative state" (snapshot mới nhất của server);
//   · lerpSnapshot     nội suy nhân vật, hộp, bệ/đối trọng/bập bênh/nước… trên CÙNG một mốc thời gian (người đứng/cõng trên bệ không lệch bệ, không cộng độ dời hai lần);
//   · createPredictor  (tùy chọn) nhớ input chưa được server xác nhận và dựng lịch replay cho engine.replay(); chỉ để vẽ;
//   · createDiag       số đo RTT, nhịp snapshot, FPS, độ sâu bộ đệm… cho overlay debug;
//   · createLinkSim    giả lập đường truyền (RTT, jitter, mất gói kiểu TCP) dùng cho Network Lab và tools/net-bench.js.
// Server vẫn là nguồn sự thật: mọi thứ ở đây chỉ ảnh hưởng cách VẼ, không bao giờ quyết định kết quả chơi.
(function (root) {
  const TICK_MS = 1000 / 120;
  // Trường liên tục của từng loại obstacle (những thứ chuyển động mượt giữa hai snapshot). Trường rời rạc (pha, cờ, bộ đếm) lấy từ snapshot cũ cho tới khi mốc render đi qua snapshot mới.
  // Màn có loại obstacle mới thì PHẢI thêm vào đây (tests/netsync.test.js kiểm tra đủ loại).
  const LERP = {
    mover: ['t', 'x', 'y'], counter: ['t', 'ya', 'yb'], seesaw: ['tilt', 'yl', 'yr'], fragile: ['k'], spikes: ['k'],
    rocks: ['ry', 'vy'], flood: ['lv'], wind: [], tgate: [],
    // World 3: cầu tuyết / tuyết lở / nhũ băng chuyển động mượt; nút xoay, chốt, tia sáng, mảnh tinh thể là trạng thái rời rạc
    snowball: ['x', 'y'], avalanche: ['x'], icicle: ['y'], dial: [], latch: [], beam: [], shards: [],
    // World 4: mực nước (và bệ nổi trên mặt nước) dâng / rút mượt
    tank: ['lv', 'plv'],
  };
  const lerp = (a, b, k) => a + (b - a) * k;
  const TELE = 110;   // dịch chuyển lớn hơn mức này trong một khoảng snapshot = nhảy cóc (hồi sinh, phóng…): không nội suy

  function lerpSnapshot(a, b, k, typeOf) {
    k = Math.max(0, Math.min(1, k));
    const base = k >= 1 ? b : a, out = { ...base };
    for (const role of ['bear', 'tiger']) {
      const pa = a[role], pb = b[role], hold = pa.dead || pb.dead || Math.abs(pb.x - pa.x) > TELE || Math.abs(pb.y - pa.y) > TELE;
      out[role] = hold ? { ...base[role] } : { ...base[role], x: lerp(pa.x, pb.x, k), y: lerp(pa.y, pb.y, k), vy: lerp(pa.vy, pb.vy, k) };
    }
    if (a.boxObj && b.boxObj && Math.abs(b.boxObj.x - a.boxObj.x) < TELE && Math.abs(b.boxObj.y - a.boxObj.y) < TELE) out.boxObj = { ...base.boxObj, x: lerp(a.boxObj.x, b.boxObj.x, k), y: lerp(a.boxObj.y, b.boxObj.y, k) };
    if (a.xb && b.xb && a.xb.length === b.xb.length && a.xb.length) out.xb = a.xb.map((p, i) => { const q = b.xb[i]; return Math.abs(q.x - p.x) < TELE && Math.abs(q.y - p.y) < TELE ? { ...(k >= 1 ? q : p), x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k) } : { ...(k >= 1 ? q : p) }; });   // hộp thêm (World 2)
    if (a.ob && b.ob && a.ob.length === b.ob.length) {
      out.ob = a.ob.map((oa, i) => {
        const ob = b.ob[i], keys = LERP[typeOf ? typeOf(a.index, i) : undefined], o = { ...(k >= 1 ? ob : oa) };
        if (!keys || oa.ph !== ob.ph || oa.cyc !== ob.cyc) return o;
        for (const key of keys) if (typeof oa[key] === 'number' && typeof ob[key] === 'number' && Math.abs(ob[key] - oa[key]) < 250) o[key] = lerp(oa[key], ob[key], k);
        return o;
      });
    }
    return out;
  }

  // ---- bộ đệm snapshot + nội suy ----
  // env: { st (ms thời gian mô phỏng), rev, ready, ack, game }. Đồng hồ: offset = min(thời điểm nhận − st) trong 3 giây gần nhất (lọc trễ hàng đợi);
  // độ trễ nội suy (delay) tự thích nghi = nhịp snapshot + p95 của độ trễ hàng đợi gần đây (jitter), kẹp [minDelay, maxDelay]. Không extrapolate: thiếu snapshot thì giữ khung cuối
  // (đếm là "starve") và tăng delay — extrapolate bệ/người cùng lúc dễ lệch nhau hơn là một khoảng đứng hình ngắn.
  function createNetView(o = {}) {
    const cfg = { interp: true, minDelay: 30, maxDelay: 300, keepMs: 1500, typeOf: null, ...o };
    let buf = [], rev = null, idx = null, ready = null, offWin = [], lateWin = [], offset = 0, interval = 1000 / 60, delay = 70, lastSt = null;
    const st = { pushed: 0, resets: 0, starve: 0, starving: false, holdFrames: 0, frames: 0, late: 0, lateP95: 0, dups: 0 };
    function reset() { buf = []; offWin = []; lateWin = []; lastSt = null; st.resets++; st.starving = false; }
    function push(env, now) {
      const g = env.game;
      const lastSt0 = buf.length ? buf[buf.length - 1].st : null;
      if (lastSt0 !== null && env.rev === rev && idx === g.index && ready === env.ready && env.st < lastSt0 - 1 && env.st > lastSt0 - 2000) { st.stale = (st.stale || 0) + 1; return; }   // gói cũ đến muộn/sai thứ tự: bỏ
      if (rev !== env.rev || idx !== g.index || ready !== env.ready || (lastSt0 !== null && env.st < lastSt0 - 1)) reset();   // st lùi xa = máy chủ khởi động lại
      rev = env.rev; idx = g.index; ready = env.ready;
      st.pushed++;
      if (!env.ready) { buf = [{ st: env.st, arr: now, env }]; return; }   // chưa đủ hai người: game không chạy, không cần nội suy
      const last = buf[buf.length - 1];
      if (last && env.st === last.st) { buf[buf.length - 1] = { st: env.st, arr: now, env }; st.dups++; return; }
      offWin.push([now, now - env.st]);
      while (offWin[0][0] < now - 3000) offWin.shift();
      offset = Math.min(...offWin.map((x) => x[1]));
      const late = now - env.st - offset;
      lateWin.push([now, late]);
      while (lateWin[0][0] < now - 2500) lateWin.shift();
      const sorted = lateWin.map((x) => x[1]).sort((p, q) => p - q);
      st.late = late; st.lateP95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * .95))];
      if (lastSt !== null) { const d = env.st - lastSt; if (d > 0 && d < 500) interval += (d - interval) * .1; }
      lastSt = env.st;
      const target = Math.max(cfg.minDelay, Math.min(cfg.maxDelay, interval + st.lateP95 * 1.15 + 4));
      delay += (target - delay) * (target > delay ? .35 : .02);
      buf.push({ st: env.st, arr: now, env });
      while (buf.length > 2 && buf[1].st < env.st - cfg.keepMs) buf.shift();
    }
    function view(now) {
      st.frames++;
      if (!buf.length) return null;
      const last = buf[buf.length - 1];
      if (!cfg.interp || !last.env.ready) return { snap: last.env.game, mode: 'raw', k: 1 };
      const rt = now - offset - delay;
      if (rt <= buf[0].st) { st.starving = false; return { snap: buf[0].env.game, mode: 'early', k: 0 }; }
      if (rt >= last.st) {
        if (!st.starving) { st.starving = true; st.starve++; delay = Math.min(cfg.maxDelay, delay * 1.1 + 2); }
        st.holdFrames++;
        return { snap: last.env.game, mode: 'hold', k: 1 };
      }
      st.starving = false;
      let i = buf.length - 2;
      while (i > 0 && buf[i].st > rt) i--;
      const a = buf[i], b = buf[i + 1], k = (rt - a.st) / (b.st - a.st);
      return { snap: lerpSnapshot(a.env.game, b.env.game, k, cfg.typeOf), mode: 'interp', k };
    }
    return {
      push, view, reset,
      latest: () => (buf.length ? buf[buf.length - 1].env : null),
      serverNow: (now) => now - offset,   // ước lượng thời gian mô phỏng của snapshot sắp tới (ms)
      stats: () => ({ ...st, delay, interval, offset, depth: buf.length, lateP95: st.lateP95 }),
      setInterp: (v) => { cfg.interp = !!v; },
      get interp() { return cfg.interp; },
    };
  }

  // ---- dự đoán (tùy chọn): chỉ nhớ input chưa xác nhận và dựng lịch cho engine.replay(); xem docs/NETWORK.md ----
  function createPredictor(role, o = {}) {
    const maxMs = o.maxMs ?? 400;
    let frames = [];
    return {
      note(f) { frames.push(f); if (frames.length > 256) frames.shift(); },
      ack(seq) { frames = frames.filter((f) => f.seq > seq); },
      clear() { frames = []; },
      drop(rev) { frames = frames.filter((f) => !(f.rev < rev)); },   // Retry / Restart / qua màn: server bỏ frame đời cũ mà không tăng ack → không replay chúng vào màn mới
      get pending() { return frames.length; },
      get maxSeq() { return frames.length ? frames[frames.length - 1].seq : 0; },
      after(seq) { return frames.filter((f) => f.seq > seq); },   // frame chưa áp vào trạng thái dự đoán (dự đoán v2 chạy tiếp giữa hai lần reconcile)
      // Số tick cần replay từ snapshot gần nhất và lịch áp input chưa xác nhận. rtt (ms): ước lượng khứ hồi. Input tạo cách đây x ms rơi vào tick (n − x/8,33).
      plan(env, now, serverNow, rtt) {
        const horizon = Math.max(0, Math.min(maxMs, serverNow + rtt - env.st));
        const n = Math.round(horizon / TICK_MS), at = new Map();
        for (const f of frames) {
          if (f.seq <= (env.ack?.[role] ?? 0)) continue;
          const ti = Math.max(0, Math.min(n - 1, n - Math.round((now - f.t) / TICK_MS)));
          if (!at.has(ti)) at.set(ti, []);
          at.get(ti).push([role, f.held, f.jump, f.skill]);
        }
        return { n, sched: (i) => at.get(i) };
      },
    };
  }

  // ---- chẩn đoán cho overlay ----
  function createDiag() {
    const d = { rtt: 0, rttMin: Infinity, rttMax: 0, rttJit: 0, rttN: 0, fps: 0, fpsMin: 999, snapGapMax: 0, snapRate: 0, inputAck: 0, posts: 0, postFail: 0, bps: 0, lat: { move: [], stop: [], jump: [], skill: [] } };
    let snaps = [], lastSnap = 0, frames = [], bw = [], prevHeld = [false, false, false], wait = [], lastX = null;
    const dirOf = (h) => (h[1] && !h[0] ? 1 : h[0] && !h[1] ? -1 : 0);
    const rec = (k, ms) => { const a = d.lat[k]; a.push(ms); if (a.length > 40) a.shift(); };
    return {
      d,
      bytes(n) { const now = Date.now(); bw.push([now, n]); while (bw[0][0] < now - 2000) bw.shift(); d.bps = bw.reduce((a, x) => a + x[1], 0) / 2; },
      // Input-to-Visual Latency: từ lúc tạo frame input (bấm/thả) tới khung hình đầu tiên nhân vật CỦA MÌNH trên màn hình phản ánh nó.
      // đi: x dịch > 0,5 px theo hướng bấm · dừng: x dịch < 0,5 px giữa hai khung · nhảy: y lên > 1 px · kỹ năng: Dash/Slam bắt đầu. Quá 1,5 s (bị tường chặn…) thì bỏ.
      input(f, p) {
        const dir = dirOf(f.held), was = dirOf(prevHeld);
        if (dir && dir !== was) wait.push({ k: 'move', t: f.t, dir, x0: p.x });
        else if (!dir && was) wait.push({ k: 'stop', t: f.t });
        if (f.jump) wait.push({ k: 'jump', t: f.t, y0: p.y });
        if (f.skill) wait.push({ k: 'skill', t: f.t });
        prevHeld = f.held.slice();
        if (wait.length > 12) wait.shift();
      },
      visual(now, p) {
        wait = wait.filter((w) => {
          if (now - w.t > 1500) return false;
          const hit = w.k === 'move' ? (p.x - w.x0) * w.dir > .5 : w.k === 'stop' ? lastX !== null && Math.abs(p.x - lastX) < .5 : w.k === 'jump' ? p.y < w.y0 - 1 : (p.dash > 0 || p.slam === true);
          if (hit) rec(w.k, now - w.t);
          return !hit;
        });
        lastX = p.x;
      },
      rtt(ms) { d.rttN++; d.rtt = d.rttN === 1 ? ms : d.rtt + (ms - d.rtt) * .2; d.rttJit += (Math.abs(ms - d.rtt) - d.rttJit) * .2; d.rttMin = Math.min(d.rttMin, ms); d.rttMax = Math.max(d.rttMax, ms); },
      snap(now) { snaps.push(now); while (snaps[0] < now - 2000) snaps.shift(); if (lastSnap) d.snapGapMax = Math.max(d.snapGapMax * .995, now - lastSnap); lastSnap = now; d.snapRate = snaps.length > 1 ? (snaps.length - 1) * 1000 / (now - snaps[0]) : 0; },
      frame(now) { frames.push(now); while (frames[0] < now - 1000) frames.shift(); d.fps = frames.length; d.fpsMin = Math.min(d.fpsMin, d.fps); },
      ack(ms) { d.inputAck += (ms - d.inputAck) * .2; },
      resetPeaks() { d.rttMin = Infinity; d.rttMax = 0; d.fpsMin = 999; d.snapGapMax = 0; for (const k in d.lat) d.lat[k] = []; },
    };
  }

  // ---- giả lập đường truyền (kiểu TCP: có thứ tự, mất gói = chờ gửi lại làm nghẽn cả hàng) ----
  // params: { rtt, jitter (ms, trễ thêm ngẫu nhiên 0..jitter mỗi gói), loss (0..1) }. send(dir, now) trả về thời điểm gói đến nơi. Có seed nên lặp lại được.
  function createLinkSim(params, seed = 1) {
    let s = seed >>> 0;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const last = { up: -Infinity, down: -Infinity };
    return {
      params,
      send(dir, now) {
        const p = params;
        let t = now + p.rtt / 2 + rnd() * p.jitter;
        if (p.loss > 0 && rnd() < p.loss) t += Math.max(100, p.rtt * 1.5);   // gửi lại sau khi mất gói: ≈ 1,5 RTT (không phải số đo thật, chỉ để so sánh trước/sau cùng điều kiện)
        t = Math.max(t, last[dir]);   // TCP giao đúng thứ tự: gói sau không đến trước gói trước
        last[dir] = t;
        return t;
      },
    };
  }

  // ---- snapshot delta (Multiplayer Smoothness v2): server gửi phần ĐÃ ĐỔI so với snapshot trước của phòng; client ghép lại đúng từng byte (không làm tròn số) ----
  // Mảng các object (ob, xb, pz, br…) so từng phần tử; object (bear, tiger, ledger, mn…) so từng trường; còn lại so cả giá trị. gd = { s: {khóa: giá trị},
  // a: {khóa: [i, phần tử, i, phần tử…]}, o: {khóa: {trường: giá trị}}, d: [khóa bị xóa] }. Client chưa có bản gốc (mới kết nối) thì server gửi `game` đầy đủ.
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  function createSnapEncoder() {
    let prev = null;   // Map khóa → { j: JSON | null, el: [JSON từng phần tử] | null, fk: 'trường,…' | null, fl: Map(trường → JSON) | null }
    return {
      // Trả về delta so với lần gọi trước (null nếu chưa có lần trước). Lần gọi nào cũng cập nhật bản gốc.
      encode(gs) {
        const cur = new Map(), s = {}, a = {}, o = {};
        let ns = 0, na = 0, no = 0;
        for (const k of Object.keys(gs)) {
          const v = gs[k], p = prev && prev.get(k);
          if (Array.isArray(v) && v.length && v.every((x) => x !== null && typeof x === 'object')) {
            const el = v.map((x) => JSON.stringify(x));
            cur.set(k, { el });
            if (!p || !p.el || p.el.length !== el.length) { s[k] = v; ns++; continue; }
            const ch = [];
            for (let i = 0; i < el.length; i++) if (el[i] !== p.el[i]) ch.push(i, v[i]);
            if (ch.length) { a[k] = ch; na++; }
          } else if (isObj(v)) {
            const keys = Object.keys(v), fk = keys.join(','), fl = new Map(keys.map((f) => [f, JSON.stringify(v[f])]));
            cur.set(k, { fk, fl });
            if (!p || !p.fl || p.fk !== fk) { s[k] = v; ns++; continue; }
            const ch = {}; let n = 0;
            for (const f of keys) if (fl.get(f) !== p.fl.get(f)) { ch[f] = v[f]; n++; }
            if (n) { o[k] = ch; no++; }
          } else {
            const j = JSON.stringify(v === undefined ? null : v);
            cur.set(k, { j });
            if (!p || p.j !== j) { s[k] = v; ns++; }
          }
        }
        const d = prev ? [...prev.keys()].filter((k) => !cur.has(k)) : [];
        const had = !!prev;
        prev = cur;
        if (!had) return null;
        const gd = {};
        if (ns) gd.s = s; if (na) gd.a = a; if (no) gd.o = o; if (d.length) gd.d = d;
        return gd;
      },
      reset() { prev = null; },
    };
  }
  // Client: ghép `game` (đầy đủ) hoặc `gd` (delta) thành snapshot đầy đủ. Không sửa object cũ (bộ đệm nội suy vẫn giữ chúng): mỗi lần tạo object mới, phần không đổi dùng chung.
  function createSnapDecoder() {
    let base = null;
    return {
      apply(msg) {
        if (msg.game) { base = msg.game; return base; }
        if (!msg.gd) return null;
        if (!base) return null;   // chưa có bản gốc: bỏ, chờ server gửi bản đầy đủ
        const gd = msg.gd, g = { ...base };
        if (gd.s) for (const k of Object.keys(gd.s)) g[k] = gd.s[k];
        if (gd.a) for (const k of Object.keys(gd.a)) { const arr = (base[k] || []).slice(), ch = gd.a[k]; for (let i = 0; i < ch.length; i += 2) arr[ch[i]] = ch[i + 1]; g[k] = arr; }
        if (gd.o) for (const k of Object.keys(gd.o)) g[k] = { ...base[k], ...gd.o[k] };
        if (gd.d) for (const k of gd.d) delete g[k];
        base = g;
        return g;
      },
      reset() { base = null; },
      get base() { return base; },
    };
  }

  // ---- dự đoán v2 (Multiplayer Smoothness v2) ----
  // Nhân vật CỦA MÌNH: vẽ ở "hiện tại" (thời điểm server sẽ nhận input bấm lúc này) bằng chính engine: mỗi snapshot mới → replay từ snapshot với input chưa xác nhận
  // (reconcile, tối đa một lần mỗi khung, có thể giãn nhịp nếu máy chậm); giữa hai lần reconcile engine tự chạy tiếp 120 Hz với input mới (không replay lại từ đầu mỗi khung).
  // Sai lệch sau reconcile được trả dần (offset giảm theo hàm mũ, τ = smoothMs) thay vì giật về ngay; lệch lớn (hồi sinh, dịch chuyển) thì nhảy thẳng.
  // Nhân vật NGƯỜI KIA: vẽ bằng nội suy (quá khứ, mượt, không đoán phím người khác); đứng trên bệ → cộng độ lệch bệ (dự đoán − nội suy) để không trôi khỏi bệ.
  // Đang cõng nhau → cả hai lấy từ dự đoán (dính liền nhau). Hộp mình không chạm → nội suy (người kia đẩy thì hộp đi cùng tay họ).
  // eng: { replay(game, n, sched), step(), input(role, held, jump, skill), get(role) → object nhân vật, riding(), obs() → obstacle đang chạy, boxes() → [hộp…] }.
  // Chỉ để VẼ: kết quả chơi (thắng, checkpoint, chết) vẫn lấy từ server ở app.js.
  const PF = ['x', 'y', 'vy', 'face', 'grounded', 'dead', 'aj', 'ad', 'dash', 'dcd', 'slam', 'on', 'vx', 'coyote', 'jumpBuffer', 'dvy'];
  const pick = (p) => { const o = {}; for (const f of PF) o[f] = p[f]; return o; };
  function createPredictView(role, net, predictor, eng, o = {}) {
    const other = role === 'bear' ? 'tiger' : 'bear';
    const cfg = { smoothMs: 50, snapPx: 72, maxAdvance: 6, minReconMs: 0, budgetMs: 4, ...o };
    const clock = cfg.clock || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
    let lastEnv = null, simT = 0, applied = 0, off = { x: 0, y: 0 }, saved = null, lastNow = null, reconAt = -1e9, reconMs = cfg.minReconMs;
    const st = { recons: 0, steps: 0, hardSnaps: 0, corrMax: 0, corrLast: 0, replayMs: 0, replayMax: 0, reconMs: 0, lastN: 0 };
    function restore() {
      if (!saved) return;
      Object.assign(eng.get(role), saved.own); Object.assign(eng.get(other), saved.oth);
      const bx = eng.boxes(); saved.bx.forEach((b, j) => { if (b && bx[j]) { bx[j].x = b.x; bx[j].y = b.y; } });
      saved = null;
    }
    function reset() { restore(); lastEnv = null; off = { x: 0, y: 0 }; lastNow = null; }
    function near(p, b) { return Math.abs(p.x + p.w / 2 - (b.x + b.w / 2)) < (p.w + b.w) / 2 + 14 && p.y < b.y + b.h + 4 && p.y + p.h > b.y - 6; }
    function compose(now) {
      const own = eng.get(role), oth = eng.get(other), bx = eng.boxes();
      saved = { own: pick(own), oth: pick(oth), bx: bx.map((b) => (b ? { x: b.x, y: b.y } : null)) };
      const v = net.view(now), ride = eng.riding();
      if (v && v.snap && !ride) {
        const ri = v.snap[other], obs = eng.obs();
        let dx = 0, dy = 0;
        if (ri && ri.on >= 0 && v.snap.ob) { const io = v.snap.ob[ri.on >> 3], po = obs && obs[ri.on >> 3]; if (io && po && typeof io.x === 'number' && typeof po.x === 'number') { dx = po.x - io.x; dy = (po.y ?? 0) - (io.y ?? 0); } }
        if (ri) { Object.assign(oth, pick(ri)); oth.x += dx; oth.y += dy; }
        const ib = [v.snap.boxObj, ...(v.snap.xb || [])];
        bx.forEach((b, j) => { const q = ib[j]; if (b && q && !near(own, b) && !near(own, q)) { b.x = q.x; b.y = q.y; } });
      }
      own.x += off.x; own.y += off.y;
      if (ride) { oth.x += off.x; oth.y += off.y; }
    }
    function advance(now, target) {
      let n = Math.round((target - simT) / TICK_MS);   // làm tròn như predictor.plan
      n = Math.max(0, Math.min(cfg.maxAdvance, n));
      const fr = predictor.after(applied), shift = target - now;
      for (let i = 0; i < n; i++) {
        // mỗi tick tối đa một frame có sự kiện (nhảy/kỹ năng), như hàng đợi của server
        // frame tạo lúc t rơi vào tick có thời điểm server t + (target − now), đúng như lịch replay của predictor.plan → chạy tiếp và reconcile cho cùng kết quả
        while (fr.length && fr[0].t <= now && fr[0].t + shift <= simT + TICK_MS / 2) { const f = fr.shift(); eng.input(role, f.held, f.jump, f.skill); applied = f.seq; if (f.jump || f.skill) break; }
        eng.step(); simT += TICK_MS; st.steps++;
      }
      if (simT < target - 4 * TICK_MS * cfg.maxAdvance) simT = target - TICK_MS;   // tab bị treo lâu: không cố đuổi, lần reconcile sau sẽ sửa
    }
    function frame(now, rtt) {
      restore();
      const env = net.latest();
      if (!env || !env.ready) return false;
      const sNow = net.serverNow(now), target = sNow + rtt;
      const hard = !lastEnv || env.rev !== lastEnv.rev || env.game.index !== lastEnv.game.index;
      const own = eng.get(role);
      // Chạy tiếp quỹ đạo đang có tới thời điểm hiện tại (kèm input mới) TRƯỚC khi so với kết quả reconcile: sai lệch đo được chỉ là phần đoán sai,
      // không nuốt mất phản hồi của phím vừa bấm.
      if (!hard) advance(now, target);
      if (env !== lastEnv && (hard || now - reconAt >= reconMs || target - simT > 250)) {
        const before = hard ? null : { x: own.x + off.x, y: own.y + off.y, dead: own.dead };
        const plan = predictor.plan(env, now, sNow, rtt), t0 = clock();
        eng.replay(env.game, plan.n, plan.sched);
        const ms = clock() - t0;
        st.replayMs += (ms - st.replayMs) * .1; st.replayMax = Math.max(st.replayMax * .999, ms); st.lastN = plan.n;
        // máy chậm (replay tốn quá ngân sách): giãn nhịp reconcile (engine vẫn tự chạy tiếp giữa hai lần); máy nhanh: reconcile mỗi snapshot
        reconMs = st.replayMs > cfg.budgetMs ? Math.min(100, reconMs + 8) : Math.max(cfg.minReconMs, reconMs - 2);
        st.reconMs = reconMs;
        simT = env.st + plan.n * TICK_MS; applied = predictor.maxSeq; lastEnv = env; reconAt = now; st.recons++;
        if (hard) st.hardSnaps++;
        // đứng trên bệ đang chạy: vị trí tương đối với bệ đã đúng theo dự đoán, không cộng offset (sẽ làm người trôi khỏi bệ)
        if (before && !before.dead && !own.dead && !(own.on >= 0)) {
          const ex = before.x - own.x, ey = before.y - own.y, e = Math.hypot(ex, ey), mis = Math.hypot(ex - off.x, ey - off.y);   // mis = phần đoán sai MỚI (không tính offset cũ đang trả dần)
          st.corrLast = mis; st.corrMax = Math.max(st.corrMax * .995, mis);
          off = e < cfg.snapPx ? { x: ex, y: ey } : { x: 0, y: 0 };
          if (e >= cfg.snapPx) st.hardSnaps++;
        } else off = { x: 0, y: 0 };
      }
      const dt = lastNow === null ? 0 : Math.max(0, now - lastNow);
      lastNow = now;
      const k = Math.exp(-dt / cfg.smoothMs);
      off.x *= k; off.y *= k;
      if (Math.abs(off.x) < .05) off.x = 0; if (Math.abs(off.y) < .05) off.y = 0;
      compose(now);
      return true;
    }
    return { frame, reset, restore, stats: () => ({ ...st, off: Math.hypot(off.x, off.y) }) };
  }

  const api = { createNetView, createPredictor, createPredictView, createSnapEncoder, createSnapDecoder, createDiag, createLinkSim, lerpSnapshot, LERP, TICK_MS, PF };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TwoPawsNet = api;
})(typeof self !== 'undefined' ? self : this);
