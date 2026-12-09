// The anime game's court (anime-01): a standard full court (the engine's own COURT and HOOPS, 94 x 50 ft, the
// same lines the rules read), hardwood wall to wall, inside low padded boards, with dark stands beyond. No park:
// its own solid world (ARENA_COLLIDERS, given to collide.js) and its own floor (arenaSurface, given to hoop.js).
//
// (directive 11, W3) The Court is one of three stages (src/anime/stage: 'court', 'beach', 'forest'). This module is
// the realm's "current stage world" that every older caller already reads, so they follow a stage switch with no
// change of their own:
//   ARENA_COLLIDERS   a LIVE list: the current stage's solids (the court's boards and stanchions by default; the
//                     stage module swaps its contents in place). play/court.js wallColliders(), its restoreWalls() and
//                     net/room.js enter() all read it at call time.
//   arenaSurface      the current stage's sim surface (what a loose ball and a dribble land on)
//   craterSurfaceAt   the current stage's crater material (fx/dunk/index.js: presentation only)
//   roamBounds()      the current stage's walkable box (core/engine.js drives, rescueBalls)
//   COURT_COLLIDERS / courtSurface / courtCraterSurface   the court stage's own, frozen
// setArenaWorld(w) is called by stage/index.js applyStage / disposeStage only.
import { PPF, COURT, HOOPS, WORLD } from '../config.js';
import { rect, disc, ellipse, line, rng } from '../pixel.js';

const my = COURT.y + COURT.h / 2;
// the floor inside the boards (feet): a run-off of 10 ft past the baselines, 8 past the sidelines
export const ARENA = { x0: COURT.x - 10, x1: COURT.x + COURT.w + 10, y0: COURT.y - 8, y1: COURT.y + COURT.h + 8 };
const B = 0.8;              // the boards' thickness

export const COURT_COLLIDERS = Object.freeze([
  // the boards round the floor (waist high: a ball flies over them into the stands)
  { c: 0, x0: ARENA.x0 - B, y0: ARENA.y0 - B, x1: ARENA.x1 + B, y1: ARENA.y0, h: 3.2, board: true },
  { c: 0, x0: ARENA.x0 - B, y0: ARENA.y1, x1: ARENA.x1 + B, y1: ARENA.y1 + B, h: 3.2, board: true },
  { c: 0, x0: ARENA.x0 - B, y0: ARENA.y0, x1: ARENA.x0, y1: ARENA.y1, h: 3.2, board: true },
  { c: 0, x0: ARENA.x1, y0: ARENA.y0, x1: ARENA.x1 + B, y1: ARENA.y1, h: 3.2, board: true },
  // the stanchions under the backboards (where the park has its poles)
  ...HOOPS.map((h) => ({ c: 1, x: h.x - h.dir * 8.75, y: h.y, r: 0.9, h: 12, stanchion: true })),
].map((c) => Object.freeze(c)));
// (live: the current stage's solids - see the head of this file)
export const ARENA_COLLIDERS = [...COURT_COLLIDERS];
// (everything in here is the hardwood; out past the boards, the stands' concrete)
export const courtSurface = (x, y) => (x > ARENA.x0 - B && x < ARENA.x1 + B && y > ARENA.y0 - B && y < ARENA.y1 + B ? 'court' : 'concrete');
export const courtCraterSurface = (x, y) => (courtSurface(x, y) === 'court' ? 'wood' : 'concrete');

// ---------------------------------------------------------------- the current stage world (stage/index.js sets it)
let STAGE_WORLD = null;     // null = the court as it always was
export const arenaSurface = (x, y) => (STAGE_WORLD ? STAGE_WORLD.surfaceAt(x, y) : courtSurface(x, y));
export const craterSurfaceAt = (x, y) => (STAGE_WORLD ? STAGE_WORLD.craterSurface(x, y) : courtCraterSurface(x, y));
export const roamBounds = () => (STAGE_WORLD ? STAGE_WORLD.roam : ARENA);
export const arenaWorld = () => STAGE_WORLD;
// w = a stage descriptor ({ id, colliders, surfaceAt, craterSurface, roam }) or null (the court's own)
export function setArenaWorld(w) {
  STAGE_WORLD = w && w.id !== 'court' ? w : null;
  ARENA_COLLIDERS.length = 0;
  for (const c of STAGE_WORLD ? STAGE_WORLD.colliders : COURT_COLLIDERS) ARENA_COLLIDERS.push(c);
}

export const PAL = {
  wood: ['#c98d52', '#d39a5d', '#bf8347', '#cc9256'], seam: '#a8713c', shine: '#e2b27a',
  paint: '#22306a', paintEdge: '#1a2554', band: '#22306a', line: '#fff8ec', gold: '#ffcf4a', gold2: '#ff9a2a',
  board: '#15131f', boardTop: '#2c2840', boardGlow: '#ff3b5c', stands: '#0e0c18', seat: ['#2a2440', '#241f38', '#30294a'],
};
const F = (v) => Math.round(v * PPF);

function arc(ctx, cx, cy, r, a0, a1, c, dash = 0) {
  const steps = Math.ceil(Math.abs(a1 - a0) * r * PPF * 1.6);
  let last = '';
  for (let i = 0; i <= steps; i++) {
    if (dash && Math.floor(i / dash) % 2) continue;
    const a = a0 + (a1 - a0) * (i / steps);
    const x = Math.round((cx + Math.cos(a) * r) * PPF), y = Math.round((cy + Math.sin(a) * r) * PPF);
    const k = x + ',' + y;
    if (k !== last) rect(ctx, x, y, 1, 1, c);
    last = k;
  }
}

// the pages' own ground canvases (buildArenaGround): a stage installed through the page's hooks (stage/index.js
// installStage) paints its ground into them, and the court's floor is painted back when it goes
const PAGE_GROUNDS = new Set();
export const pageGrounds = () => [...PAGE_GROUNDS];

// the whole floor, painted once (WORLD-sized, like the park's ground). page: false = a canvas the caller owns alone
// (a stage renderer), not one a page draws every frame
export function buildArenaGround({ page = true } = {}) {
  const cv = document.createElement('canvas'); cv.width = WORLD.w * PPF; cv.height = WORLD.h * PPF;
  paintArenaGround(cv);
  if (page) PAGE_GROUNDS.add(cv);
  return cv;
}
export function paintArenaGround(cv) {
  const ctx = cv.getContext('2d'), R = rng(7);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  // the stands: rows of seats in the dark, a few people's colours here and there
  rect(ctx, 0, 0, cv.width, cv.height, PAL.stands);
  for (let y = 0; y < cv.height; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < cv.width; x += 6) {
    const occupied = R() < 0.55;
    rect(ctx, x, y, 4, 3, occupied ? ['#5a3a52', '#3a4a7a', '#7a5a3a', '#4a6a5a', '#6a3a3a'][Math.floor(R() * 5)] : PAL.seat[Math.floor(R() * 3)]);
    if (occupied) rect(ctx, x + 1, y - 1, 2, 1, '#8a6a5a');
  }
  // the hardwood: planks running the length of the floor, staggered joints, a soft shine down the middle
  const X0 = F(ARENA.x0), X1 = F(ARENA.x1), Y0 = F(ARENA.y0), Y1 = F(ARENA.y1);
  for (let y = Y0; y < Y1; y += 3) {
    const tone = PAL.wood[Math.floor(R() * PAL.wood.length)];
    rect(ctx, X0, y, X1 - X0, 3, tone);
    rect(ctx, X0, y + 2, X1 - X0, 1, 'rgba(120,70,30,0.12)');
    for (let x = X0 + Math.floor(R() * 40); x < X1; x += 28 + Math.floor(R() * 30)) rect(ctx, x, y, 1, 3, PAL.seam);
  }
  for (let y = Y0; y < Y1; y++) {
    const k = 1 - Math.abs((y - F(my)) / ((Y1 - Y0) / 2));
    if (k > 0.55) for (let x = X0; x < X1; x += 1) if (((x * 7 + y * 13) % 11) < (k - 0.55) * 6) rect(ctx, x, y, 1, 1, 'rgba(255,230,190,0.10)');
  }
  // the band round the court (out of bounds) and the painted keys
  const { x, y, w, h } = COURT, L = PAL.line;
  rect(ctx, X0, Y0, X1 - X0, F(y) - Y0, PAL.band); rect(ctx, X0, F(y + h), X1 - X0, Y1 - F(y + h), PAL.band);
  rect(ctx, X0, Y0, F(x) - X0, Y1 - Y0, PAL.band); rect(ctx, F(x + w), Y0, X1 - F(x + w), Y1 - Y0, PAL.band);
  for (const hp of HOOPS) {
    const d = hp.dir, base = d > 0 ? x : x + w, keyFar = base + d * 19, kx0 = Math.min(base, keyFar);
    rect(ctx, F(kx0), F(my - 8), F(19), F(16), PAL.paint);
    ellipse(ctx, F(keyFar), F(my), F(6), F(6), 0, (u) => ((d > 0 ? u > 0 : u < 0) ? PAL.paint : null));        // (the free-throw circle's outer half)
  }
  // the centre: a gold bolt in a navy circle
  const ccx = x + w / 2;
  disc(ctx, F(ccx), F(my), 6 * PPF, PAL.paint);
  const bolt = [[0.6, -4.2], [-2.0, 0.4], [-0.2, 0.4], [-0.9, 4.2], [2.1, -0.6], [0.3, -0.6], [1.4, -4.2]];
  for (let yy = -4.2; yy <= 4.2; yy += 1 / PPF) {
    const xs = [];
    for (let i = 0; i < bolt.length; i++) {
      const [ax, ay] = bolt[i], [bx, by] = bolt[(i + 1) % bolt.length];
      if ((ay <= yy && by > yy) || (by <= yy && ay > yy)) xs.push(ax + ((yy - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) rect(ctx, F(ccx + xs[i]), F(my + yy), Math.max(1, F(xs[i + 1] - xs[i])), 1, yy < 0 ? PAL.gold : PAL.gold2);
  }
  // the lines (the engine's: the key 19 x 16, the arc 23.75 with 22 ft corners, the restricted area 4)
  rect(ctx, F(x), F(y), F(w) + 1, 1, L); rect(ctx, F(x), F(y + h), F(w) + 1, 1, L);
  rect(ctx, F(x), F(y), 1, F(h), L); rect(ctx, F(x + w), F(y), 1, F(h) + 1, L);
  rect(ctx, F(ccx), F(y), 1, F(h), L);
  arc(ctx, ccx, my, 6, 0, Math.PI * 2, L); arc(ctx, ccx, my, 2, 0, Math.PI * 2, L);
  for (const hp of HOOPS) {
    const d = hp.dir, base = d > 0 ? x : x + w, keyFar = base + d * 19;
    const kx0 = Math.min(base, keyFar), ky0 = my - 8;
    rect(ctx, F(kx0), F(ky0), F(19) + 1, 1, L); rect(ctx, F(kx0), F(ky0 + 16), F(19) + 1, 1, L);
    rect(ctx, F(keyFar), F(ky0), 1, F(16) + 1, L);
    for (const off of [7, 8, 11, 14]) { const hx = F(base + d * off); rect(ctx, hx, F(ky0) - 3, 1, 3, L); rect(ctx, hx, F(ky0 + 16) + 1, 1, 3, L); }
    const outA = d > 0 ? [-Math.PI / 2, Math.PI / 2] : [Math.PI / 2, Math.PI * 1.5];
    const inA = d > 0 ? [Math.PI / 2, Math.PI * 1.5] : [-Math.PI / 2, Math.PI / 2];
    arc(ctx, keyFar, my, 6, outA[0], outA[1], L); arc(ctx, keyFar, my, 6, inA[0], inA[1], L, 4);
    const cornerDy = 22, R3 = 23.75, cornerEnd = hp.x + d * Math.sqrt(R3 * R3 - cornerDy * cornerDy);
    for (const sy3 of [my - cornerDy, my + cornerDy]) { const xa = Math.min(base, cornerEnd), xb = Math.max(base, cornerEnd); rect(ctx, F(xa), F(sy3), F(xb - xa) + 1, 1, L); }
    const am = Math.asin(cornerDy / R3);
    if (d > 0) arc(ctx, hp.x, my, R3, -am, am, L); else arc(ctx, hp.x, my, R3, Math.PI - am, Math.PI + am, L);
    if (d > 0) arc(ctx, hp.x, my, 4, -Math.PI / 2, Math.PI / 2, L); else arc(ctx, hp.x, my, 4, Math.PI / 2, Math.PI * 1.5, L);
  }
  // scuffs where sneakers stop
  for (let s = 0; s < 90; s++) {
    const hp = HOOPS[s % 2], hx = hp.x + hp.dir * (3 + R() * 22), hy = my + (R() - 0.5) * 26;
    line(ctx, F(hx), F(hy), F(hx) + 2 + R() * 3, F(hy) + (R() - 0.5) * 2, 'rgba(40,25,15,0.16)');
  }
  // the boards: dark padding, a lit top edge, a red glow strip
  const board = (bx0, by0, bx1, by1) => { rect(ctx, F(bx0), F(by0), F(bx1 - bx0), Math.max(2, F(by1 - by0)), PAL.board); };
  board(ARENA.x0 - B, ARENA.y0 - B, ARENA.x1 + B, ARENA.y0); board(ARENA.x0 - B, ARENA.y1, ARENA.x1 + B, ARENA.y1 + B);
  board(ARENA.x0 - B, ARENA.y0, ARENA.x0, ARENA.y1); board(ARENA.x1, ARENA.y0, ARENA.x1 + B, ARENA.y1);
  rect(ctx, F(ARENA.x0 - B), F(ARENA.y0 - B), F(ARENA.x1 - ARENA.x0 + 2 * B), 1, PAL.boardTop);
  rect(ctx, F(ARENA.x0 - B), F(ARENA.y0) - 2, F(ARENA.x1 - ARENA.x0 + 2 * B), 1, PAL.boardGlow);
  rect(ctx, F(ARENA.x0 - B), F(ARENA.y1) + 2, F(ARENA.x1 - ARENA.x0 + 2 * B), 1, PAL.boardGlow);
  // the stanchions' bases
  for (const c of COURT_COLLIDERS) if (c.stanchion) { disc(ctx, F(c.x), F(c.y), F(1.4), '#1d1a2a'); disc(ctx, F(c.x), F(c.y), F(0.9), '#3a3550'); }
  return cv;
}

// A free ball that ends up behind the boards (out of bounds, a deflection off a field) is out of everyone's reach:
// put it back on the floor just inside, where the nearest player can fetch it (the game would wait for it forever).
// (another stage: its own rescue - back inside its roam bounds, and off ground nobody can reach: the sea, the drop)
export function rescueBalls(balls) {
  const R = roamBounds(), m = R === ARENA ? B + 1.2 : 1.2, own = STAGE_WORLD?.rescue;
  for (const b of balls) {
    if (b.heldBy) continue;
    let x = Math.max(R.x0 + m, Math.min(R.x1 - m, b.x)), y = Math.max(R.y0 + m, Math.min(R.y1 - m, b.y));
    if (own) { const p = own(b.x, b.y); if (p) { x = p.x; y = p.y; } }
    if (x === b.x && y === b.y) continue;
    if (b.z > 4 && Math.hypot(b.vx, b.vy) > 2) continue;                       // (still flying back in: let it)
    b.x = x; b.y = y; b.vx *= -0.2; b.vy *= -0.2;
  }
}
