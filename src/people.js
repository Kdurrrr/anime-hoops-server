// The people in the park. Each one is a full procedural rig (same skeleton as the player)
// driven by a small brain: a personality, an errand list (where to go, what to do there),
// a route over the walking network, local steering (avoid others, the player, cars),
// and reactions (getting bumped, a loose ball, a great play). Spectating is not scripted:
// anyone passing may decide the player is worth watching, based on their own interest and
// how exciting things are right now (crowd.hype), and drift away again when bored.
import { WORLD, COURT, SHORE_Y } from './config.js';
import { Player, fwd, rgt } from './rig.js';
import { NODES, SPOTS, EXITS, STANDS, standsHeightAt, nearestNode, STREET, surfaceAt } from './world.js';
import { resolveCircle } from './collide.js';
import { route, randomNode } from './nav.js';
import { planPath, mendRoute, blockedAt } from './navgrid.js';
import { randomLook, randomBody, pickArchetype } from './looks.js';
import { pose } from './poses.js';
import { sky } from './sky.js';

export const people = [];
export const crowd = { hype: 0, streak: 0, misses: 0, combo: [], events: [] };
const rand = (a, b) => a + Math.random() * (b - a);
const chance = (p) => Math.random() < p;
let nextId = 1;

const FAN = { walker: 0.4, jogger: 0.12, dogwalker: 0.3, cyclist: 0.05, skater: 0.55, friends: 0.6, sitter: 0.5, photographer: 0.6, exerciser: 0.35, beachgoer: 0.25, foodie: 0.5, hooper: 0.85, kid: 0.6, crew: 0.9, fan: 0.95 };

// ---------------------------------------------------------------- spots
// (who: the person choosing - if not given, whoever stands at `near`. A seat on a bench or in the stands:
// never one with someone's things on it (spot.stuff); not right next to a stranger (or a stranger's
// things) when there's another free seat; right next to your own people.)
const together = (a, b) => !!a && !!b && (a === b || (!!a.group && a.group === b.group) || (!!a.visit?.groupId && a.visit.groupId === b.visit?.groupId));
function seatCost(s, who) {
  if (!s.row) return 0;                // (a row of seats: a bench, a tier of the stands)
  let c = 0;
  for (const q of s.row) {
    if (Math.abs(q.slot - s.slot) !== 1) continue;
    if (q.taken) c += together(who, q.taken) ? -6 : 10;
    else if (q.stuff && !(who && q.stuff.owner && together(who, q.stuff.owner))) c += 5;
  }
  return c;
}
export function freeSpot(kinds, near, maxD = 1e9, filter = () => true, who = null) {
  who = who || people.find((n) => n.rig.pos === near) || null;
  let best = null, bs = Infinity;
  for (const s of SPOTS) {
    if (s.taken || s.stuff || !kinds.includes(s.kind) || !filter(s)) continue;
    const d = Math.hypot(s.x - near.x, s.y - near.y);
    if (d > maxD) continue;
    const sc = d + seatCost(s, who);
    if (sc < bs) { bs = sc; best = s; }
  }
  return best;
}
// (planning ahead: any free spot of these kinds, but a bench seat away from strangers when there is one)
const randomSpot = (kinds, who = null) => {
  const l = SPOTS.filter((s) => !s.taken && !s.stuff && kinds.includes(s.kind));
  const easy = l.filter((s) => seatCost(s, who) <= 0);
  const pool = easy.length ? easy : l;
  return pool[Math.floor(Math.random() * pool.length)];
};
function claim(npc, s) { release(npc); if (s) { s.taken = npc; npc.spot = s; } }
function release(npc) { getUp(npc); if (npc.spot && npc.spot.taken === npc) npc.spot.taken = null; npc.spot = null; }

// ---------------------------------------------------------------- lying down (a bench, a tier of the stands)
// Someone alone on a seat may stretch out: at night to sleep, by day now and then to lie back in the sun.
// Lying claims every seat the body covers - every seat of a bench, two seats along a tier - just like their
// own seat, so nobody picks one of them, or walks over to one, while they're lying there; getting up (or
// leaving) frees them again. npc.lie is what poses.js draws: where the hips go, the seat's height, which
// way the head is, knees up (a short bench) or legs out, hands on the belly or behind the head.
function lieGeom(npc, s) {
  const kH = npc.rig.d?.kH || 1, head = 2.7 * kH, hands = npc.id % 3 ? 'belly' : 'head';
  if (s.bench) {
    const b = s.bench, along = Math.abs(Math.cos(b.a)) > 0.5, g = along ? { x: 0, y: 1 } : { x: 1, y: 0 };
    const f = { x: Math.round(Math.cos(b.a)), y: Math.round(Math.sin(b.a)) }, team = b.kind === 'team';
    // (head against an armrest on a park bench; on a bench seen side-on, at the far end - the near end's armrest would hide it)
    const sgn = along ? -1 : npc.id % 2 ? 1 : -1, end = b.len / 2 - 0.6, u = sgn * Math.max(-0.6, end - head);
    return { x: b.x + g.x * u + f.x * 0.05, y: b.y + g.y * u + f.y * 0.05, z: s.seatZ, h: { x: g.x * sgn, y: g.y * sgn }, knees: !team, hands, cover: b.spots.slice(), bench: b };
  }
  for (const side of npc.id % 2 ? [1, -1] : [-1, 1]) {
    const q = s.row[s.slot + side];
    if (!q || (q.taken && q.taken !== npc) || q.stuff) continue;
    return { x: (s.x + q.x) / 2, y: s.y, z: s.seatZ, h: { x: Math.sign(q.x - s.x), y: 0 }, knees: false, hands, cover: [s, q], bench: null };
  }
  return null;
}
export function lieDown(npc) {
  const s = npc.spot;
  if (!s || !s.row || npc.lie || npc.state !== 'act') return false;
  const L = lieGeom(npc, s);
  if (!L || L.cover.some((q) => (q.taken && q.taken !== npc) || q.stuff)) return false;
  for (const q of L.cover) q.taken = npc;
  if (L.bench) L.bench.lier = npc;
  npc.lie = L; npc.sub = null;
  return true;
}
export function getUp(npc) {
  const L = npc.lie;
  if (!L) return;
  for (const q of L.cover) if (q.taken === npc && q !== npc.spot) q.taken = null;
  if (L.bench && L.bench.lier === npc) L.bench.lier = null;
  npc.lie = null; npc.sub = null;
}
function considerLying(npc, dt) {
  const kind = npc.task?.kind;
  if (npc.lie) {
    npc.lieT -= dt;
    if (npc.lieT <= 0 || (kind === 'watch' && crowd.hype > 0.5)) getUp(npc);        // (had enough sun / a big play: sit up)
    return;
  }
  if (!npc.spot?.row || npc.group || npc.t < 4 || !(kind === 'sit' || kind === 'hangOut' || (kind === 'watch' && crowd.hype < 0.1))) return;
  const h = sky.hour, night = h > 21.5 || h < 5.5, sunny = h > 10 && h < 16.5;
  if (!chance(dt * (night ? 1 / 15 : sunny ? 1 / 80 : 1 / 200))) return;
  if (lieDown(npc)) { npc.lieT = night ? 1e9 : rand(15, 40); if (night && npc.task) npc.task.dur += rand(30, 90); }   // (at night: asleep till they go)
}

// ---------------------------------------------------------------- spawning
// opts (people who came for the court - src/population/embody.js): { look, stats, person, visit, at }:
// their own seeded look and body, who they are, and where they appear (default: an exit)
export function spawnPerson(kind, exitId, group, opts = {}) {
  const n = opts.at || NODES[exitId ?? EXITS[Math.floor(Math.random() * EXITS.length)]];
  const look = opts.look || randomLook(kind);
  const rig = new Player({ x: opts.at ? n.x : Math.max(1, Math.min(WORLD.w - 1, n.x)) + rand(-1, 1), y: n.y + (opts.at ? 0 : rand(-1, 1)), facing: opts.facing ?? (n.x < 0 ? 0 : n.x > WORLD.w ? Math.PI : Math.PI / 2), look, stats: opts.stats || randomBody() });   // (exits sit past the world's edge, where the update forgets anybody: start a step inside it)
  const npc = {
    id: nextId++, kind, rig, speed: 0, tasks: [], path: null, pi: 0, state: 'walk', t: 0, wait: 0,
    traits: { fan: Math.max(0, Math.min(1, FAN[kind] + rand(-0.3, 0.3))), helpful: Math.random(), grumpy: Math.random(), attention: rand(0.3, 1), patience: rand(10, 45) },
    item: null, emote: null, react: null, group, inStands: false, crossing: false, boredom: 0, watchedAt: -999, lastCheck: Math.random(),
    vehicle: kind === 'cyclist' ? 'bike' : kind === 'skater' ? 'skate' : null, sub: null, dog: null,
  };
  rig.ball = null; rig.unclamped = true; rig.npc = npc;
  rig.look.blinkOff = Math.random() * 3;
  rig.time = Math.random() * 10;
  rig.groundAt = standsHeightAt;
  rig.surfaceAt = surfaceAt;
  rig.collide = (p) => {
    const seat = npc.spot && npc.spot.seatZ != null && Math.hypot(npc.spot.x - p.pos.x, npc.spot.y - p.pos.y) < 3.5;
    const r = resolveCircle(p.pos.x, p.pos.y, p.d.bodyR, (c) => (c.stands && npc.inStands) || (c.street && npc.crossing) || (c.rail && npc.inStands && c.y0 < STANDS.front) || (seat && c.bench));
    p.pos.x = r.x; p.pos.y = r.y;
    if (r.hit) { const vn = p.vel.x * r.nx + p.vel.y * r.ny; if (vn < 0) { p.vel.x -= vn * r.nx; p.vel.y -= vn * r.ny; } }
  };
  rig.poseFn = (p, dt) => pose(npc, p, dt, crowd);
  if (opts.person || opts.look) { npc.person = opts.person || null; npc.visit = opts.visit || null; npc.embodied = !!opts.person; }
  // (what's in their hands comes with their outfit: a towel or a board to the beach, a camera, a phone - src/wardrobe fits)
  rig.look.itemHand = rig.d.hand;
  const A = { walker: [3.6, 5], jogger: [8.5, 11], dogwalker: [3.4, 4.6], cyclist: [12, 16], skater: [10, 13], friends: [3.3, 4.4], sitter: [3.4, 4.6], photographer: [3.4, 4.4], exerciser: [4, 5.5], beachgoer: [3.6, 4.8], foodie: [3.6, 4.8], hooper: [3.8, 4.8], kid: [3.6, 4.8], crew: [3.4, 4.4], fan: [3.4, 4.6] }[kind];
  // the kind sets the purpose (strolling, jogging, riding); the body sets how fast THIS person does it
  const own = kind === 'cyclist' || kind === 'skater' ? 1 : kind === 'jogger' ? rig.d.runSpeed / 13.73 : rig.d.walkSpeed / 4.806;
  npc.speed = rand(A[0], A[1]) * own;
  people.push(npc);
  return npc;
}

// ---------------------------------------------------------------- errands
export const go = (to, extra = {}) => ({ do: 'go', to, ...extra });
export const act = (kind, dur, extra = {}) => ({ do: 'act', kind, dur, ...extra });
const nodeOf = (tags) => ({ node: randomNode(tags) });

function plan(npc) {
  const k = npc.kind, T = npc.tasks;
  const spotTask = (kinds, kindAct, dur) => { const s = randomSpot(kinds, npc); if (s) T.push(go({ spot: s }), act(kindAct, dur, { spot: s })); };
  switch (k) {
    case 'jogger': T.push(go(nodeOf(['prom', 'north', 'beach'])), go(nodeOf(['prom', 'north', 'deck']))); break;
    case 'cyclist': case 'skater': {
      const line = npc.rig.pos.y < 50 ? 'north' : 'prom';
      T.push(go(nodeOf([line])));
      if (k === 'skater' && chance(0.4)) T.push(go(nodeOf(['deck'])));
      break;
    }
    case 'sitter': spotTask(['bench', 'picnic'], 'sit', rand(30, 110)); break;
    case 'photographer': spotTask(['photo', 'promview'], 'photo', rand(8, 16)); spotTask(['ocean', 'photo'], 'photo', rand(8, 16)); break;
    case 'exerciser': spotTask(['pullup', 'bars', 'stretch'], 'exercise', rand(18, 35)); spotTask(['stretch', 'pullup', 'bars'], 'exercise', rand(15, 30)); break;
    case 'beachgoer': spotTask(['ocean'], 'beach', rand(60, 160)); break;
    case 'foodie': T.push(go({ spot: null, kiosk: true }), act('buy', rand(5, 9), { kiosk: true })); spotTask(['bench', 'picnic', 'promview'], 'sit', rand(20, 60)); break;
    case 'friends': T.push(go({ spot: null, kiosk: true }), act('buy', rand(5, 8), { kiosk: true })); spotTask(['picnic', 'bench', 'stand'], 'sit', rand(40, 110)); T.push(go(nodeOf(['prom']))); break;
    default: {
      const n = 1 + Math.floor(rand(1, 3));
      for (let i = 0; i < n; i++) {
        T.push(go(nodeOf(['prom', 'park', 'beach', 'deck', 'north'])));
        if (chance(0.35)) spotTask(['ocean', 'promview', 'photo', 'fountain'], 'look', rand(6, 18));
        // (a walk in the park has a sit-down in it now and then: a bench in the shade, the phone, the view;
        // a dog walker's dog gets a rest too)
        else if (chance(k === 'dogwalker' ? 0.3 : k === 'walker' ? 0.28 : 0.12)) spotTask(['bench', 'picnic'], 'sit', rand(18, 75));
      }
    }
  }
  T.push({ do: 'leave' });
}

export function startPerson(npc) { plan(npc); nextTask(npc); }
// the walking-network node nearest a point (for people heading somewhere specific)
export const nodeNear = (x, y) => ({ node: nearestNode(x, y, (n) => n.tag !== 'exit' && n.tag !== 'stairs') });

// ---------------------------------------------------------------- routes
function routeTo(npc, task) {
  const p = npc.rig.pos;
  const prefer = npc.vehicle ? ['north', 'prom', 'exit', 'side'] : null;
  const avoid = new Set(npc.vehicle ? ['court', 'cross', 'access', 'stairs'] : npc.avoidCourt ? ['court'] : []);
  let pts = [];
  if (task.to.node != null) pts = route(p.x, p.y, task.to.node, { prefer, avoid }) || [];
  else if (task.to.exit) pts = route(p.x, p.y, task.to.exit, { prefer, avoid }) || [];
  else if (task.to.kiosk) {
    const q = queueSpot();
    pts = (route(p.x, p.y, nearestNode(q.x, q.y), { avoid }) || []).concat([{ x: q.x, y: q.y }]);
    task.to.q = q;
  } else if (task.to.spot) {
    let s = task.to.spot;
    // (a seat planned a while back may be taken by now - someone on it, or lying across it - or have someone's
    // things on it: the best free one near it instead; with none free, they stand nearby rather than sit on anyone)
    if ((s.taken && s.taken !== npc) || s.stuff) {
      const alt = freeSpot([s.kind], s, 25, (q) => !!q.watch === !!s.watch, npc);
      for (const tk of npc.tasks) if (tk.spot === s) tk.spot = alt;
      if (!alt) { task.to = nodeNear(s.x, s.y); routeTo(npc, task); return; }
      task.to.spot = s = alt;
    }
    claim(npc, s);
    if (s.kind === 'stand') {
      const west = s.x < (STANDS.x0 + STANDS.x1) / 2;
      const sx = west ? STANDS.x0 - STANDS.stairW / 2 : STANDS.x1 + STANDS.stairW / 2;
      // walk up to the foot of the stairs on the deck, climb straight up, then along the tier
      pts = (route(p.x, p.y, nearestNode(sx, 61.6, (n) => n.tag === 'stairs'), { avoid }) || []).concat([{ x: sx, y: 60.8 }, { x: sx, y: s.y, stairs: true }, { x: s.x, y: s.y, stairs: true }]);
    } else pts = (route(p.x, p.y, nearestNode(s.x, s.y, (n) => n.tag !== 'exit' && n.tag !== 'stairs'), { avoid }) || []).concat([{ x: s.x, y: s.y }]);
  }
  // skip the first node if we're already past it
  if (pts.length > 1 && Math.hypot(pts[0].x - p.x, pts[0].y - p.y) < 6) pts.shift();
  // the network's legs are straight lines between nodes: any that would walk through a bench, a bin or a
  // planter get a way round (navgrid.js) - and so does the first one, from wherever they are now
  pts = mendRoute(p, pts, { avoidCourt: !!npc.avoidCourt });
  npc.replanned = false; npc.legT = 0;
  npc.path = pts; npc.pi = 0;
}

// Feelers: a probe a step and a half straight ahead and two either side (navgrid.js). Ahead is clear: carry
// on. Something solid there: turn toward the clearer side (each person has a side they favour when both are).
function feel(p, dir, id) {
  const look = 1.6, ang = 0.55;
  const probe = (a) => { const c = Math.cos(a), s = Math.sin(a); return blockedAt(p.x + (dir.x * c - dir.y * s) * look, p.y + (dir.x * s + dir.y * c) * look); };
  if (!probe(0)) return dir;
  const L = probe(-ang), R = probe(ang);
  const a = L && !R ? ang * 1.4 : R && !L ? -ang * 1.4 : (id % 2 ? 1 : -1) * ang * 1.6, c = Math.cos(a), s = Math.sin(a);
  return { x: dir.x * c - dir.y * s, y: dir.x * s + dir.y * c };
}

// Kiosk queue: first free place in line in front of the counter.
const queue = [];
function queueSpot() {
  const i = queue.length;
  return { x: 28 + Math.min(i, 3) * 1.8, y: 76 + (i > 3 ? (i - 3) * 1.8 : 0) };
}

// (population/embody.js warm start) somebody who's been here a while: already at their place - on their seat,
// up in the stands, at the rail - `elapsed` seconds into `task`, without the walk there
export function placeAt(npc, s, task, elapsed = 0) {
  claim(npc, s);
  const r = npc.rig, dx = s.x - r.pos.x, dy = s.y - r.pos.y;
  r.pos.x = s.x; r.pos.y = s.y; for (const f of r.feet || []) { f.x += dx; f.y += dy; }
  r.vel.x = r.vel.y = 0;
  if (s.a != null) r.facing = r.torsoAng = r.headAng = r.bodyFacing = s.a;
  npc.inStands = s.kind === 'stand';
  npc.path = null; npc.pi = 0; npc.task = task; npc.state = 'act'; npc.t = elapsed; npc.sub = null; npc.boredom = 0;
}
export function leaveSeat(npc) {
  // getting off the stands: walk back along the tier to the stairs, then down
  if (npc.spot && npc.spot.kind === 'stand') {
    const west = npc.spot.x < (STANDS.x0 + STANDS.x1) / 2;
    const sx = west ? STANDS.x0 - STANDS.stairW / 2 : STANDS.x1 + STANDS.stairW / 2;
    npc.tasks.unshift(go({ pts: [{ x: sx, y: npc.spot.y, stairs: true }, { x: sx, y: 60.6, stairs: true }, { x: sx, y: 62.2 }] }));
  }
  release(npc);
}

export function nextTask(npc) {
  let task = npc.tasks.shift();
  if (!task) task = { do: 'leave' };
  npc.task = task;
  if (task.do === 'go') {
    npc.state = 'walk';
    if (task.to.pts) { npc.path = task.to.pts; npc.pi = 0; } else routeTo(npc, task);
  } else if (task.do === 'act') {
    npc.state = 'act'; npc.t = 0; npc.sub = null; npc.boredom = 0;
    if (task.kiosk) queue.push(npc);
  } else if (task.do === 'leave') {
    npc.state = 'walk';
    const exitsOk = EXITS.filter((id) => !(npc.vehicle && NODES[id].y > 140));
    const p = npc.rig.pos, dist = (id) => Math.hypot(NODES[id].x - p.x, NODES[id].y - p.y);
    // through-traffic (bikes, boards, joggers) keeps going to the far end; others take the nearest way out
    const far = npc.vehicle || npc.kind === 'jogger';
    const sorted = exitsOk.slice().sort((a, b) => (far ? dist(b) - dist(a) : dist(a) - dist(b)));
    task.to = { exit: chance(0.75) ? sorted[0] : sorted[Math.floor(Math.random() * sorted.length)] };
    routeTo(npc, task);
  }
}

// ---------------------------------------------------------------- spectating + reactions
// (main sets this to voice the reactions: counts by kind, where it happened, how big it was)
let reactHook = null;
export function onCrowdReact(fn) { reactHook = fn; }

export function crowdEvent(kind, mag, at) {
  // a dunk's gain follows how impressive it was (mag ~0.3 routine .. 2 contest level)
  const gain = ({ move: 0.04, combo: 0.18, make: 0.22, swish: 0.28, dunk: 0.5, miss: -0.06, airball: -0.1 }[kind] ?? 0) * (kind === 'dunk' ? Math.max(0.2, mag) : 1);
  if (kind === 'make' || kind === 'swish' || kind === 'dunk') { crowd.streak++; crowd.misses = 0; }
  if (kind === 'miss' || kind === 'airball') { crowd.misses++; crowd.streak = 0; }
  crowd.hype = Math.max(0, Math.min(1.5, crowd.hype + gain + (crowd.streak >= 3 && gain > 0 ? 0.1 : 0) - (crowd.misses >= 3 ? 0.05 : 0)));
  const counts = {};
  const dunk = kind === 'dunk', wow = dunk ? mag : 0;
  for (const npc of people) {
    const d = Math.hypot(npc.rig.pos.x - at.x, npc.rig.pos.y - at.y);
    const watching = npc.task?.kind === 'watch';
    if (d > (watching ? 80 : dunk ? 55 : 40) || npc.vehicle) continue;
    const p = npc.traits.attention * (0.35 + npc.traits.fan * 0.65) * (watching ? 1 : 0.5);
    if (gain > 0.15 && !watching && npc.state === 'walk' && d < 35 && chance(p * 0.7)) considerWatching(npc, true);
    // a dunk turns heads: people walking by stop and look round (the bigger and closer, the likelier)
    if (dunk && !watching && npc.state === 'walk' && !npc.react && chance(Math.min(0.95, npc.traits.attention * (0.25 + 0.55 * Math.min(1.3, wow)) * (1 - d / 60)))) {
      npc.react = { kind: wow > 1 && chance(0.4) ? 'ooh' : 'look', delay: rand(0.08, 0.35), t: 0, dur: rand(1.0, 1.8 + wow), at: { ...at } };
      counts[npc.react.kind] = (counts[npc.react.kind] || 0) + 1;
      continue;
    }
    if (Math.abs(gain) < 0.03 || !chance(p * Math.min(1, Math.abs(gain) * 4))) continue;
    let kindR;
    if (dunk) {
      // routine: a clap or a point; a big one: cheers, an ooh, the phones come out
      const phone = npc.rig.look.item === 'phone' || npc.kind === 'photographer';
      kindR = wow > 1.1 ? (phone && chance(0.6) ? 'film' : chance(0.5) ? 'cheer' : 'ooh')
        : wow > 0.6 ? (chance(0.35) ? 'cheer' : chance(0.4) ? 'clap' : chance(0.5) ? 'ooh' : 'point')
          : chance(0.55) ? 'clap' : 'point';
    } else kindR = gain < 0 ? (chance(0.5) ? 'groan' : 'shrug') : gain > 0.4 ? (chance(0.5) ? 'cheer' : 'ooh') : chance(0.15) && npc.rig.look.item === 'phone' ? 'film' : chance(0.6) ? 'clap' : 'point';
    npc.react = { kind: kindR, delay: rand(0.12, 0.8), t: 0, dur: kindR === 'film' ? rand(3, 5) : rand(1.2, 2.4) * (dunk ? 0.8 + 0.4 * Math.min(1.5, wow) : 1), at: { ...at } };
    counts[kindR] = (counts[kindR] || 0) + 1;
    if (gain > 0.4 && chance(0.6)) npc.emote = { icon: '!', t: 1.6 };
  }
  reactHook?.(counts, at, kind, mag);
}

let watchPull = 0;
function considerWatching(npc, force) {
  if (npc.embodied) return;            // (people who came for the court have their own plan: population/embody.js)
  if (npc.vehicle || npc.state !== 'walk' || npc.group?.leader && npc.group.leader !== npc) return;
  const p = npc.rig.pos;
  if (p.x < COURT.x - 25 || p.x > COURT.x + COURT.w + 25 || p.y < COURT.y - 25 || p.y > COURT.y + COURT.h + 20) return;
  // (who's playing pulls people in too: a name on the court, a close game, game point - main's significance)
  const pr = npc.traits.fan * npc.traits.attention * (0.03 + crowd.hype * 0.55) * (1 + (watchPull || 0));
  if (!force && !chance(pr)) return;
  const sit = npc.kind === 'friends' || npc.kind === 'sitter' || chance(0.35);
  const s = freeSpot(sit ? ['stand', 'bench', 'rail'] : ['rail', 'stand'], p, 40, (s) => s.watch, npc);
  if (!s) return;
  const dur = 10 + npc.traits.fan * 50 * (0.5 + crowd.hype);
  npc.tasks.unshift(go({ spot: s }), act('watch', dur, { spot: s }));
  if (npc.task && npc.task.do === 'go') npc.tasks.splice(2, 0, npc.task);   // carry on afterwards
  npc.watchedAt = performance.now() / 1000;
  npc.emote = { icon: '?', t: 1.2 };
  // (the group sits together: the leader's seat is spoken for first, so the others take the ones beside it)
  if (npc.group) s.taken = npc;
  if (npc.group) for (const m of npc.group.members) if (m !== npc) {
    const ms = freeSpot(s.kind === 'stand' ? ['stand'] : ['rail', 'stand', 'bench'], s, 12, (q) => q.watch, m);
    if (ms) { m.tasks.unshift(go({ spot: ms }), act('watch', dur * rand(0.8, 1.2), { spot: ms })); m.state = 'walk'; nextTask(m); }
  }
  nextTask(npc);
}

// ---------------------------------------------------------------- main update
export function updatePeople(dt, t, ctx) {
  const { player, balls, view } = ctx;
  watchPull = ctx.significance || 0;
  const athletes = ctx.athletes || (player ? [player] : []);      // everyone playing on the court
  crowd.hype = Math.max(0, crowd.hype - dt * 0.025);
  // keep the park populated (time of day + weather); groups arrive together
  const hour = sky.hour, night = hour < 5.5 || hour > 22;
  const target = Math.round((night ? 5 : hour < 8 ? 10 : 18) * (ctx.raining ? 0.35 : 1) * (ctx.hot ? 0.8 : 1));
  if (people.filter((n) => !n.embodied).length < target && chance(dt * 0.5)) {
    const a = pickArchetype(hour, ctx.raining);
    const exitId = EXITS[Math.floor(Math.random() * EXITS.length)];
    if (a.kind === 'friends') {
      const group = { members: [] };
      const n = 2 + (chance(0.3) ? 1 : 0);
      for (let i = 0; i < n; i++) { const m = spawnPerson('friends', exitId, group); group.members.push(m); m.speed = 3.8; }
      group.leader = group.members[0];
      plan(group.leader); nextTask(group.leader);
      for (const m of group.members.slice(1)) { m.state = 'follow'; }
    } else {
      const npc = spawnPerson(a.kind, exitId, null);
      plan(npc); nextTask(npc);
      if (a.kind === 'dogwalker') ctx.makeDog?.(npc);
    }
  }

  for (let i = people.length - 1; i >= 0; i--) {
    const npc = people[i], rig = npc.rig, p = rig.pos;
    if (npc.emote) { npc.emote.t -= dt; if (npc.emote.t <= 0) npc.emote = null; }
    if (npc.lie && npc.state !== 'act') getUp(npc);           // (off the seat some other way: the seats they lay across are free again)
    if (npc.react) { npc.react.delay -= dt; if (npc.react.delay <= 0) { npc.react.t += dt; if (npc.react.t > npc.react.dur) npc.react = null; } }
    let dir = { x: 0, y: 0 }, speed = npc.speed, lookAt = null;

    // rain: head for cover (or just leave)
    if (ctx.raining && !npc.sheltered && npc.state !== 'gone' && !npc.vehicle && npc.task?.kind !== 'shelter' && npc.kind !== 'jogger') {
      npc.sheltered = true;
      const s = freeSpot(['shelter', 'picnic'], p, 70);
      if (s && chance(0.7)) { if (npc.state === 'act') leaveSeat(npc); npc.tasks = [go({ spot: s }), act('shelter', 9999, { spot: s }), { do: 'leave' }]; nextTask(npc); }
      else { if (npc.state === 'act') leaveSeat(npc); npc.tasks = [{ do: 'leave' }]; nextTask(npc); speed *= 1.6; }
    }
    if (!ctx.raining && npc.sheltered) { npc.sheltered = false; if (npc.task?.kind === 'shelter') { leaveSeat(npc); nextTask(npc); } }
    if (ctx.raining && npc.state === 'walk') speed *= 1.5;
    if (npc.dog?.sniff && npc.state === 'walk') speed *= 0.15;   // waiting for the dog

    if (npc.fetch) {
      fetchBall(npc, dt, player, balls);
      if (npc.fetch) { dir = npc.fetchDir || dir; speed = 7; lookAt = npc.fetch.ball; }
    } else if (npc.state === 'follow' && npc.group) {
      const L = npc.group.leader;
      if (!people.includes(L)) { npc.group.leader = npc; npc.tasks = L.tasks.slice(); nextTask(npc); }
      else {
        const idx = npc.group.members.indexOf(npc), side = idx % 2 ? 1 : -1, back = idx > 1 ? 1.2 : 0;
        const lf = fwd(L.rig.facing), lr = rgt(L.rig.facing);
        const tx = L.rig.pos.x + lr.x * side * 1.9 - lf.x * back, ty = L.rig.pos.y + lr.y * side * 1.9 - lf.y * back;
        const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
        if (L.state === 'walk' || d > 3) { dir = d > 0.4 ? { x: dx / d, y: dy / d } : dir; speed = L.speed * Math.min(1.6, 0.5 + d * 0.35); }
        lookAt = chance(0.002) ? null : (Math.sin(t * 0.7 + npc.id) > 0.3 ? L.rig.head || L.rig.pos : null);
        if (L.state === 'act' && !npc.task) {
          // the leader stopped: take a seat/spot next to them, or stand and chat
          const s = L.spot && freeSpot([L.spot.kind], L.spot, 8, undefined, npc);
          npc.tasks = s ? [go({ spot: s }), act(L.task.kind, L.task.dur, { spot: s })] : [act('talk', L.task.dur)];
          npc.tasks.push({ do: 'leave' });
          npc.state = 'walk'; nextTask(npc);
        }
      }
    } else if (npc.state === 'walk') {
      const seg = npc.path && npc.path[npc.pi];
      if (!seg) { nextTask(npc); }
      else {
        // waiting rules for the next leg: cars at the crosswalk, the player on the court
        let hold = false;
        if (seg.tag === 'cross') {
          npc.crossing = true;
          if (Math.abs(p.y - (STREET.y0 + STREET.y1) / 2) > 5 && ctx.carNear(p.x)) hold = true;
        } else if (npc.crossing && (p.y < STREET.y0 - 1 || p.y > STREET.y1 + 1)) npc.crossing = false;
        const onCourt = seg.tag === 'court' ? athletes.find((a) => Math.abs(a.pos.x - seg.x) < 14 && a.pos.y > COURT.y - 2 && a.pos.y < COURT.y + COURT.h + 2) : null;
        if (onCourt || (seg.tag === 'court' && ctx.courtBusy)) {
          npc.wait += dt; hold = true; lookAt = (onCourt || player)?.pos;
          if (npc.wait > 5) { npc.avoidCourt = true; routeTo(npc, npc.task); npc.wait = 0; }
        }
        if (!hold) {
          npc.wait = 0;
          if (seg.stairs) npc.inStands = true;
          const dx = seg.x - p.x, dy = seg.y - p.y, d = Math.hypot(dx, dy);
          const last = npc.pi === npc.path.length - 1;
          const seatGoal = last && npc.spot?.seatZ != null && !seg.stairs;
          const arrive = last ? (npc.task?.do === 'leave' ? 1.6 : seatGoal ? 1.0 : 0.35) : seg.stairs ? 0.5 : 1.4;
          if (d < arrive) { npc.pi++; if (!seg.stairs && !npc.spot) npc.inStands = false; npc.stuck = 0; npc.replanned = false; npc.legT = 0; }
          else {
            dir = { x: dx / d, y: dy / d };
            if (last && d < 2) speed *= Math.max(0.3, d / 2);
            // something solid just ahead (navgrid.js): curve round it on the clearer side
            if (!npc.inStands && !npc.vehicle && d > 3 && !blockedAt(seg.x, seg.y)) dir = feel(p, dir, npc.id);
            // (a leg that's taking far too long - circling something - is given up on: on to the next point)
            npc.legT = (npc.legT || 0) + dt;
            if (npc.legT > 25 && !last) { npc.legT = 0; npc.pi++; }
            // stuck against something anyway? slide for a moment, then find a way round from here
            // (standing still to react - bumped, a great play - isn't being stuck)
            const moved = Math.hypot(rig.vel.x, rig.vel.y), reacting = !!npc.react && npc.react.delay <= 0 && npc.react.kind !== 'throw';
            npc.stuck = reacting ? npc.stuck || 0 : moved < 0.4 ? (npc.stuck || 0) + dt : Math.max(0, (npc.stuck || 0) - dt * 2);
            if (npc.stuck > 0.8) { const s = npc.id % 2 ? 1 : -1; dir = { x: dir.x * 0.3 - dir.y * s, y: dir.y * 0.3 + dir.x * s }; }
            if (npc.stuck > 1.6 && (npc.replanned || 0) < 2 && !seg.stairs && !npc.inStands) {
              npc.replanned = (npc.replanned || 0) + 1; npc.stuck = 0;
              const way = planPath(p, seg, { avoidCourt: !!npc.avoidCourt });
              if (way && way.length > 1) npc.path.splice(npc.pi, 0, ...way.slice(0, -1).map((q) => ({ x: q.x, y: q.y, tag: seg.tag || '' })));
            }
            if (npc.stuck > 4) { npc.stuck = 0; npc.replanned = false; npc.pi = Math.min(npc.pi + 1, npc.path.length - 1); }
          }
          if (npc.pi >= npc.path.length) { if (npc.task?.do === 'leave') npc.state = 'gone'; else nextTask(npc); }
        }
        if (npc.kind !== 'jogger' && !npc.vehicle && t - npc.lastCheck > 0.5) { npc.lastCheck = t; if (performance.now() / 1000 - npc.watchedAt > 60) considerWatching(npc, false); }
        if (!lookAt && player && Math.hypot(player.pos.x - p.x, player.pos.y - p.y) < 18 && npc.traits.attention > 0.5 && Math.sin(t * 0.5 + npc.id) > 0.2) lookAt = player.pos;
      }
    } else if (npc.state === 'act') {
      const task = npc.task;
      npc.t += dt;
      if (npc.spot?.seatZ != null) considerLying(npc, dt);
      if (task.kind === 'watchGame' || task.kind === 'waitNext' || task.kind === 'hangOut' || task.kind === 'waitYou') {
        // (people who came for the court: eyes on the action - the ball if there's a game, else the player)
        lookAt = ctx.focus || (player ? player.ball || player.pos : null);
        if (task.kind === 'hangOut' && npc.group && Math.sin(t * 0.6 + npc.id) > 0.4) lookAt = npc.group.leader?.rig.pos || lookAt;
        if (npc.t > task.dur) { leaveSeat(npc); npc.state = 'walk'; nextTask(npc); }
      } else if (task.kind === 'approach') {
        // walking over to ask somebody to run - you, or another person at the court (npc.apTarget: population/
        // embody.js chooseAsk) - or to call you out. Never after you (court-06: being followed round the court was
        // creepy): over at their own pace into calling range - round a bench, the stanchion, and round a game being
        // played, not through it - then they stop and ask from there. You walking off, they stay put and watch;
        // a while of that and they let it go. Another person they walk right up to (outside the 4 ft everyone
        // gives a player: stopping inside it, the two pulled against each other and circled)
        const tA = npc.apTarget, tg = tA ? tA.rig?.pos : player?.pos;
        if (tg) {
          const dx = tg.x - p.x, dy = tg.y - p.y, d = Math.hypot(dx, dy), callAt = tA ? 4.6 : 11;
          npc.near = d < callAt + 1.2;
          const mv = tA ? tA.rig?.vel : player?.vel, sp = mv ? Math.hypot(mv.x, mv.y) : 0;
          const away = sp > 2.5 && d > 0.1 && (dx * mv.x + dy * mv.y) / (d * sp) > 0.3;
          npc.apWait = away ? (npc.apWait || 0) + dt : Math.max(0, (npc.apWait || 0) - dt * 0.5);
          if (d > callAt && !away) {
            // (round whatever's in between, on a path re-planned every second)
            if (!npc.apPath || t - (npc.apT || 0) > 1) { npc.apT = t; npc.apPath = planPath(p, tg, { avoidCourt: !!ctx.courtBusy }) || [{ x: tg.x, y: tg.y }]; }
            const wp = npc.apPath.find((q) => Math.hypot(q.x - p.x, q.y - p.y) > 1.2) || tg, ex = wp.x - p.x, ey = wp.y - p.y, el = Math.hypot(ex, ey) || 1;
            dir = feel(p, { x: ex / el, y: ey / el }, npc.id); speed = npc.speed;
          }
          if (npc.apWait > 8) npc.t = task.dur + 1;                     // (you kept walking off: they let it go)
          lookAt = tA ? tg : player.head || tg;
        }
        if (npc.t > task.dur) { npc.near = false; npc.apWait = 0; npc.apTarget = null; npc.apChosen = false; npc.apPath = null; leaveSeat(npc); npc.state = 'walk'; nextTask(npc); }
      } else if (task.kind === 'watch') {
        lookAt = ctx.focus || (player ? player.ball || player.pos : null);
        npc.boredom = crowd.hype < 0.06 ? npc.boredom + dt : Math.max(0, npc.boredom - dt * 2);
        if (crowd.hype > 0.4 && npc.t > task.dur * 0.8) task.dur += 8;           // still good: stay a bit
        if (npc.boredom > npc.traits.patience || npc.t > task.dur) { leaveSeat(npc); npc.state = 'walk'; nextTask(npc); }
      } else if (task.kind === 'buy') {
        const qi = queue.indexOf(npc);
        if (qi > 0) npc.t = Math.min(npc.t, 0.5);                                  // wait your turn
        if (npc.t > task.dur) { queue.splice(qi, 1); rig.look.item = 'cup'; npc.emote = { icon: 'heart', t: 1.2 }; npc.state = 'walk'; nextTask(npc); }
        else if (qi > 0) { const q = { x: 28 + Math.min(qi, 3) * 1.8, y: 76 }; const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d > 0.4) dir = { x: dx / d, y: dy / d }; speed = 2.5; }
        lookAt = { x: 20, y: 76 };
      } else if (npc.t > task.dur) { leaveSeat(npc); npc.state = 'walk'; nextTask(npc); }
      if (npc.spot && npc.state === 'act' && !npc.spot.seatZ) {
        const dx = npc.spot.x - p.x, dy = npc.spot.y - p.y, d = Math.hypot(dx, dy);
        if (d > 0.3) { dir = { x: dx / d, y: dy / d }; speed = 2; }
      }
      if (task.kind === 'talk' && npc.group) lookAt = npc.group.leader.rig.pos;
    }
    if (npc.state === 'gone' || p.x < -2 || p.x > WORLD.w + 2) {
      release(npc); people.splice(i, 1); ctx.onLeave?.(npc);
      if (npc.group) { npc.group.members = npc.group.members.filter((m) => m !== npc); if (npc.group.leader === npc && npc.group.members.length) { const nl = npc.group.members[0]; npc.group.leader = nl; if (nl.state === 'follow') { nl.tasks = npc.tasks.slice(); nl.state = 'walk'; nextTask(nl); } } }
      continue;
    }

    // ---- local avoidance: other people + the player (predict where a running player is going)
    // (settling onto your own spot by the court isn't walking: no pushing off the people standing beside you -
    // that made a row of people standing by the court jiggle)
    const settling = npc.state === 'act' && npc.spot && Math.hypot(npc.spot.x - p.x, npc.spot.y - p.y) < 1.5;
    if ((dir.x || dir.y) && !settling) {
      let ax = 0, ay = 0;
      const mvx = dir.x * speed, mvy = dir.y * speed, rx = -dir.y, ry = dir.x;
      for (const o of people) {
        if (o === npc || o.state === 'act' && o.spot?.seatZ) continue;
        const dx = p.x - o.rig.pos.x, dy = p.y - o.rig.pos.y, d = Math.hypot(dx, dy);
        if (d < 3 && d > 0.01) { const k = (1 - d / 3) * (npc.group && npc.group === o.group ? 0.3 : 1); ax += (dx / d) * k; ay += (dy / d) * k; }
        // somebody coming the other way (or cutting across): see it coming and keep to your right - both do,
        // so two people pass instead of mirroring each other into a bump
        if (d < 12 && d > 0.01 && !(npc.group && npc.group === o.group)) {
          const wx = o.rig.vel.x - mvx, wy = o.rig.vel.y - mvy, w2 = wx * wx + wy * wy;
          if (w2 > 1) {
            const tca = (dx * wx + dy * wy) / w2;                         // (o's position relative to me is -dx,-dy)
            if (tca > 0 && tca < 2.5) {
              const miss = Math.hypot(-dx + wx * tca, -dy + wy * tca);
              if (miss < 1.9) { const k = (1 - miss / 1.9) * (1 - tca / 2.5) * 1.6; ax += rx * k; ay += ry * k; }
            }
          }
        }
      }
      for (const a of athletes) {
        const dx = p.x - a.pos.x, dy = p.y - a.pos.y, d = Math.hypot(dx, dy) || 1e-3;
        const pv = a.vel, ps = Math.hypot(pv.x, pv.y);
        if (d < 4) { ax += (dx / d) * (1 - d / 4) * 1.5; ay += (dy / d) * (1 - d / 4) * 1.5; }
        if (ps > 7 && d < 12) {
          const tca = Math.max(0, (dx * pv.x + dy * pv.y) / (ps * ps));
          const mx = a.pos.x + pv.x * tca - p.x, my = a.pos.y + pv.y * tca - p.y;
          if (tca < 1.2 && Math.hypot(mx, my) < 2.2) {
            const side = (-pv.y * dx + pv.x * dy) > 0 ? 1 : -1;
            ax += (-pv.y / ps) * side * 2.2; ay += (pv.x / ps) * side * 2.2;
            if (!npc.emote && chance(0.02)) npc.emote = { icon: '!', t: 0.8 };
          }
        }
      }
      dir = { x: dir.x + ax * 0.9, y: dir.y + ay * 0.9 };
      const l = Math.hypot(dir.x, dir.y) || 1; dir.x /= l; dir.y /= l;
    } else if (!npc.spot?.seatZ) {
      // standing still and an athlete runs at you: step aside
      for (const a of athletes) {
        const dx = p.x - a.pos.x, dy = p.y - a.pos.y, d = Math.hypot(dx, dy) || 1e-3, ps = Math.hypot(a.vel.x, a.vel.y);
        if (d < 3.2 && ps > 6 && (a.vel.x * -dx + a.vel.y * -dy) / (d * ps) > 0.7) { dir = { x: -a.vel.y / ps, y: a.vel.x / ps }; if ((dir.x * dx + dir.y * dy) < 0) { dir.x = -dir.x; dir.y = -dir.y; } speed = 4; break; }
      }
    }
    if (npc.react && npc.react.delay <= 0 && npc.react.kind === 'bumped') { dir = { x: 0, y: 0 }; lookAt = player?.pos; }
    // reacting to something on the court: face it (stopping to look round if just passing)
    else if (npc.react && npc.react.delay <= 0 && npc.react.at && npc.react.kind !== 'throw') { lookAt = player?.pos || npc.react.at; if (npc.react.kind === 'look' || npc.state === 'walk') dir = { x: 0, y: 0 }; }
    rig.update(dt, { dir, speed, sprint: false, moves: [], lookAt });
  }
  bumps(dt, athletes);
}

// ---------------------------------------------------------------- bodies touching
function bumps(dt, athletes) {
  const bodies = people.map((n) => ({ n, r: n.rig, seated: n.state === 'act' && !!n.spot?.seatZ }));
  for (const a of athletes) bodies.push({ n: null, r: a, seated: false });
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const A = bodies[i], B = bodies[j];
    if (!A.n && !B.n) continue;          // (athlete vs athlete: the contact solver's job, contact/body.js)
    const dx = B.r.pos.x - A.r.pos.x, dy = B.r.pos.y - A.r.pos.y, d = Math.hypot(dx, dy), m = (A.r.d.bodyR + B.r.d.bodyR) * (A.n?.vehicle || B.n?.vehicle ? 1.3 : 1);
    if (d >= m || d < 1e-4 || Math.abs((A.r.baseZ || 0) - (B.r.baseZ || 0)) > 0.8) continue;
    const nx = dx / d, ny = dy / d, over = m - d;
    const wa = A.seated ? 0 : B.seated ? 1 : 0.5, wb = B.seated ? 0 : A.seated ? 1 : 0.5;
    A.r.pos.x -= nx * over * wa; A.r.pos.y -= ny * over * wa; B.r.pos.x += nx * over * wb; B.r.pos.y += ny * over * wb;
    const vrel = (A.r.vel.x - B.r.vel.x) * nx + (A.r.vel.y - B.r.vel.y) * ny;
    if (vrel > 4.5) {
      // a real collision: both stagger, the one who got hit reacts in character
      const k = vrel * 0.55;
      const aIn = A.r.vel.x * nx + A.r.vel.y * ny, bIn = -(B.r.vel.x * nx + B.r.vel.y * ny);   // who ran into whom
      const [hit, hitter, sgn] = aIn >= bIn ? [B, A, 1] : [A, B, -1];
      if (!hit.seated) hit.r.push(sgn * nx * k, sgn * ny * k, 0.6);
      if (!hitter.seated) hitter.r.push(-sgn * nx * k * 0.5, -sgn * ny * k * 0.5, 0.35);
      for (const [X, other] of [[A, B], [B, A]]) {
        if (!X.n || X.n.react?.kind === 'bumped') continue;
        const grumpy = X.n.traits.grumpy;
        X.n.react = { kind: 'bumped', delay: 0.05, t: 0, dur: rand(1.2, 2.4), from: other.r.pos };
        X.n.emote = { icon: grumpy > 0.6 ? 'angry' : grumpy > 0.3 ? '!' : '?', t: 1.6 };
        X.n.traits.fan = Math.max(0, X.n.traits.fan - 0.15);
      }
      bumpSound?.(vrel, (A.r.pos.x + B.r.pos.x) / 2, (A.r.pos.y + B.r.pos.y) / 2);
    }
  }
}
let bumpSound = null;
export function onBump(fn) { bumpSound = fn; }

// ---------------------------------------------------------------- loose balls
// Someone helpful near a slow loose ball walks over, picks it up and tosses it back.
export function lookForLooseBalls(balls, athletes, { inPlay = null } = {}) {
  athletes = Array.isArray(athletes) ? athletes : [athletes];
  const player = athletes[0];
  for (const b of balls) {
    if (b.heldBy || b.fetcher || b.z > 2.5) continue;
    if (inPlay?.(b)) continue;             // (a live ball in a game: nobody walks on to fetch it)
    const sp = Math.hypot(b.vx, b.vy);
    let best = null, bd = 11;
    for (const npc of people) {
      if (npc.fetch || npc.vehicle || npc.embodied || npc.state === 'gone' || npc.react?.kind === 'bumped') continue;   // (court visitors have their own errands)
      const d = Math.hypot(npc.rig.pos.x - b.x, npc.rig.pos.y - b.y);
      if (d < bd && npc.traits.helpful > 0.35 && !(npc.spot?.kind === 'stand')) { best = npc; bd = d; }
    }
    if (best && sp < 16 && athletes.every((a) => Math.hypot(a.pos.x - b.x, a.pos.y - b.y) > 7)) {
      best.fetch = { ball: b, stage: 'go', t: 0 };
      b.fetcher = best;
      if (best.state === 'act') { leaveSeat(best); best.tasks.unshift({ do: 'act', kind: best.task.kind, dur: Math.max(5, best.task.dur - best.t), spot: null }); }
      best.emote = { icon: '!', t: 1 };
    }
  }
}

function fetchBall(npc, dt, player, balls) {
  const f = npc.fetch, b = f.ball, p = npc.rig.pos;
  f.t += dt;
  if (!balls.includes(b) || (f.stage === 'go' && (f.t > 9 || b.z > 3 || Math.hypot(b.x - p.x, b.y - p.y) > 18))) { b.fetcher = null; npc.fetch = null; npc.fetchDir = null; npc.state = 'walk'; nextTask(npc); return; }
  if (f.stage === 'go') {
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
    npc.fetchDir = d > 0.3 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 };
    if (d < 1.4) {
      if (Math.hypot(b.vx, b.vy) > 6) { b.vx *= 0.2; b.vy *= 0.2; }   // trap it with a foot first
      else { f.stage = 'hold'; f.t = 0; b.heldBy = npc; npc.fetchDir = { x: 0, y: 0 }; }
    }
  } else if (f.stage === 'hold') {
    npc.fetchDir = { x: 0, y: 0 };
    // (a ball from somebody shooting around goes back to them; anything else to the player)
    if (b.scene && b.by?.pos && b.by.world) player = b.by;
    const dx = player.pos.x - p.x, dy = player.pos.y - p.y;
    npc.rig.facing += Math.atan2(Math.sin(Math.atan2(dy, dx) - npc.rig.facing), Math.cos(Math.atan2(dy, dx) - npc.rig.facing)) * Math.min(1, dt * 6);
    if (f.t > 0.9) {
      // throw it back: arc that lands a step in front of the player
      const tx = player.pos.x + player.vel.x * 0.6, ty = player.pos.y + player.vel.y * 0.6;
      const D = Math.hypot(tx - p.x, ty - p.y), T = Math.max(0.55, Math.min(1.4, D / 20));
      b.heldBy = null; b.fetcher = null; b.returned = true;
      b.vx = (tx - b.x) / T; b.vy = (ty - b.y) / T; b.vz = (4.2 - b.z + 16 * T * T) / T;
      npc.react = { kind: 'throw', delay: 0, t: 0, dur: 0.5 };
      npc.fetch = null; npc.fetchDir = null; npc.state = 'walk'; nextTask(npc);
    }
  }
}

export function heldBallPosition(b) {
  const r = b.heldBy.rig, h = r.J.hand;
  if (!h) return;
  b.x = (h[1].x + h[-1].x) / 2; b.y = (h[1].y + h[-1].y) / 2; b.z = (h[1].z + h[-1].z) / 2; b.vx = b.vy = b.vz = 0;
}
