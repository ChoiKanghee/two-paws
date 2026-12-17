'use strict';
// Lời giải World 4 (W4-01 … W4-05) bằng input thật (tick 1/120 s), cùng kiểu tests/helpers/w2-solutions.js và w3-solutions.js:
// mỗi màn là một mảng hàm khu zones[k](d) chạy khu k từ lúc vừa vào khu; mỗi lúc chỉ một nhân vật nhận phím (chạy được cả Driver coop và Driver { solo: true }).
// World 4 dựng từ các MẪU KHU dùng chung (levels.js w4Mud, w4Valve …) nên lời giải cũng theo mẫu: TPL ghi mẫu của từng khu, mọi chỉ số
// (cần gạt, nút, obstacle, hộp) tìm theo vị trí trong khu — không viết cứng. Đáp án random hóa đọc từ biến thể của lượt (snapshot.pv).
// opt.extras: nhặt cả hoa sen / rương / kho báu; opt.mini(d): chơi mini game ở khu có biển vào (trước khi qua trạm cuối khu đó).
const assert = require('node:assert/strict');
const { Z, kit } = require('./w2-solutions');
const LEVELS = require('../../public/levels.js');

const BW = 62, TW = 40;
const got = (id) => (s) => !!s.ledger.got[id];
const varOf = (s, o) => { const v = o && o.vary ? (s.pv || {})[o.vkey || o.id] || 0 : 0; return v ? { ...o, ...o.vary[v - 1] } : o; };
const inZ = (k, x) => x >= Z(k, 0) && x < Z(k, 960);
// chỉ số obstacle loại `type` trong khu k (thứ tự khai báo); latch theo khu của biểu thức `on`
function obsIn(L, k, type) {
  const at = (c) => (c.a ? c.a[0] : c.src ? c.src[0] : c.x);
  const res = [];
  L.obstacles.forEach((c, i) => {
    if (c.type !== type) return;
    let x = at(c);
    if (type === 'latch') { const m = /([op])(\d+)/.exec(c.on); x = m[1] === 'o' ? at(L.obstacles[+m[2]]) : L.pads[+m[2]].x; }
    if (inZ(k, x)) res.push(i);
  });
  return res;
}
const padIn = (L, k, label) => L.pads.findIndex((p) => inZ(k, p.x) && p.label === label);
const leverIn = (L, k) => L.levers.findIndex((p) => inZ(k, p.x));
const boxIn = (L, k) => L.boxes.findIndex((b) => inZ(k, b.x));
const lotusOf = (L, k, who) => L.items.find((it) => it.kind === 'lotus' && it.who === who && inZ(k, it.x));
const itemIn = (L, k, kind) => L.items.find((it) => it.kind === kind && it.who === 'both' && inZ(k, it.x));
const FLOW_ANS = ['trên-phải', 'trên-trái', 'dưới-trái', 'dưới-phải'];

// Mẫu khu của từng màn (khớp levels.js)
const TPL = {
  'W4-01': ['mud', 'bridge', 'cargo', 'sunken', 'valve', 'raft', 'mini', 'camp'],
  'W4-02': ['valve', 'lift', 'flow', 'raftCargo', 'sluice', 'mini', 'sunken', 'camp'],
  'W4-03': ['raft', 'flow', 'sunken', 'cargoOpt', 'tide', 'lift', 'mini', 'sluice', 'camp'],
  'W4-04': ['mud', 'rising', 'cargo', 'valve', 'flow', 'lift', 'mini', 'sluice', 'camp'],
  'W4-05': ['mud', 'sunken', 'valve', 'flow', 'cargoOpt', 'raftCargo', 'tide', 'mini', 'sluice', 'camp'],
};

function solver(id) {
  const L = LEVELS.find((l) => l.id === id), tpl = TPL[id];
  return (opt = {}) => {
    const K = kit(), { walk, wait, tigerDJ, tigerJump, bearJump, bearOn, tigerOn, station, hop, enterPad } = K;
    const stops = [...L.cp.map((x, i) => ({ x, kind: 'cp', i })), ...(L.pass || []).map((x, i) => ({ x, kind: 'pass', i }))].sort((a, b) => a.x - b.x);
    const end = (d, k) => station(d, k, stops[k].kind, stops[k].i);
    const bearHop = (d, what) => { d.hold('', '', 0.01, true); wait(d, (s) => s.bear.grounded, what, 2); };
    const tigerHop = (d, what) => tigerJump(d, '', (s) => s.tiger.grounded, what);
    // Hổ trèo lên đầu Gấu (Gấu đứng yên): tới đúng tâm Gấu rồi nhảy thẳng
    const mount = (d) => {
      walk(d, 'tiger', d.s.bear.x + BW / 2, 'Hổ tới chỗ Gấu', { hopOn: false, tol: 3 });
      tigerJump(d, '', (s) => s.riding, 'Hổ ngồi lên đầu Gấu');
    };
    // đứng lên nút xoay k (bệ ở độ cao y) rồi nhảy tại chỗ tới đúng nấc
    const dialTo = (d, who, i, want, what) => {
      d.hold('', '', 0.05);
      for (let n = 0; n < 4 && d.s.ob[i].v !== want; n++) {
        d.hold('', '', 0.01, who === 'bear', who === 'tiger');
        wait(d, (s) => s[who].grounded, `${what}: đáp lại nút xoay`, 2);
        d.hold('', '', 0.02);
      }
      assert.equal(d.s.ob[i].v, want, `${what}: nút xoay ${i} không tới nấc ${want}`);
    };
    const dialAt = (d, who, i, want, what) => {
      if (d.s.ob[i].v === want) return;
      const c = varOf(d.s, L.obstacles[i]);
      if (who === 'tiger' && (c.y ?? 400) < 265) {   // bục cao quá nhảy thường: đứng ngay dưới rồi nhảy kép
        walk(d, 'tiger', c.x + c.w / 2, what + ' (dưới bục)', { hopOn: false, stop: (s) => s.tiger.grounded && K.tf(s) > 399 && Math.abs(s.tiger.x + TW / 2 - c.x - c.w / 2) < 3 });
        tigerDJ(d, '', tigerOn(c.y), what + ': nhảy kép lên bục', 0.3);
      } else enterPad(d, who, { x: c.x, w: c.w, y: c.y }, what);
      dialTo(d, who, i, want, what);
    };
    const T = {
      mud(d, k) {
        const lv = leverIn(L, k), lvX = L.levers[lv].x + 16, tl = lotusOf(L, k, 'tiger');
        walk(d, 'bear', Z(k, 60), 'Gấu tới mép bùn', { hopOn: false });
        mount(d);
        walk(d, 'bear', Z(k, 450), 'Gấu cõng Hổ lội bùn tới dưới cành cao', { hopOn: false });
        tigerDJ(d, '', tigerOn(110), 'Hổ nhảy kép từ đầu Gấu lên cành cao', 0.3);
        if (opt.extras) walk(d, 'tiger', tl.x, 'Hổ lấy hoa sen trên cành', { hopOn: false, stop: got(tl.id) });
        walk(d, 'tiger', lvX, 'Hổ gạt CỔNG ĐẦM', { hopOn: false, stop: (s) => s.lv[lv] });
        wait(d, (s) => s.lv[lv], 'cổng đầm mở', 1);
        walk(d, 'tiger', Z(k, 815), 'Hổ ra cuối cành', { hopOn: false, stop: (s) => s.tiger.x > Z(k, 800) });
        wait(d, (s) => s.tiger.grounded, 'Hổ đáp sau bờ đá', 2);
        walk(d, 'bear', Z(k, 815), 'Gấu lội hết bùn, nhảy lên bờ đá', { hopOn: true, max: 15 });
        end(d, k);
      },
      bridge(d, k) {
        const lv = leverIn(L, k), pb = padIn(L, k, 'NÚT CẦU');
        walk(d, 'bear', Z(k, 125), 'Gấu đứng NÚT CẦU', { hopOn: false });
        wait(d, (s) => s.pad[pb], 'cầu gỗ nổi', 0.5);
        if (opt.extras) { walk(d, 'tiger', Z(k, 490), 'Hổ giữa cầu', { hopOn: false }); tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); }
        walk(d, 'tiger', Z(k, 861), 'Hổ qua cầu gạt CHỐT CẦU', { hopOn: false, stop: (s) => s.lv[lv] });
        wait(d, (s) => s.lv[lv], 'chốt cầu', 1);
        walk(d, 'bear', Z(k, 875), 'Gấu qua cầu', { hopOn: false });
        if (opt.extras) { bearHop(d, 'Gấu nhảy lấy hoa sen'); assert.ok(got(lotusOf(L, k, 'bear').id)(d.s)); }
        end(d, k);
      },
      cargo(d, k) {
        const b = boxIn(L, k), lv = leverIn(L, k);
        walk(d, 'bear', Z(k, 170), 'Gấu tới sau thùng', { hopOn: false });
        d.until('R', '', (s) => s.xb[b].x >= Z(k, 589), 'Gấu đẩy thùng qua bùn vào ĐẶT THÙNG', { max: 12 });
        walk(d, 'tiger', Z(k, 765), 'Hổ tới dưới bục cao', { hopOn: true, max: 15 });
        tigerDJ(d, '', (s) => s.lv[lv] && s.tiger.grounded, 'Hổ nhảy kép lên bục gạt CỔNG ĐẦM', 0.3);
        if (opt.extras) { tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); }
        walk(d, 'bear', Z(k, 780), 'Gấu trèo qua thùng và bờ đá', { hopOn: true });
        end(d, k);
      },
      cargoOpt(d, k) {
        const b = boxIn(L, k), ch = itemIn(L, k, 'chest');
        if (opt.extras) {
          walk(d, 'bear', Z(k, 120), 'Gấu tới sau thùng', { hopOn: false });
          d.until('R', '', (s) => s.xb[b].x >= Z(k, 459), 'Gấu đẩy thùng vào ĐẶT THÙNG', { max: 12 });
          walk(d, 'tiger', Z(k, 590), 'Hổ dưới bậc gỗ', { hopOn: true, max: 15 });
          tigerJump(d, '', tigerOn(330), 'Hổ lên bậc gỗ');
          tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1);
          hop(d, 'tiger', 'R', 0.3, tigerOn(270), 'Hổ lên sàn hốc');
          walk(d, 'tiger', Z(k, 770), 'Hổ vào hốc kho báu', { hopOn: false });
          walk(d, 'bear', Z(k, 590), 'Gấu dưới bậc gỗ', { hopOn: true });
          bearJump(d, '', bearOn(330), 'Gấu lên bậc gỗ');
          hop(d, 'bear', 'R', 0.35, bearOn(270), 'Gấu lên sàn hốc');
          walk(d, 'bear', Z(k, 730), 'Gấu cạnh rương', { hopOn: false, stop: got(ch.id) });
          wait(d, got(ch.id), 'cùng mở kho báu', 1);
          walk(d, 'bear', Z(k, 600), 'Gấu ra khỏi hốc', { hopOn: false });
          walk(d, 'bear', Z(k, 545), 'Gấu xuống', { hopOn: false, stop: (s) => s.bear.grounded && K.bf(s) > 399 });
          walk(d, 'tiger', Z(k, 600), 'Hổ ra khỏi hốc', { hopOn: false });
        }
        end(d, k);
      },
      sunken(d, k) {
        const fr = obsIn(L, k, 'fragile'), pat = varOf(d.s, L.obstacles[fr[0]]).ans, map = !L.obstacles[fr[0]].probe;
        if (map) {
          walk(d, 'tiger', Z(k, 85), 'Hổ dưới chòi', { hopOn: false });
          tigerDJ(d, '', tigerOn(170), 'Hổ lên chòi đọc bản đồ', 0.3);
          if (opt.extras) { tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); }
        }
        const xs = [180, 345, 510, 675], pil = [300, 465, 630], on = (y) => (s) => s.bear.grounded && Math.abs(K.bf(s) - y) < 2;
        walk(d, 'bear', Z(k, 155), 'Gấu lên bậc', { hopOn: true });
        for (let j = 0; j < 4; j++) {
          const up = pat[j] === 'T';
          if (up) hop(d, 'bear', 'R', 0.25, on(290), `Gấu lên tầng trên đoạn ${j + 1}`);
          else walk(d, 'bear', Z(k, xs[j] + 60), `Gấu xuống tầng dưới đoạn ${j + 1}`, { hopOn: false });
          walk(d, 'bear', Z(k, j < 3 ? pil[j] + 22 : 840), j < 3 ? `Gấu sang gốc cây ${j + 1}` : 'Gấu lên bờ', { hopOn: !up });
        }
        if (map) walk(d, 'tiger', Z(k, 160), 'Hổ xuống chòi', { hopOn: true });
        walk(d, 'tiger', Z(k, 840), 'Hổ qua hồ (ván chịu được Hổ)', { hopOn: true });
        end(d, k);
      },
      valve(d, k) {
        const [a, b, c] = obsIn(L, k, 'dial'), lt = obsIn(L, k, 'latch')[0], pat = varOf(d.s, L.obstacles[lt]).ans;
        dialAt(d, 'bear', a, pat[0] === 'M' ? 1 : 0, 'van A');
        dialAt(d, 'bear', b, pat[1] === 'M' ? 1 : 0, 'van B');
        dialAt(d, 'tiger', c, pat[2] === 'M' ? 1 : 0, 'van C');
        wait(d, (s) => s.ob[lt].out, 'đúng bảng van: cửa cống mở', 1);
        if (opt.extras) {
          const tl = lotusOf(L, k, 'tiger'), bl = lotusOf(L, k, 'bear');
          walk(d, 'tiger', tl.x, 'Hổ dưới hoa sen', { hopOn: false, stop: (s) => s.tiger.grounded && K.tf(s) > 399 && Math.abs(s.tiger.x + TW / 2 - tl.x) < 3 });
          tigerDJ(d, '', (s) => s.tiger.grounded, 'Hổ nhảy kép lấy hoa sen', 0.3); wait(d, got(tl.id), 'hoa sen 🐯', 0.1);
          walk(d, 'bear', bl.x, 'Gấu dưới hoa sen', { hopOn: false, stop: (s) => s.bear.grounded && K.bf(s) > 399 && Math.abs(s.bear.x + BW / 2 - bl.x) < 3 });
          bearHop(d, 'Gấu nhảy lấy hoa sen'); wait(d, got(bl.id), 'hoa sen 🐻', 0.1);
        }
        end(d, k);
      },
      flow(d, k) {
        const [d1, d2] = obsIn(L, k, 'dial'), bm = obsIn(L, k, 'beam')[0], ans = varOf(d.s, L.obstacles[bm]).ans, j = FLOW_ANS.indexOf(ans);
        const w1 = j >= 2 ? 1 : 0, w2 = j % 2;
        dialAt(d, 'bear', d1, w1, 'ngã ống dưới');
        walk(d, 'tiger', Z(k, 565), 'Hổ dưới bục', { hopOn: false });
        if (d.s.ob[d2].v !== w2) { tigerDJ(d, '', tigerOn(200), 'Hổ nhảy kép lên ngã ống trên', 0.3); dialTo(d, 'tiger', d2, w2, 'ngã ống trên'); }
        wait(d, (s) => s.ob[bm].ok, `nước tới bánh xe (${ans})`, 1);
        if (opt.extras) {
          const tl = lotusOf(L, k, 'tiger'), bl = lotusOf(L, k, 'bear');
          if (!(d.s.tiger.grounded && K.tf(d.s) < 201)) tigerDJ(d, '', tigerOn(200), 'Hổ lên bục', 0.3);
          tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(tl.id), 'hoa sen 🐯', 0.1);
          walk(d, 'bear', bl.x, 'Gấu dưới hoa sen', { hopOn: false, stop: (s) => s.bear.grounded && K.bf(s) > 399 && Math.abs(s.bear.x + BW / 2 - bl.x) < 3 });
          bearHop(d, 'Gấu nhảy lấy hoa sen'); wait(d, got(bl.id), 'hoa sen 🐻', 0.1);
        }
        end(d, k);
      },
      raft(d, k) {
        const r = obsIn(L, k, 'mover')[0], lv = leverIn(L, k), drift = L.obstacles[r].mode === 'auto';
        walk(d, 'bear', Z(k, 60), 'Gấu tới bến', { hopOn: false });
        mount(d);
        if (drift) wait(d, (s) => s.ob[r].t === 0 && s.ob[r].wait > 0.8, 'bè trôi về bến gần, đang đỗ', 15);
        walk(d, 'bear', Z(k, 205), 'Gấu cõng Hổ bước lên bè', { hopOn: false });
        wait(d, (s) => s.ob[r].t === 1, 'bè sang bờ xa', 12);
        walk(d, 'bear', Z(k, 785), 'Gấu lên bờ xa', { hopOn: false });
        tigerJump(d, '', tigerOn(180), 'Hổ nhảy từ đầu Gấu lên bục CHỐT BẾN');
        walk(d, 'tiger', Z(k, 756), 'Hổ gạt CHỐT BẾN', { hopOn: false, stop: (s) => s.lv[lv] });
        if (opt.extras) { tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); assert.ok(got(lotusOf(L, k, 'bear').id)(d.s), 'hoa sen 🐻 trên đường bè'); }
        end(d, k);
      },
      raftCargo(d, k) {
        const r = obsIn(L, k, 'mover')[0], lv = leverIn(L, k), b = boxIn(L, k);
        walk(d, 'tiger', Z(k, 178), 'Hổ đứng trên thùng sát mép hồ', { hopOn: true, stop: (s) => s.tiger.grounded && K.tf(s) < 351 && s.tiger.x + TW / 2 > Z(k, 172) });
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.4); d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.1); d.hold('', 'R', 0.01, false, false, false, true);
        d.until('', 'R', (s) => s.tiger.grounded, 'Hổ nhảy kép + Dash qua hồ', { max: 3 });
        assert.ok(d.s.tiger.x > Z(k, 640), 'Hổ chưa qua hồ');
        walk(d, 'tiger', Z(k, 696), 'Hổ gạt NHỔ NEO', { hopOn: false, stop: (s) => s.lv[lv] });
        walk(d, 'tiger', Z(k, 870), 'Hổ trèo qua bờ cao', { hopOn: true });
        walk(d, 'bear', Z(k, 120), 'Gấu sau thùng', { hopOn: false });
        d.until('R', '', (s) => s.xb[b].x >= Z(k, 275), 'Gấu đẩy thùng lên bè', { max: 6 });
        wait(d, (s) => s.ob[r].t === 1, 'bè chở Gấu + thùng sang bờ xa', 12);
        d.until('R', '', (s) => s.xb[b].x >= Z(k, 749), 'Gấu đẩy thùng lên bờ, sát vách', { max: 8 });
        walk(d, 'bear', Z(k, 860), 'Gấu trèo thùng lên bờ cao', { hopOn: true });
        if (opt.extras) for (const who of ['bear', 'tiger']) assert.ok(got(lotusOf(L, k, who).id)(d.s), 'hoa sen ' + who);
        end(d, k);
      },
      lift(d, k) {
        const tk = obsIn(L, k, 'tank')[0];
        walk(d, 'tiger', Z(k, 360), 'Hổ xuống phao trong giếng', { hopOn: false });
        walk(d, 'bear', Z(k, 220), 'Gấu đứng BƠM NƯỚC', { hopOn: false });
        wait(d, (s) => s.ob[tk].out, 'nước dâng, phao đưa Hổ lên', 8);
        if (opt.extras) { tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); }
        walk(d, 'tiger', Z(k, 480), 'Hổ lên bờ cao', { hopOn: false });
        walk(d, 'bear', Z(k, 260), 'Gấu rời BƠM NƯỚC (nước rút)', { hopOn: false });
        wait(d, (s) => s.ob[tk].lv > 459, 'phao về đáy giếng', 8);
        walk(d, 'bear', Z(k, 360), 'Gấu bước xuống phao', { hopOn: false });
        walk(d, 'tiger', Z(k, 630), 'Hổ đứng BƠM NƯỚC trên bờ', { hopOn: false });
        wait(d, (s) => s.ob[tk].out, 'nước dâng, phao đưa Gấu lên', 8);
        walk(d, 'bear', Z(k, 560), 'Gấu lên bờ cao', { hopOn: false });
        end(d, k);
      },
      tide(d, k) {
        const w = obsIn(L, k, 'wind')[0], lv = leverIn(L, k), hold = !!L.obstacles[w].on;
        const rock = (x) => ({ x: Z(k, x), w: 50, y: 320 });
        walk(d, 'tiger', Z(k, 110), 'Hổ ở bờ, trước dòng xiết', { hopOn: false });
        hop(d, 'tiger', 'R', 0.7, tigerOn(320), 'Hổ nhảy lên tảng đá 1');
        enterPad(d, 'tiger', rock(430), 'Hổ nhảy lên tảng đá 2');
        if (hold) wait(d, (s) => !s.ob[w].on, 'Hổ CHẶN DÒNG', 1);
        walk(d, 'bear', Z(k, 760), 'Gấu lội qua dòng nước', { hopOn: false, max: 25 });
        enterPad(d, 'tiger', rock(590), 'Hổ nhảy lên tảng đá 3');
        enterPad(d, 'tiger', { x: Z(k, 730), w: 80, y: 190 }, 'Hổ nhảy lên bục cần gạt bờ xa');
        walk(d, 'tiger', Z(k, 766), 'Hổ gạt cần', { hopOn: false, stop: (s) => s.lv[lv] });
        if (opt.extras) for (const who of ['bear', 'tiger']) assert.ok(got(lotusOf(L, k, who).id)(d.s), 'hoa sen ' + who);
        end(d, k);
      },
      rising(d, k) {
        const tk = obsIn(L, k, 'tank')[0], lv = leverIn(L, k), tl = lotusOf(L, k, 'tiger'), bl = lotusOf(L, k, 'bear');
        walk(d, 'bear', Z(k, 120), 'Gấu đứng VAN XẢ bờ gần', { hopOn: false });
        wait(d, (s) => s.ob[tk].lv > 399.5, 'nước rút hết', 4);
        if (opt.extras) {
          walk(d, 'tiger', Z(k, 545), 'Hổ trước gò cao', { hopOn: true });
          hop(d, 'tiger', 'R', 0.2, tigerOn(330), 'Hổ lên gò'); walk(d, 'tiger', tl.x, 'Hổ dưới hoa sen', { hopOn: false });
          tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(tl.id), 'hoa sen 🐯', 0.1);
        }
        walk(d, 'tiger', Z(k, 802), 'Hổ qua đầm tới VAN XẢ bờ xa', { hopOn: true });
        walk(d, 'bear', bl.x, 'Gấu qua đầm', { hopOn: true, stop: opt.extras ? null : (s) => s.bear.x > Z(k, 700) });
        if (opt.extras && !got(bl.id)(d.s)) { bearHop(d, 'Gấu nhảy lấy hoa sen'); wait(d, got(bl.id), 'hoa sen 🐻', 0.1); }
        walk(d, 'bear', Z(k, 790), 'Gấu tới VAN XẢ bờ xa', { hopOn: true });
        walk(d, 'tiger', Z(k, 735), 'Hổ dưới bục CỬA ĐÊ', { hopOn: false });
        tigerDJ(d, '', (s) => s.lv[lv] && s.tiger.grounded, 'Hổ nhảy kép lên bục gạt CỬA ĐÊ', 0.3);
        end(d, k);
      },
      sluice(d, k) {
        const [inl, link] = obsIn(L, k, 'dial'), [t1, t2] = obsIn(L, k, 'tank'), lt = obsIn(L, k, 'latch')[0];
        const want = varOf(d.s, L.obstacles[link]).ok;
        walk(d, 'tiger', Z(k, 75), 'Hổ dưới VAN VÀO', { hopOn: false });
        tigerDJ(d, '', tigerOn(190), 'Hổ nhảy lên VAN VÀO', 0.3);
        dialTo(d, 'tiger', inl, 0, 'đóng VAN VÀO');
        walk(d, 'bear', Z(k, 120), 'Gấu đứng XẢ BUỒNG 1', { hopOn: false });
        wait(d, (s) => s.ob[t1].lv > 459.5, 'buồng 1 cạn', 4);
        walk(d, 'tiger', Z(k, 465), 'Hổ qua buồng 1 sang đảo giữa', { hopOn: true });
        if (opt.extras) { tigerDJ(d, '', tigerOn(200), 'Hổ lên bục SƠ ĐỒ CỐNG', 0.3); tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); }
        walk(d, 'bear', Z(k, 385), 'Gấu xuống buồng 1 cạn, trèo lên đảo, bước lên LIÊN KẾT', { hopOn: true });
        dialTo(d, 'bear', link, want, 'xoay LIÊN KẾT theo sơ đồ');
        walk(d, 'bear', Z(k, 480), 'Gấu ra mép đảo', { hopOn: false });
        walk(d, 'tiger', Z(k, 505), 'Hổ ra mép đảo', { hopOn: false, stop: (s) => s.tiger.grounded && K.tf(s) > 399 && s.tiger.x > Z(k, 480) });
        tigerJump(d, 'R', (s) => s.tiger.grounded && s.tiger.x > Z(k, 700), 'Hổ nhảy qua buồng 2');
        walk(d, 'tiger', Z(k, 725), 'Hổ đứng NẠP BUỒNG 2', { hopOn: false });
        wait(d, (s) => s.ob[t2].out, 'buồng 2 đầy, phao nổi ngang mặt đất', 6);
        walk(d, 'bear', Z(k, 780), 'Gấu đi trên phao tới CHỐT 🐻', { hopOn: false });
        walk(d, 'tiger', Z(k, 790), 'Hổ dưới CHỐT 🐯', { hopOn: false });
        tigerDJ(d, '', (s) => s.tiger.grounded && K.tf(s) < 251, 'Hổ nhảy lên CHỐT 🐯', 0.3);
        wait(d, (s) => s.ob[lt].out, 'hai chốt: cửa cống mở', 1);
        end(d, k);
      },
      mini(d, k) {
        if (opt.extras) {
          const tl = lotusOf(L, k, 'tiger'), bl = lotusOf(L, k, 'bear'), ch = itemIn(L, k, 'chest');
          walk(d, 'tiger', tl.x, 'Hổ dưới hoa sen', { hopOn: false }); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy hoa sen'); wait(d, got(tl.id), 'hoa sen 🐯', 0.1);
          walk(d, 'tiger', tl.x + 120, 'Hổ tránh chỗ Gấu nhảy', { hopOn: false });
          walk(d, 'bear', bl.x, 'Gấu dưới hoa sen', { hopOn: false }); bearHop(d, 'Gấu nhảy lấy hoa sen'); wait(d, got(bl.id), 'hoa sen 🐻', 0.1);
          if (ch) {
            walk(d, 'tiger', Z(k, 660), 'Hổ trước bè gỗ', { hopOn: false }); hop(d, 'tiger', 'R', 0.35, tigerOn(330), 'Hổ lên bè gỗ', 0.1); walk(d, 'tiger', Z(k, 790), 'Hổ cạnh rương', { hopOn: false });
            walk(d, 'bear', Z(k, 650), 'Gấu trước bè gỗ cao', { hopOn: false }); bearJump(d, 'R', bearOn(330), 'Gấu lên bè gỗ'); walk(d, 'bear', Z(k, 745), 'Gấu cạnh rương', { hopOn: false, stop: got(ch.id) });
            wait(d, got(ch.id), 'mở rương chung', 1);
          }
        }
        if (opt.mini) opt.mini(d);
        end(d, k);
      },
      camp(d, k) { K.goal(d, Z(k, 820)); },
    };
    return { zones: tpl.map((t, k) => (d) => T[t](d, k)), kit: K };
  };
}

module.exports = { Z, TPL, obsIn, padIn, leverIn, boxIn, varOf, w4_01: solver('W4-01'), w4_02: solver('W4-02'), w4_03: solver('W4-03'), w4_04: solver('W4-04'), w4_05: solver('W4-05') };
