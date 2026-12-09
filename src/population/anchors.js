// From real-world outcomes to ratings, through the game's own formulas (so they can never drift apart):
//   - shooting: the measured shot table (config/shot-table.js), smoothed into a monotone curve
//     (pool-adjacent-violators), read both ways: pctAt(cat, rating) and ratingFor(cat, pct)
//   - each outcome anchor row (config/anchors.js) becomes rating-scale CENTRES: shoot (open three and
//     15 ft), close (8 ft touch), finish (layups; open layups saturate early in the engine - rating 25
//     already makes ~87% - so the finishing centre leans mostly on the shooting centre), skill (the mean: handling, moves, defense, rebounding hang off it)
//   - bodies: what a finished profile can physically do (standing vertical, sprint, whether they can
//     dunk at all) from the real capability layer (athlete.js -> capabilities.js, dunk/reach.js)
import { SHOT_TABLE } from './config/shot-table.js';
import { ANCHORS } from './config/anchors.js';
import { Athlete } from '../athlete/athlete.js';
import { dunkCeiling, needHeight } from '../dunk/reach.js';

const CATS = ['layup', 'close', 'mid', 'three'];
const XS = Object.keys(SHOT_TABLE).map(Number).sort((a, b) => a - b);

// pool-adjacent-violators: the closest non-decreasing sequence
function monotone(ys) {
  const blocks = ys.map((y) => ({ s: y, n: 1 }));
  for (let i = 0; i < blocks.length - 1;) {
    const a = blocks[i], b = blocks[i + 1];
    if (a.s / a.n > b.s / b.n) { a.s += b.s; a.n += b.n; blocks.splice(i + 1, 1); if (i > 0) i--; } else i++;
  }
  const out = []; for (const b of blocks) for (let k = 0; k < b.n; k++) out.push(b.s / b.n);
  return out;
}
export const CURVE = Object.fromEntries(CATS.map((c) => {
  const ys = monotone(XS.map((x) => SHOT_TABLE[x][c]));
  // (break exact ties by a hair so the inverse is well defined)
  for (let i = 1; i < ys.length; i++) if (ys[i] <= ys[i - 1]) ys[i] = ys[i - 1] + 0.01;
  return [c, ys];
}));

export function pctAt(cat, r) {
  const ys = CURVE[cat]; if (r <= XS[0]) return ys[0]; if (r >= XS[XS.length - 1]) return ys[ys.length - 1];
  for (let i = 1; i < XS.length; i++) if (r <= XS[i]) { const t = (r - XS[i - 1]) / (XS[i] - XS[i - 1]); return ys[i - 1] + (ys[i] - ys[i - 1]) * t; }
  return ys[ys.length - 1];
}
export function ratingFor(cat, pct) {
  const ys = CURVE[cat];
  if (pct <= ys[0]) return XS[0] - (ys[0] - pct) * 0.8;       // (below the table: a little under 0, clamped later)
  if (pct >= ys[ys.length - 1]) return XS[XS.length - 1];
  for (let i = 1; i < ys.length; i++) if (pct <= ys[i]) { const t = (pct - ys[i - 1]) / (ys[i] - ys[i - 1]); return XS[i - 1] + (XS[i] - XS[i - 1]) * t; }
  return XS[XS.length - 1];
}

// the rating-scale centres of an anchor row
const memo = new Map();
export function centresOf(key) {
  if (memo.has(key)) return memo.get(key);
  const A = ANCHORS[key]; if (!A) throw new Error('no anchor row: ' + key);
  const shoot = (ratingFor('three', A.open3) + ratingFor('mid', A.set15)) / 2;
  const close = ratingFor('close', A.close8);
  const lay = ratingFor('layup', A.layup);
  const w = Math.max(0, Math.min(1, (A.layup - 85) / 8));      // (90%+ layups: the table saturates; lean on shooting)
  const k = 0.7 + 0.3 * w;                                    // (finishing leans on the shooting centre)
  const finish = lay * (1 - k) + shoot * k;
  const skill = (shoot + close + finish) / 3;
  const out = { shoot, three: ratingFor('three', A.open3), mid: ratingFor('mid', A.set15), close, finish, skill };
  memo.set(key, out);
  return out;
}

// what a profile's body can do (Node-safe: the capability layer is pure)
export function bodyOf(attrs) {
  const a = new Athlete({ attrs }), d = a.d;
  const g = 32.174;
  const standVert = (d.jumpVel * d.jumpVel) / (2 * g);
  const sprint = d.runSpeed * (d.sprintMul || 1.32);
  const ceilRun = dunkCeiling({ d }, Math.min(d.runSpeed * 1.1, 14));
  const ceilStand = dunkCeiling({ d }, 0);
  const need = needHeight(1);
  return { standVertFt: standVert, standVertIn: standVert * 12, sprint, run: d.runSpeed, standReach: d.standReach, canDunk: ceilRun >= need - 0.35, canDunkStanding: ceilStand >= need, dunkMargin: ceilRun - need };
}
