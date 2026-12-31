'use strict';
// =====================================================================
// Âm thanh V2 · Cozy Edition (docs/AUDIO-SYSTEM-V2.md). MỘT AudioContext, năm nhóm âm lượng: tổng · nhạc · gameplay · môi trường · giao diện.
//   - Nhạc / jingle / âm nền: MP3 trong public/audio (nguồn gốc + SHA-256: manifest.json), tải khi cảnh cần, giải mã rồi giữ trong bộ nhớ có trần.
//     Tải hoặc giải mã lỗi: nhạc tổng hợp cũ phát thay; không có Web Audio: mọi hàm im lặng, game chạy bình thường.
//   - Hiệu ứng (SFX): tổng hợp bằng Web Audio, sinh ra từ THAY ĐỔI TRẠNG THÁI giữa hai khung hình. Chỉ đọc biến của engine, không đụng luật chơi, không gửi gì lên mạng.
//     Online: chuyện của MÀN CHƠI (cửa, câu đố, vật phẩm, chết, checkpoint, thắng) đọc từ snapshot máy chủ đã xác nhận nên dự đoán chạy lại không phát trùng;
//     chỉ động tác của nhân vật (bước, nhảy, đáp, dash) đọc từ hình đang vẽ để có tiếng ngay khi bấm.
//   - Trình duyệt chỉ cho phát âm thanh sau thao tác đầu tiên của người dùng: unlock() gọi ở pointerdown / pointerup / keydown (app.js).
// =====================================================================
const Sound = (() => {
  const KEY = 'twopaws.audio.v1';
  const DEF = { master: 100, music: 35, sfx: 65, ambience: 25, ui: 45, mute: false }, VOLS = ['master', 'music', 'sfx', 'ambience', 'ui'];
  const set = { ...DEF };
  const clamp = (v) => Math.max(0, Math.min(100, v));
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { for (const k of VOLS) if (Number.isFinite(s[k])) set[k] = clamp(s[k]); set.mute = s.mute === true; } } catch {}
  let ac = null, master, mBus, sBus, aBus, uBus, pauseG, jingG, winG, noiseBuf = null, duck = 1;
  const running = () => !!ac && ac.state === 'running';
  const heard = (k) => !set.mute && set.master > 0 && set[k] > 0;   // nhóm đang tắt thì không tải tệp của nhóm đó

  function ctx() {
    if (ac) return ac;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac = new C();
    const lim = ac.createDynamicsCompressor();   // chặn đỉnh khi nhiều tiếng dồn cùng lúc (không vỡ tiếng)
    lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2;
    const bus = (to) => { const g = ac.createGain(); g.connect(to); return g; };
    lim.connect(ac.destination); master = bus(lim); master.gain.value = 0;   // vào êm: apply() nâng dần
    pauseG = bus(master); jingG = bus(pauseG); mBus = bus(jingG); sBus = bus(master); aBus = bus(master); uBus = bus(master); winG = bus(sBus);   // winG: riêng cho jingle, để tắt êm cả bản MP3 lẫn bản tổng hợp
    for (const g of [mBus, sBus, aBus, uBus]) g.gain.value = 0;
    const n = ac.sampleRate * 3; noiseBuf = ac.createBuffer(1, n, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    apply();
    return ac;
  }
  function ramp(p, v, tau) { p.cancelScheduledValues(ac.currentTime); p.setTargetAtTime(v, ac.currentTime, tau); }
  function apply() {
    if (!ac) return;
    ramp(master.gain, set.mute ? 0 : set.master / 100, .03);
    for (const [g, k] of [[mBus, 'music'], [sBus, 'sfx'], [aBus, 'ambience'], [uBus, 'ui']]) ramp(g.gain, set[k] / 100, .04);
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch {} }
  const hiddenTab = () => typeof document !== 'undefined' && document.hidden;
  function unlock() { const a = ctx(); if (a && a.state !== 'running' && !hiddenTab()) Promise.resolve(a.resume()).catch(() => {}); }   // gồm cả 'interrupted' của iOS (cuộc gọi, Siri)
  // Tab ẩn: dừng cả đồng hồ âm thanh (nhạc giữ nguyên chỗ), hiện lại thì chạy tiếp và lấy mốc mới, không phát bù chuyện đã qua.
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => {
    if (!ac) return; P = null; if (!document.hidden) again();
    Promise.resolve(document.hidden ? ac.suspend() : ac.resume()).catch(() => {});
  });

  // ---- tệp: tải + giải mã khi cần, một yêu cầu cho mỗi tệp, bộ nhớ đệm có trần (PCM ~10–21 MB mỗi bài) ----
  const CAP = 64e6, cache = new Map(), loading = new Map(), live = new Set();   // live: nguồn MP3 chưa kết thúc (tự giữ PCM của nó, kể cả khi bộ nhớ đệm đã bỏ)
  // Tải / giải mã lỗi: ghi hạn thử lại. Không có hẹn giờ: nhạc và âm nền vốn được hỏi lại đều đặn, chỉ bài mà cảnh ĐANG cần mới hỏi due(), nên rời cảnh hay tắt tiếng là tự ngừng thử.
  const BACKOFF = [2, 5, 10, 30], TRIES = 8, failed = new Map();
  const due = (name) => { const f = failed.get(name); return !f || (f.n < TRIES && ac.currentTime >= f.next); };
  function again() { for (const f of failed.values()) { f.n = 0; f.next = Math.min(f.next, f.at + BACKOFF[0]); } }   // có mạng lại / hiện lại tab: thử sớm, nhưng vẫn cách lần lỗi trước ít nhất 2 giây
  if (window.addEventListener) window.addEventListener('online', again);
  const sizeOf = (b) => b.length * b.numberOfChannels * 4, pcm = (bs) => [...new Set(bs)].reduce((n, b) => n + sizeOf(b), 0);
  function load(name) {
    if (cache.has(name)) { const b = cache.get(name); cache.delete(name); cache.set(name, b); return Promise.resolve(b); }   // dùng gần nhất nằm cuối
    if (loading.has(name)) return loading.get(name);
    const p = fetch('/audio/' + name + '.mp3', failed.has(name) ? { cache: 'reload' } : {}).then((r) => { if (!r.ok) throw Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then((a) => new Promise((ok, no) => { ac.decodeAudioData(a, ok, no); }))
      .then((b) => {
        cache.set(name, b); failed.delete(name);
        let sum = 0; for (const x of cache.values()) sum += sizeOf(x);
        for (const [k, x] of cache) { if (sum <= CAP || k === name) break; cache.delete(k); sum -= sizeOf(x); }   // nguồn đang phát tự giữ bản của nó
        return b;
      }).catch((e) => { const n = failed.has(name) ? failed.get(name).n : 0, at = ac.currentTime; failed.set(name, { n: n + 1, at, next: at + BACKOFF[Math.min(n, BACKOFF.length - 1)] }); throw e; })
      .finally(() => loading.delete(name));
    loading.set(name, p);
    return p;
  }
  function player(buf, loop, to, vol = 0, when = 0) {
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = buf; g.gain.value = vol; src.connect(g); g.connect(to);
    let at = 0;
    if (loop) {   // tệp đã hòa đuôi vào đầu. Trình duyệt không tự cắt phần đệm MP3 (Safari cũ) thì bỏ khoảng lặng hai đầu để vòng lặp vẫn liền
      const d = buf.getChannelData(0), max = Math.min(d.length >> 2, buf.sampleRate * .1); let a = 0, z = 0;
      while (a < max && Math.abs(d[a]) < 1e-4) a++;
      while (z < max && Math.abs(d[d.length - 1 - z]) < 1e-4) z++;
      src.loop = true; src.loopStart = at = a / buf.sampleRate; src.loopEnd = (d.length - z) / buf.sampleRate;
    }
    live.add(src); src.onended = () => { live.delete(src); src.disconnect(); g.disconnect(); };
    src.start(when, at);
    return { src, g };
  }
  function toZero(p, sec, t = ac.currentTime) { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); p.linearRampToValueAtTime(0, t + sec); }
  function fadeOut(q, sec, t) {
    toZero(q.g.gain, sec, t);
    if (q.src) q.src.stop(t + sec + .05); else setTimeout(() => q.g.disconnect(), sec * 1000 + 50);   // nhạc tổng hợp: nút của nó gom mọi nốt đã xếp lịch
  }

  // ---- nhạc nền theo cảnh ----
  const FILES = { menu: 'Little-Morning', tutorial: 'Little-Morning', lobby: 'Lazy-Afternoon', 1: 'A-Sunny-Beginning', 2: 'Somewhere-Together', 3: 'Floating-Clouds', 4: 'Almost-Home', ending: 'Home-Sweet-Home' };
  const FADE = 1.1, CUT = .03, LATE = 1500;
  let want = null, scene = null, deck = null, out = null, pending = null;   // deck: bài của cảnh; out: bài đang mờ đi. Không bao giờ có bài thứ ba
  function music(s) { if (s !== scene) for (const f of failed.values()) f.n = 0; scene = s; want = FILES[s] || null; pump(); }   // gọi mỗi khung hình: cùng bài thì không làm gì (chết, chơi lại, tạm dừng, đổi màn cùng World)
  function leave(t = ac.currentTime) {   // bài hiện tại mờ đi; bài đang mờ dở từ lần chuyển trước thì tắt nhanh. Trả về lúc bài mới được vào: đúng lúc bài đó dừng (một mốc t cho mọi lệnh, vì đồng hồ có thể nhích giữa hai lệnh)
    if (!deck) return t;
    const old = out && t < out.end;
    if (old) fadeOut(out, CUT, t);
    fadeOut(deck, FADE, t); out = deck; out.end = t + FADE + .05; deck = null;
    return old ? t + CUT + .05 : t;
  }
  function begin(name, b) {   // b: PCM của bài; null = nhạc tổng hợp chơi thay
    const t = leave();
    if (b) deck = { name, ...player(b, name !== 'Home-Sweet-Home', mBus, 0, t) };
    else { const g = ac.createGain(); g.gain.value = 0; g.connect(mBus); deck = { name, g, synth: THEMES[scene] ? +scene : 1 }; step = 0; loopN = 0; nextT = t; if (!timer) timer = setInterval(schedule, 90); }
    deck.g.gain.setValueAtTime(0, t); deck.g.gain.linearRampToValueAtTime(1, t + FADE);
  }
  function pump() {
    if (!running()) return;
    const right = (deck ? deck.name : null) === want;
    if (right && !(deck && deck.synth && heard('music') && due(want))) return;   // đúng bài rồi; riêng nhạc tổng hợp: tới hạn thì thử lấy lại MP3
    if (!want || !heard('music')) { leave(); return; }
    if (pending === want) return;
    if (!due(want)) { begin(want, null); return; }   // vừa tải lỗi, chưa tới hạn thử lại
    const name = pending = want;
    const late = setTimeout(() => { if (want === name && pending === name && deck && deck.name !== name) leave(); }, LATE);   // mạng chậm: bài cũ không kéo dài sang cảnh mới
    const done = (b) => { clearTimeout(late); if (pending === name) pending = null; if (want === name && !(deck && deck.name === name && (deck.src || !b))) begin(name, b); };
    load(name).then(done, () => done(null));
  }

  // ---- nhạc dự phòng (tổng hợp, chỉ khi không tải được MP3). Giai điệu: chữ số = bậc trong thang 5 bậc, '.' = nghỉ; mỗi ký tự = nốt móc đơn ----
  const THEMES = {
    1: { bpm: 100, root: 60, scale: [0, 2, 4, 7, 9], wave: 'triangle', lead: .1, bass: [0, 3, 4, 0], pad: false,   // Rừng: sáng, nảy
      mel: ['0.2.4.5.', '4.2.0...', '3.4.5.7.', '5...4...', '0.2.4.5.', '7.5.4.2.', '3.2.0.2.', '0.......'] },
    2: { bpm: 76, root: 57, scale: [0, 3, 5, 7, 10], wave: 'sine', lead: .12, bass: [0, 0, 3, 4], pad: true,        // Hang đá: trầm
      mel: ['5...4.2.', '3.......', '2.3.4...', '2.......', '5...7.5.', '4.......', '3.2.0.2.', '0.......'] },
    3: { bpm: 88, root: 64, scale: [0, 2, 4, 6, 9], wave: 'sine', lead: .1, bass: [0, 2, 3, 1], pad: true,         // Thung lũng băng: chuông trong
      mel: ['7.5.9.7.', '5...4...', '2.4.5.7.', '9.......', '7.9.7.5.', '4.5.4.2.', '0.2.4.5.', '4.......'] },
    4: { bpm: 82, root: 62, scale: [0, 2, 5, 7, 9], wave: 'triangle', lead: .09, bass: [0, 4, 3, 0], pad: true,     // Đầm lầy: chậm, ẩm
      mel: ['0...2.4.', '5...4.2.', '4.5.7...', '5.......', '7.5.4.2.', '4...2...', '2.0.2.4.', '0.......'] },
  };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const deg = (T, d) => T.root + T.scale[d % 5] + 12 * Math.floor(d / 5);
  let nextT = 0, step = 0, loopN = 0, tempoK = 1, timer = null;
  function schedule() {
    if (!deck || !deck.synth) { clearInterval(timer); timer = null; return; }
    if (!running() || !heard('music')) return;
    const T = THEMES[deck.synth], spb = 60 / T.bpm / 2 / tempoK;   // một móc đơn
    if (nextT < ac.currentTime - .2) nextT = ac.currentTime + .05;   // lỡ nhịp lâu: bỏ phần lỡ, không phát dồn
    to = deck.g; gain = pitch = 1;
    while (nextT < ac.currentTime + .35) {
      const bar = Math.floor(step / 8) % T.mel.length, s = step % 8, ch = T.mel[bar][s];
      if (ch !== '.') tone(hz(deg(T, +ch) + (deck.synth === 3 && loopN % 2 ? 12 : 0)), nextT, spb * 1.8, { type: T.wave, vol: T.lead, a: .01 });
      if (s === 0) {   // đầu ô nhịp: bè trầm (+ nền kéo dài)
        const b = T.root - 24 + T.scale[T.bass[bar % T.bass.length] % 5];
        tone(hz(b), nextT, spb * 7, { vol: .14, a: .02 });
        if (T.pad) { tone(hz(b + 12), nextT, spb * 8, { vol: .05, a: .4 }); tone(hz(b + 19), nextT, spb * 8, { vol: .035, a: .5 }); }
      }
      nextT += spb; step++;
      if (step % (8 * T.mel.length) === 0) loopN++;
    }
  }

  // ---- nguyên liệu SFX: một nốt và một tiếng ồn có lọc; nhân theo `gain` (khoảng cách) và `pitch` (biến thể) của lần phát hiện tại ----
  const MAX_VOICES = 28;
  let voices = 0, to = null, gain = 1, pitch = 1;
  function voice(src, chain, t, dur, o) {
    const g = ac.createGain(), v = Math.max(.0002, (o.vol ?? .14) * gain), a = Math.min(o.a ?? .012, dur * .5);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let n = src; for (const x of chain) { n.connect(x); n = x; }
    n.connect(g); g.connect(to); voices++;
    src.onended = () => { voices--; src.disconnect(); for (const x of chain) x.disconnect(); g.disconnect(); };
    src.start(t, ...(src.loop ? [Math.random() * 2.5] : [])); src.stop(t + dur + .02);
  }
  function tone(f, t, dur, o = {}) {
    if (voices >= MAX_VOICES) return;
    const s = ac.createOscillator(); s.type = o.type || 'sine'; f *= pitch;
    s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to * pitch, t + dur);
    voice(s, [], t, dur, o);
  }
  function noise(f, t, dur, o = {}) {
    if (voices >= MAX_VOICES) return;
    const s = ac.createBufferSource(), q = ac.createBiquadFilter(); s.buffer = noiseBuf; s.loop = true;
    q.type = o.type || 'bandpass'; q.Q.value = o.q ?? 1; q.frequency.setValueAtTime(f * pitch, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to * pitch, t + dur);
    voice(s, [q], t, dur, { vol: .25, ...o });
  }
  const ping = (f, t, d = .6, v = .105) => { tone(f, t, d, { vol: v }); tone(f * 2, t, d * .54, { vol: v * .26 }); };   // chuông nhỏ có bội âm
  const pings = (fs, t, gap, d, v) => fs.forEach((f, i) => ping(f, t + i * gap, d, v));

  // ---- bảng hiệu ứng (công thức theo Audio Playground V2). Kuma trầm, có trọng lượng; Tora cao, gọn. x: tham số phụ của từng tiếng ----
  const STEP = { grass: [1280, 540, .2], wood: [530, 230, .24], stone: [2200, 920, .13], snow: [3600, 1500, .15], mud: [340, 140, .32] };
  const footstep = (t, k, big) => {
    const [f, e, v] = STEP[k] || STEP.grass;
    noise(f * (big ? .82 : 1.15), t, big ? .14 : .1, { to: e, vol: v * (big ? 1 : .7) });
    tone((k === 'wood' ? 280 : 155) * (big ? 1 : 1.4), t, big ? .12 : .08, { to: 72, vol: big ? .085 : .045 });
    if (k === 'mud') tone(165, t + .05, .14, { to: 380, vol: .05 });
  };
  const FX = {
    // nhân vật
    stepB: (t, k) => footstep(t, k, true), stepT: (t, k) => footstep(t, k, false),
    jumpB: (t) => tone(205, t, .27, { to: 560, vol: .16 }), jumpT: (t) => tone(300, t, .22, { to: 860, vol: .13 }),
    dj: (t) => tone(560, t, .28, { to: 1380, vol: .12 }),
    dash: (t) => { tone(680, t, .24, { to: 2600, vol: .06 }); noise(1700, t, .28, { to: 3400, vol: .2 }); },
    landB: (t) => { tone(176, t, .22, { to: 64, vol: .16 }); noise(540, t, .16, { to: 240, vol: .22 }); },
    landT: (t) => { tone(250, t, .15, { to: 110, vol: .09 }); noise(760, t, .1, { to: 340, vol: .14 }); },
    heavy: (t) => { tone(130, t, .45, { to: 46, vol: .22 }); noise(390, t, .4, { to: 90, vol: .28 }); },
    slam: (t) => { tone(132, t, .6, { to: 44, vol: .3 }); noise(820, t, .42, { to: 120, vol: .32 }); },
    bump: (t) => tone(320, t, .12, { to: 125, vol: .12 }),
    ride: (t) => { tone(354, t, .17, { to: 800, vol: .13 }); tone(530, t + .09, .16, { to: 640, vol: .07 }); },   // Tora đáp lên đầu Kuma
    unride: (t) => tone(400, t, .22, { to: 1010, vol: .13 }),
    fall: (t) => noise(1700, t, .9, { to: 320, vol: .13, a: .2 }),
    die: (t) => { tone(500, t, .6, { to: 150, vol: .11, a: .03 }); tone(330, t + .16, .5, { to: 130, vol: .07 }); },   // hụt chân: êm, không chói
    splash: (t) => { noise(420, t, .55, { to: 2600, vol: .24 }); for (let k = 0; k < 4; k++) tone(330 + k * 80, t + .05 + k * .06, .12, { to: 820 + k * 90, vol: .045 }); },
    spawn: (t) => { ping(660, t, .5, .08); ping(990, t + .13, .5, .07); },
    mud: (t) => { noise(340, t, .2, { to: 140, vol: .3 }); tone(165, t + .05, .17, { to: 400, vol: .07 }); },
    cheer: (t) => { tone(344, t, .24, { to: 688, vol: .11 }); tone(520, t + .16, .28, { to: 1040, vol: .09 }); },
    // cơ cấu
    click: (t) => { tone(300, t, .1, { to: 165, vol: .13 }); tone(900, t + .02, .05, { to: 700, vol: .05 }); },
    press: (t) => tone(300, t, .11, { to: 180, vol: .13 }), release: (t) => tone(184, t, .1, { to: 340, vol: .08 }),
    both: (t) => { ping(440, t, .55, .07); ping(554, t + .05, .55, .07); }, unboth: (t) => tone(415, t, .27, { to: 200, vol: .08 }),
    open: (t) => { noise(320, t, .5, { to: 900, vol: .17, a: .06 }); tone(260, t, .4, { to: 420, vol: .06 }); },
    close: (t) => { noise(560, t, .28, { to: 140, vol: .2 }); tone(150, t + .12, .2, { to: 74, vol: .12 }); },
    trapUp: (t) => { noise(440, t, .45, { to: 1500, vol: .16 }); for (let k = 0; k < 4; k++) tone(240, t + k * .1, .06, { to: 170, vol: .06 }); },
    trapDown: (t) => { noise(790, t, .35, { to: 198, vol: .2 }); tone(140, t + .22, .2, { to: 62, vol: .14 }); },
    lift: (t) => { noise(480, t, .7, { to: 760, vol: .08, a: .15 }); for (let k = 0; k < 4; k++) tone(240, t + k * .15, .07, { to: 168, vol: .045 }); },
    stop: (t) => tone(240, t, .18, { to: 98, vol: .09 }),
    seesaw: (t) => { tone(256, t, .4, { to: 400, vol: .07 }); tone(120, t + .18, .16, { to: 70, vol: .1 }); },
    launch: (t) => { tone(250, t, .4, { to: 1600, vol: .12 }); noise(400, t, .35, { to: 1900, vol: .14 }); },
    fan: (t) => noise(490, t, 1.1, { to: 620, vol: .16, a: .35 }),
    creak: (t) => { tone(230, t, .2, { to: 300, vol: .05, type: 'triangle' }); noise(700, t, .16, { to: 420, vol: .1 }); },
    collapse: (t) => { for (let k = 0; k < 4; k++) { noise(420 * (1 - k * .12), t + k * .09, .3, { to: 100, vol: .16 }); tone(190 - k * 20, t + k * .09, .2, { to: 80, vol: .06 }); } },
    push: (t) => { noise(300, t, .3, { to: 180, vol: .15, a: .05 }); tone(120, t, .24, { to: 95, vol: .05 }); },
    roll: (t) => { for (let k = 0; k < 4; k++) noise(190 - k * 14, t + k * .13, .24, { to: 80, vol: .24, a: .04 }); },
    thud: (t) => { tone(118, t, .28, { to: 56, vol: .14 }); noise(420, t, .22, { to: 110, vol: .18 }); },
    scale: (t) => { tone(118, t, .25, { to: 82, vol: .11 }); noise(1100, t, .1, { to: 640, vol: .08 }); },
    memo: (t) => pings([440, 554, 659], t, .12, .4, .05),   // đá ghi nhớ sáng lên: luôn cùng một câu, không theo đáp án
    key: (t, n = 0) => ping([523, 587, 659, 698, 784, 880][Math.min(5, n)], t, .3, .075),   // cao dần theo SỐ LẦN nhập, không theo ký hiệu
    wrong: (t) => { tone(255, t, .26, { to: 165, vol: .1 }); tone(214, t + .15, .3, { to: 144, vol: .08 }); },
    solve: (t) => pings([880, 1109, 1320], t, .1, .55, .075),
    // băng tuyết
    dial: (t) => { tone(420, t, .16, { to: 560, vol: .08 }); noise(1500, t + .05, .12, { to: 900, q: 3, vol: .1 }); },
    mirror: (t) => { tone(830, t, .21, { to: 1530, vol: .06 }); ping(1660, t + .12, .3, .03); },
    beam: (t) => { tone(1720, t, .5, { to: 1910, vol: .035, a: .1 }); ping(1318, t + .1, .5, .04); },
    crystal: (t) => { ping(1250, t, .5, .055); ping(1880, t + .08, .5, .04); },
    iceCrack: (t) => { for (let k = 0; k < 3; k++) noise(3100 * (1 + k * .1), t + k * .08, .14, { to: 1500, vol: .13 }); },
    iceBreak: (t) => { for (let k = 0; k < 4; k++) noise(3300 * (1 + k * .12), t + k * .06, .34, { to: 420, vol: .13 }); tone(210, t, .3, { to: 92, vol: .07 }); },
    rumble: (t) => noise(170, t, 1.2, { to: 240, vol: .28, a: .5 }),
    avalanche: (t) => { noise(820, t, 1.7, { to: 190, vol: .26, a: .2 }); tone(120, t, 1.4, { to: 62, vol: .1, a: .2 }); },
    // nước
    valve: (t) => { for (let k = 0; k < 3; k++) tone(195 * (1 + k * .1), t + k * .1, .18, { to: 150, vol: .07 }); noise(1400, t + .05, .3, { to: 900, q: 4, vol: .1 }); },
    raft: (t) => { noise(410, t, .85, { to: 870, vol: .13, a: .15 }); tone(150, t, .3, { to: 95, vol: .08 }); },
    sluice: (t) => { noise(240, t, 1, { to: 920, vol: .2, a: .15 }); tone(165, t, .5, { to: 110, vol: .08 }); },
    flow: (t) => noise(710, t, 1.3, { to: 1900, vol: .12, a: .3 }),
    waterUp: (t) => noise(350, t, 1.5, { to: 2000, vol: .14, a: .4 }), waterDown: (t) => noise(1800, t, 1.4, { to: 320, vol: .13, a: .2 }),
    // tiến trình
    cp: (t) => { ping(784, t, .7, .1); ping(1176, t + .17, .8, .08); },
    pass: (t) => { ping(650, t, .39, .06); noise(320, t, .48, { to: 1300, vol: .1, a: .15 }); },
    item: (t) => { ping(1150, t, .35, .07); ping(1736, t + .07, .4, .035); }, big: (t) => pings([710, 895, 1127, 1420], t, .1, .5, .07),
    berry: (t) => { ping(580, t, .35, .08); ping(876, t + .07, .4, .045); }, flake: (t) => { ping(1550, t, .45, .05); ping(2340, t + .08, .5, .025); }, lotus: (t) => { ping(760, t, .5, .07); ping(1148, t + .1, .5, .04); },
    count: (t) => tone(430, t, .24, { to: 460, vol: .1 }), go: (t) => { ping(860, t, .6, .09); ping(1300, t + .05, .5, .04); }, hurry: (t) => tone(1240, t, .07, { to: 1180, vol: .05 }),
    end: (t) => pings([784, 659, 523], t, .13, .5, .07), out: (t) => tone(420, t, .4, { to: 190, vol: .09 }),
    goalB: (t) => ping(440, t, 1.3, .1), goalT: (t) => ping(554, t, 1.3, .1), chord: (t) => { ping(440, t, 1, .07); ping(554, t, 1, .07); ping(659, t + .04, .9, .04); },
    win: (t) => pings([523, 659, 784, 1047], t, .14, .7, .08),   // dự phòng khi không tải được jingle
    // giao diện
    uiHover: (t) => tone(850, t, .06, { to: 960, vol: .045 }), uiClick: (t) => tone(430, t, .12, { to: 670, vol: .13 }), uiBack: (t) => tone(510, t, .15, { to: 291, vol: .13 }),
    uiOpen: (t) => tone(280, t, .27, { to: 740, vol: .12 }), uiClose: (t) => tone(650, t, .24, { to: 230, vol: .11 }), uiToggle: (t) => tone(500, t, .08, { to: 380, vol: .13 }),
    uiPickB: (t) => { tone(300, t, .2, { to: 520, vol: .14 }); ping(440, t + .1, .4, .07); }, uiPickT: (t) => { tone(430, t, .18, { to: 850, vol: .12 }); ping(554, t + .1, .4, .07); },
    uiRoom: (t) => tone(734, t, .48, { vol: .11 }), uiJoin: (t) => { ping(880, t, .5, .09); ping(660, t + .21, .5, .08); }, uiLeave: (t) => tone(620, t, .42, { to: 310, vol: .11 }),
    uiRetry: (t) => noise(1460, t, .4, { to: 230, vol: .16 }), uiReady: (t) => ping(990, t, .4, .09), uiError: (t) => tone(266, t, .24, { to: 177, vol: .14 }), uiLost: (t) => { ping(440, t, .5, .08); ping(220, t + .21, .5, .1); }, uiFound: (t) => { ping(440, t, .5, .08); ping(880, t + .21, .5, .08); },
    uiMap: (t) => tone(514, t, .13, { to: 759, vol: .13 }), uiLocked: (t) => { tone(188, t, .1, { to: 120, vol: .15 }); tone(188, t + .12, .1, { to: 120, vol: .1 }); },
  };
  // Khoảng nghỉ tối thiểu (giây) giữa hai lần cùng một tiếng; không ghi = 0,05. Dự đoán bị máy chủ sửa lại cũng không làm tiếng lặp.
  const REST = { jumpB: .18, jumpT: .18, dj: .25, dash: .4, landB: .15, landT: .15, slam: .3, heavy: .4, ride: .5, unride: .3, bump: .3, fall: 1.2, mud: .35, both: .8, unboth: .8, goalB: 2.5, goalT: 2.5, solve: .3, wrong: .3, cp: .5, lift: .4, raft: .6, creak: .5, waterUp: 1.2, waterDown: 1.2, flow: 1, push: .22, scale: .2, uiHover: .07, fan: 1 };
  const last = {};
  function sfx(name, vol = 1, x) {
    const ui = name.startsWith('ui');
    if (!running() || !FX[name] || vol < .03 || !heard(ui ? 'ui' : 'sfx')) return;
    const now = ac.currentTime;
    if (last[name] !== undefined && now - last[name] < (REST[name] || .05)) return;
    last[name] = now;
    to = ui ? uBus : name === 'win' ? winG : sBus; gain = Math.min(1, vol); pitch = ui ? 1 : .96 + Math.random() * .08;
    if (name === 'splash' && cache.has('Splash')) { const q = player(cache.get('Splash'), false, sBus, .8 * gain); q.src.playbackRate.value = pitch; return; }
    if (/^(goal|chord|both|key|solve|cp|win)/.test(name)) pitch = 1;   // nốt nhạc: giữ đúng cao độ để hợp âm không lệch
    FX[name](now + .005, x);
  }
  // Giao diện: một thao tác chỉ một tiếng. Bấm nút rồi hộp thoại mở / phòng lỗi trong cùng thao tác thì tiếng cụ thể hơn thay tiếng "nhấn".
  let uiNext = null;
  const uiRank = (n) => (n === 'Hover' ? 0 : n === 'Click' ? 1 : n === 'Close' ? 2 : n === 'Back' || n === 'Open' ? 3 : 4);
  function ui(name) {
    if (!running()) return;
    if (uiNext !== null) { if (uiRank(name) > uiRank(uiNext)) uiNext = name; return; }
    uiNext = name; setTimeout(() => { const n = uiNext; uiNext = null; sfx('ui' + n); }, 0);
  }

  // ---- jingle thắng: Final > World > Map, mỗi lần thắng đúng một. Hợp âm "cả hai về đích" ngân trước, jingle vào khi nó đã lắng; nhạc nền lùi lại rồi trở về ----
  // jing: lần thắng đang có jingle (chờ tải hoặc đang phát). Rời lần thắng đó (Menu, màn khác, chơi lại, rời phòng, mất kết nối) → endJingle(): bản đang chờ mất hiệu lực, bản đang phát tắt trong 0,2 giây.
  let jing = null;
  function jingle(name) {
    if (!heard('sfx')) return;
    sfx('chord');
    const t0 = ac.currentTime, me = jing = { at: index, src: null };
    const play = (b) => {
      if (jing !== me) return;
      if (!running() || ac.currentTime - t0 > 3) { jing = null; return; }   // tải quá chậm: bỏ
      const t = ac.currentTime, w = winG.gain;
      w.cancelScheduledValues(t); w.setValueAtTime(1, t);
      let dur = 1.4;
      if (b) { me.src = player(b, false, winG, .9).src; dur = b.duration; } else sfx('win');
      const g = jingG.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.3, t, .12); g.setTargetAtTime(1, t + Math.max(.6, dur - .8), .5);
    };
    const wait = new Promise((ok) => setTimeout(ok, 850));
    Promise.all([load(name).catch(() => null), wait]).then(([b]) => play(b));
  }
  function endJingle() {
    if (!jing) return;
    toZero(winG.gain, .2); if (jing.src) jing.src.stop(ac.currentTime + .25);
    ramp(jingG.gain, 1, .1); jing = null;
  }

  // ---- âm môi trường: tối đa HAI lớp cùng lúc, âm lượng theo cảnh và khoảng cách tới nguồn; luôn nhỏ hơn nhạc (hệ số bù theo độ to đo được của từng tệp) ----
  const TRIM = { Forest: .6, Water: .55, Fire: 1.3, Night: .8, Wind: 1 };
  const HUM = { rain: ['highpass', 2600, .05], cave: ['lowpass', 260, .16] };   // hai lớp tổng hợp: mưa đầm lầy, gió trong hang
  const layers = new Map();
  function ambient(spec) {
    const now = ac.currentTime, on = heard('ambience');
    const keep = on ? Object.keys(spec).filter((k) => spec[k] > .04).sort((a, b) => spec[b] - spec[a]).slice(0, 2) : [];
    for (const [k, y] of layers) if (!keep.includes(k)) {
      if (y.v) { y.v = 0; y.off = now; if (y.g) ramp(y.g.gain, 0, .5); }
      else if (now - y.off > 3) { y.st = 'stopped'; if (y.src) y.src.stop(); layers.delete(k); }
    }
    for (const k of keep) {
      let y = layers.get(k);
      const v = Math.min(1, spec[k]) * (TRIM[k] || HUM[k][2]);
      if (!y) layers.set(k, y = { v: 0, off: now, st: 'stopped' });
      if ((y.st === 'stopped' || y.st === 'failed') && due(k)) {
        const start = (q) => { Object.assign(y, q, { st: 'playing' }); ramp(y.g.gain, y.v, .7); };
        if (HUM[k]) {
          const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
          s.buffer = noiseBuf; s.loop = true; f.type = HUM[k][0]; f.frequency.value = HUM[k][1]; g.gain.value = 0;
          s.connect(f); f.connect(g); g.connect(aBus); s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); }; s.start();
          start({ src: s, g });
        } else {   // không tải được: cảnh tạm thiếu tiếng nền, tới hạn thì vòng sau thử lại
          y.st = 'loading';
          load(k).then((b) => { if (layers.get(k) === y) start(player(b, true, aBus)); }, () => { y.st = 'failed'; });
        }
      }
      if (Math.abs(y.v - v) > .01) { y.v = v; if (y.g) ramp(y.g.gain, v, .6); }
    }
  }
  const mid = (p) => p.x + p.w / 2;
  const gapTo = (x, w = 0) => Math.min(...[bear, tiger].map((p) => Math.max(0, x - mid(p), mid(p) - x - w)));   // khoảng cách ngang tới người gần nhất
  const near = (x, w = 0, r = 750) => { const d = gapTo(x, w); return d < 300 ? 1 : Math.max(0, 1 - (d - 300) / (r - 300)); };   // gần: đủ tiếng; ra ngoài tầm nhìn: tắt hẳn
  const CAMP = { forest: { Forest: .6 }, cave: { cave: .8 }, snow: { Wind: .5 }, swamp: { Night: .7 }, moon: { Night: .8 }, sky: { Wind: .6 }, desert: { Wind: .4 }, volcano: { cave: .8 } };
  let camp = null, ambT = 0;
  function water() {   // mức nghe nước theo mép nước gần nhất (hồ World 3 đã đóng băng: không tính)
    let v = 0; const add = (x, w) => { v = Math.max(v, 1 - gapTo(x, w) / 520); };
    for (const q of [].concat(L.water || [], L.world === 4 ? L.lakes || [] : [])) add(q.x, q.w);
    obCfg().forEach((c, i) => {
      const s = obs[i]; if (!s) return;
      if (c.type === 'flood' ? s.lv < (c.low ?? 400) - 4 : c.type === 'tank' ? s.lv < 455 : c.skin === 'current' && s.on) add(c.x, c.w);
    });
    return v;
  }
  function world() {   // cảnh → lớp nền
    if (camp) return { Fire: 1, ...CAMP[camp] };
    if (won) return { Fire: 1, Forest: .5 };   // Tutorial / Lab: thẻ nghỉ bên lửa trại ở đích
    const a = {}, w = L.world || 1;
    if (w === 1) a.Forest = 1;
    else if (w === 2) a.cave = 1;
    else if (w === 3) { a.Wind = L.bg === 'storm' ? 1 : .6; if (L.cave) { a.Wind = .3; a.cave = .8; } }
    else if (L.bg === 'rain') a.rain = 1;
    else a[L.bg === 'dam' ? 'Night' : 'Forest'] = .7;
    a.Water = water();
    a.Fire = 1 - gapTo(goalX(), 120) / 380;   // lửa trại ở đích: chỉ nghe khi đã tới gần
    obCfg().forEach((c, i) => { if (c.type === 'wind' && c.skin !== 'current' && obs[i] && obs[i].on) a.Wind = Math.max(a.Wind || 0, 1.1 * (1 - gapTo(c.x, c.w) / 420)); });
    return a;
  }
  function drip() {   // giọt nước trong hang / tiếng ếch: thưa, ngẫu nhiên, đi qua nhóm Môi trường
    if (!heard('ambience') || Math.random() > .16) return;
    to = aBus; gain = 1; pitch = .85 + Math.random() * .4;
    if (layers.has('cave') && layers.get('cave').v) { const t = ac.currentTime; tone(940, t, .16, { to: 1780, vol: .1 }); tone(940, t + .24, .14, { to: 1700, vol: .03 }); }
    else if (camp === 'swamp') { const t = ac.currentTime; tone(330, t, .09, { to: 290, vol: .07, type: 'triangle' }); tone(300, t + .12, .09, { to: 260, vol: .06, type: 'triangle' }); }
  }

  // ---- theo dõi trạng thái → hiệu ứng ----
  let P = null;
  const stepD = { b: 0, t: 0 }, boxD = [];
  const cnt = (a) => (a ? a.reduce((n, v) => n + (v ? 1 : 0), 0) : 0);
  const boxesOf = (S) => (S.boxObj ? [S.boxObj, ...(S.xb || [])] : S.xb || []);
  const local = () => ({ index, won, deathCount, notice, bear, tiger, cpHit, ps: psHit, lv: lvOn, sw: swOn, pad: padOn, crk: crkOn, br, pz, ob: obs, mn, ledger, leverOn, plateOn, boxObj, xb });   // Chơi một mình / cùng thiết bị: cùng hình dạng với snapshot máy chủ
  function doors() { return [L.gate || L.tunnel ? !unlocked() : null, ...(L.walls || []).map((q) => (q.on ? cond(q.on) : null))]; }
  function surface(p) {   // mặt đất dưới chân, chỉ tính khi sắp phát tiếng bước
    const w = L.world || 1, base = w === 2 ? 'stone' : w === 3 ? 'snow' : L.bg === 'dam' ? 'stone' : 'grass';
    if (L.mud && mudAt(p)) return 'mud';
    if (p.on >= 0) { const c = obCfg()[p.on >> 3]; return !c ? base : c.skin === 'ice' || c.kind === 'floe' ? 'snow' : c.type === 'fragile' && w === 2 ? 'stone' : c.skin === 'lily' ? 'grass' : 'wood'; }
    const under = (a) => (a || []).find((q) => Math.abs(p.y + p.h - q.y) < 2 && mid(p) >= q.x && mid(p) <= q.x + q.w);
    const q = under(L.plat) || under(L.bridges);
    if (q) return { log: 'wood', stump: 'wood', plank: 'wood', roof: 'wood', step: 'wood', rock: 'stone', stone: 'stone', snow: 'snow', ice: 'snow', bank: 'grass' }[q.kind] || (w === 2 ? 'stone' : w === 3 ? 'snow' : 'wood');
    return base;
  }
  function moves(O, N, dt) {   // động tác nhân vật: đọc hình đang vẽ (Online: nhân vật của mình là bản dự đoán, bạn kia là bản nội suy)
    for (const [k, big] of [['b', true], ['t', false]]) {
      const a = O[k], b = N[k], p = big ? bear : tiger, dx = Math.abs(b.x - a.x - (a.on >= 0 && a.on === b.on ? b.ox - a.ox : 0));   // đứng trên bệ chạy: trừ độ dời của bệ (không phải tự bước)
      if (a.dead || b.dead || won) { stepD[k] = 0; continue; }
      if (a.g && b.g) { if (dx < 40) stepD[k] += dx; if (stepD[k] > (big ? 74 : 56)) { stepD[k] = 0; sfx(big ? 'stepB' : 'stepT', 1, surface(p)); } }   // mỗi sải chân một tiếng (bỏ qua dịch chuyển tức thời)
      else if (!b.g) stepD[k] = 0;
      if (!big && !a.ride && b.ride) { sfx('ride'); continue; }
      if (!big && a.ride && !b.ride && b.vy < -150) { sfx('unride'); continue; }
      if (b.vy < -150 && a.g && !b.g) sfx(big ? 'jumpB' : 'jumpT');
      else if (!a.aj && b.aj && !b.g) sfx('dj');
      else if (a.vy < -120 && !a.dash && !b.dash && !b.g && b.vy > a.vy + 1050 * dt + 110) sfx('bump');   // đang bay lên mà mất đà ngay: cụng trần
      if (!a.g && b.g && !b.ride) {
        if (a.slam) sfx('slam'); else if (a.vy > 760) sfx('heavy', big ? 1 : .6); else if (a.vy > 330) sfx(big ? 'landB' : 'landT');
        if (b.mud) sfx('mud');
      } else if (!a.mud && b.mud) sfx('mud');
      if (!b.g && !b.slam && a.vy <= 700 && b.vy > 700) sfx('fall');
      if (!a.dash && b.dash) sfx('dash');
    }
  }
  const moving = (c, s) => !s.gone && s.t !== s.goal && !(s.wait > 0) && !s.blk;
  // Mỗi loại cơ cấu: so trạng thái cũ (o) và mới (n) của chính nó. Cơ cấu tự chạy theo chu kỳ kêu nhỏ hơn và chỉ khi có người ở gần.
  const OBS = {
    mover(c, o, n) {
      const v = near(n.x, c.w) * (c.mode === 'auto' ? .4 : 1), m0 = moving(c, o), m1 = moving(c, n), raft = c.kind === 'raft' || c.kind === 'floe';
      if (!m0 && m1) sfx(raft ? 'raft' : 'lift', v); else if (m0 && !m1 && !n.gone) sfx('stop', v);
      if (!o.sk && n.sk) sfx('creak', v); if (!o.gone && n.gone) sfx('splash', v);
    },
    counter(c, o, n) { const v = near(c.a.x, c.b.x + c.b.w - c.a.x), m0 = o.ya !== o.pya, m1 = n.ya !== n.pya; if (!m0 && m1) sfx('lift', v); else if (m0 && !m1) sfx('stop', v); },
    seesaw(c, o, n) { const v = near(c.x), e = (s) => (Math.abs(s.tilt) > .98 ? Math.sign(s.tilt) : 0); if (!o.fx && n.fx) sfx('launch', v); else if (e(n) && e(n) !== e(o)) sfx('seesaw', v); },
    fragile(c, o, n) { const v = near(c.x, c.w), ice = L.world === 3; if (!o.k && n.k && !n.ph) sfx(ice ? 'iceCrack' : 'creak', v); if (!o.ph && n.ph === 1) sfx(ice ? 'iceBreak' : 'collapse', v); },
    spikes(c, o, n) { if (c.down && !!o.ph !== !!n.ph) sfx(n.ph ? 'open' : 'close', near(c.x, c.w) * .7); },
    rocks(c, o, n) { if (o.ph === n.ph) return; const x = Math.min(...c.lanes), v = near(x, Math.max(...c.lanes) - x, 550) * .6; if (n.ph === 2) sfx('roll', v); else if (n.ph === 3) sfx('thud', v); },
    tgate(c, o, n) { if (o.open !== n.open) sfx(n.open ? 'trapUp' : 'trapDown', near(c.x)); },
    wind(c, o, n) { if (!o.on && n.on) sfx(c.skin === 'current' ? 'flow' : 'fan', near(c.x, c.w) * (c.cycle ? .5 : 1)); },
    flood(c, o, n) { if (o.ph !== n.ph && (n.ph === 2 || n.ph === 4)) sfx(n.ph === 2 ? 'waterUp' : 'waterDown', near(c.x, c.w)); },
    tank(c, o, n) { const d0 = Math.sign(o.lv - o.plv), d1 = Math.sign(n.lv - n.plv); if (d1 && d1 !== d0) sfx(d1 < 0 ? 'waterUp' : 'waterDown', near(c.x, c.w) * (c.cycle ? .5 : 1)); },
    dial(c, o, n) { if (o.v !== n.v) sfx(/VAN|CỐNG/i.test((c.names || []).join()) || L.world === 4 ? 'valve' : /GƯƠNG/i.test((c.names || []).join()) ? 'mirror' : 'dial', near(c.x, c.w)); },
    latch(c, o, n) { return !o.out && n.out; },
    beam(c, o, n) { const v = near(c.src[0]); if (n.lit & ~o.lit) sfx(c.skin === 'flow' ? 'flow' : 'beam', Math.max(v, near(c.recv[0].x))); return !o.ok && n.ok; },
    shards(c, o, n) {
      c.items.forEach((_, k) => { const a = o['h' + k], b = n['h' + k]; if (a === b) return; if (b === 1 || b === 2) sfx('crystal'); else if (b >= 10) sfx(n['w' + (b - 10)] > 0 ? 'wrong' : 'key', 1, 2); });
      return !o.ok && n.ok;
    },
    snowball(c, o, n) { if (!o.vx && n.vx) sfx('roll', near(n.x, c.r * 2)); if (!o.out && n.out) sfx('iceBreak'); },
    avalanche(c, o, n) {
      if (o.ph !== n.ph && n.ph && n.ph < 3) sfx(n.ph === 1 ? 'rumble' : c.kind === 'boulder' || c.skin === 'boulder' ? 'roll' : 'avalanche', near(Math.min(c.x0, c.x1), Math.abs(c.x1 - c.x0), 600) * (c.trig ? 1 : .6));
      if (!o.out && n.out) sfx('iceBreak');
    },
    icicle(c, o, n) { if (o.ph === 2 && n.ph > 2) sfx('iceBreak', near(c.x, 0, 550) * (c.cycle ? .5 : .8)); },
  };
  function mini(o, n) {
    if (!n) return;
    const s = Math.ceil(n.t);
    if (o.ph !== n.ph) { if (n.ph === 'run') sfx('go'); else if (n.ph === 'end') sfx('end'); else if (n.ph === 'count') sfx('pass'); return; }
    if (n.ph === 'count' && s !== Math.ceil(o.t) && s > 0 && s <= 3) sfx('count');
    if (n.ph !== 'run') return;
    if (s !== Math.ceil(o.t) && s > 0 && s <= 5) sfx('hurry');   // năm giây cuối: gõ nhẹ, không dồn dập
    const m = miniCfg(), k = miniKind();
    if (k === 'coin' && o.got !== n.got) sfx(m.skin === 'flake' ? 'flake' : 'item');
    if (k === 'memory') for (const r of ['ib', 'it']) if (n[r].length > o[r].length) sfx('key', 1, n[r].length - 1);
    if (k === 'race' && (n.sb > o.sb || n.st > o.st)) sfx('pass');
    if (k === 'survival' && o.wp !== n.wp && n.wp === 2) sfx(L.world === 3 ? 'avalanche' : 'roll', .6);
    if ((k === 'survival' || k === 'floor') && ((o.ob < 0 && n.ob >= 0) || (o.ot < 0 && n.ot >= 0))) sfx('out');
    if (k === 'floor') { let g = 0; for (let j = 0; j < 5; j++) if (floorGone(m, j)) g++; if (g > (mini.gone || 0)) sfx('iceBreak', .7); mini.gone = g; }
  }
  const KIND = { berry: 'berry', flake: 'flake', lotus: 'lotus', crystal: 'crystal', chest: 'big' };
  function events(O, S, N) {   // chuyện của màn chơi: từ trạng thái đã xác nhận
    for (const [k, p, q] of [['bear', O.b2, S.bear], ['tiger', O.t2, S.tiger]]) {
      if (!p && q.dead) sfx(/xuống (nước|đầm|hồ)|chìm|Lá sen/.test(S.notice) ? 'splash' : 'die', k === 'bear' ? 1 : .85);   // tiếng nước chỉ khi thật sự rơi xuống nước
      else if (p && !q.dead) sfx('spawn');
    }
    const cp = cnt(S.cpHit) > cnt(O.cpHit);
    if (cp) sfx('cp'); else if (cnt(S.ps) > cnt(O.ps)) sfx('pass');
    const got = S.ledger ? S.ledger.got : {};
    if (Object.keys(got).length > O.got) { const it = (L.items || []).find((q) => got[q.id] && !O.gotIds.has(q.id)); sfx((it && KIND[it.kind]) || 'item'); }
    if (cnt(S.lv) > cnt(O.lv) || cnt(S.sw) > cnt(O.sw) || (S.leverOn && !O.leverOn) || (S.plateOn && !O.plateOn)) sfx('click');
    // nút giữ: bấm / nhả; mỗi bạn giữ một nút cùng lúc = đang phối hợp
    if (N.pair && !O.pair) sfx('both'); else if (O.pair && !N.pair) sfx('unboth');
    else if (S.pad && O.pad) { let up = false, dn = false; S.pad.forEach((v, i) => { if (v !== O.pad[i] && near((L.pads[i] || bear).x) > .3) { if (v) dn = true; else up = true; } }); if (dn) sfx('press'); else if (up) sfx('release'); }
    if (cnt(S.crk) > cnt(O.crk)) sfx(L.world === 3 ? 'iceBreak' : 'collapse');
    (S.br || []).forEach((b, i) => { const o = O.br[i], q = (L.bridges || [])[i]; if (!o || !q || (b.on === o.on && !(b.warn && !o.warn))) return; const v = near(q.x, q.w); if (b.on && !o.on) sfx('open', v); else if (!b.on) sfx('collapse', v * .7); else sfx('creak', v); });
    let solved = false;
    (S.pz || []).forEach((s, i) => {
      const o = O.pz[i], c = pzList()[i]; if (!o || !c) return;
      if (s.ok && !o.ok) solved = true; else if (s.err > .5 && !(o.err > .5)) sfx('wrong'); else if ((s.in || '').length > (o.in || '').length) sfx('key', 1, s.in.length - 1);
      else if (c.type === 'scale' && !s.ok && (s.la !== o.la || s.lb !== o.lb)) sfx('scale'); else if (c.type === 'memory' && s.lit && !o.lit) sfx('memo');
    });
    S.ob.forEach((n, i) => { const o = O.ob[i], c = obCfg()[i]; if (o && o !== n && c && OBS[c.type] && OBS[c.type](c, o, n)) solved = true; });
    if (solved) { sfx('solve'); N.solvedAt = ac.currentTime; }
    boxesOf(S).forEach((b, i) => {   // Kuma đẩy vật: theo quãng đường hộp đi, chỉ khi Kuma đứng sát
      const o = O.box[i], d = o === undefined ? 0 : Math.abs(b.x - o); if (!d || d > 40 || gapB(b) > 12) return;
      if ((boxD[i] = (boxD[i] || 0) + d) > 46) { boxD[i] = 0; sfx('push'); }
    });
    if (S.mn && O.mn) mini(O.mn, S.mn);
  }
  const gapB = (b) => Math.max(b.x - bear.x - bear.w, bear.x - b.x - b.w);
  // Cửa mở / đóng tính từ biểu thức của engine trên trạng thái đang vẽ; Online phải giữ nguyên 0,12 s mới tính (dự đoán có thể bị sửa lại ngay sau đó).
  function doorWatch(D, hold, quiet) {
    const now = ac.currentTime;
    doors().forEach((v, i) => {
      if (v === null) return; const d = D[i] || (D[i] = { v, n: v, t: now });
      if (v !== d.n) { d.n = v; d.t = now; }
      if (d.n === d.v || now - d.t < hold) return;
      d.v = d.n; if (quiet) return;
      const q = i ? L.walls[i - 1] : { x: L.gate || (L.tunnel && L.tunnel.x) || 0, w: 20 };
      sfx(v ? 'close' : q.kind === 'sluice' ? 'sluice' : 'open', near(q.x, q.w));
    });
  }
  function grab(S, rev) {
    const mud = !!(L.mud && L.mud.length);
    const pl = (p) => { const o = p.on >= 0 && obs[p.on >> 3], ride = p === tiger && riding; return { x: p.x, vy: p.vy, g: p.grounded && !ride, ride, on: p.on, ox: o && typeof o.x === 'number' ? o.x : 0, dead: p.dead, aj: p.aj, dash: p.dash, slam: p.slam, mud: mud && !!mudAt(p) }; };   // Hổ ngồi trên đầu Gấu: không tính là đi bộ
    const got = S.ledger ? Object.keys(S.ledger.got) : [], live = S.ob === obs;   // live: engine sửa tại chỗ nên phải chép; snapshot máy chủ là object mới mỗi lần, giữ thẳng
    const onPad = (p) => (L.pads || []).findIndex((q, i) => S.pad && S.pad[i] && q.who !== 'box' && !p.dead && p.grounded && Math.abs(p.y + p.h - (q.y ?? ground)) < 2 && mid(p) >= q.x && mid(p) <= q.x + q.w);
    const pb = L.pads && L.pads.length > 1 ? onPad({ ...S.bear, w: bear.w, h: bear.h }) : -1, pt = pb >= 0 && !riding ? onPad({ ...S.tiger, w: tiger.w, h: tiger.h }) : -1;
    return {
      index, rev, t: ac.currentTime, b: pl(bear), t2: S.tiger.dead, b2: S.bear.dead, won: S.won, deathCount: S.deathCount, got: got.length, gotIds: new Set(got), pair: pb >= 0 && pt >= 0 && pb !== pt,
      cpHit: [...S.cpHit], ps: S.ps && [...S.ps], lv: [...(S.lv || [])], sw: [...(S.sw || [])], pad: [...(S.pad || [])], crk: [...(S.crk || [])], leverOn: S.leverOn, plateOn: S.plateOn,
      br: live ? S.br.map((q) => ({ ...q })) : S.br || [], pz: live ? S.pz.map((q) => ({ ...q })) : S.pz || [], ob: live ? S.ob.map((q) => ({ ...q })) : S.ob || [],
      mn: S.mn ? { ...S.mn } : null, box: boxesOf(S).map((q) => q.x), tt: pl(tiger), doors: null, solvedAt: 0,
    };
  }
  function atGoal(p) { return p.grounded && inZone(p, goalX(), 120) && cpHit.every(Boolean) && unlocked(); }
  // net: chơi trên máy → undefined; Online → gói snapshot mới nhất {game, rev} hoặc null khi đang mất kết nối. ending: () => 'Map' | 'World' | 'Final'.
  function watch(net, ending) {
    if (net === null) endJingle();
    if (!running() || net === null) { P = null; return; }
    const S = net ? net.game : local(), rev = net ? net.rev : 0;
    if (jing && (!S.won || S.index !== jing.at)) endJingle();
    if (S.index !== index) { P = null; return; }
    const O = P, N = P = grab(S, rev);
    if (N.t - ambT > .25 || N.t < ambT) { ambT = N.t; ambient(world()); drip(); }
    const same = O && O.index === N.index;
    if (same && N.won && !O.won) { N.doors = []; jingle(ending ? ending() : 'Map'); return; }
    if (!same || O.rev !== N.rev || N.deathCount < O.deathCount || (O.won && !N.won)) {   // màn mới / chơi lại / về checkpoint / nối lại: chỉ lấy mốc, không phát
      stepD.b = stepD.t = 0; boxD.length = 0; mini.gone = 0; doorWatch(N.doors = [], 0, true);
      if (!same) { load(ending ? ending() : 'Map').catch(() => {}); if (L.world === 4 || L.water || L.lakes) load('Splash').catch(() => {}); }
      return;
    }
    const D = N.doors = O.doors || [];
    moves({ b: O.b, t: O.tt }, { b: N.b, t: N.tt }, N.t - O.t);
    if (N.won) return;
    events(O, S, N);
    const at = [atGoal(bear), atGoal(tiger)];   // bạn đầu tiên tới lửa trại: một nốt riêng; đủ hai bạn thì hợp âm (jingle)
    if (O.at && at[0] !== at[1]) { if (at[0] && !O.at[0]) sfx('goalB'); else if (at[1] && !O.at[1]) sfx('goalT'); }
    N.at = at;
    N.solvedAt = N.solvedAt || O.solvedAt;
    doorWatch(D, net ? .12 : 0, N.t - N.solvedAt < .45);
  }

  return {
    get: () => ({ ...set }),
    set(k, v) { if (k === 'mute') set.mute = !!v; else if (VOLS.includes(k)) set[k] = clamp(Math.round(v)); else return; save(); apply(); },
    defaults() { Object.assign(set, DEF); save(); apply(); },
    unlock, sfx, ui, music, watch, camp(k) { camp = k || null; },
    duck(d) { if (d !== duck) { duck = d; if (ac) ramp(pauseG.gain, d, .25); } },
    tempo(k) { tempoK = k; },   // chỉ nhạc dự phòng; bài MP3 không bao giờ đổi tốc độ / cao độ
    themes: Object.keys(THEMES).map(Number),
    reset() { P = null; endJingle(); }, quiet() { P = null; endJingle(); if (running() && layers.size) ambient({}); },
    info: () => ({ state: ac ? ac.state : 'none', music: deck && deck.name, synth: !!(deck && deck.synth), want, pending, out: !!(out && ac.currentTime < out.end), jingle: jing ? (!jing.src ? 'pending' : live.has(jing.src) ? 'playing' : 'done') : null, voices, layers: [...layers].filter(([, y]) => y.v).map(([k]) => k), states: Object.fromEntries([...layers].map(([k, y]) => [k, y.st])),
      cached: [...cache.keys()], bytes: pcm(cache.values()), pcm: pcm([...cache.values(), ...[...live].map((q) => q.buffer)]), sources: live.size, loading: [...loading.keys()], failed: Object.fromEntries([...failed].map(([k, f]) => [k, f.n])), synthTimer: !!timer }),   // chẩn đoán / test
    get ctx() { return ac; }, get out() { return master; },
  };
})();
