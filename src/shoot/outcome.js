// What a shot physically did, read back from the ball's contact log (nothing here decides it).
// Front/back/left/right are relative to the shooter's line to the rim.
import { RIM_R } from '../hoop.js';
import { RIM_Z } from '../config.js';

export function classifyShot(b, made) {
  const s = b.shot, h = s?.hoop, log = b.log || [];
  const cut = log.findIndex((e) => e.k === 'ground');
  const pre = (cut >= 0 ? log.slice(0, cut) : log).filter((e) => !e.h || e.h === h);
  const rims = pre.filter((e) => e.k === 'rim'), boards = pre.filter((e) => e.k === 'board');
  const scoreAt = made ? b.scoredAt ?? Infinity : Infinity;
  const before = (k) => pre.filter((e) => e.k === k && e.t <= scoreAt);
  const D = s?.dir || { x: 1, y: 0 }, Sd = { x: -D.y, y: D.x };
  const c = h ? { x: h.x, y: h.y } : { x: b.x, y: b.y };
  const rel = (e) => ({ a: (e.x - c.x) * D.x + (e.y - c.y) * D.y, l: (e.x - c.x) * Sd.x + (e.y - c.y) * Sd.y });
  const out = { made, kind: '', rimHits: rims.length, board: boards.length > 0 };
  if (made) {
    const br = before('board'), rr = before('rim');
    if (br.length && (!rr.length || br[0].t < rr[0].t)) out.kind = rr.length ? 'bank, off the rim' : 'bank shot';
    else if (br.length) out.kind = 'rim, glass, in';
    else if (!rr.length) out.kind = 'swish';
    else if (rr.length >= 3 || scoreAt - rr[0].t > 0.35) out.kind = 'rolled in';
    else out.kind = rr.length === 1 && rel(rr[0]).a > 0.3 ? 'back rim, in' : 'rim in';
    return out;
  }
  if (!rims.length && !boards.length) {
    // airball: where it went past the ring (closest approach in the shooter's frame)
    const m = s?.closest;
    if (m) {
      out.miss = { a: +m.a.toFixed(2), l: +m.l.toFixed(2) };
      out.kind = Math.abs(m.a) >= Math.abs(m.l) ? (m.a < 0 ? 'airball short' : 'airball long') : (m.l > 0 ? 'airball right' : 'airball left');
    } else out.kind = 'airball';
    return out;
  }
  const first = pre[0];
  if (first.k === 'board' && !rims.length) { out.kind = 'off the glass'; return out; }
  const fr = rims[0], q = rel(fr);
  if (b.dipped && rims.length >= 2) out.kind = 'in and out';
  else if (q.a < -RIM_R * 0.45) out.kind = 'front rim';
  else if (q.a > RIM_R * 0.45) out.kind = 'back rim';
  else out.kind = q.l > 0 ? 'right side of the rim' : 'left side of the rim';
  if (first.k === 'board') out.kind = 'glass, then ' + out.kind;
  return out;
}

// track the ball's closest approach to the ring centre (for airball direction)
export function trackClosest(b) {
  const s = b.shot; if (!s?.hoop) return;
  const h = s.hoop, dz = b.z - RIM_Z;
  if (Math.abs(dz) > 1.5) return;
  const a = (b.x - h.x) * s.dir.x + (b.y - h.y) * s.dir.y, l = -(b.x - h.x) * s.dir.y + (b.y - h.y) * s.dir.x;
  const d = Math.hypot(a, l, dz);
  if (!s.closest || d < s.closest.d) s.closest = { a, l, d };
}
