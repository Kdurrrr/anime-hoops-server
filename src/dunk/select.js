// Which dunk. An arrow always shapes it (the athlete attempts what you asked for if the flight can
// deliver it - otherwise the closest simpler dunk that fits, and the reason is logged; skill decides
// how it goes). With no arrow, the athlete reads the whole situation and picks what fits THEM:
//   - physics first: only dunks the flight can actually deliver, inside the window, after the
//     wind-up they need, with a safety margin that depends on how much risk this athlete takes
//   - their skill with each dunk (hard dunks are for those who've got them), their tendencies
//     (power / finesse, efficient / spectacular, one / two hands), their favourites
//   - the situation: an open lane and an audience invite something spectacular from a capable
//     showman; traffic or a body in the way calls for a strong, safe dunk; the approach (straight,
//     baseline, under the rim, a long takeoff, drifting across), momentum, and what just happened
//     (a spin dribble flows into a 360, a crossover burst into a hammer)
//   - history: they don't repeat themselves, get safer after a failure, bolder on a streak
// Deterministic apart from a small seeded variety. Every pick logs its reasons.
import { dunkWindow, bodyState, slamTiming } from './reach.js';
import { DUNKS, SPINS, techCaps, techTime, dunkLabel } from './techniques.js';
import { gripCap } from './tracks.js';
export { DUNKS };

// what's around: traffic near the rim / in the lane, and who's watching
export function dunkSituation(p, hoop, env) {
  // bystanders, plus the other athletes on the court (a defender in the lane is traffic)
  const people = (env?.people || []).concat((env?.athletes || []).filter((a) => a !== p).map((a) => ({ rig: a })));
  let traffic = 0, watchers = 0, near = 0;
  for (const n of people) {
    const q = n.rig?.pos; if (!q) continue;
    const dr = Math.hypot(q.x - hoop.x, q.y - hoop.y), dp = Math.hypot(q.x - p.pos.x, q.y - p.pos.y);
    // in the lane between the athlete and the rim, or right under it
    const ax = hoop.x - p.pos.x, ay = hoop.y - p.pos.y, al = Math.hypot(ax, ay) || 1;
    const along = ((q.x - p.pos.x) * ax + (q.y - p.pos.y) * ay) / al, lat = Math.abs((q.x - p.pos.x) * -ay + (q.y - p.pos.y) * ax) / al;
    if (dr < 6 || (along > 0 && along < al && lat < 3)) traffic += 1;
    if (n.task?.kind === 'watch' && dp < 70) watchers++;
    else if (dp < 30) near++;
  }
  const hype = env?.crowd?.hype || 0, streak = env?.crowd?.streak || 0, misses = env?.crowd?.misses || 0;
  return { traffic, watchers, near, audience: Math.min(1, watchers * 0.25 + near * 0.06 + hype * 0.4), hype, streak, misses, contest: traffic > 0 ? Math.min(1, traffic * 0.5) : 0 };
}

// What happened just before shapes the dunk: multipliers by the last dribble move
const AFTER_MOVE = {
  spin: { d360: 1.5, reverse: 1.2, d180: 1.25, d360two: 1.4, d180one: 1.2 },
  crossover: { tomahawk: 1.25, power: 1.15, tomahawk2: 1.15, sideHawk: 1.15, switchBack: 1.2 },
  behindBack: { behindBack: 1.35, reverse: 1.15, legsReverse: 1.2 },
  betweenLegs: { betweenLegs: 1.35, switchHands: 1.15, legsReverse: 1.25 },
  inout: { windmill: 1.25, cradle: 1.15, reverseMill: 1.2, sideMill: 1.15 },
  hesitation: { extend: 1.2, liberty: 1.25, superman: 1.15, reachHawk: 1.15 },
  go: { extend: 1.2, liberty: 1.25, power: 1.1 },          // (the burst out of a hesitation)
  retreat: { d180: 1.15, power: 1.1, d180one: 1.15 },
};

// ---- the athlete's own repertoire (docs/requests/03-scoring.md section 19): what they've practised, out of
// everything their body could do. Everybody who dunks has the plain ones; each of the rest is in with a
// chance that grows with their skill in its family, shrinks with how hard it is, and leans toward their
// style (a showman collects flashy ones, a power dunker strong ones). Seeded per athlete: the same person
// has the same package every time. Outside it, a dunk is still possible when asked for, just unpractised
// (techniques.js familiar). Rotations count as a family of their own (d180 / d360).
const BASIC = new Set(['oneHand', 'twoHand', 'standing', 'standing1', 'dropIn', 'power', 'flush', 'flush2']);
const hashStr = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function rngOf(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function dunkPackage(p) {
  const d = p.d;
  if (p._dunkPkg && p._dunkPkg.d === d) return (d.dunkPkg = p._dunkPkg.set);
  const S = d.dunkStyle || {}, R = rngOf(hashStr(p.ath?.profile?.id || p.name || '') ^ ((p.seed || 1) * 2654435761));
  const set = new Set(BASIC);
  for (const [t, D] of Object.entries(DUNKS)) {
    if (set.has(t)) continue;
    const T = d.dunk.tech[D.cap || t] || d.dunk.tech.oneHand;
    const style = Math.max(0.2, 1 + 0.7 * (S.flash || 0) * D.flash + 0.45 * (S.power || 0) * D.power + 0.25 * (S.hands || 0) * (D.hands === 2 ? 1 : -1));
    const chance = Math.max(0, Math.min(0.97, (1.25 * T.skill - 0.6 * (D.diff - 1) - 0.12) * style));
    if (R() < chance) set.add(t);
  }
  p._dunkPkg = { d, set };
  return (d.dunkPkg = set);
}

// choose. `want`: an explicit request { tech, rot } (arrows / F), or null.
export function selectDunk(sc, plan, hoop, want = null) {
  const p = sc.p, d = p.d, S = d.dunkStyle, st = bodyState(p);
  const pkg = dunkPackage(p);
  const sit = dunkSituation(p, hoop, sc.env);
  const last = sc.dunkLog[sc.dunkLog.length - 1];
  const failedRecently = last && !last.made && p.time - last.t < 25;
  // (riding a high - pride, excitement - or out to show someone up: more flash; game/mood.js, zero when calm)
  const mo = p.mood, ex = p.d.persona?.expressive ?? 0.35;
  const feel = mo ? 0.5 * Math.min(1, mo.pride + mo.excitement) * (0.5 + ex) + 0.4 * mo.motives().showoff : 0;
  const showtime = (S.flash || 0) + 0.5 * (S.flair || 0) + 0.6 * sit.audience + (sit.traffic ? -0.7 : 0.25) - (failedRecently ? 0.5 : 0) + Math.min(0.3, sit.streak * 0.08) + feel;
  const under = plan.under;                    // the flight carries under / past the rim
  const wins = {};
  const winFor = (D) => { const k = D.hands + (D.under ? 'r' : ''); return wins[k] || (wins[k] = dunkWindow(p, hoop, st, D.hands, { reverse: !!D.under })); };
  // can THIS body deliver it from THIS flight: is there a moment, after the wind-up it needs, with
  // the hand(s) over the rim? (a little rushing is possible - at a price)
  // (asked for explicitly, it's attempted even badly rushed - the swing gets faster, the grip and the
  // placement pay for it; chosen by the athlete, they only rush it a little)
  const evalTech = (t, rot = DUNKS[t]?.rot || 0, minFrac = 0.82) => {
    const D = DUNKS[t]; if (!D) return null;
    if (D.standing && !plan.standing) return null;
    const win = winFor(D), need = techTime(d, t, rot);
    const when = slamTiming(win, need * minFrac);
    if (!when) return { t, rot, win, need, when: null, spare: -1, rush: 1 };
    return { t, rot, win, need, when, spare: when.m - D.margin, rush: Math.max(0, 1 - when.t / need) };
  };
  const pack = (e, why, cands = '') => ({ tech: e.t, rot: e.rot, hands: DUNKS[e.t].hands, swap: !!DUNKS[e.t].swap, win: e.win, when: e.when, need: e.need, spare: e.spare, rush: e.rush, why, cands, sit });

  // ---- asked for: attempted if the flight allows it, else the closest simpler dunk that fits
  if (want?.tech && DUNKS[want.tech]) {
    let short = '';
    const chain = [want.tech, ...(DUNKS[want.tech].simpler || [])];
    if (!chain.includes('oneHand') && DUNKS[want.tech].hands === 1) chain.push('oneHand');
    for (const [i, t] of chain.entries()) {
      const r0 = i === 0 ? (want.rot ?? DUNKS[t].rot ?? 0) : (DUNKS[t].rot || 0);
      for (const r of r0 >= 300 ? [r0, 180, 0] : r0 ? [r0, 0] : [0]) {
        const e = evalTech(t, r, i === 0 && r === r0 ? 0.62 : 0.82);
        if (e?.when && e.spare > -0.05) {
          const why = i === 0 && r === r0 ? 'asked for it' : `no air for a ${dunkLabel(want.tech, want.rot)} (${short}): ${dunkLabel(t, r)} instead`;
          return pack(e, why, `asked: ${dunkLabel(want.tech, want.rot)}`);
        }
        if (!short && e) short = e.when ? `${(-e.spare).toFixed(2)} ft short` : `needs ${e.need.toFixed(2)}s`;
      }
    }
  }

  // ---- nobody asked: what fits this athlete, this flight, this moment
  const cands = [];
  const recentBoost = AFTER_MOVE[plan.recent] || {};
  const sp = Math.hypot(st.vx, st.vy);
  const takeD = p.lastTakeoff ? Math.hypot(hoop.x - p.lastTakeoff.x, hoop.y - p.lastTakeoff.y) : 0;
  const lateral = sp > 2 ? Math.abs(st.vx * Math.sin(plan.travel) - st.vy * Math.cos(plan.travel)) / sp : 0;
  const options = Object.keys(DUNKS).map((t) => [t, DUNKS[t].rot || 0]);
  // a real showman with time to burn may add a rotation to a dunk they like
  // (a 180 or a 360 on one they like - the spins they can carry: techniques.js SPINS)
  if (showtime > 0.9 && (S.flash || 0) > 0.3) for (const [t, rots] of Object.entries(SPINS)) for (const r of rots) options.push([t, r]);
  for (const [t, rot] of options) {
    const D = DUNKS[t];
    if (D.under && !under) continue;               // (reverse dunks: only when the flight carries under the rim)
    if (!pkg.has(t) || (rot && rot !== (D.rot || 0) && !pkg.has(rot >= 300 ? 'd360' : 'd180'))) continue;   // (only what they've practised)
    if (plan.exclude?.has(t)) continue;            // (ruled out already: couldn't hold it)
    const e = evalTech(t, rot);
    if (!e?.when) continue;
    const T = techCaps(d, t, rot);
    // a swinging dunk done faster than its natural pace pulls harder on the hand (speed squared): the
    // athlete doesn't pick one they can't hold on to
    if (D.swing && D.g * (e.need / Math.max(0.05, e.when.t)) ** 2 > 0.9 * gripCap(d, 'cuff', T.skill)) continue;
    // the margin this athlete wants before trusting a dunk: more for harder ones, less if they like risk
    const diff = D.diff * (rot && rot !== (D.rot || 0) ? 1.25 : 1);
    const safety = Math.max(0, 0.04 + 0.22 * (diff - 1) - 0.12 * (S.risk || 0));
    if (e.spare < safety) continue;
    const phys = Math.min(1, 0.35 + e.spare / (safety + 0.25));
    let s = phys * T.comfort * (D.appeal ?? 1);
    s *= Math.max(0.2, 1 - (diff - 1) * (1 - T.skill) * 1.2);       // hard dunks are for those who've got them
    s *= 1 - Math.min(0.8, 2 * e.rush);                              // no time to do it properly
    s *= 1 + 0.45 * (S.power || 0) * D.power;                       // power vs finesse
    s *= Math.max(0.2, 1 + 0.6 * showtime * D.flash);               // the moment: open floor, audience, mood
    s *= 1 + 0.35 * sit.audience * Math.max(0, S.flash || 0) * Math.max(0, diff - 1);   // a showman with a crowd reaches for the big one
    s *= D.hands === 2 ? 1 + 0.3 * (S.hands || 0) : 1 - 0.3 * (S.hands || 0);
    if (sit.contest && D.hands === 2) s *= 1.15;                    // traffic: two strong hands
    if (D.standing) s *= 1.25;
    if (D.under) s *= 1.3;
    if (t === 'dropIn') s *= e.spare < 0.12 ? 1.4 : 0.4;            // only when it barely gets there
    s *= recentBoost[t] || 1;                                       // what the dribble move flows into
    if ((t === 'liberty' || t === 'extend' || t === 'reachHawk' || t === 'superman') && takeD > 7) s *= takeD > 12 ? 1.6 : 1.3; // a long takeoff: reach it out
    if ((t === 'sideArm' || t === 'sideMill' || t === 'sideHawk') && lateral > 0.35) s *= 1.3;   // drifting across: swing it in from the side
    if (sit.contest && (t === 'flush' || t === 'flush2')) s *= 1.25;  // traffic: up and through, quick
    if ((t === 'windmill' || t === 'tomahawk' || t === 'cockBack') && sp > 0.8 * d.runSpeed) s *= 1.1;
    if (D.hands === 2 && plan.feet === 2) s *= 1.08;
    if (last && last.tech === t && p.time - last.t < 40) s *= 0.6;    // variety: not the same one again
    s *= 1 + 0.08 * (sc.rng() - 0.5);                                 // a little mood
    cands.push({ e, score: s });
  }
  cands.sort((a, b) => b.score - a.score);
  // nothing fits with room to spare: a dunker who's nearly there may go for it anyway (and might
  // jam it off the front rim); a careful one lays it up
  if (!cands.length) {
    const one = winFor(DUNKS.oneHand), reach = -0.12 * (1 + (S.risk || 0)) * (0.5 + 0.5 * Math.max(0, S.tendency || 0));
    if ((one.t1 != null || one.peak > reach) && one.margin > reach && (S.tendency || 0) > -0.2) {
      const e = { t: 'oneHand', rot: 0, win: one, need: techTime(d, 'oneHand'), when: { t: one.tBest, m: one.margin }, spare: one.margin, rush: 0 };
      return pack(e, `going for it (${one.margin.toFixed(2)} ft)`, 'oneHand (going for it)');
    }
    return null;
  }
  // the pick: among those close to the best, weighted by how well they fit - varied, never silly (randomness
  // only between dunks this athlete has, can deliver from this flight, and that suit the moment)
  const top = cands.filter((c) => c.score >= cands[0].score * 0.72);
  let roll = sc.rng() * top.reduce((a, c) => a + c.score ** 2, 0), pick = top[0];
  for (const c of top) { roll -= c.score ** 2; if (roll <= 0) { pick = c; break; } }
  const w = pick.e, why = [];
  why.push(`${w.spare.toFixed(2)} ft to spare`);
  if (sit.traffic) why.push('traffic: strong hands'); else if (sit.audience > 0.3) why.push('open floor, people watching');
  if ((S.power || 0) > 0.3) why.push('power dunker');
  if ((S.flash || 0) > 0.3) why.push('likes it flashy');
  if (recentBoost[w.t]) why.push(`out of the ${plan.recent}`);
  if (failedRecently) why.push('just missed one: safe');
  if (top.length > 1) why.push(`one of ${top.length} that fit`);
  return pack(w, why.join(', '), cands.slice(0, 5).map((c) => `${dunkLabel(c.e.t, c.e.rot)} ${c.score.toFixed(2)}`).join(', '));
}
