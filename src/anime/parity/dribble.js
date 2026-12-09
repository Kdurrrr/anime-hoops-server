// Parity: dribble charges and the evasive dribble (A3 owns this file; directive §8). Seeded 2026-12-04 from
// docs/research/bbz-parity-seed.md and bbz-gameplay.md §5-§6, each entry keeping the research's evidence tag;
// 'provisional' only where the research gives nothing. estimate / unknown / provisional are not B:Z values
// (parity/index.js isProvisional). Format and rules: parity/index.js. Units: 'court' = fraction of the 94 ft court
// length; one body width is about 2 ft. play/dribble.js reads every value here; docs/anime/play-move.md explains them.
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });
const prov = (v, unit, note = '') => ({ v, unit, ev: 'provisional', src: '', note });

export default {
  // ---- charges
  'dribble.charges':        e(3, 'count', 'official', 'Ip16 1:44 hint "dribble 3 times"; zones 4, 777 jackpot 5 (YlSS 0:27, WS Spider update)', 'raised through pp.dribble.charges'),
  // refill: a TIMER, not a per-possession budget. All charges come back at once, regen.empty / regen.partial seconds
  // after the trigger event (regen.trigger). No event refills them (refresh table) unless research shows one.
  'dribble.regen.trigger':  e('lastDribble', 'enum', 'observed', 'YlSS 0:46.2-0:50.25', "the timer restarts at: 'lastDribble' (every dribble) | 'empty' (a partial timer runs from the first dribble; the dribble that empties the bar restarts it)"),
  'dribble.regen.mode':     e('allAtOnce', 'enum', 'observed', 'YlSS 0:50.25 (bar snaps white)', "'allAtOnce' | 'perCharge' (one charge per regen.partial)"),
  'dribble.regen.empty':    e(4.0, 's', 'observed', 'YlSS 0:46.2 last dribble -> 0:50.25 full', 'from empty, after the trigger'),
  'dribble.regen.partial':  e(3.0, 's', 'estimate', 'YlSS 1:08.0-1:11.25 (the bar hid; the refill itself is not seen)', 'after 1-2 dribbles'),
  'dribble.refresh':        e({ catch: false, steal: false, recover: false, wall: false, score: false, possession: false, ability: false, awaken: false, restart: false }, 'table', 'estimate', 'bbz-parity-seed: no source says otherwise; roonby: pass to teammates "who have dribbles left"', 'events that refill at once; all off = time regen only'),
  // ---- displacement, by direction relative to the aim (B:Z: relative to the camera / shift lock)
  'dribble.dist.forward':   e(0.064, 'court', 'estimate', 'eekyMZ 2:19.9-2:20.5 (one centre-circle radius); YlSS 0:44.5-0:46.7 (3 dribbles half line to arc)', '6 ft'),
  'dribble.dist.back':      e(0.085, 'court', 'estimate', 'eekyMZ 2:05 narrator: backward goes farthest', '8 ft'),
  'dribble.dist.side':      e(0.074, 'court', 'estimate', 'eekyMZ 2:05-2:26 narrator: between forward and back', '7 ft'),
  'dribble.dist.diag':      e(0.069, 'court', 'estimate', 'directive §8.3: diagonals no longer than cardinals', '6.5 ft, and never more than the longer of its two neighbours'),
  // no direction held: B:Z unknown (bbz-gameplay §19.4). 'forward' (along the aim) | 'back' | 'facing' (the body's
  // heading) | 'inPlace' (protection, no travel) | 'refuse' (no dribble, no charge)
  'dribble.neutral':        e('forward', 'enum', 'unknown', 'bbz-gameplay §5 "Neutral dribble: unknown"; our pick, configurable', 'no direction held: forward along the aim, dist.forward'),
  'dribble.chainMul':       prov(0.8, 'x', 'distance of a dribble chained inside the previous one\'s recovery (eekyMZ 1:44: "travels a shorter distance"; amount unknown)'),
  // ---- phases (startup + active + recovery = the observed 0.85 s cycle)
  'dribble.startup':        e(0, 's', 'estimate', 'eekyMZ 1:02 "steal on this animation ... ankle broken": protected from the first frame'),
  'dribble.active':         e(0.45, 's', 'observed', 'eekyMZ 2:19.9-2:20.3/2:20.5 (0.4-0.6 s)', 'the burst'),
  'dribble.recovery':       e(0.4, 's', 'estimate', 'YlSS 0:44.5 / 0:45.35 / 0:46.2: a 0.85 s cycle minus the 0.45 s burst', 'free movement; a dribble pressed here chains (chainMul)'),
  'dribble.interval':       e(0.85, 's', 'observed', 'YlSS 0:44.5 / 0:45.35 / 0:46.2', 'the natural start-to-start of chained dribbles (startup + active + recovery)'),
  'dribble.minGap':         e(0.45, 's', 'estimate', 'eekyMZ 1:44: rapid chaining "keeps you protected" - back to back bursts, never overlapping', 'the action cooldown: no new dribble before the burst is over'),
  'dribble.recoveryMove':   prov('free', 'enum', 'movement after the burst (an action movement mode: free | slow:k | locked)'),
  // ---- per-athlete multipliers (directive 10 §8.14, A07): execution speed and distance are independent knobs, raised
  // through pp.dribble.speedMul / pp.dribble.distMul (GOLD Vision x1.25 speed; its distance value is the Style's)
  'dribble.speedMul':       e(1, 'x', 'adaptation', 'directive 10 §8.14: "do not confuse faster dribble execution with increased displacement"', 'divides startup / active / recovery / minGap and the protection window'),
  'dribble.distMul':        e(1, 'x', 'adaptation', 'directive 10 §8.14', 'multiplies the burst distance'),
  'dribble.plant':          prov(true, 'bool', 'the burst ends on a planted foot: the body stops where the dribble put it (no run-out)'),
  // ---- protection (bbz-gameplay §6: dribble frames - a steal into them ankle-breaks the stealer)
  'dribble.protect.from':   e(0, 's', 'estimate', 'eekyMZ 1:02', 'from the start of active; kind dribble frames'),
  'dribble.protect.to':     e(0.45, 's', 'estimate', 'eekyMZ 1:24: waiting between dribbles leaves you open', 'protection ends with the burst'),
  'dribble.protect.ability': e(true, 'bool', 'estimate', 'anime-styles-wiki: Jackpot Steal "can steal through some I-frames" - so ability steals are normally stopped, and that one pierces', 'the burst also covers steal.ability (an ability steal into it fails unless it pierces dribble frames)'),
};
