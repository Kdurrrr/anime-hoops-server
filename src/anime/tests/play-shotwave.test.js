// The made-shot wave (play/shotwave.js; parity shotwave.*; fx/shot draws it; the user's request 2026-12-05):
//   node tools/anime-test.mjs play-shotwave
// A made mid-range shot or three blows the opponents near the rim and near the shooter back. What it must show:
// one wave per made jump shot with the right class; opponents in reach displaced away (the rim's from the rim, the
// shooter's from him), his own team and the shooter untouched; every knockdown ends, in the court, and the restart
// (the inbound) goes on as before; no wave for a close shot or a miss; one class bigger at the buzzer; the same seed
// gives the same wave; the switch turns it off.
import { makeSim } from './harness.js';
import { P, override, clearOverrides, entry, keys, validate } from '../parity/index.js';
import { DEV } from '../balance.js';
import { teleport } from '../play/match.js';
import { SHOTWAVE_EV } from '../play/shotwave.js';
import { RAGDOLL_EV } from '../play/ragdoll.js';

const NO_STOP = { stopAtOver: false };
const brain = () => ({ read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false }) });
const r2 = (v) => +v.toFixed(2);

// a 2v2: the shooter D ft out, one defender under the rim, one in his face, his team-mate under the rim too
async function scene({ D = 25, mode = '2v2', clock = null, over = null, secs = 7, miss = false } = {}) {
  const sim = await makeSim({ seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true });
  if (over) { DEV.on = true; for (const [k, v] of Object.entries(over)) override(k, v); }
  try {
    const m = sim.play.match.start({ mode, sim, brainFor: brain });
    sim.match = m;
    sim.until(() => m.state === 'live', 5);
    sim.play.inbound?.reset?.();
    const me = m.teams[0][0], mate = m.teams[0][1], under = m.teams[1][0], face = m.teams[1][1];
    const h = m.hoopOf(me), c = h.rimCenter(), out = h.dir;
    teleport(me, c.x + out * D, c.y, out > 0 ? Math.PI : 0);
    teleport(under, c.x + out * 3, c.y + 1.5, 0);
    teleport(face, c.x + out * (D - 3), c.y + 0.5, 0);
    teleport(mate, c.x + out * 2.5, c.y - 3, 0);
    if (!me.ball) m.give(me, 'restart');
    sim.run(0.2, null, NO_STOP);
    // a sure shot (the whole aim error forgiven), or a shot at nothing for the miss
    if (!miss) sim.layer.status.apply(me, { id: 't.sure', family: 'sure', cat: 'buff', dur: 30, caps: { 'pp.shoot.aimAssist': { add: 1 } }, show: false });
    sim.run(0.05, null, NO_STOP);
    if (clock != null) m.clock = clock;
    const got = [], offs = [SHOTWAVE_EV, RAGDOLL_EV.START, RAGDOLL_EV.END].map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
    const before = new Map(m.players.map((p) => [p, { x: p.pos.x, y: p.pos.y }]));
    const score0 = [...m.score];
    const r = sim.play.shoot.begin(me, miss ? { aim: { x: c.x, y: c.y + 30 } } : {});
    let liveAgain = false, sawReset = false, errors = 0;
    try { sim.run(secs, () => { if (m.state === 'scoreReset') sawReset = true; if (sawReset && m.state === 'live') liveAgain = true; }, NO_STOP); } catch (e) { errors++; }
    offs.forEach((o) => o());
    const waves = got.filter((e) => e.type === SHOTWAVE_EV), w = waves[0] || null;
    const starts = got.filter((e) => e.type === RAGDOLL_EV.START), ends = got.filter((e) => e.type === RAGDOLL_EV.END);
    const B = sim.play.court?.bounds?.() ?? null;
    const res = {
      begin: !!r.ok, pts: m.score[0] - score0[0], waves: waves.length, cls: w?.cls ?? null, clutch: w?.clutch ?? null, intensity: w?.intensity ?? null,
      rim: w ? w.rim.affected.map((a) => ({ who: a.who.name, tier: a.tier, dist: r2(a.dist), away: r2((a.to.x - a.from.x) * (a.from.x - c.x) + (a.to.y - a.from.y) * (a.from.y - c.y)) })) : [],
      aura: w ? w.aura.affected.map((a) => ({ who: a.who.name, tier: a.tier, dist: r2(a.dist), away: r2((a.to.x - a.from.x) * (a.from.x - w.aura.pos.x) + (a.to.y - a.from.y) * (a.from.y - w.aura.pos.y)) })) : [],
      hit: w ? [...w.rim.affected, ...w.aura.affected].map((a) => a.who) : [],
      starts: starts.length, ends: ends.length, active: sim.play.ragdoll.active().length, liveAgain, errors: errors + sim.play.errors.length,
      state: m.state, holder: sim.holders?.()[0]?.name ?? null, me, mate, under, face, before, m, sig: w ? JSON.stringify({ cls: w.cls, seed: w.seed, rim: w.rim.affected.map((a) => [a.who.name, a.tier, r2(a.to.x), r2(a.to.y)]), aura: w.aura.affected.map((a) => [a.who.name, a.tier, r2(a.to.x), r2(a.to.y)]) }) : null,
      bounds: B,
    };
    m.stop(); sim.match = null;
    return res;
  } finally { clearOverrides(); DEV.on = false; sim.dispose(); }
}
const brief = (s) => ({ pts: s.pts, waves: s.waves, cls: s.cls, clutch: s.clutch, intensity: s.intensity, rim: s.rim, aura: s.aura, rag: [s.starts, s.ends, s.active], liveAgain: s.liveAgain, errors: s.errors });

export const tests = {
  async parity() {
    const mine = keys('shotwave.');
    const problems = validate().filter((x) => mine.some((k) => x.startsWith(k + ':')));
    const C = P('shotwave.class'), order = P('dunk.victimOrder');
    const classes = ['mid', 'three', 'deep'].every((k) => C[k] && C[k].rim.radius > 0 && C[k].aura.radius > 0 && order.includes(C[k].rim.top) && order.includes(C[k].aura.top));
    const grows = C.mid.rim.radius <= C.three.rim.radius && C.three.rim.radius <= C.deep.rim.radius && C.mid.i < C.three.i && C.three.i < C.deep.i;
    const ok = problems.length === 0 && mine.length >= 8 && mine.every((k) => entry(k).ev === 'adaptation' && entry(k).src) && classes && grows;
    return { ok, keys: mine.length, problems, classes, grows };
  },

  // a made three: one wave, the man under the rim pushed away from the rim, the man in his face pushed away from him,
  // the shooter and his team-mate untouched; everyone gets up; the game restarts
  async madeThree() {
    const s = await scene({ D: 25 });
    const hit = new Set(s.hit);
    const ok = s.begin && s.pts === 3 && s.waves === 1 && s.cls === 'three' && s.clutch === false
      && s.rim.length === 1 && s.rim[0].who === s.under.name && s.rim[0].away > 0 && s.rim[0].dist > 0.5
      && s.aura.length === 1 && s.aura[0].who === s.face.name && s.aura[0].away > 0 && s.aura[0].dist > 0.5
      && !hit.has(s.me) && !hit.has(s.mate)
      && s.starts === 2 && s.ends === 2 && s.active === 0 && s.liveAgain && s.errors === 0;
    return { ok, ...brief(s) };
  },

  // the classes: mid from 15 ft (2 points), nothing from 6 ft, deep from 27.5 ft, and no wave for a miss
  async classes() {
    const mid = await scene({ D: 15 }), close = await scene({ D: 6 }), deep = await scene({ D: 27.5 }), miss = await scene({ D: 20, miss: true, secs: 4 });
    const ok = mid.pts === 2 && mid.waves === 1 && mid.cls === 'mid' && close.pts === 2 && close.waves === 0 && close.starts === 0
      && deep.pts === 3 && deep.waves === 1 && deep.cls === 'deep' && deep.intensity > mid.intensity
      && miss.pts === 0 && miss.waves === 0 && miss.starts === 0
      && [mid, close, deep, miss].every((x) => x.errors === 0 && x.active === 0);
    return { ok, mid: brief(mid), close: brief(close), deep: brief(deep), miss: brief(miss) };
  },

  // at the buzzer the wave is one class bigger and stronger
  async buzzerIsBigger() {
    const plain = await scene({ D: 15 }), late = await scene({ D: 15, clock: 1.2, secs: 5 });
    const ok = plain.cls === 'mid' && late.waves === 1 && late.cls === 'three' && late.clutch === true && late.intensity > plain.intensity && late.errors === 0;
    return { ok, plain: brief(plain), late: brief(late) };
  },

  // the same seed gives the same wave; the switch turns it off (and the basket still counts)
  async deterministicAndSwitch() {
    const a = await scene({ D: 25 }), b = await scene({ D: 25 }), off = await scene({ D: 25, over: { 'shotwave.on': false } });
    const ok = !!a.sig && a.sig === b.sig && off.pts === 3 && off.waves === 0 && off.starts === 0 && off.liveAgain;
    return { ok, same: a.sig === b.sig, sig: a.sig, off: brief(off) };
  },
};
