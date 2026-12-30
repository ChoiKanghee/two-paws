'use strict';
// Nạp public/audio.js vào cùng vm với engine thật (client-engine.js), trên Web Audio giả có đồng hồ riêng.
// log: mọi tiếng đã qua cổng (âm lượng, khoảng nghỉ); starts: tệp MP3 đã phát; fetched: tệp đã tải.
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const createClientEngine = require('./client-engine');
const AUDIO = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'audio.js'), 'utf8');

module.exports = function createAudio({ startIndex = 0, store = {}, fetchOk = () => true, engine = createClientEngine({ startIndex }) } = {}) {
  const log = [], starts = [], fetched = [], timers = [], docL = {}, live = { nodes: 0 };
  let T = 1, contexts = 0;
  const param = (v = 0) => ({ value: v, set: [], cancelScheduledValues() {}, setValueAtTime(x) { this.value = x; }, linearRampToValueAtTime(x) { this.value = x; }, exponentialRampToValueAtTime(x) { this.value = x; }, setTargetAtTime(x, t) { if (t <= T + .001) this.value = x; this.set.push(x); } });
  const node = (extra) => { live.nodes++; let on = true; return { connect() {}, disconnect() { if (on) { on = false; live.nodes--; } }, ...extra }; };
  const source = (extra) => { const s = node({ start() { s.on = true; if (s.buffer && s.buffer.file) starts.push(s.buffer.file); if (!s.loop && s.buffer && s.buffer.file) s.end = T + s.buffer.duration; }, stop(t) { s.end = t ?? T; }, ...extra }); ends.push(s); return s; };
  const ends = [];
  class AC {
    constructor() { contexts++; this.state = 'suspended'; this.sampleRate = 100; this.destination = {}; }
    get currentTime() { return T; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    createGain() { return node({ gain: param(1) }); }
    createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
    createBiquadFilter() { return node({ Q: param(), frequency: param() }); }
    createOscillator() { return source({ frequency: param() }); }
    createBufferSource() { return source({ playbackRate: param(1) }); }
    createBuffer(c, n) { return { length: n, numberOfChannels: c, duration: n / 100, sampleRate: 100, getChannelData: () => new Float32Array(n) }; }
    decodeAudioData(a, ok, no) { if (a.bad) no(Error('decode')); else ok({ file: a.file, length: 2.2e6, numberOfChannels: 2, duration: 46, sampleRate: 48000, getChannelData: () => new Float32Array(100).fill(.1) }); }
  }
  const document = { hidden: false, addEventListener: (e, f) => { docL[e] = f; } };
  const g = {
    window: { AudioContext: AC }, document, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    fetch: async (u) => { fetched.push(u); const m = fetchOk(u); if (m === false) throw Error('offline'); return { ok: m !== 404, status: m === 404 ? 404 : 200, arrayBuffer: async () => ({ file: u, bad: m === 'bad' }) }; },
    setTimeout: (f, ms = 0) => { timers.push({ at: T + ms / 1000, f }); return timers.length; }, clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].f = null; }, setInterval: () => 1, clearInterval() {}, __log: (n, v, x) => log.push({ n, v, x, t: T }),
  };
  const gate = '    last[name] = now;'; if (!AUDIO.includes(gate)) throw Error('audio.js đổi cổng sfx');
  const Sound = engine.run('(function(g){const {' + Object.keys(g) + '}=g;\n' + AUDIO.replace(gate, gate + ' __log(name, vol, x);') + '\nreturn Sound;})')(g);
  const flush = async () => { for (let i = 0; i < 12; i++) await null; };
  const advance = (dt) => {
    T += dt;
    for (const x of timers) if (x.f && x.at <= T) { const f = x.f; x.f = null; f(); }
    for (let i = ends.length - 1; i >= 0; i--) if (ends[i].end !== undefined && ends[i].end <= T) { const [s] = ends.splice(i, 1); if (s.onended) s.onended(); }
  };
  return { Sound, engine, log, starts, fetched, store, document, live, advance, flush,
    names: () => log.map((q) => q.n), count: (n) => log.filter((q) => q.n === n).length, contexts: () => contexts,
    wait: async (sec) => { for (let t = 0; t < sec; t += .1) { advance(.1); await flush(); } },
    visibility: async (hidden) => { document.hidden = hidden; docL.visibilitychange(); await flush(); } };
};
