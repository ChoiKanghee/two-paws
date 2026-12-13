'use strict';
// Two Paws — netsync: phần mạng phía client cho Online, KHÔNG chạm DOM và không biết engine (nên chạy được cả trong Node để test/benchmark).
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
      get pending() { return frames.length; },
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
    const d = { rtt: 0, rttMin: Infinity, rttMax: 0, rttJit: 0, rttN: 0, fps: 0, fpsMin: 999, snapGapMax: 0, snapRate: 0, inputAck: 0, posts: 0, postFail: 0 };
    let snaps = [], lastSnap = 0, frames = [];
    return {
      d,
      rtt(ms) { d.rttN++; d.rtt = d.rttN === 1 ? ms : d.rtt + (ms - d.rtt) * .2; d.rttJit += (Math.abs(ms - d.rtt) - d.rttJit) * .2; d.rttMin = Math.min(d.rttMin, ms); d.rttMax = Math.max(d.rttMax, ms); },
      snap(now) { snaps.push(now); while (snaps[0] < now - 2000) snaps.shift(); if (lastSnap) d.snapGapMax = Math.max(d.snapGapMax * .995, now - lastSnap); lastSnap = now; d.snapRate = snaps.length > 1 ? (snaps.length - 1) * 1000 / (now - snaps[0]) : 0; },
      frame(now) { frames.push(now); while (frames[0] < now - 1000) frames.shift(); d.fps = frames.length; d.fpsMin = Math.min(d.fpsMin, d.fps); },
      ack(ms) { d.inputAck += (ms - d.inputAck) * .2; },
      resetPeaks() { d.rttMin = Infinity; d.rttMax = 0; d.fpsMin = 999; d.snapGapMax = 0; },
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

  const api = { createNetView, createPredictor, createDiag, createLinkSim, lerpSnapshot, LERP, TICK_MS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TwoPawsNet = api;
})(typeof self !== 'undefined' ? self : this);
