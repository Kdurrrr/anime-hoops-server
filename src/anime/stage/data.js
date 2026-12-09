// The anime game's stages as pure data (directive 11, W3; docs/anime/WORLD-PLAN.md "The stage"): the Court (the
// arena, arena.js), the Beach (the street game's South Beach park) and the Forest (the forgotten court). Node loads
// this file (the server's room worker, the tests): no canvas, no DOM, no Math.random, no ?map= - the beach and the
// forest are built from their own layout data (beach-data.js, forest-data.js), whatever the page's URL says.
//
//   STAGE_IDS                      ['court', 'beach', 'forest']
//   getStage(id) -> descriptor     built once per id, frozen (the same object every call)
//   PLAY_BOX                       the match's play walls (the court lines + parity 'ball.wall.inset')
//
// A descriptor:
//   { id, name, hash,                      hash: FNV-1a of the colliders, roam and spawns (part of the room hash)
//     colliders,                           the solids, frozen; inside PLAY_BOX exactly the arena's two stanchions
//     fitted,                              what was changed to keep PLAY_BOX clean: [{ kind, what, from, to }]
//     surfaceAt(x, y),                     the sim surface (ball bounce, dribble): 'court' inside PLAY_BOX everywhere
//     craterSurface(x, y),                 the dunk crater's material name (fx/dunk/index.js craterMaterial)
//     roam: {x0, y0, x1, y1},              the walkable box (the court: the floor inside the boards; the park and the
//                                          forest: the street game's body clamp, minus the sea / past the cliff)
//     court: { COURT, HOOPS, MID, playBox },  ballSpot,
//     spawns: { lobby: [{x, y, a}], spectate: [{x, y, a}] },
//     camBounds: {x0, y0, x1, y1} }        what the camera may show, in feet
//
// Matches play identically on every stage: inside PLAY_BOX each stage has exactly the arena's colliders (its two
// stanchions under the backboards) and the 'court' surface. A stage collider that reaches into PLAY_BOX is fitted:
//   - a hoop pole at the stanchion's spot (the beach's two, r 0.7)        -> replaced by the arena's stanchion (r 0.9)
//   - a box (the beach's team benches, 0.15 ft in; the forest's bench, 1.1 ft in)  -> clipped at the box's edge
//   - any other circle (the forest's boulder at (154, 121), 0.36 ft in; its NW lamp, 0.05 ft in) -> pushed out
// (the forest's slabs play as 'concrete' in the street game; here the play box is 'court', like the other two)
import { COURT, HOOPS, WORLD } from '../../config.js';
import { P } from '../parity/index.js';
import { ARENA, COURT_COLLIDERS, courtSurface, courtCraterSurface } from '../arena.js';
import { beachWorldColliders, beachSurfaceName, beachMaterialAt, BEACH_M, BEACH_SHORE_Y } from './beach-data.js';
import { forestWorldColliders, forestSurfaceName, forestMaterialAt, rimSdfExact, FOREST_M } from './forest-data.js';

export const STAGE_IDS = Object.freeze(['court', 'beach', 'forest']);
export const STAGE_NAMES = Object.freeze({ court: 'Court', beach: 'South Beach', forest: 'The Forgotten Court' });
const INSET = (() => { try { const v = P('ball.wall.inset'); return Number.isFinite(v) ? v : 4; } catch { return 4; } })();
export const PLAY_BOX = Object.freeze({ x0: COURT.x - INSET, y0: COURT.y - INSET, x1: COURT.x + COURT.w + INSET, y1: COURT.y + COURT.h + INSET });
export const MID = Object.freeze({ x: COURT.x + COURT.w / 2, y: COURT.y + COURT.h / 2 });
const STANCHIONS = COURT_COLLIDERS.filter((c) => c.stanchion);

// ---------------------------------------------------------------- geometry
export const inBox = (x, y, B, m = 0) => x > B.x0 - m && x < B.x1 + m && y > B.y0 - m && y < B.y1 + m;
// a collider's overlap with a box (strict: touching is not overlapping)
export function overlaps(c, B) {
  if (c.c) { const dx = Math.max(B.x0 - c.x, 0, c.x - B.x1), dy = Math.max(B.y0 - c.y, 0, c.y - B.y1); return dx * dx + dy * dy < c.r * c.r - 1e-9; }
  return c.x0 < B.x1 - 1e-9 && c.x1 > B.x0 + 1e-9 && c.y0 < B.y1 - 1e-9 && c.y1 > B.y0 + 1e-9;
}
// distance from a point to a collider's edge (< 0 inside)
export function clearance(x, y, c) {
  if (c.c) return Math.hypot(x - c.x, y - c.y) - c.r;
  const dx = Math.max(c.x0 - x, 0, x - c.x1), dy = Math.max(c.y0 - y, 0, y - c.y1);
  if (dx || dy) return Math.hypot(dx, dy);
  return -Math.min(x - c.x0, c.x1 - x, y - c.y0, c.y1 - y);
}
const r4 = (v) => Math.round(v * 1e4) / 1e4;

// keep PLAY_BOX exactly the arena's: see the head of this file
function fitToPlayBox(raw) {
  const out = [], fitted = [], B = PLAY_BOX;
  for (const c of raw) {
    if (!overlaps(c, B)) { out.push(c); continue; }
    const what = Object.keys(c).filter((k) => c[k] === true)[0] || (c.c ? 'circle' : 'box');
    if (c.c && STANCHIONS.some((s) => Math.hypot(s.x - c.x, s.y - c.y) < 1.5)) { fitted.push({ kind: 'replaced', what: 'pole', from: { x: c.x, y: c.y, r: c.r }, to: 'stanchion' }); continue; }
    if (c.c) {
      const opts = [
        { x: B.x0 - c.r, y: c.y, d: c.x - (B.x0 - c.r) }, { x: B.x1 + c.r, y: c.y, d: B.x1 + c.r - c.x },
        { x: c.x, y: B.y0 - c.r, d: c.y - (B.y0 - c.r) }, { x: c.x, y: B.y1 + c.r, d: B.y1 + c.r - c.y },
      ].filter((o) => o.d >= 0).sort((a, b) => a.d - b.d);
      const o = opts[0];
      if (!o) { fitted.push({ kind: 'dropped', what, from: { x: c.x, y: c.y, r: c.r } }); continue; }
      const n = { ...c, x: r4(o.x), y: r4(o.y), fitted: 'nudged' };
      out.push(n); fitted.push({ kind: 'nudged', what, from: { x: c.x, y: c.y, r: c.r }, to: { x: n.x, y: n.y }, by: r4(o.d) });
      continue;
    }
    const cuts = [
      c.x0 < B.x0 ? { k: 'x1', v: B.x0, lost: c.x1 - B.x0 } : null, c.x1 > B.x1 ? { k: 'x0', v: B.x1, lost: B.x1 - c.x0 } : null,
      c.y0 < B.y0 ? { k: 'y1', v: B.y0, lost: c.y1 - B.y0 } : null, c.y1 > B.y1 ? { k: 'y0', v: B.y1, lost: B.y1 - c.y0 } : null,
    ].filter(Boolean).sort((a, b) => a.lost - b.lost);
    const cut = cuts[0];
    if (!cut) { fitted.push({ kind: 'dropped', what, from: { x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 } }); continue; }
    const n = { ...c, [cut.k]: cut.v, fitted: 'clipped' };
    out.push(n); fitted.push({ kind: 'clipped', what, from: { x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 }, to: { x0: n.x0, y0: n.y0, x1: n.x1, y1: n.y1 }, by: r4(cut.lost) });
  }
  for (const s of STANCHIONS) out.push(s);
  return { colliders: out, fitted };
}

// ---------------------------------------------------------------- spawn spots
// lobby: two rows 3 ft off the sidelines and the baselines' ends (off the lines, by the court); spectate: courtside,
// outside PLAY_BOX (the match's walls) - between the walls and the boards on the court, on the deck / the slabs'
// edge in the park and the forest. Each candidate needs 1.1 ft of clear ground (0.9 for a spectator) and 3 ft from the
// spots already taken; a stage's own rule (sea, cliff, pond, the arena's boards) can refuse more.
const faceMid = (x, y) => r4(Math.atan2(MID.y - y, MID.x - x));
function spots(cands, colliders, ok, clear, gap = 3) {
  const out = [];
  for (const [x, y] of cands) {
    if (!ok(x, y)) continue;
    if (colliders.some((c) => clearance(x, y, c) < clear)) continue;
    if (out.some((s) => Math.hypot(s.x - x, s.y - y) < gap)) continue;
    out.push(Object.freeze({ x: r4(x), y: r4(y), a: faceMid(x, y) }));
  }
  return Object.freeze(out);
}
function lobbyCands() {
  const c = [], yT = COURT.y - 3, yB = COURT.y + COURT.h + 3;
  for (let k = 0; k < 8; k++) { const x = COURT.x + 6 + (k * (COURT.w - 12)) / 7; c.push([x, yT], [x, yB]); }
  for (const y of [MID.y - 13, MID.y + 13]) c.push([COURT.x - 3, y], [COURT.x + COURT.w + 3, y]);
  return c;
}
function spectateCands() {
  const c = [], B = PLAY_BOX, yT = B.y0 - 2, yB = B.y1 + 2.5;
  for (let k = 0; k < 13; k++) { const x = B.x0 + 6 + k * 7.5; c.push([x, yT], [x, yB]); }
  for (const y of [MID.y - 19, MID.y - 11, MID.y + 11, MID.y + 19]) c.push([B.x0 - 2.5, y], [B.x1 + 2.5, y]);
  return c;
}

// ---------------------------------------------------------------- the hash (FNV-1a over a canonical text)
function fnv(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
const canon = (c) => (c.c ? `c${r4(c.x)},${r4(c.y)},${r4(c.r)},${r4(c.h)}` : `b${r4(c.x0)},${r4(c.y0)},${r4(c.x1)},${r4(c.y1)},${r4(c.h)}`);
export function collidersHash(list) { return fnv(list.map(canon).join(';')); }

// ---------------------------------------------------------------- the three stages
const freezeAll = (list) => Object.freeze(list.map((c) => (Object.isFrozen(c) ? c : Object.freeze(c))));
const WORLD_CAM = Object.freeze({ x0: 0, y0: 0, x1: WORLD.w, y1: WORLD.h });
// (I1) the sim never sees 'water': hoop.js stepBall floats a ball on water with a bob read from performance.now() - a
// wall clock, different on every machine (a desync the first time a pass lands in the sea or the pond). The stage's
// sim surface calls the sea sand (a dead, soft floor: arena.js rescueBalls brings the ball back) and the forest's pond
// a puddle. The render part draws the water as it is.
const SIM_WATER = Object.freeze({ beach: 'sand', forest: 'puddle' });
const dry = (fn, id) => (x, y) => { const s = fn(x, y); return s === 'water' ? SIM_WATER[id] : s; };
const playSurface = (fn, id) => { const f = id ? dry(fn, id) : fn; return (x, y) => (inBox(x, y, PLAY_BOX) ? 'court' : f(x, y)); };

// a loose ball where nobody can reach it (out of the roam box, in the sea, over the drop): the nearest reachable spot
// on the way back to the middle of the court, or null when it is fine where it is (arena.js rescueBalls)
function rescuer(R, ground) {
  return (x, y) => {
    const m = 1.2;
    let cx = Math.max(R.x0 + m, Math.min(R.x1 - m, x)), cy = Math.max(R.y0 + m, Math.min(R.y1 - m, y));
    if (cx === x && cy === y && ground(x, y)) return null;
    for (let i = 0; i < 240 && !ground(cx, cy); i++) {
      const dx = MID.x - cx, dy = MID.y - cy, d = Math.hypot(dx, dy);
      if (d < 1) break;
      cx += dx / d; cy += dy / d;
    }
    return { x: cx, y: cy };
  };
}

function make(id, { colliders, fitted = [], surfaceAt, craterSurface, roam, camBounds, spotOk, ground = null }) {
  const cols = freezeAll(colliders), R = Object.freeze({ ...roam });
  const inRoam = (x, y) => inBox(x, y, R, -1.5);
  const lobby = spots(lobbyCands(), cols, (x, y) => inRoam(x, y) && spotOk(x, y), 1.1);
  const spectate = spots(spectateCands(), cols, (x, y) => inRoam(x, y) && spotOk(x, y) && !inBox(x, y, PLAY_BOX, 1), 0.9);
  const hash = fnv([id, collidersHash(cols), [R.x0, R.y0, R.x1, R.y1].join(','), lobby.map((s) => `${s.x},${s.y}`).join(' '), spectate.map((s) => `${s.x},${s.y}`).join(' ')].join('|'));
  return Object.freeze({
    id, name: STAGE_NAMES[id], hash, colliders: cols, fitted: Object.freeze(fitted), surfaceAt, craterSurface, roam: R,
    court: Object.freeze({ COURT, HOOPS, MID, playBox: PLAY_BOX }), ballSpot: MID,
    spawns: Object.freeze({ lobby, spectate }), camBounds: Object.freeze({ ...camBounds }),
    rescue: ground ? rescuer(R, ground) : null,
  });
}

const BUILD = {
  court: () => make('court', {
    colliders: [...COURT_COLLIDERS], surfaceAt: courtSurface, craterSurface: courtCraterSurface,
    roam: { x0: ARENA.x0, y0: ARENA.y0, x1: ARENA.x1, y1: ARENA.y1 },
    camBounds: { x0: ARENA.x0 - 14, y0: ARENA.y0 - 18, x1: ARENA.x1 + 14, y1: ARENA.y1 + 10 },
    spotOk: () => true,
  }),
  beach: () => {
    const fit = fitToPlayBox(beachWorldColliders());
    const SURF_CRATER = { court: 'concrete-sand', sand: 'concrete-sand', water: 'concrete-sand', grass: 'grass', wood: 'wood' };
    const courtish = { x0: COURT.x - 5, y0: COURT.y - 5, x1: COURT.x + COURT.w + 5, y1: COURT.y + COURT.h + 5 };
    return make('beach', {
      ...fit, surfaceAt: playSurface(beachSurfaceName, 'beach'),
      // the court and its apron are acrylic over concrete: concrete, with the beach's sand in the dust
      craterSurface: (x, y) => (inBox(x, y, courtish) ? 'concrete-sand' : SURF_CRATER[beachSurfaceName(x, y)] || 'concrete'),
      // the street game's body clamp (rig.js: x 1.5..218.5, y from 23.2) and dry sand (the sea starts at 164.5)
      roam: { x0: 1.5, y0: 23.2, x1: 218.5, y1: BEACH_SHORE_Y - 2 },
      camBounds: WORLD_CAM,
      spotOk: (x, y) => beachMaterialAt(x, y) !== BEACH_M.WATER,
      ground: (x, y) => beachMaterialAt(x, y) !== BEACH_M.WATER,
    });
  },
  forest: () => {
    const fit = fitToPlayBox(forestWorldColliders());
    return make('forest', {
      ...fit, surfaceAt: playSurface(forestSurfaceName, 'forest'),
      craterSurface: () => 'mossy-stone',
      // the same body clamp; past x 200 is the cliff (its rim colliders hold you on the ridge), and the anime page's
      // clamp stops at y 167 (rig.js reads the beach's shore line)
      roam: { x0: 1.5, y0: 23.2, x1: 200, y1: 166 },
      camBounds: WORLD_CAM,
      spotOk: (x, y) => rimSdfExact(x, y) > 3 && forestMaterialAt(x, y) !== FOREST_M.POND,
      ground: (x, y) => forestMaterialAt(x, y) !== FOREST_M.VOID && forestMaterialAt(x, y) !== FOREST_M.ROCK,
    });
  },
};
// (tests: a fresh, uncached build - getStage's is built once)
export const buildStage = (id) => BUILD[STAGE_IDS.includes(id) ? id : 'court']();
const CACHE = new Map();
export function getStage(id = 'court') {
  if (id && typeof id === 'object' && id.id) return id;
  const k = STAGE_IDS.includes(id) ? id : 'court';
  let s = CACHE.get(k);
  if (!s) { s = BUILD[k](); CACHE.set(k, s); }
  return s;
}
export const isStageId = (id) => STAGE_IDS.includes(id);
