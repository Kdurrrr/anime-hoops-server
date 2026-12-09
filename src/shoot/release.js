// The release: from WHERE the ball actually is when the fingers let go, work out the ideal launch
// (the same flight physics the ball will really fly, so the prediction is exact), then apply the
// athlete's release error ONCE. After that nothing touches the ball but physics.
import { PHYS, ballAccel, contactImpulse, BALL_R } from '../hoop.js';
import { RIM_Z } from '../config.js';
import { CAL, curve3 } from './calibration.js';

const DT = 1 / 120;
const acc = { x: 0, y: 0, z: 0 };

// Fly a released ball (with the target hoop's glass, no rim) until its centre comes DOWN through
// height zc. Returns the crossing, or null if it never gets that high / never comes down.
export function flyTo(p0, v0, w, hoop, zc, keepPath = false) {
  const b = { x: p0.x, y: p0.y, z: p0.z, vx: v0.x, vy: v0.y, vz: v0.z, wx: w.x, wy: w.y, wz: w.z };
  const path = keepPath ? [{ x: b.x, y: b.y, z: b.z }] : null;
  let board = false, pz = b.z, px = b.x, py = b.y;
  for (let i = 0; i < 720; i++) {
    ballAccel(b.vx, b.vy, b.vz, b.wx, b.wy, b.wz, acc);
    b.vx += acc.x * DT; b.vy += acc.y * DT; b.vz += acc.z * DT;
    px = b.x; py = b.y; pz = b.z;
    b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (hoop && Math.abs(b.y - hoop.y) < 3 + BALL_R && b.z > 9.5 - BALL_R && b.z < 13.5 + BALL_R) {
      const side = (b.x - hoop.boardX) * hoop.dir;
      if (side < BALL_R && side > -0.5) { b.x = hoop.boardX + hoop.dir * BALL_R; if (contactImpulse(b, hoop.dir, 0, 0, PHYS.boardE, PHYS.boardMu) > 0) board = true; }
    }
    if (path && i % 2 === 1) path.push({ x: b.x, y: b.y, z: b.z });
    if (b.vz < 0 && pz > zc && b.z <= zc) {
      const k = (pz - zc) / Math.max(1e-6, pz - b.z);
      return { x: px + (b.x - px) * k, y: py + (b.y - py) * k, t: (i + k) * DT, vx: b.vx, vy: b.vy, vz: b.vz, board, path };
    }
    if (b.z < 0) break;
  }
  return null;
}

const dirOf = (th, ph) => ({ x: Math.cos(th) * Math.cos(ph), y: Math.cos(th) * Math.sin(ph), z: Math.sin(th) });
export const backspin = (ph, hz) => { const w = hz * Math.PI * 2; return { x: Math.sin(ph) * w, y: -Math.cos(ph) * w, z: 0 }; };

// does this flight clip the ring before it comes down through the target height? (close finishes
// released at or below rim height need enough arc to get over the front of the rim)
function clipsRim(R, sol, hoop, zc) {
  const v = { x: sol.speed * Math.cos(sol.elev) * Math.cos(sol.azim), y: sol.speed * Math.cos(sol.elev) * Math.sin(sol.azim), z: sol.speed * Math.sin(sol.elev) };
  const c = flyTo(R, v, backspin(sol.azim, sol.spinHz), hoop, zc, true);
  if (!c?.path || !hoop) return false;
  const pts = c.path;
  for (let i = 0; i < pts.length - 1; i++) {
    const q = pts[i], dx = q.x - hoop.x, dy = q.y - hoop.y, hd = Math.hypot(dx, dy) || 1e-4;
    const d = Math.hypot(hd - 0.75, q.z - RIM_Z);
    if (d < BALL_R + 0.05) return true;
  }
  return false;
}

// Ideal launch for a given elevation angle: speed + direction (Newton on the real flight). `bank`
// starts the search off the glass (mirrored target) so it converges on a bank shot. If the perfect
// flight at that angle would clip the rim, the athlete puts more arc on it.
export function solveLaunch(R, aim, elev, spinHz, hoop, bank = false) {
  let th = elev, sol = null;
  for (let k = 0; k < 6; k++) {
    sol = solveAt(R, aim, th, spinHz, hoop, bank);
    if (!sol || !clipsRim(R, sol, hoop, aim.z)) return sol;
    th = Math.min(1.38, th + 0.07);
  }
  return sol;
}

// (exported: the release re-solves the speed for the arc actually let go on - controller.js)
export function solveAt(R, aim, elev, spinHz, hoop, bank) {
  const dx = aim.x - R.x, dy = aim.y - R.y, Dh = Math.hypot(dx, dy) || 1e-3, dz = aim.z - R.z;
  const ux = dx / Dh, uy = dy / Dh;
  let th = elev;
  // the arc must at least clear the target height
  if (Dh * Math.tan(th) - dz < 0.4) th = Math.min(1.35, Math.atan2(dz + 0.4, Dh) + 0.15);
  let ph = Math.atan2(dy, dx);
  if (bank && hoop) { const fx = hoop.boardX + hoop.dir * BALL_R, mx = 2 * fx - aim.x; ph = Math.atan2(aim.y - R.y, mx - R.x); }
  const Dg = bank && hoop ? Math.hypot(2 * (hoop.boardX + hoop.dir * BALL_R) - aim.x - R.x, aim.y - R.y) : Dh;
  let s = Math.sqrt((PHYS.g * Dg * Dg) / (2 * Math.cos(th) ** 2 * Math.max(0.2, Dg * Math.tan(th) - dz))) * 1.03;
  const err = (sp, pp) => {
    const c = flyTo(R, scale(dirOf(th, pp), sp), backspin(pp, spinHz), hoop, aim.z);
    if (!c) return null;
    const ex = c.x - aim.x, ey = c.y - aim.y;
    return { a: ex * ux + ey * uy, l: -ex * uy + ey * ux, c };
  };
  let e = null, best = null;
  for (let it = 0; it < 16; it++) {
    e = err(s, ph);
    if (!e) { s *= 1.06; continue; }
    const m = Math.hypot(e.a, e.l);
    if (!best || m < best.m) best = { s, ph, m, c: e.c };
    if (m < 0.003) break;
    const hs = s * 0.004, hp = 0.003;
    const es = err(s + hs, ph), ep = err(s, ph + hp);
    if (!es || !ep) { s *= 1.02; continue; }
    const j11 = (es.a - e.a) / hs, j12 = (ep.a - e.a) / hp, j21 = (es.l - e.l) / hs, j22 = (ep.l - e.l) / hp;
    const det = j11 * j22 - j12 * j21;
    if (Math.abs(det) < 1e-9) { s *= 1 - Math.sign(e.a) * 0.01; continue; }
    let ds = (-e.a * j22 + e.l * j12) / det, dp = (e.a * j21 - e.l * j11) / det;
    ds = Math.max(-0.12 * s, Math.min(0.12 * s, ds)); dp = Math.max(-0.15, Math.min(0.15, dp));
    s += ds; ph += dp;
  }
  if (!best) return null;
  const c = best.c;
  return { speed: best.s, elev: th, azim: best.ph, spinHz, entry: Math.atan2(-c.vz, Math.hypot(c.vx, c.vy)), t: c.t, board: c.board, miss: best.m };
}
const scale = (v, k) => ({ x: v.x * k, y: v.y * k, z: v.z * k });

// launch angle (radians) the athlete's form chooses for this shot
export function launchAngle(D, relZ, plan, form) {
  const L = CAL.launch;
  let deg = plan.launchDeg ?? (L.base + Math.max(0, D - L.ref) * L.perFt + (form?.arc || 0) * L.arc);
  deg += Math.max(0, 9 - relZ) * 0.4;                     // released low: a touch more arc
  return (Math.max(L.min, Math.min(L.max, deg)) * Math.PI) / 180;
}

// Gaussian from the controller's seeded stream
export function gaussFrom(rng) {
  let u = 0, v = 0;
  while (u < 1e-9) u = rng();
  v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export const spinFor = (touch01) => curve3(CAL.spinHz, touch01);
export { RIM_Z };
