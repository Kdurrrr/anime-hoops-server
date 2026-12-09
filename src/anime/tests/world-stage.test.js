// Stages (directive 11, W3): src/anime/stage - the Court, the Beach and the Forest as descriptors.
//   node tools/anime-test.mjs world-stage
// Node loads world.js as the beach (no ?map=), so the beach's flag-free copy (stage/beach-data.js) is checked against it.
import { COURT, HOOPS } from '../../config.js';
import { COLLIDERS as WORLD_COLLIDERS, materialAt as worldMaterialAt } from '../../world.js';
import { setColliders, resolveCircle } from '../../collide.js';
import { ARENA, ARENA_COLLIDERS, COURT_COLLIDERS, arenaSurface, craterSurfaceAt, roamBounds, rescueBalls } from '../arena.js';
import * as courtMod from '../play/court.js';
import { craterMaterial } from '../fx/dunk/index.js';
import { getStage, STAGE_IDS, PLAY_BOX, applyStage, disposeStage, currentStage, stageStats, collidersHash, clearance, overlaps, inBox } from '../stage/index.js';
import { buildStage } from '../stage/data.js';
import { beachWorldColliders, beachMaterialAt } from '../stage/beach-data.js';
import { forestWorldColliders } from '../stage/forest-data.js';

const canon = (c) => JSON.stringify(Object.keys(c).filter((k) => k !== 'fitted').sort().map((k) => [k, typeof c[k] === 'number' ? Math.round(c[k] * 1e6) / 1e6 : c[k]]));
const WALLS = { x0: 62, y0: 62, x1: 164, y1: 120 };       // the directive's play walls (COURT +- 4 ft)
const put = (list) => (typeof courtMod.putColliders === 'function' ? courtMod.putColliders(list) : setColliders(list));
// the collision grid as seen from outside: push a 1-ft circle out of everything at points over the whole world
function probe() {
  const out = [];
  for (let y = 18; y <= 172; y += 2.5) for (let x = -4; x <= 224; x += 2.5) { const r = resolveCircle(x, y, 1); out.push(r.hit ? `${x},${y}:${r.x.toFixed(3)},${r.y.toFixed(3)}` : ''); }
  return out.join('|');
}

export const tests = {
  descriptorsLoad() {
    const rows = STAGE_IDS.map((id) => {
      const s = getStage(id);
      const fields = ['id', 'name', 'colliders', 'surfaceAt', 'craterSurface', 'roam', 'court', 'spawns', 'camBounds', 'hash'].filter((k) => s[k] == null);
      return { id, name: s.name, colliders: s.colliders.length, lobby: s.spawns.lobby.length, spectate: s.spawns.spectate.length, roam: s.roam, missing: fields, frozen: Object.isFrozen(s) && Object.isFrozen(s.colliders), same: getStage(id) === s };
    });
    const ok = STAGE_IDS.join() === 'court,beach,forest' && rows.every((r) => !r.missing.length && r.frozen && r.same && r.colliders > 0 && r.lobby >= 12 && r.spectate >= 12);
    return { ok, rows };
  },

  collidersDeterministic() {
    const n = { calls: 0 }, real = Math.random;
    const rows = [];
    try {
      for (const id of STAGE_IDS) {
        n.calls = 0; Math.random = () => { n.calls++; return 0.123; };
        const a = buildStage(id);
        const callsA = n.calls;
        n.calls = 0; Math.random = () => { n.calls++; return 0.987; };
        const b = buildStage(id);
        rows.push({ id, hashA: a.hash, hashB: b.hash, cached: getStage(id).hash, colA: collidersHash(a.colliders), colB: collidersHash(b.colliders), randomCalls: callsA });
      }
    } finally { Math.random = real; }
    const ok = rows.every((r) => r.hashA === r.hashB && r.hashA === r.cached && r.colA === r.colB)
      && rows.find((r) => r.id === 'court').randomCalls === 0 && rows.find((r) => r.id === 'beach').randomCalls === 0;
    // (the forest: layout.js gives its 'photo' spots a Math.random facing while it builds; spots are thrown away and
    // the hash is the same whatever Math.random returns)
    return { ok, rows: rows.map((r) => ({ ...r, hashA: r.hashA.toString(16), hashB: undefined, cached: undefined, colB: undefined })) };
  },

  beachMatchesWorldJs() {
    const mine = beachWorldColliders(), theirs = WORLD_COLLIDERS;
    const diff = [];
    for (let i = 0; i < Math.max(mine.length, theirs.length); i++) if (!mine[i] || !theirs[i] || canon(mine[i]) !== canon(theirs[i])) diff.push({ i, mine: mine[i], world: theirs[i] });
    let matDiff = 0, cells = 0;
    for (let y = -2; y < 190; y++) for (let x = -2; x < 224; x++) { cells++; if (beachMaterialAt(x + 0.5, y + 0.5) !== worldMaterialAt(x + 0.5, y + 0.5)) matDiff++; }
    return { ok: !diff.length && mine.length === theirs.length && matDiff === 0, colliders: mine.length, diff: diff.slice(0, 3), cells, matDiff };
  },

  spawnsClear() {
    const rows = STAGE_IDS.map((id) => {
      const s = getStage(id), all = [...s.spawns.lobby.map((p) => ({ ...p, k: 'lobby' })), ...s.spawns.spectate.map((p) => ({ ...p, k: 'spectate' }))];
      let inCollider = 0, minClear = Infinity, minGap = Infinity, outRoam = 0, spectInWalls = 0, lobbyOnCourt = 0;
      for (const p of all) {
        const cl = Math.min(...s.colliders.map((c) => clearance(p.x, p.y, c)));
        minClear = Math.min(minClear, cl); if (cl < 0.5) inCollider++;
        if (!inBox(p.x, p.y, s.roam)) outRoam++;
        if (p.k === 'spectate' && inBox(p.x, p.y, WALLS)) spectInWalls++;
        if (p.k === 'lobby' && inBox(p.x, p.y, { x0: COURT.x, y0: COURT.y, x1: COURT.x + COURT.w, y1: COURT.y + COURT.h }, 0.5)) lobbyOnCourt++;
        for (const q of all) if (q !== p) minGap = Math.min(minGap, Math.hypot(p.x - q.x, p.y - q.y));
        if (!Number.isFinite(p.a)) inCollider++;
      }
      // spectators courtside: within 8 ft of the walls
      const far = s.spawns.spectate.filter((p) => Math.max(WALLS.x0 - p.x, p.x - WALLS.x1, WALLS.y0 - p.y, p.y - WALLS.y1) > 8).length;
      return { id, lobby: s.spawns.lobby.length, spectate: s.spawns.spectate.length, inCollider, minClear: +minClear.toFixed(2), minGap: +minGap.toFixed(2), outRoam, spectInWalls, lobbyOnCourt, far };
    });
    const ok = rows.every((r) => r.lobby >= 12 && r.spectate >= 12 && !r.inCollider && r.minClear >= 0.9 && r.minGap >= 2.9 && !r.outRoam && !r.spectInWalls && !r.lobbyOnCourt && !r.far);
    return { ok, rows };
  },

  courtIdenticalAcrossStages() {
    const ref = getStage('court');
    const inside = (s) => s.colliders.filter((c) => overlaps(c, PLAY_BOX)).map(canon).sort().join(';');
    const surf = (s) => { let bad = 0; for (let y = PLAY_BOX.y0 + 0.25; y < PLAY_BOX.y1; y += 0.5) for (let x = PLAY_BOX.x0 + 0.25; x < PLAY_BOX.x1; x += 0.5) if (s.surfaceAt(x, y) !== 'court') bad++; return bad; };
    const rows = STAGE_IDS.map((id) => {
      const s = getStage(id);
      return { id, courtRef: s.court.COURT === COURT && s.court.HOOPS === HOOPS, playBox: JSON.stringify(s.court.playBox) === JSON.stringify(PLAY_BOX), inside: inside(s) === inside(ref), insideN: s.colliders.filter((c) => overlaps(c, PLAY_BOX)).length, badSurface: surf(s), fitted: s.fitted.map((f) => `${f.kind} ${f.what}${f.by != null ? ` ${f.by}ft` : ''}`) };
    });
    const ok = JSON.stringify(PLAY_BOX) === JSON.stringify(WALLS) && rows.every((r) => r.courtRef && r.playBox && r.inside && r.insideN === 2 && r.badSurface === 0);
    return { ok, playBox: PLAY_BOX, rows };
  },

  applyDisposeLeavesNothing() {
    put(ARENA_COLLIDERS);
    const before = { grid: probe(), list: ARENA_COLLIDERS.map(canon).join(';'), surf: arenaSurface(40, 40) + arenaSurface(100, 90), roam: JSON.stringify(roamBounds()), crater: craterSurfaceAt(100, 90), stage: currentStage().id };
    const seen = [];
    for (const id of ['beach', 'forest', 'court', 'forest', 'beach']) {
      const s = applyStage(id);
      seen.push({ id, current: currentStage().id, list: ARENA_COLLIDERS.length === s.colliders.length, roam: ['x0', 'y0', 'x1', 'y1'].every((k) => roamBounds()[k] === s.roam[k]), crater: craterSurfaceAt(100, 90), ball: arenaSurface(100, 90), off: arenaSurface(30, 150), changed: probe() !== before.grid });
    }
    disposeStage();
    const after = { grid: probe(), list: ARENA_COLLIDERS.map(canon).join(';'), surf: arenaSurface(40, 40) + arenaSurface(100, 90), roam: JSON.stringify(roamBounds()), crater: craterSurfaceAt(100, 90), stage: currentStage().id };
    const tracked = typeof courtMod.currentColliders === 'function' ? courtMod.currentColliders() === ARENA_COLLIDERS : true;
    const same = Object.keys(before).every((k) => before[k] === after[k]);
    const ok = same && tracked && ARENA_COLLIDERS.length === COURT_COLLIDERS.length && ARENA_COLLIDERS.every((c, i) => c === COURT_COLLIDERS[i])
      && seen.find((r) => r.id === 'beach').changed && seen.find((r) => r.id === 'forest').changed && !seen.find((r) => r.id === 'court').changed;
    return { ok, same, tracked, seen, stats: stageStats() };
  },

  applyWithPlayWalls() {
    // a play layer with its walls up: the stage swaps the base under the walls, and the walls stay
    const fake = { court: courtMod.install({ world: { hoops: [] } }) };
    const hasUse = typeof fake.court.useStage === 'function';
    fake.court.applyWalls();
    applyStage('beach', { play: fake });
    const wallsN = (typeof courtMod.currentColliders === 'function' ? courtMod.currentColliders() : fake.court.wallColliders()).filter((c) => c.wall).length;
    const pushedIn = resolveCircle(100, 61.5, 1);                   // inside the top wall: pushed out
    fake.court.restoreWalls();
    disposeStage({ play: fake });
    fake.court.dispose?.();
    put(ARENA_COLLIDERS);
    return { ok: wallsN === 4 && !!pushedIn.hit, hasUse, wallsN, pushed: { x: +pushedIn.x.toFixed(2), y: +pushedIn.y.toFixed(2) } };
  },

  craterSurfacePerStage() {
    const rows = STAGE_IDS.map((id) => {
      applyStage(id);
      const m = (x, y) => { const s = craterSurfaceAt(x, y), mat = craterMaterial(s); return `${s}:${mat.id}${mat.accent ? '+' + mat.accent : ''}`; };
      return { id, centre: m(113, 91), paint: m(75, 91), outside: m(30, 100) };
    });
    disposeStage();
    const r = Object.fromEntries(rows.map((x) => [x.id, x]));
    const ok = r.court.centre === 'wood:wood' && r.court.paint === 'wood:wood'
      && r.beach.centre === 'concrete-sand:concrete+sand' && r.beach.paint === 'concrete-sand:concrete+sand'
      && r.forest.centre === 'mossy-stone:stone' && r.forest.outside === 'mossy-stone:stone';
    return { ok, rows };
  },

  roamAndRescue() {
    const rows = STAGE_IDS.map((id) => {
      const s = applyStage(id);
      const ball = { x: 250, y: 200, z: 0.4, vx: 0, vy: 0, heldBy: null };
      rescueBalls([ball]);
      // (and one over the forest's drop / in the sea, inside the roam box)
      const b2 = { x: id === 'forest' ? 190 : 100, y: id === 'forest' ? 140 : 161, z: 0.4, vx: 0, vy: 0, heldBy: null };
      rescueBalls([b2]);
      return { id, roam: roamBounds(), back: { x: ball.x, y: ball.y }, inside: inBox(ball.x, ball.y, s.roam), ground: s.surfaceAt(ball.x, ball.y), b2: { x: +b2.x.toFixed(2), y: +b2.y.toFixed(2) }, b2ok: id !== 'forest' || getStage('forest').rescue(b2.x, b2.y) === null };
    });
    disposeStage();
    const ok = rows.every((r) => r.inside && r.b2ok) && JSON.stringify(rows[0].roam) === JSON.stringify(ARENA) && JSON.stringify(roamBounds()) === JSON.stringify(ARENA);
    return { ok, rows };
  },

  forestCliffHolds() {
    // the rim colliders keep bodies on the ridge everywhere inside the forest's roam box
    const s = getStage('forest');
    const rims = s.colliders.filter((c) => c.rim).length;
    let leaks = 0;
    for (let y = s.roam.y0; y <= s.roam.y1; y += 1) {
      // walk east from the court along y until the rim stops you
      let x = 150, stopped = false;
      for (let i = 0; i < 120 && x < s.roam.x1; i++) { x += 0.5; if (s.colliders.some((c) => clearance(x, y, c) < 0.9)) { stopped = true; break; } }
      if (!stopped && y > 60 && y < 140) leaks++;
    }
    const fw = forestWorldColliders().length;
    return { ok: rims > 50 && leaks === 0 && fw === s.colliders.length - 2 + s.fitted.filter((f) => f.kind === 'replaced').length, rims, leaks, forestColliders: fw };
  },
};
