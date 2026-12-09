// The court in play units and its walls (A7; directive §5.2-5.3; docs/anime/play-match.md).
// The court is the arena's regulation 94 x 50 ft floor (config COURT / HOOPS, the lines team/court.js reads: arc
// 23.75 ft, corners 22 ft). Gameplay distances are court-relative (parity 'court' units = fractions of the length).
// B:Z: walls contain the ball; no out of bounds (parity ball.walls). The walls are tall invisible boxes a parity
// distance past the lines (A6's 'ball.wall.inset' / 'ball.wall.h'), handed to collide.js through the anime-only
// setColliders switch; the ball bounces off them (collide.js collideBall) and people are held in by them.
//
// install(play) -> play.court
//   units() -> { len, wid, ft(frac), frac(ft), ftW(fracW), fracW(ft) }   court fractions <-> feet
//   hoops() -> [h0, h1]                    the world's Hoop instances (h0 the left basket, dir +1)
//   where(hoop, x, y) -> { D, depth, side, three, front, paint, restricted, inBounds }   (team/court.js where)
//   classify(hoop, x, y) -> { pts, three, D }   the score a shot released here is worth (parity match.points)
//   beyondArc(hoop, x, y) -> bool          past the arc (the clear-back line, parity match.clear.line)
//   place(hoop, depthFrac, sideFrac) -> {x, y}   a court-relative point from a basket toward half court
//   bounds() -> { x0, x1, y0, y1 }          the court lines;  walls() -> the same box pushed out by the inset
//   inCourt(x, y, m)
//   wallColliders() -> []                  the four tall walls + the arena's own colliders (boards, stanchions)
//   applyWalls() / restoreWalls()          setColliders(wallColliders()) / back to the stage's base colliders (counted)
// directive 11 (W2; docs/anime/WORLD-PLAN.md "The stage"): the stage a room plays on. A stage descriptor (W3's
// src/anime/stage, or courtStage() below until it exists) gives the base colliders the walls are added to, the roam
// bounds (the walkable world: the lobby holds bodies and the ball in them; the walls stay the match's), the lobby spawn
// spots and the ball spot.
//   useStage(stage)                        this play layer's stage from now on (base colliders, roam, spawns)
//   stage -> the descriptor | null;  baseColliders();  colliders() -> what is in force for this play layer now
//   roam() -> { x0, x1, y0, y1 };  inRoam(x, y, m);  clampRoam(x, y, m) -> { x, y, clamped }
//   lobbySpawns() -> [{ x, y }];  ballSpot() -> { x, y }
// Module-wide: putColliders(list) (every setColliders of the anime sim goes through it) and currentColliders() (the list
// in force in this realm: the tests' check that a disposed room left nothing behind).
import { REASON } from './contracts.js';
import { P, COURT_LEN, COURT_WID, courtFt, ftCourt } from '../parity/index.js';
import { COURT } from '../../config.js';
import { where as courtWhere, MID_X, THREE_R, CORNER_Y } from '../../team/court.js';
import { setColliders } from '../../collide.js';
import { ARENA, ARENA_COLLIDERS, arenaSurface } from '../arena.js';

// the realm's collision list (collide.js keeps no getter): set and remembered in one place
let CURRENT = ARENA_COLLIDERS;
export function putColliders(list) { CURRENT = list || ARENA_COLLIDERS; setColliders(CURRENT); return CURRENT; }
export const currentColliders = () => CURRENT;

export const BOUNDS = Object.freeze({ x0: COURT.x, x1: COURT.x + COURT.w, y0: COURT.y, y1: COURT.y + COURT.h });
export const MID = Object.freeze({ x: MID_X, y: COURT.y + COURT.h / 2 });
export const units = () => ({ len: COURT_LEN, wid: COURT_WID, ft: courtFt, frac: ftCourt, ftW: (f) => f * COURT_WID, fracW: (ft) => ft / COURT_WID, three: THREE_R, corner: CORNER_Y });

export const where = (hoop, x, y) => courtWhere(hoop, x, y);
export const beyondArc = (hoop, x, y) => !!hoop && courtWhere(hoop, x, y).three;
export function classify(hoop, x, y) {
  const w = courtWhere(hoop, x, y), pts = P('match.points');
  return { pts: w.three ? pts.beyond : pts.inside, three: w.three, D: w.D };
}
export const place = (hoop, depthFrac, sideFrac) => ({ x: hoop.x + hoop.dir * courtFt(depthFrac) * P('court.scale'), y: hoop.y + sideFrac * COURT_WID * P('court.scale') });
export const inCourt = (x, y, m = 0) => x > BOUNDS.x0 - m && x < BOUNDS.x1 + m && y > BOUNDS.y0 - m && y < BOUNDS.y1 + m;

// the box the walls' inner faces make
export function walls() {
  const i = P('ball.wall.inset');
  return { x0: BOUNDS.x0 - i, x1: BOUNDS.x1 + i, y0: BOUNDS.y0 - i, y1: BOUNDS.y1 + i };
}
export function wallColliders(base = ARENA_COLLIDERS) {
  const W = walls(), T = P('court.wall.thick'), h = P('ball.wall.h');
  const box = (x0, y0, x1, y1, side) => ({ c: 0, x0, y0, x1, y1, h, wall: true, side });
  return [
    box(W.x0 - T, W.y0 - T, W.x1 + T, W.y0, 'top'),
    box(W.x0 - T, W.y1, W.x1 + T, W.y1 + T, 'bottom'),
    box(W.x0 - T, W.y0, W.x0, W.y1, 'left'),
    box(W.x1, W.y0, W.x1 + T, W.y1, 'right'),
    ...base,
  ];
}

// ---------------------------------------------------------------- the court stage (the room's fallback until W3's
// src/anime/stage exists): the arena - its boards and stanchions, its floor, its boards as the roam bounds
export const ROAM_ARENA = Object.freeze({ x0: ARENA.x0, x1: ARENA.x1, y0: ARENA.y0, y1: ARENA.y1 });
// twelve lobby spots in two rows of six across the half-court line, 6 ft apart, 7 ft either side of the centre
export const LOBBY_SPAWNS = Object.freeze(Array.from({ length: 12 }, (_, i) => Object.freeze({ x: MID.x + ((i % 6) - 2.5) * 6, y: MID.y + (i < 6 ? -7 : 7) })));
// spectators: along both sidelines, outside the lines, inside the boards
export const SPECTATE_SPOTS = Object.freeze(Array.from({ length: 12 }, (_, i) => Object.freeze({ x: COURT.x + 12 + (i % 6) * 14, y: i < 6 ? COURT.y - 4 : COURT.y + COURT.h + 4 })));
let COURT_STAGE = null;
export function courtStage() {
  return COURT_STAGE ||= Object.freeze({
    id: 'court', name: 'Court', fallback: true,
    colliders: ARENA_COLLIDERS, surfaceAt: arenaSurface, craterSurface: () => 'wood',
    roam: ROAM_ARENA, court: { COURT, MID }, ballSpot: MID,
    spawns: Object.freeze({ lobby: LOBBY_SPAWNS, spectate: SPECTATE_SPOTS }),
  });
}

export function install(play) {
  let applied = 0, stage = null, base = ARENA_COLLIDERS;
  const roamOf = () => stage?.roam || ROAM_ARENA;
  const C = {
    units, where, beyondArc, classify, place, inCourt, walls,
    wallColliders: () => wallColliders(base),
    bounds: () => ({ ...BOUNDS }), mid: () => ({ ...MID }),
    hoops: () => [...play.world.hoops].sort((a, b) => a.x - b.x),
    // the walls in the collision grid (module-wide: the lead's page and the harness own the arena list; a match
    // applies them at start and restores at stop)
    applyWalls() { if (!applied) putColliders(wallColliders(base)); applied++; return { ok: true, reason: null }; },
    restoreWalls() { if (!applied) return { ok: false, reason: REASON.EXPIRED }; applied--; if (!applied) putColliders(base); return { ok: true, reason: null }; },
    get wallsOn() { return applied > 0; },
    // the stage (directive 11): its colliders are the base the walls go on; nothing module-wide changes here (the room
    // puts colliders() in force when it enters)
    useStage(st) { stage = st || null; base = st?.colliders || ARENA_COLLIDERS; return { ok: true, reason: null }; },
    get stage() { return stage; },
    baseColliders: () => base,
    colliders: () => (applied ? wallColliders(base) : base),
    roam: () => ({ ...roamOf() }),
    inRoam(x, y, m = 0) { const R = roamOf(); return x > R.x0 + m && x < R.x1 - m && y > R.y0 + m && y < R.y1 - m; },
    clampRoam(x, y, m = 0) {
      const R = roamOf(), cx = Math.max(R.x0 + m, Math.min(R.x1 - m, x)), cy = Math.max(R.y0 + m, Math.min(R.y1 - m, y));
      return { x: cx, y: cy, clamped: cx !== x || cy !== y };
    },
    lobbySpawns: () => (stage?.spawns?.lobby?.length ? stage.spawns.lobby : LOBBY_SPAWNS),
    ballSpot: () => ({ ...(stage?.ballSpot || MID) }),
    reset() {},
    dispose() { if (applied) { applied = 0; putColliders(ARENA_COLLIDERS); } stage = null; base = ARENA_COLLIDERS; },
  };
  return C;
}
