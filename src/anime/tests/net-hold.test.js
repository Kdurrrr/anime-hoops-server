// The room's cinematic holds (directive 09, A03; net/hold.js): the hold lengths are the Styles' authored cinematic
// lengths (checked here against each Style's own config, so a retuned cinematic can't silently desync the hold), and
// the hold rule itself - an Awakening or a sim timeline's hold starts on the tick after the one that earned it, lasts
// exactly its ticks, and during it nothing steps.
import { createHolds, AWAKEN_HOLD, ticksOf, TICK_RATE } from '../net/hold.js';
import { AWAKEN as FLASH } from '../styles/flash/config.js';
import { AWAKEN as GIANT } from '../styles/giant/config.js';
import { AWAKEN as COPYCAT } from '../styles/copycat/config.js';
import { AWAKEN as PHANTOM } from '../styles/phantom/config.js';
import LOCK from '../styles/lock/config.js';
import { CFG as SNIPER } from '../styles/sniper/config.js';
import { DUR as JACKPOT } from '../styles/jackpot/cine.js';

const fakeBus = () => { const L = new Map(); return { on(k, f) { (L.get(k) || L.set(k, []).get(k)).push(f); return () => L.get(k).splice(L.get(k).indexOf(f), 1); }, emit(k, e) { for (const f of [...(L.get(k) || [])]) f(e); } }; };

export const tests = {
  // the table matches the Styles' configs (the Emperor: the awakening template's default phases, 3.2 s)
  lengths: () => {
    const want = {
      'flash.iAmSpeed': FLASH.cine, 'giant.awaken': GIANT.cine, 'copycat.perfectCopy': COPYCAT.cine, 'phantom.vanishingPoint': PHANTOM.cine,
      'lock.onlyDefender': LOCK.awaken.cine, 'sniper.starAlignment': SNIPER.awaken.cineDur, 'jackpot.allIn': JACKPOT, 'emperor.awaken': 0.45 + 0.7 + 0.7 + 0.5 + 0.85,
    };
    const bad = Object.entries(want).filter(([k, v]) => Math.abs((AWAKEN_HOLD[k] ?? -1) - v) > 1e-9);
    return { ok: bad.length === 0 && TICK_RATE === 60, bad, ticks: Object.fromEntries(Object.entries(AWAKEN_HOLD).map(([k, v]) => [k, ticksOf(v)])) };
  },
  // the rule: earned on tick T -> held ticks T+1 .. T+n (take() true exactly n times), then steps again; a timeline's
  // hold counts once, when the (headless) director marks it done; two in one tick add up
  rule: () => {
    const bus = fakeBus(), tls = [];
    const director = { play: (def) => { const tl = { name: def.name, holds: def.holds.map((d) => ({ dur: d, done: false })), members: def.members, ended: false }; tls.push(tl); return tl; } };
    const H = createHolds({ bus, director });
    const who = { name: 'x' };
    let held = 0;
    // tick 10 earns an awakening
    bus.emit('awaken:start', { who, cine: 'flash.iAmSpeed' });
    if (H.take(10)) held++;            // (not yet: it starts after the tick that earned it)
    H.after(10);
    const startTick = H.state.startTick, total = H.state.total, involved = H.involves(who), other = H.involves({});
    let t = 11; while (H.take(t)) { held++; t++; }
    const end = t;
    // a timeline: hold 0.5 s, done on tick 300 -> held from 301
    const tl = director.play({ name: 'chain', holds: [0.5], members: [who] });
    H.after(299);
    const before = H.state.left;
    tl.holds[0].done = true; H.after(300);
    const tlTicks = H.state.left, inTl = H.inTimeline(who);
    H.after(301);                      // (counted once)
    const once = H.state.left === tlTicks;
    H.dispose();
    return {
      ok: held === ticksOf(3.6) && startTick === 11 && total === 216 && end === 11 + 216 && involved && !other && before === 0 && tlTicks === 30 && once && inTl,
      held, startTick, end, tlTicks,
    };
  },
};
