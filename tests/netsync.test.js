'use strict';
// Network Online (v0.5): nội suy, bộ đệm snapshot, reset, giả lập đường truyền — chạy trên thời gian ảo, không cần mạng thật.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const NS = require('../public/netsync.js');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const LEVELS = require('../public/levels.js');

const P = (x, y, o = {}) => ({ x, y, vy: 0, face: 1, grounded: true, dead: 0, aj: 0, ad: 0, dash: 0, dcd: 0, slam: false, on: -1, ...o });
const snap = (bx, tx, o = {}) => ({ index: 0, bear: P(bx, 312), tiger: P(tx, 352), boxObj: null, ob: [], won: false, notice: '', ...o });
const env = (st, game, o = {}) => ({ st, rev: 0, ready: true, ack: { bear: 0, tiger: 0 }, tick: Math.round(st * .12), game, ...o });
const types = (i, k) => LEVELS[i]?.obstacles?.[k]?.type;

describe('lerpSnapshot', () => {
  it('nội suy tuyến tính vị trí; trạng thái rời rạc lấy từ snapshot cũ cho tới khi qua mốc mới', () => {
    const a = snap(100, 50, { won: false }), b = snap(120, 50, { won: true });
    b.bear.grounded = false;
    const m = NS.lerpSnapshot(a, b, .5);
    assert.equal(m.bear.x, 110); assert.equal(m.bear.grounded, true); assert.equal(m.won, false);
    const e = NS.lerpSnapshot(a, b, 1);
    assert.equal(e.bear.x, 120); assert.equal(e.bear.grounded, false); assert.equal(e.won, true);
  });
  it('không nội suy qua hồi sinh / dịch chuyển: giữ vị trí cũ tới khi qua mốc', () => {
    const a = snap(400, 50); a.bear.dead = .5;
    const b = snap(130, 50);
    assert.equal(NS.lerpSnapshot(a, b, .5).bear.x, 400);
    const c = snap(130, 50), d = snap(400, 50);   // nhảy cóc 270 px trong một khoảng snapshot
    assert.equal(NS.lerpSnapshot(c, d, .5).bear.x, 130);
  });
  it('mọi loại obstacle của engine đều có bảng trường liên tục (màn mới thêm loại phải khai báo)', () => {
    const used = new Set(); for (const l of LEVELS) for (const o of l.obstacles || []) used.add(o.type);
    for (const t of used) assert.ok(NS.LERP[t], 'thiếu LERP cho ' + t);
  });
  it('bệ chuyển động, người đứng trên bệ và Hổ cõng cùng một mốc thời gian: độ lệch tương đối không đổi (không cộng độ dời hai lần)', () => {
    const idx = LEVELS.findIndex((l) => l.id === 'L03'), e = createClientEngine({ startIndex: idx });
    e.run('bear.x=250;bear.y=400-bear.h-14;bear.on=0;bear.grounded=true;riding=true;tiger.x=bear.x+(bear.w-tiger.w)/2;tiger.y=bear.y-tiger.h;tiger.grounded=true');
    const snaps = [];
    for (let i = 0; i < 480; i++) { e.step(1 / 120); if (i % 2 === 1 && i > 60) snaps.push(e.snapshot()); }   // sau khi Gấu đã đáp xuống bệ
    const rel0 = snaps[0].bear.x - snaps[0].ob[0].x;
    for (let i = 1; i < snaps.length; i++) for (const k of [.25, .5, .9]) {
      const m = NS.lerpSnapshot(snaps[i - 1], snaps[i], k, types);
      assert.ok(Math.abs(m.bear.x - m.ob[0].x - rel0) < 1e-6, 'Gấu lệch bệ');
      assert.ok(Math.abs(m.tiger.x - m.bear.x - (snaps[i].tiger.x - snaps[i].bear.x)) < 1e-6, 'Hổ lệch Gấu');
      assert.ok(Math.abs(m.bear.y + 88 - m.ob[0].y - (snaps[0].bear.y + 88 - snaps[0].ob[0].y)) < 1e-6, 'Gấu chìm/lơ lửng so với bệ');
    }
  });
});

describe('NetView (bộ đệm + nội suy)', () => {
  // feed: server 60 Hz, mỗi snapshot đến sau `lat(i)` ms. Trả về view tại thời điểm now.
  const feed = (nv, n, lat, x = (i) => 100 + i * 4) => { for (let i = 0; i < n; i++) { const st = i * 1000 / 60; nv.push(env(st, snap(x(i), 50)), st + lat(i)); } };
  it('vẽ chen giữa hai snapshot, mượt và đơn điệu khi mạng đều', () => {
    const nv = NS.createNetView(); feed(nv, 120, () => 40);
    let prev = -1, steps = [];
    for (let now = 900; now < 1400; now += 1000 / 60) {
      const v = nv.view(now + 40); assert.ok(v && v.mode !== 'hold', 'thiếu snapshot'); if (prev >= 0) steps.push(v.snap.bear.x - prev); prev = v.snap.bear.x;
    }
    assert.ok(steps.every((d) => d >= 0)); const mean = steps.reduce((a, b) => a + b) / steps.length;
    assert.ok(steps.every((d) => Math.abs(d - mean) < 0.3), 'bước không đều: ' + steps.map((d) => d.toFixed(2)));
  });
  it('không extrapolate: thiếu snapshot thì giữ khung cuối, đếm starve, tăng delay; không vượt giá trị đã biết', () => {
    const nv = NS.createNetView(); feed(nv, 60, () => 20);
    const d0 = nv.stats().delay, last = 100 + 59 * 4;
    const v = nv.view(60 * 1000 / 60 + 20 + 400);
    assert.equal(v.mode, 'hold'); assert.equal(v.snap.bear.x, last); assert.equal(nv.stats().starve, 1); assert.ok(nv.stats().delay > d0);
  });
  it('delay thích nghi với jitter: jitter lớn → delay lớn hơn, nhưng trong [minDelay, maxDelay]', () => {
    const calm = NS.createNetView(), rough = NS.createNetView(); let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    feed(calm, 300, () => 30); feed(rough, 300, () => 30 + rnd() * 90);
    assert.ok(rough.stats().delay > calm.stats().delay + 20, `${rough.stats().delay} vs ${calm.stats().delay}`);
    assert.ok(rough.stats().delay <= 300 && calm.stats().delay >= 30);
  });
  it('đổi rev (reset/next/retry), đổi màn hoặc đổi trạng thái sẵn sàng thì xóa bộ đệm: không nội suy xuyên qua', () => {
    const nv = NS.createNetView(); feed(nv, 30, () => 30);
    nv.push(env(2000, snap(900, 50), { rev: 1 }), 2030);
    assert.equal(nv.stats().depth, 1); assert.equal(nv.view(2200).snap.bear.x, 900);
    nv.push(env(2016, snap(30, 50, { index: 3 }), { rev: 1 }), 2060);
    assert.equal(nv.stats().depth, 1);
    nv.push(env(2032, snap(30, 50, { index: 3 }), { rev: 1, ready: false }), 2090);
    assert.equal(nv.stats().depth, 1); assert.equal(nv.view(3000).mode, 'raw');
  });
  it('--interp=0 (thô): trả snapshot mới nhất ngay, như trước v0.5', () => {
    const nv = NS.createNetView({ interp: false }); feed(nv, 10, () => 30);
    assert.equal(nv.view(1e6).snap.bear.x, 100 + 9 * 4); assert.equal(nv.view(0).mode, 'raw');
  });
  it('gói cũ đến muộn bị bỏ (không reset); st lùi xa (server khởi động lại) → reset; snapshot trùng tick được thay thế', () => {
    const nv = NS.createNetView(); feed(nv, 20, () => 30);
    const d = nv.stats().depth; nv.push(env(300, snap(1, 50)), 5000); assert.equal(nv.stats().depth, d); assert.equal(nv.stats().resets, 1);   // 1 = lần reset đầu tiên khi nhận snapshot đầu
    nv.push(env(100, snap(5, 50)), 5000); assert.equal(nv.stats().depth, d);
    nv.push(env(-5000, snap(5, 50)), 5000); assert.equal(nv.stats().depth, 1);
    nv.push(env(-5000, snap(6, 50)), 5001); assert.equal(nv.stats().depth, 1); assert.equal(nv.latest().game.bear.x, 6);
  });
});

describe('createLinkSim (giả lập đường truyền)', () => {
  it('xác định theo seed; có thứ tự (gói sau không đến trước); RTT/2 mỗi chiều; mất gói chặn hàng', () => {
    const a = NS.createLinkSim({ rtt: 100, jitter: 30, loss: 0 }, 3), b = NS.createLinkSim({ rtt: 100, jitter: 30, loss: 0 }, 3);
    let last = 0;
    for (let i = 0; i < 200; i++) { const t = a.send('down', i * 16), u = b.send('down', i * 16); assert.equal(t, u); assert.ok(t >= last); assert.ok(t >= i * 16 + 50); assert.ok(t <= last + 1e9); last = t; }
    const l = NS.createLinkSim({ rtt: 100, jitter: 0, loss: 1 }, 1);
    assert.equal(l.send('up', 0), 50 + 150);
    assert.ok(l.send('up', 1) >= 200, 'gói sau bị chặn sau gói mất (HOL blocking)');
  });
});

describe('Predictor + engine.replay (dự đoán, thử nghiệm)', () => {
  it('replay từ snapshot khớp mô phỏng thật: cùng input → cùng kết quả sau n tick; không làm hỏng snapshot gốc', () => {
    const srv = createGame(undefined, LEVELS.findIndex((l) => l.id === 'T07')), cli = createClientEngine({ startIndex: LEVELS.findIndex((l) => l.id === 'T07') });
    srv.input('bear', [false, true, false], false, false); srv.input('tiger', [false, true, false], false, false);
    for (let i = 0; i < 100; i++) srv.step(1 / 120);
    const s = srv.snapshot(), frozen = JSON.stringify(s);
    // thật: Hổ nhảy rồi nhảy kép ở tick 5 và 20
    const real = createGame(undefined, LEVELS.findIndex((l) => l.id === 'T07'));
    real.input('bear', [false, true, false], false, false); real.input('tiger', [false, true, false], false, false);
    for (let i = 0; i < 100; i++) real.step(1 / 120);
    for (let i = 0; i < 60; i++) { real.input('tiger', [false, true, false], i === 5 || i === 20, false); real.step(1 / 120); }
    const sched = Array.from({ length: 60 }, (_, i) => (i === 5 || i === 20 ? [['tiger', [false, true, false], true, false]] : []));
    const out = cli.run('((s,n,sch)=>{replay(s,n,(i)=>sch[i],1/120);return JSON.parse(JSON.stringify(snapshot()));})')(s, 60, sched);
    assert.equal(JSON.stringify(s), frozen, 'snapshot gốc bị sửa');
    assert.equal(out.tiger.aj, 1); assert.equal(JSON.stringify(out.tiger), JSON.stringify(real.snapshot().tiger)); assert.equal(JSON.stringify(out.bear), JSON.stringify(real.snapshot().bear));
  });
  it('plan: input đã được server xác nhận không replay lại; input chưa xác nhận rơi đúng tick theo tuổi của nó', () => {
    const p = NS.createPredictor('bear');
    p.note({ seq: 1, t: 1000, held: [false, true, false], jump: false, skill: false });
    p.note({ seq: 2, t: 1090, held: [false, true, false], jump: true, skill: false });
    const e = env(900, snap(0, 0), { ack: { bear: 1, tiger: 0 } });
    const plan = p.plan(e, 1100, 900, 100);   // serverNow 900 + rtt 100 - st 900 = 100 ms ≈ 12 tick
    assert.equal(plan.n, 12);
    const all = Array.from({ length: plan.n }, (_, i) => plan.sched(i) || []).flat();
    assert.equal(all.length, 1); assert.equal(all[0][2], true);   // chỉ frame seq 2 (nhảy), không có seq 1
    assert.ok(plan.sched(plan.n - 1) && plan.sched(plan.n - 1).length === 1);   // tạo cách đây 10 ms ≈ 1 tick trước tick cuối
  });
  it('drop(rev): sau Retry / Restart, input đời cũ (server bỏ mà không tăng ack) không được replay vào màn mới', () => {
    const p = NS.createPredictor('bear');
    p.note({ seq: 1, t: 1000, held: [false, true, false], jump: true, skill: false, rev: 3 });
    p.note({ seq: 2, t: 1050, held: [false, false, false], jump: false, skill: false, rev: 4 });
    p.drop(4);
    assert.deepEqual(p.after(0).map((f) => f.seq), [2]);
    const all = (() => { const plan = p.plan(env(900, snap(0, 0), { ack: { bear: 0, tiger: 0 } }), 1100, 900, 100); return Array.from({ length: plan.n }, (_, i) => plan.sched(i) || []).flat(); })();
    assert.ok(all.every((x) => x[2] === false), 'cú nhảy đời cũ vẫn bị replay');
  });
});
