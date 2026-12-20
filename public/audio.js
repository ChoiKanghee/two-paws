'use strict';
// =====================================================================
// Âm thanh (Phase 6): TỰ TỔNG HỢP bằng Web Audio, không dùng tệp âm thanh ngoài (không vướng giấy phép).
//   - Hiệu ứng (SFX): sinh ra từ THAY ĐỔI TRẠNG THÁI giữa hai khung hình (nhảy, đáp, chết, vật phẩm, nhập ký hiệu, giải đố,
//     checkpoint, mini game, về đích). Chỉ đọc biến toàn cục của engine → chạy giống nhau ở Online (trạng thái từ server),
//     Chơi một mình và Chơi cùng thiết bị; KHÔNG đụng luật chơi, không gửi gì lên mạng.
//   - Nhạc nền: mỗi World một chủ đề (1 Rừng, 2 Hang đá, 3 Thung lũng băng), lập lịch trước 0,35 s; Tutorial dùng chủ đề World 1.
//   - Âm lượng nhạc / hiệu ứng: Cài đặt, lưu trên thiết bị (localStorage). 0 = tắt hẳn.
//   - Trình duyệt chỉ cho phát âm thanh sau thao tác đầu tiên của người dùng: unlock() gọi ở pointerdown / keydown.
// =====================================================================
const Sound = (() => {
  const KEY = 'twopaws.audio.v1';
  const set = { music: 55, sfx: 80 };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) for (const k of ['music', 'sfx']) if (Number.isFinite(s[k])) set[k] = Math.max(0, Math.min(100, s[k])); } catch {}
  let ac = null, master, mBus, sBus, noiseBuf = null, duck = 1;
  const vol = (v) => (v <= 0 ? 0 : Math.pow(v / 100, 2));   // cảm nhận âm lượng gần tuyến tính với thanh trượt

  function ctx() {
    if (ac) return ac;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac = new C();
    master = ac.createGain(); master.gain.value = .9; master.connect(ac.destination);
    mBus = ac.createGain(); sBus = ac.createGain(); mBus.connect(master); sBus.connect(master);
    // vang nhẹ cho nhạc (tiếng vọng hang / không gian băng): delay có hồi tiếp
    const dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(), lp = ac.createBiquadFilter();
    dl.delayTime.value = .33; fb.gain.value = .3; wet.gain.value = .25; lp.type = 'lowpass'; lp.frequency.value = 2400;
    mBus.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(master);
    const n = ac.sampleRate; noiseBuf = ac.createBuffer(1, n, n);
    const d = noiseBuf.getChannelData(0); let r = 12345;
    for (let i = 0; i < n; i++) { r = (r * 1103515245 + 12345) & 0x7fffffff; d[i] = r / 0x3fffffff - 1; }
    apply();
    return ac;
  }
  function apply() {
    if (!ac) return;
    const t = ac.currentTime;
    mBus.gain.setTargetAtTime(vol(set.music) * .42 * duck, t, .08);
    sBus.gain.setTargetAtTime(vol(set.sfx) * .75, t, .03);
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch {} }
  function unlock() { const a = ctx(); if (a && a.state === 'suspended') a.resume().catch(() => {}); }

  // ---- nguyên liệu: một nốt (dao động + bao hình) và một tiếng ồn có lọc ----
  function tone(bus, f, t, dur, o = {}) {
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f * o.slide), t + dur);
    const v = o.vol ?? .3, a = o.a ?? .005;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    osc.connect(g); g.connect(bus); osc.start(t); osc.stop(t + dur + .03);
  }
  function noise(bus, t, dur, o = {}) {
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t); f.Q.value = o.q ?? 1;
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.vol ?? .2, t + (o.a ?? .005)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus); src.start(t, Math.random() * .5); src.stop(t + dur + .03);
  }
  const arp = (fs, t, step, dur, o) => fs.forEach((f, i) => tone(sBus, f, t + i * step, dur, o));

  // ---- bảng hiệu ứng ----
  const FX = {
    jumpB: (t) => tone(sBus, 196, t, .16, { type: 'triangle', slide: 1.7, vol: .22 }),
    jumpT: (t) => tone(sBus, 392, t, .12, { type: 'triangle', slide: 1.9, vol: .18 }),
    dj: (t) => tone(sBus, 587, t, .11, { type: 'triangle', slide: 1.6, vol: .16 }),
    land: (t) => noise(sBus, t, .09, { type: 'lowpass', f: 420, vol: .22 }),
    stepB: (t) => noise(sBus, t, .05, { type: 'lowpass', f: 260, vol: .07 }),   // bước chân: rất nhỏ, Gấu trầm hơn Hổ
    stepT: (t) => noise(sBus, t, .035, { type: 'lowpass', f: 560, vol: .05 }),
    slam: (t) => { tone(sBus, 110, t, .32, { slide: .45, vol: .45 }); noise(sBus, t, .22, { type: 'lowpass', f: 380, vol: .3 }); },
    dash: (t) => noise(sBus, t, .16, { f: 900, to: 3200, q: 2, vol: .16 }),
    die: (t) => { tone(sBus, 392, t, .42, { type: 'square', slide: .35, vol: .07 }); noise(sBus, t + .05, .3, { type: 'lowpass', f: 700, vol: .12 }); },
    item: (t) => arp([988, 1319], t, .06, .14, { type: 'triangle', vol: .14 }),
    big: (t) => arp([784, 988, 1175, 1568], t, .06, .2, { type: 'triangle', vol: .13 }),
    click: (t) => tone(sBus, 1250, t, .035, { type: 'square', vol: .05 }),
    press: (t) => tone(sBus, 660, t, .08, { type: 'triangle', vol: .12 }),
    wrong: (t) => { tone(sBus, 196, t, .18, { type: 'sawtooth', vol: .07 }); tone(sBus, 165, t + .13, .26, { type: 'sawtooth', vol: .07 }); },
    solve: (t) => arp([523, 659, 784, 1047], t, .08, .3, { type: 'triangle', vol: .14 }),
    open: (t) => { noise(sBus, t, .35, { type: 'lowpass', f: 300, to: 900, vol: .14 }); tone(sBus, 262, t, .3, { type: 'triangle', vol: .1 }); },
    cp: (t) => { tone(sBus, 784, t, .5, { vol: .16 }); tone(sBus, 1175, t + .1, .6, { vol: .12 }); },
    pass: (t) => noise(sBus, t, .3, { f: 500, to: 1800, q: .8, vol: .1, a: .08 }),
    count: (t) => tone(sBus, 660, t, .12, { type: 'square', vol: .06 }),
    go: (t) => tone(sBus, 990, t, .35, { type: 'square', vol: .07 }),
    end: (t) => arp([659, 784, 988], t, .1, .3, { type: 'triangle', vol: .13 }),
    // World 4 · Đầm lầy (chỉ tổng hợp bằng WebAudio, không dùng file âm thanh)
    mud: (t) => { noise(sBus, t, .16, { type: 'lowpass', f: 260, to: 140, vol: .26 }); tone(sBus, 90, t, .12, { slide: .7, vol: .12 }); },
    splash: (t) => { noise(sBus, t, .45, { type: 'bandpass', f: 900, to: 300, q: .8, vol: .2 }); tone(sBus, 520, t, .18, { type: 'sine', slide: .5, vol: .06 }); },
    valve: (t) => { tone(sBus, 180, t, .22, { type: 'sawtooth', slide: 1.25, vol: .05 }); noise(sBus, t + .05, .18, { type: 'bandpass', f: 1400, q: 4, vol: .05 }); },
    water: (t) => noise(sBus, t, .7, { type: 'lowpass', f: 500, to: 1100, vol: .1, a: .2 }),
    raft: (t) => { tone(sBus, 140, t, .25, { type: 'triangle', slide: .85, vol: .14 }); noise(sBus, t + .08, .35, { type: 'lowpass', f: 600, vol: .08, a: .1 }); },
    win: (t) => { arp([523, 659, 784, 1047], t, .11, .35, { type: 'triangle', vol: .14 }); arp([784, 1047], t + .5, .12, .7, { vol: .12 }); },
  };
  let lastFx = {};
  function sfx(name) {
    if (!ac || ac.state !== 'running' || set.sfx <= 0 || !FX[name]) return;
    const now = ac.currentTime;
    if (lastFx[name] && now - lastFx[name] < .05) return;   // cùng một tiếng trong 50 ms: chỉ phát một lần (tránh dồn tiếng)
    lastFx[name] = now;
    FX[name](now + .005);
  }

  // ---- nhạc nền: chủ đề theo World. Giai điệu: chữ số = bậc trong thang (5 bậc / quãng tám), '.' = nghỉ; mỗi ký tự = nốt móc đơn ----
  const THEMES = {
    1: { bpm: 100, root: 60, scale: [0, 2, 4, 7, 9], wave: 'triangle', lead: .1, bass: [0, 3, 4, 0], pad: false,   // Rừng: sáng, nảy
      mel: ['0.2.4.5.', '4.2.0...', '3.4.5.7.', '5...4...', '0.2.4.5.', '7.5.4.2.', '3.2.0.2.', '0.......'] },
    2: { bpm: 76, root: 57, scale: [0, 3, 5, 7, 10], wave: 'sine', lead: .12, bass: [0, 0, 3, 4], pad: true,        // Hang đá: trầm, vọng
      mel: ['5...4.2.', '3.......', '2.3.4...', '2.......', '5...7.5.', '4.......', '3.2.0.2.', '0.......'] },
    3: { bpm: 88, root: 64, scale: [0, 2, 4, 6, 9], wave: 'sine', lead: .1, bass: [0, 2, 3, 1], pad: true,         // Thung lũng băng: chuông trong
      mel: ['7.5.9.7.', '5...4...', '2.4.5.7.', '9.......', '7.9.7.5.', '4.5.4.2.', '0.2.4.5.', '4.......'] },
    4: { bpm: 82, root: 62, scale: [0, 2, 5, 7, 9], wave: 'triangle', lead: .09, bass: [0, 4, 3, 0], pad: true,     // Đầm lầy: chậm, ẩm, nhịp nước
      mel: ['0...2.4.', '5...4.2.', '4.5.7...', '5.......', '7.5.4.2.', '4...2...', '2.0.2.4.', '0.......'] },
  };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const deg = (T, d) => T.root + T.scale[d % 5] + 12 * Math.floor(d / 5);
  let theme = null, want = null, nextT = 0, step = 0, loopN = 0, tempoK = 1, timer = null;
  function schedule() {
    if (!ac || ac.state !== 'running') return;
    ambience();
    if (want !== theme) { theme = want; step = 0; loopN = 0; nextT = ac.currentTime + .1; }
    if (!theme || set.music <= 0) return;
    const T = THEMES[theme], spb = 60 / T.bpm / 2 / tempoK;   // một móc đơn
    if (nextT < ac.currentTime - .2) nextT = ac.currentTime + .05;   // tab ẩn lâu: bỏ phần lỡ, không phát dồn
    while (nextT < ac.currentTime + .35) {
      const bar = Math.floor(step / 8) % T.mel.length, s = step % 8, ch = T.mel[bar][s];
      if (ch !== '.') {
        const m = deg(T, +ch) + (theme === 3 && loopN % 2 ? 12 : 0);   // World 3: vòng lẻ lên quãng tám (lấp lánh)
        tone(mBus, hz(m), nextT, spb * (theme === 2 ? 3.2 : 1.8), { type: T.wave, vol: T.lead, a: .01 });
        if (theme === 3) tone(mBus, hz(m + 24), nextT, spb * 1.2, { vol: .025 });   // tiếng chuông bội
      }
      if (s === 0) {   // đầu ô nhịp: bè trầm (+ nền kéo dài ở World 2/3)
        const b = T.root - 24 + T.scale[T.bass[bar % T.bass.length] % 5];
        tone(mBus, hz(b), nextT, spb * 7, { type: theme === 1 ? 'triangle' : 'sine', vol: .14, a: .02 });
        if (T.pad) { tone(mBus, hz(b + 12), nextT, spb * 8, { vol: .05, a: .4 }); tone(mBus, hz(b + 19), nextT, spb * 8, { vol: .035, a: .5 }); }
      }
      if (theme === 1 && s % 2 === 0) noise(mBus, nextT, .04, { type: 'highpass', f: 6000, vol: s % 4 ? .025 : .04 });   // tiếng gõ nhẹ
      nextT += spb; step++;
      if (step % (8 * T.mel.length) === 0) loopN++;
    }
  }
  // ---- âm nền khu nghỉ (lửa trại): tiếng lửa tí tách + lớp riêng theo World (chim rừng / giọt nước hang / gió tuyết) ----
  let camp = null, campNext = 0;
  function ambience() {
    if (!camp || set.sfx <= 0) return;
    const now = ac.currentTime;
    if (campNext < now) campNext = now;
    while (campNext < now + .35) {
      const t = campNext;
      noise(sBus, t, .03 + Math.random() * .05, { f: 1500 + Math.random() * 2500, q: 3, vol: .03 + Math.random() * .05 });   // tí tách
      if (Math.random() < .12) {
        if (camp === 'forest') { const f = 2200 + Math.random() * 900; tone(sBus, f, t, .09, { vol: .025, slide: 1.25 }); tone(sBus, f * 1.1, t + .11, .08, { vol: .02, slide: .9 }); }
        else if (camp === 'cave') tone(sBus, 1400 + Math.random() * 700, t, .25, { vol: .03, slide: .6 });
        else if (camp === 'swamp') { const f = 300 + Math.random() * 120; tone(sBus, f, t, .07, { type: 'square', vol: .02 }); tone(sBus, f * .9, t + .09, .07, { type: 'square', vol: .018 }); }   // ếch kêu
        else if (camp === 'snow') noise(sBus, t, 1.8, { type: 'bandpass', f: 400, to: 900, q: .7, vol: .035, a: .7 });
        else noise(sBus, t, 1.2, { type: 'lowpass', f: 500, vol: .02, a: .4 });
      }
      campNext += .12 + Math.random() * .25;
    }
  }
  function music(w) { want = w && THEMES[w] ? w : null; if (!timer) timer = setInterval(schedule, 90); }
  function setDuck(d) { if (d !== duck) { duck = d; apply(); } }
  function setTempo(k) { tempoK = k; }

  // ---- theo dõi trạng thái engine → hiệu ứng ----
  let P = null;
  const stepD = { b: 0, t: 0 };
  const cnt = (a) => (a ? a.reduce((n, v) => n + (v ? 1 : 0), 0) : 0);
  function grab() {
    const mud = !!(L.mud && L.mud.length && typeof mudAt === 'function');
    const pl = (p) => { const o = p.on >= 0 && obs[p.on >> 3]; return { x: p.x, vy: p.vy, g: p.grounded && !(p === tiger && riding), on: p.on, ox: o && typeof o.x === 'number' ? o.x : 0, dead: p.dead, aj: p.aj, dash: p.dash, slam: p.slam, mud: mud && !!mudAt(p) }; };   // Hổ ngồi trên đầu Gấu: không tính là đi bộ
    return {
      index, won, deathCount, b: pl(bear), t: pl(tiger), cp: cnt(cpHit), ps: cnt(psHit),
      got: ledger && ledger.got ? Object.keys(ledger.got).length : 0, sc: ledger ? ledger.score.bear + ledger.score.tiger + ledger.score.team : 0,
      lv: cnt(lvOn), sw: cnt(swOn), pad: cnt(padOn),
      pz: pz.map((s) => ({ ok: !!s.ok, n: (s.in || '').length, err: s.err > .5 })),
      ob: obs.map((s) => ({ ok: !!s.ok, out: !!s.out, v: s.v })),
      mph: mn ? mn.ph : '', mt: mn ? Math.ceil(mn.t) : 0, ms: mn ? (mn.sb | 0) + (mn.st | 0) : 0,
      wet: L.world === 4, lvm: obs.some((s) => s.lv !== undefined && s.lv !== s.plv), raft: obCfg().some((c, i) => c.kind === 'raft' && obs[i] && obs[i].t !== obs[i].goal && !obs[i].gone),
    };
  }
  function watch() {
    if (!ac || ac.state !== 'running') { P = null; return; }
    const N = grab(), O = P; P = N;
    if (!O || O.index !== N.index || N.deathCount < O.deathCount || (O.won && !N.won)) { stepD.b = stepD.t = 0; return; }   // màn mới / chơi lại: đồng bộ, không phát
    for (const [k, big] of [['b', true], ['t', false]]) {
      const a = O[k], b = N[k], dx = Math.abs(b.x - a.x - (a.on >= 0 && a.on === b.on ? b.ox - a.ox : 0));   // đứng trên bệ chạy: trừ độ dời của bệ (không phải tự bước)
      if (a.g && b.g && !b.dead && !N.won && dx < 40) { stepD[k] += dx; if (stepD[k] > (big ? 74 : 56)) { stepD[k] = 0; sfx(big ? 'stepB' : 'stepT'); } }   // chạy trên đất: mỗi ~1 sải chân một tiếng (bỏ qua dịch chuyển tức thời)
      else if (!b.g) stepD[k] = 0;
      if (!a.dead && b.dead) { sfx(N.wet ? 'splash' : 'die'); continue; }
      if (b.dead) continue;
      if (b.vy < -150 && a.g && !b.g) sfx(big ? 'jumpB' : 'jumpT');
      else if (!a.aj && b.aj && !b.g) sfx('dj');
      if (!a.g && b.g && a.vy > 330) sfx(a.slam ? 'slam' : b.mud ? 'mud' : 'land');
      else if (!a.mud && b.mud) sfx('mud');
      if (!a.dash && b.dash) sfx('dash');
    }
    if (N.won && !O.won) { sfx('win'); return; }
    if (N.cp > O.cp) sfx('cp'); else if (N.ps > O.ps) sfx('pass');
    if (N.got > O.got) sfx(N.sc - O.sc >= 100 ? 'big' : 'item');
    if (N.lv !== O.lv || N.sw !== O.sw) sfx('click');
    else if (N.pad > O.pad) sfx('press');
    let solved = false, wrong = false, typed = false, turned = false, opened = false;
    N.pz.forEach((s, i) => { const o = O.pz[i]; if (!o) return; if (s.ok && !o.ok) solved = true; else if (s.err && !o.err) wrong = true; else if (s.n > o.n) typed = true; });
    N.ob.forEach((s, i) => { const o = O.ob[i]; if (!o) return; if (s.ok && !o.ok) solved = true; else if (s.out !== o.out) opened = true; if (s.v !== o.v) turned = true; });
    if (solved) sfx('solve'); else if (wrong) sfx('wrong'); else if (typed) sfx('press');
    if (turned) sfx(N.wet ? 'valve' : 'click');
    if (N.lvm && !O.lvm) sfx('water');
    if (N.raft && !O.raft) sfx('raft');
    if (opened && !solved) sfx('open');
    if (N.mph !== O.mph) { if (N.mph === 'run') sfx('go'); else if (N.mph === 'end') sfx('end'); }
    else if (N.mph === 'count' && N.mt !== O.mt && N.mt > 0) sfx('count');
    else if (N.mph === 'run' && N.ms > O.ms && !N.got) sfx('item');
  }

  return {
    get: () => ({ ...set }),
    set(k, v) { set[k] = Math.max(0, Math.min(100, Math.round(v))); save(); apply(); },
    unlock, sfx, music, watch, camp(k) { camp = k || null; if (!timer) timer = setInterval(schedule, 90); }, duck: setDuck, tempo: setTempo, themes: Object.keys(THEMES).map(Number),
    reset() { P = null; },
  };
})();
