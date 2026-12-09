// A small coastal ecosystem that runs on its own: dogs on leashes (sniffing, chasing a loose
// ball), pigeons working the plaza and promenade (scatter when you come through), crabs that
// scuttle sideways and duck into burrows, butterflies around the flowers, lizards on the
// rocks, and parakeets hopping between palm crowns.
import { PPF, HZ, SUN, SHORE_Y, WORLD, FOREST } from './config.js';
import { BUSHES, ROCKS, PALMS, materialAt, M, promY } from './world.js';
import { rect, disc, ellipse, line } from './pixel.js';
import { sky } from './sky.js';

const F = (v) => v * PPF;
const rand = (a, b) => a + Math.random() * (b - a);
const OUT = '#2a1c36';
const P = (x, y, z = 0) => ({ x: x * PPF, y: (y - z * HZ) * PPF });
let sfx = () => {};
export function onAnimalSound(fn) { sfx = fn; }

// ---------------------------------------------------------------- dogs
export const dogs = [];
const DOG_COLS = [['#c98d52', '#f2d4a8'], ['#2a2420', '#5a4a40'], ['#f2ece0', '#d9cbb3'], ['#8a5a3a', '#c9a77a'], ['#6a6a72', '#9a9aa2']];
export function makeDog(owner) {
  const [c, c2] = DOG_COLS[Math.floor(Math.random() * DOG_COLS.length)];
  const d = { owner, x: owner.rig.pos.x + 2, y: owner.rig.pos.y + 1, vx: 0, vy: 0, hd: 0, ph: 0, c, c2, size: rand(0.8, 1.25), sniff: 0, chase: null, bark: 0, wag: 0 };
  owner.dog = d; owner.dogHand = Math.random() < 0.5 ? 1 : -1;
  dogs.push(d);
}

function updateDogs(dt, balls, people) {
  for (let i = dogs.length - 1; i >= 0; i--) {
    const d = dogs[i], o = d.owner;
    if (!people.includes(o)) { dogs.splice(i, 1); continue; }
    const op = o.rig.pos, f = { x: Math.cos(o.rig.facing), y: Math.sin(o.rig.facing) };
    d.sniff = Math.max(0, d.sniff - dt);
    d.bark = Math.max(0, d.bark - dt);
    if (!d.sniff && Math.random() < dt * 0.08) d.sniff = rand(1.5, 4);
    let tx = op.x + f.x * 2.6 + -f.y * 1.2, ty = op.y + f.y * 2.6 + f.x * 1.2, spd = 7;
    // a loose ball nearby is the most interesting thing in the world
    d.chase = null;
    for (const b of balls) if (!b.heldBy && b.z < 2 && Math.hypot(b.x - d.x, b.y - d.y) < 14) d.chase = b;
    if (d.chase) { tx = d.chase.x; ty = d.chase.y; spd = 11; if (!d.bark && Math.random() < dt * 2) { d.bark = 0.8; sfx('bark', d.x, d.y); } }
    else if (d.sniff) { tx = d.x; ty = d.y; o.slow = 0.25; }
    if (!d.sniff) o.slow = 0;
    const dx = tx - d.x, dy = ty - d.y, dist = Math.hypot(dx, dy);
    const want = dist > 0.4 ? { x: (dx / dist) * Math.min(spd, dist * 3), y: (dy / dist) * Math.min(spd, dist * 3) } : { x: 0, y: 0 };
    d.vx += (want.x - d.vx) * Math.min(1, dt * 6); d.vy += (want.y - d.vy) * Math.min(1, dt * 6);
    // the leash: can't get more than 6ft from the hand
    let nx = d.x + d.vx * dt, ny = d.y + d.vy * dt;
    const lx = nx - op.x, ly = ny - op.y, ll = Math.hypot(lx, ly);
    if (ll > 6) { nx = op.x + (lx / ll) * 6; ny = op.y + (ly / ll) * 6; }
    d.x = nx; d.y = ny;
    const sp = Math.hypot(d.vx, d.vy);
    if (sp > 0.5) d.hd = Math.atan2(d.vy, d.vx);
    d.ph += dt * (4 + sp * 2.2);
    d.wag += dt * (d.chase ? 22 : 12);
    if (d.chase && Math.hypot(d.chase.x - d.x, d.chase.y - d.y) < 1.2) { d.chase.vx += Math.cos(d.hd) * 2; d.chase.vy += Math.sin(d.hd) * 2; }   // nose it along
  }
}

function drawDog(ctx, d) {
  const s = d.size, f = { x: Math.cos(d.hd), y: Math.sin(d.hd) }, r = { x: -f.y, y: f.x };
  const sp = Math.hypot(d.vx, d.vy), z = 1.0 * s;
  const body = P(d.x, d.y, z);
  ellipse(ctx, F(d.x), F(d.y) + 1, F(0.9 * s), F(0.45 * s), d.hd, 'rgba(25,18,35,0.3)');
  for (const [k, sd] of [[0.55, 1], [0.55, -1], [-0.5, 1], [-0.5, -1]]) {
    const ph = Math.sin(d.ph + (k > 0 ? 0 : Math.PI) + (sd > 0 ? 0 : Math.PI)) * Math.min(1, sp / 3) * 0.35;
    const hip = P(d.x + f.x * k * s + r.x * sd * 0.25 * s, d.y + f.y * k * s + r.y * sd * 0.25 * s, z - 0.1), foot = P(d.x + f.x * (k * s + ph) + r.x * sd * 0.28 * s, d.y + f.y * (k * s + ph) + r.y * sd * 0.28 * s, 0);
    line(ctx, hip.x, hip.y, foot.x, foot.y, OUT, 3); line(ctx, hip.x, hip.y, foot.x, foot.y, d.c, 1);
  }
  const tail = P(d.x - f.x * 0.95 * s + r.x * Math.sin(d.wag) * 0.35, d.y - f.y * 0.95 * s + r.y * Math.sin(d.wag) * 0.35, z + 0.5);
  const tb = P(d.x - f.x * 0.7 * s, d.y - f.y * 0.7 * s, z + 0.1);
  line(ctx, tb.x, tb.y, tail.x, tail.y, OUT, 3); line(ctx, tb.x, tb.y, tail.x, tail.y, d.c, 1);
  ellipse(ctx, body.x, body.y, F(0.8 * s) + 1, F(0.38 * s) + 1, d.hd, OUT);
  ellipse(ctx, body.x, body.y, F(0.8 * s), F(0.38 * s), d.hd, (u, v) => (v < -0.3 ? d.c2 : d.c));
  const sniffDip = d.sniff ? 0.45 : 0;
  const head = P(d.x + f.x * 0.95 * s, d.y + f.y * 0.95 * s, z + 0.35 - sniffDip);
  disc(ctx, head.x, head.y, F(0.32 * s) + 1, OUT); disc(ctx, head.x, head.y, F(0.32 * s), d.c);
  const nose = { x: head.x + f.x * 3 * s, y: head.y + f.y * 2 * s + 1 };
  rect(ctx, nose.x, nose.y, 2, 1, d.c2); rect(ctx, nose.x + f.x * 1.5, nose.y, 1, 1, OUT);
  for (const sd of [-1, 1]) rect(ctx, head.x + r.x * sd * 2.4 - 1, head.y + r.y * sd * 1.5 - 2, 2, 3, d.c2);
  if (f.y > -0.3) rect(ctx, head.x + f.x * 1.2, head.y + f.y + 0, 1, 1, OUT);
  rect(ctx, (body.x + head.x) / 2, (body.y + head.y) / 2, 2, 1, '#ff4f5a');                  // collar
}

export function leashLines(ctx, cam) {
  for (const d of dogs) {
    const h = d.owner.rig.J.hand?.[d.owner.dogHand || 1];
    if (!h) continue;
    const a = { x: h.x * PPF - cam.x, y: (h.y - h.z * HZ) * PPF - cam.y }, b = { x: d.x * PPF - cam.x, y: (d.y - 1.2 * d.size * HZ) * PPF - cam.y };
    const midx = (a.x + b.x) / 2, midy = (a.y + b.y) / 2 + (Math.hypot(d.x - d.owner.rig.pos.x, d.y - d.owner.rig.pos.y) < 5 ? 4 : 1);
    line(ctx, a.x, a.y, midx, midy, '#ff4f5a', 1); line(ctx, midx, midy, b.x, b.y, '#ff4f5a', 1);
  }
}

// ---------------------------------------------------------------- pigeons
const pigeons = [];
const PIGEON_HOMES = FOREST ? [] : [[36, 80, 7], [80, promY(80), 10], [150, promY(150), 10], [110, 44, 8], [190, 82, 6]];
function landSpot(cx, cy, r) {
  for (let i = 0; i < 30; i++) {
    const x = cx + rand(-r, r), y = cy + rand(-r * 0.6, r * 0.6), m = materialAt(x, y);
    if (m === M.PAVER || m === M.PROM || m === M.CONCRETE) return { x, y };
  }
  return { x: cx, y: cy };
}
for (const [cx, cy, r] of PIGEON_HOMES) for (let i = 0; i < 4 + Math.floor(Math.random() * 3); i++) {
  const s = landSpot(cx, cy, r);
  pigeons.push({ x: s.x, y: s.y, z: 0, vx: 0, vy: 0, vz: 0, hd: rand(0, 6.3), mode: 'ground', peck: 0, walk: 0, t: rand(0, 3), home: [cx, cy, r], ph: rand(0, 6), shade: Math.random() < 0.3 ? '#8a8a9a' : '#a9a9ba' });
}

function updatePigeons(dt, movers, raining) {
  for (const g of pigeons) {
    g.ph += dt; g.t -= dt;
    if (g.mode === 'ground') {
      g.peck = Math.max(0, g.peck - dt);
      if (g.t < 0) { g.t = rand(0.6, 2.4); if (Math.random() < 0.5) g.peck = 0.4; else { g.hd += rand(-1.4, 1.4); g.walk = rand(0.4, 1.4); } if (Math.random() < 0.05) sfx('coo', g.x, g.y); }
      if (g.walk > 0) { g.walk -= dt; g.x += Math.cos(g.hd) * 1.3 * dt; g.y += Math.sin(g.hd) * 1.3 * dt; }
      for (const m of movers) {
        const dx = g.x - m.x, dy = g.y - m.y, d = Math.hypot(dx, dy), sp = Math.hypot(m.vx, m.vy);
        const scare = sp > 7 ? 7 : sp > 1.5 ? 3.2 : 1.6;
        if (d < scare) {
          if (sp < 5 && d > 1.6 && Math.random() < 0.6) { g.hd = Math.atan2(dy, dx); g.walk = 0.6; continue; }   // just hop out of the way
          const a = Math.atan2(dy, dx) + rand(-0.6, 0.6);
          g.mode = 'fly'; g.vx = Math.cos(a) * rand(9, 13); g.vy = Math.sin(a) * rand(9, 13); g.vz = rand(8, 12); g.t = rand(1.5, 3.5);
          if (Math.random() < 0.4) sfx('flutter', g.x, g.y);
          break;
        }
      }
      if (raining && Math.random() < dt * 0.05) { g.mode = 'fly'; g.vx = rand(-8, 8); g.vy = rand(-8, 8); g.vz = 10; g.t = 4; }
    } else {
      g.x += g.vx * dt; g.y += g.vy * dt; g.z = Math.max(0, g.z + g.vz * dt); g.vz -= 6 * dt;
      g.hd = Math.atan2(g.vy, g.vx);
      if (g.t < 0) {
        if (!g.land) g.land = raining ? landSpot(192, 83, 5) : landSpot(g.home[0], g.home[1], g.home[2]);
        const dx = g.land.x - g.x, dy = g.land.y - g.y, d = Math.hypot(dx, dy);
        g.vx += ((dx / (d || 1)) * Math.min(10, d * 2) - g.vx) * dt * 3; g.vy += ((dy / (d || 1)) * Math.min(10, d * 2) - g.vy) * dt * 3;
        g.vz = -g.z * 2;
        if (d < 0.4) { g.mode = 'ground'; g.z = 0; g.land = null; g.t = rand(0.5, 2); }
      } else if (g.z > 6) g.vz = Math.min(g.vz, 1);
    }
  }
}

function drawPigeon(ctx, g) {
  const f = { x: Math.cos(g.hd), y: Math.sin(g.hd) }, c = P(g.x, g.y, g.z + 0.35);
  if (g.mode === 'fly') {
    const flap = Math.sin(g.ph * 22) * 3;
    for (const s of [-1, 1]) line(ctx, c.x, c.y, c.x - f.y * s * 5, c.y + f.x * s * 4 - flap, g.shade, 2);
  }
  ellipse(ctx, c.x, c.y, 3.5, 2.2, g.hd, OUT);
  ellipse(ctx, c.x, c.y, 2.6, 1.5, g.hd, (u) => (u < -0.5 ? '#4a4a5a' : g.shade));
  const bob = g.peck > 0 ? Math.abs(Math.sin(g.peck * 16)) * 2 : Math.sin(g.ph * 8) * 0.5 * (g.walk > 0 ? 1 : 0);
  const h = { x: c.x + f.x * (3 + bob), y: c.y + f.y * (2 + bob) - 1 + bob };
  rect(ctx, h.x - 1, h.y - 1, 3, 3, OUT); rect(ctx, h.x, h.y, 1, 1, '#5a8a7a');
  rect(ctx, h.x + f.x * 2, h.y + f.y + 1, 1, 1, '#e8a040');
}

// ---------------------------------------------------------------- crabs
const crabs = FOREST ? [] : Array.from({ length: 7 }, () => { const x = rand(5, WORLD.w - 5), y = rand(SHORE_Y - 6, SHORE_Y - 1.5); return { x, y, hx: x, hy: y, hd: rand(0, 6.3), mode: 'out', t: rand(1, 4), vx: 0, vy: 0 }; });
function updateCrabs(dt, movers) {
  for (const c of crabs) {
    c.t -= dt;
    if (c.mode === 'hidden') { if (c.t < 0) { c.mode = 'out'; c.t = rand(2, 5); } continue; }
    let flee = null;
    for (const m of movers) if (Math.hypot(m.x - c.x, m.y - c.y) < 6) flee = m;
    if (flee) {
      // crabs run sideways back to the burrow
      const dx = c.hx - c.x, dy = c.hy - c.y, d = Math.hypot(dx, dy);
      if (d < 0.3) { c.mode = 'hidden'; c.t = rand(5, 12); continue; }
      c.vx = (dx / d) * 6; c.vy = (dy / d) * 6;
    } else if (c.t < 0) { c.t = rand(1, 3); const a = c.hd + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1); c.vx = Math.cos(a) * 1.5; c.vy = Math.sin(a) * 1.5; if (Math.random() < 0.3) { c.vx = 0; c.vy = 0; } }
    c.x += c.vx * dt; c.y += c.vy * dt;
    if (Math.hypot(c.x - c.hx, c.y - c.hy) > 5) { c.vx = (c.hx - c.x) * 0.5; c.vy = (c.hy - c.y) * 0.5; }
  }
}
function drawCrab(ctx, c) {
  const p = P(c.x, c.y, 0.15), moving = Math.hypot(c.vx, c.vy) > 0.5, leg = moving ? (Math.floor(performance.now() / 70) % 2) : 0;
  for (const s of [-1, 1]) { rect(ctx, p.x + s * 3, p.y - 1 + leg, 1, 2, '#c94a2a'); rect(ctx, p.x + s * 4, p.y - 3, 2, 2, '#e8603a'); }
  ellipse(ctx, p.x, p.y, 3.2, 2.2, 0, OUT); ellipse(ctx, p.x, p.y, 2.4, 1.5, 0, '#e8603a');
  rect(ctx, p.x - 1, p.y - 2, 1, 1, OUT); rect(ctx, p.x + 1, p.y - 2, 1, 1, OUT);
}

// ---------------------------------------------------------------- butterflies, lizards, parakeets
const FLOWER_BUSHES = BUSHES.filter((b) => b.kind !== 'fern');
const flies = FOREST ? [] : Array.from({ length: 10 }, (_, i) => { const b = FLOWER_BUSHES[i % FLOWER_BUSHES.length]; return { b, x: b.x, y: b.y, z: 2, tx: b.x, ty: b.y, tz: 2, ph: rand(0, 6), c: ['#ffd25a', '#ffffff', '#ff9a4d', '#7fc8ff', '#ff8fd0'][i % 5], t: 0 }; });
function updateFlies(dt) {
  for (const f of flies) {
    f.ph += dt; f.t -= dt;
    if (f.t < 0) { f.t = rand(0.8, 2.5); const b = Math.random() < 0.08 ? FLOWER_BUSHES[Math.floor(Math.random() * FLOWER_BUSHES.length)] : f.b; f.b = b; f.tx = b.x + rand(-b.r, b.r); f.ty = b.y + rand(-b.r, b.r) * 0.7; f.tz = rand(1.2, 3.8); }
    f.x += (f.tx - f.x) * dt * 1.2 + Math.sin(f.ph * 7) * dt * 1.5; f.y += (f.ty - f.y) * dt * 1.2 + Math.cos(f.ph * 5) * dt; f.z += (f.tz - f.z) * dt * 1.5 + Math.sin(f.ph * 11) * dt * 2;
  }
}
function drawFly(ctx, f) {
  const p = P(f.x, f.y, f.z), open = Math.sin(f.ph * 26) > 0;
  rect(ctx, p.x, p.y, 1, 2, '#2a1c36');
  if (open) { rect(ctx, p.x - 2, p.y - 1, 2, 2, f.c); rect(ctx, p.x + 1, p.y - 1, 2, 2, f.c); } else { rect(ctx, p.x - 1, p.y - 1, 1, 2, f.c); rect(ctx, p.x + 1, p.y - 1, 1, 2, f.c); }
}

const lizards = ROCKS.slice(0, 5).map(([x, y, r], i) => ({ x, y, z: r * 0.7, rock: i, hd: rand(0, 6.3), mode: 'bask', t: rand(1, 4), bob: 0 }));
function updateLizards(dt, movers) {
  for (const L of lizards) {
    L.t -= dt; L.bob = Math.max(0, L.bob - dt);
    if (L.mode === 'bask') {
      if (L.t < 0) { L.t = rand(2, 6); L.bob = 0.6; }
      if (movers.some((m) => Math.hypot(m.x - L.x, m.y - L.y) < 5)) { const k = (L.rock + 1 + Math.floor(Math.random() * (ROCKS.length - 1))) % ROCKS.length; L.rock = k; L.mode = 'dart'; }
    } else {
      const [rx, ry, rr] = ROCKS[L.rock], dx = rx - L.x, dy = ry - L.y, d = Math.hypot(dx, dy);
      L.hd = Math.atan2(dy, dx); L.z = d < 1 ? rr * 0.7 : 0.1;
      if (d < 0.3) { L.mode = 'bask'; L.t = rand(2, 6); } else { const s = Math.min(d, 14 * dt); L.x += (dx / d) * s; L.y += (dy / d) * s; }
    }
  }
}
function drawLizard(ctx, L) {
  const f = { x: Math.cos(L.hd), y: Math.sin(L.hd) }, p = P(L.x, L.y, L.z + 0.05);
  const wig = L.mode === 'dart' ? Math.sin(performance.now() / 40) * 1.5 : 0;
  line(ctx, p.x - f.x * 3, p.y - f.y * 2, p.x - f.x * 7 + wig, p.y - f.y * 5 + wig, '#5a7a2a', 1);
  ellipse(ctx, p.x, p.y, 3, 1.5, L.hd, '#3f6a2a'); rect(ctx, p.x, p.y, 1, 1, '#7fb04a');
  rect(ctx, p.x + f.x * 3, p.y + f.y * 2 - (L.bob > 0 ? Math.round(Math.abs(Math.sin(L.bob * 20))) : 0), 2, 2, '#4a7a2a');
}

const parakeets = FOREST ? [] : Array.from({ length: 4 }, (_, i) => ({ palm: PALMS[(i * 3) % PALMS.length], x: 0, y: 0, z: 0, mode: 'perch', t: rand(3, 10), from: null, to: null, u: 0, c: i % 2 ? '#5fd05a' : '#ffd25a', ph: rand(0, 6) }));
function updateParakeets(dt) {
  for (const b of parakeets) {
    b.ph += dt; b.t -= dt;
    if (b.mode === 'perch') {
      b.x = b.palm.x + b.palm.lean * b.palm.h * 0.2 + 1.2; b.y = b.palm.y + 0.4; b.z = b.palm.h + 0.8;
      if (b.t < 0 && sky.night < 0.5) { b.mode = 'fly'; b.from = { x: b.x, y: b.y, z: b.z }; b.palm = PALMS[Math.floor(Math.random() * PALMS.length)]; b.u = 0; sfx('chirp', b.x, b.y); }
    } else {
      const to = { x: b.palm.x + b.palm.lean * b.palm.h * 0.2 + 1.2, y: b.palm.y + 0.4, z: b.palm.h + 0.8 }, d = Math.hypot(to.x - b.from.x, to.y - b.from.y);
      b.u += dt * 14 / Math.max(10, d);
      const u = Math.min(1, b.u);
      b.x = b.from.x + (to.x - b.from.x) * u; b.y = b.from.y + (to.y - b.from.y) * u; b.z = b.from.z + (to.z - b.from.z) * u + Math.sin(u * Math.PI) * 6;
      if (u >= 1) { b.mode = 'perch'; b.t = rand(6, 20); if (Math.random() < 0.5) sfx('chirp', b.x, b.y); }
    }
  }
}
function drawParakeet(ctx, b) {
  const p = P(b.x, b.y, b.z);
  if (b.mode === 'fly') { const fl = Math.sin(b.ph * 30) * 2; rect(ctx, p.x - 3, p.y - 1 + fl, 2, 1, b.c); rect(ctx, p.x + 2, p.y - 1 + fl, 2, 1, b.c); }
  rect(ctx, p.x - 1, p.y - 2, 3, 4, OUT); rect(ctx, p.x, p.y - 1, 1, 2, b.c); rect(ctx, p.x, p.y - 2, 1, 1, '#ff6a4a');
  if (b.mode === 'perch') rect(ctx, p.x, p.y + 2, 1, 2, '#3a8aff');
}

// ---------------------------------------------------------------- module API
export function updateAnimals(dt, ctx) {
  const movers = ctx.movers;
  updateDogs(dt, ctx.balls, ctx.people);
  updatePigeons(dt, movers.concat(dogs.map((d) => ({ x: d.x, y: d.y, vx: d.vx * 1.5, vy: d.vy * 1.5 }))), ctx.raining);
  updateCrabs(dt, movers);
  updateLizards(dt, movers);
  if (sky.night < 0.5 && !ctx.raining) updateFlies(dt);
  updateParakeets(dt);
}

const vis = (v, x, y, m = 4) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m + 6;
export function animalDrawables(view) {
  const out = [];
  for (const d of dogs) if (vis(view, d.x, d.y)) out.push({ y: d.y, draw: (c) => drawDog(c, d) });
  for (const g of pigeons) if (g.mode === 'ground' && vis(view, g.x, g.y)) out.push({ y: g.y, draw: (c) => drawPigeon(c, g) });
  for (const c of crabs) if (c.mode === 'out' && vis(view, c.x, c.y)) out.push({ y: c.y, draw: (cx) => drawCrab(cx, c) });
  for (const L of lizards) if (vis(view, L.x, L.y)) out.push({ y: L.y + 1.5, draw: (c) => drawLizard(c, L) });
  return out;
}
export function drawAnimalsOverhead(ctx, view) {
  for (const g of pigeons) if (g.mode === 'fly' && vis(view, g.x, g.y, 10)) drawPigeon(ctx, g);
  if (sky.night < 0.5) for (const f of flies) if (vis(view, f.x, f.y)) drawFly(ctx, f);
  for (const b of parakeets) if (vis(view, b.x, b.y, 10)) drawParakeet(ctx, b);
  for (const c of crabs) if (c.mode === 'hidden' && vis(view, c.hx, c.hy)) rect(ctx, F(c.hx), F(c.hy), 2, 1, '#6a4a2a');
}
export function animalShadows(sctx) {
  for (const g of pigeons) if (g.mode === 'fly') ellipse(sctx, F(g.x + g.z * SUN.x), F(g.y + g.z * SUN.y), 3, 2, 0, '#000');
  for (const d of dogs) ellipse(sctx, F(d.x + SUN.x), F(d.y + SUN.y), F(0.8 * d.size), F(0.4 * d.size), d.hd, '#000');
}
