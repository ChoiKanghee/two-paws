'use strict';
// Nạp public/audio.js vào cùng vm với engine thật (client-engine.js), trên Web Audio giả có đồng hồ riêng.
// log: mọi tiếng đã qua cổng (âm lượng, khoảng nghỉ); starts: tệp MP3 đã phát; fetched: tệp đã tải.
// playing(): nguồn MP3 THẬT SỰ đang phát (đã tới giờ start, chưa tới giờ stop); level(s): âm lượng của nguồn đó khi ra loa, tính theo đúng lịch tự động hóa của từng nút.
// AUDIO_JS=<đường dẫn>: chạy cùng test trên một bản audio.js khác (chứng minh test bắt được lỗi trước khi sửa).
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const createClientEngine = require('./client-engine');
const AUDIO = fs.readFileSync(process.env.AUDIO_JS || path.join(__dirname, '..', '..', 'public', 'audio.js'), 'utf8');

// AudioParam theo đặc tả: hủy lịch thì bỏ mọi mốc từ lúc đó, ramp nội suy từ mốc trước, setTarget tiến dần theo hàm mũ.
function makeParam(now, v0) {
  let ev = [];
  const add = (e) => { let i = ev.length; while (i && ev[i - 1].t > e.t) i--; ev.splice(i, 0, e); if (ev.length > 400) ev = ev.slice(-200); };
  const at = (x) => {
    let fn = () => v0, pt = 0;
    for (const e of ev) {
      if (e.k === 'lin' || e.k === 'exp') {
        const a = fn(pt), t0 = pt, u = (q) => (q - t0) / (e.t - t0);
        if (x < e.t) return e.k === 'lin' ? a + (e.v - a) * u(x) : a * Math.pow(e.v / a, u(x));
        fn = () => e.v;
      } else { if (x < e.t) return fn(x); const a = fn(e.t); fn = e.k === 'set' ? () => e.v : (q) => e.v + (a - e.v) * Math.exp(-(q - e.t) / e.tau); }
      pt = e.t;
    }
    return fn(x);
  };
  return {
    get value() { return at(now()); }, set value(v) { add({ k: 'set', t: now(), v }); }, at,
    cancelScheduledValues(t) { ev = ev.filter((e) => e.t < t); }, setValueAtTime(v, t) { add({ k: 'set', t, v }); },
    linearRampToValueAtTime(v, t) { add({ k: 'lin', t, v }); }, exponentialRampToValueAtTime(v, t) { add({ k: 'exp', t, v }); }, setTargetAtTime(v, t, tau) { add({ k: 'target', t, v, tau }); },
  };
}

// drift: đồng hồ âm thanh nhích thêm chừng này giây mỗi lần đọc (Chrome thật cũng vậy: hai lần đọc liền nhau có thể khác nhau).
// fetchOk(url, lần thứ mấy của tệp đó) → true | false (mất mạng) | 404 | 'bad' (tệp hỏng) | Promise (mạng chậm) | { decode: Promise } (giải mã chậm)
module.exports = function createAudio({ startIndex = 0, store = {}, fetchOk = () => true, drift = 0, engine = createClientEngine({ startIndex }) } = {}) {
  const log = [], starts = [], fetched = [], timers = [], docL = {}, winL = {}, live = { nodes: 0 }, sources = [], nth = {};
  let T = 1, contexts = 0;
  const param = (v = 0) => makeParam(() => T, v);
  const node = (extra) => { live.nodes++; let on = true; const n = { connect(to) { n.to = to; }, disconnect() { n.to = null; if (on) { on = false; live.nodes--; } }, ...extra }; return n; };
  const source = (extra) => {
    const s = node({ start(t) { s.on = Math.max(T, t || 0); if (s.buffer && s.buffer.file) { starts.push(s.buffer.file); s.file = s.buffer.file.slice(7, -4); if (!s.loop) s.end = s.on + s.buffer.duration; } }, stop(t) { if (s.on === undefined) throw Error('stop trước start'); s.end = Math.max(T, t ?? T); }, ...extra });
    sources.push(s); return s;
  };
  const isOn = (s) => s.on !== undefined && s.on <= T && !(s.end <= T);
  class AC {
    constructor() { contexts++; this.state = 'suspended'; this.sampleRate = 100; this.destination = {}; }
    get currentTime() { return T += drift; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    createGain() { return node({ gain: param(1) }); }
    createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
    createBiquadFilter() { return node({ Q: param(), frequency: param() }); }
    createOscillator() { return source({ frequency: param() }); }
    createBufferSource() { return source({ playbackRate: param(1) }); }
    createBuffer(c, n) { return { length: n, numberOfChannels: c, duration: n / 100, sampleRate: 100, getChannelData: () => new Float32Array(n) }; }
    decodeAudioData(a, ok, no) {
      const go = () => { if (a.bad) no(Error('decode')); else ok({ file: a.file, length: 2.2e6, numberOfChannels: 2, duration: 46, sampleRate: 48000, getChannelData: () => new Float32Array(100).fill(.1) }); };
      if (a.decode) a.decode.then(go); else go();
    }
  }
  const document = { hidden: false, addEventListener: (e, f) => { docL[e] = f; } };
  const g = {
    window: { AudioContext: AC, addEventListener: (e, f) => { winL[e] = f; } }, document, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    fetch: async (u) => { fetched.push(u); nth[u] = (nth[u] || 0) + 1; const m = await fetchOk(u, nth[u]); if (m === false) throw Error('offline'); return { ok: m !== 404, status: m === 404 ? 404 : 200, arrayBuffer: async () => ({ file: u, bad: m === 'bad', decode: m && m.decode }) }; },
    setTimeout: (f, ms = 0) => { timers.push({ at: T + ms / 1000, f }); return timers.length; }, clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].f = null; },
    setInterval: (f, ms) => { timers.push({ at: T + ms / 1000, f, every: ms / 1000 }); return timers.length; }, clearInterval: (id) => { if (timers[id - 1]) timers[id - 1].f = null; },
    __log: (n, v, x) => log.push({ n, v, x, t: T }),
  };
  const gate = '    last[name] = now;'; if (!AUDIO.includes(gate)) throw Error('audio.js đổi cổng sfx');
  const Sound = engine.run('(function(g){const {' + Object.keys(g) + '}=g;\n' + AUDIO.replace(gate, gate + ' __log(name, vol, x);') + '\nreturn Sound;})')(g);
  const flush = async () => { for (let i = 0; i < 20; i++) await null; };
  const advance = (dt) => {
    T += dt;
    for (const x of timers) if (x.f && x.at <= T) { const f = x.f; if (x.every) x.at = T + x.every; else x.f = null; f(); }
    for (let i = sources.length - 1; i >= 0; i--) if (sources[i].end !== undefined && sources[i].end <= T) { const [s] = sources.splice(i, 1); if (s.onended) s.onended(); }
  };
  const level = (s) => { let v = 1, n = s, i = 0; for (; n && n !== Sound.ctx.destination && i < 12; n = n.to, i++) if (n.gain) v *= n.gain.value; return n ? v : 0; };
  const playing = (re = /./) => sources.filter((s) => s.file && re.test(s.file) && isOn(s));
  return { Sound, engine, log, starts, fetched, store, document, live, advance, flush, level, playing, files: (re) => playing(re).map((s) => s.file).sort(),
    audible: () => sources.filter((q) => q.frequency && isOn(q)).reduce((v, q) => Math.max(v, level(q)), 0) > 1e-3 ? 1 : 0,
    synth: () => sources.filter((s) => s.frequency && !(s.end <= T)).length, timers: () => timers.filter((x) => x.f).length, now: () => T,
    tries: (n) => nth['/audio/' + n + '.mp3'] || 0, online: () => winL.online && winL.online(),
    names: () => log.map((q) => q.n), count: (n) => log.filter((q) => q.n === n).length, contexts: () => contexts,
    wait: async (sec, each) => { for (let t = 0; t < sec - 1e-9; t += .1) { advance(.1); if (each) each(); await flush(); } },
    visibility: async (hidden) => { document.hidden = hidden; docL.visibilitychange(); await flush(); } };
};
