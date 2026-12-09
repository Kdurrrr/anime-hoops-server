// world/spectators.js - the people watching a match (directive 11, wave 2; WORLD-PLAN "Matches"): members without a
// seat are not sim athletes in a match segment; every client draws them as presentation-only figures, in their own
// clothes, on the stage's spectator spots (stage.spawns.spectate), facing the court. A figure is a rig of its own
// (src/rig.js Player), never in world.athletes: nothing collides with it, nothing can reach it, the ball never sees it.
// In the lobby everyone is a real athlete (seat.add), so there are no figures there.
//
//   watchers(members)                  the members to draw: no seat in this segment (or watching), sorted by when they
//                                      joined (then id) - the same order on every client
//   assignSpots(list, spots, mid?)     [{ member, x, y, a }]: the spots nearest midcourt first; more watchers than
//                                      spots stand a row further out (pure)
//   createFigures({ make, look }) -> { sync(assigned), update(dt), list, drawables(draw), dispose() }
import { lookSpec } from './appearance.js';
import { lookFrom, bodyLook } from '../profile/look.js';

const idOf = (m) => m?.id ?? m?.session ?? null;
export const MID = Object.freeze({ x: 113, y: 91 });

export function watchers(members) {
  return (members || [])
    .filter((m) => m && (m.watching || m.spectator || m.seat == null || m.seat < 0))
    .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || String(idOf(a)).localeCompare(String(idOf(b))));
}

export function assignSpots(list, spots, mid = MID) {
  if (!spots?.length) return [];
  const order = [...spots].sort((p, q) => Math.hypot(p.x - mid.x, p.y - mid.y) - Math.hypot(q.x - mid.x, q.y - mid.y) || p.x - q.x || p.y - q.y);
  return list.map((member, i) => {
    const s = order[i % order.length], row = Math.floor(i / order.length);
    // (a second row: one step further from midcourt, along the line from the court to the spot)
    const dx = s.x - mid.x, dy = s.y - mid.y, L = Math.hypot(dx, dy) || 1;
    return { member, x: s.x + (dx / L) * 1.6 * row, y: s.y + (dy / L) * 1.6 * row, a: s.a ?? Math.atan2(mid.y - s.y, mid.x - s.x) };
  });
}

// make({ x, y, facing, look }) -> a rig (the page passes src/rig.js Player); look(member) -> the look (lookSpec + lookFrom)
export function figureLook(member) {
  const spec = lookSpec({ member });
  return spec ? lookFrom({ body: bodyLook(spec.bodySeed), outfit: spec.outfit }) : null;
}

export function createFigures({ make, look = figureLook } = {}) {
  const figs = new Map();           // member id -> { rig, member, x, y, a }
  const api = {
    get list() { return [...figs.values()]; },
    sync(assigned) {
      const keep = new Set();
      for (const s of assigned) {
        const id = idOf(s.member); keep.add(id);
        let f = figs.get(id);
        if (!f) { f = { rig: make({ x: s.x, y: s.y, facing: s.a, look: look(s.member) || {} }), member: s.member, x: s.x, y: s.y, a: s.a, settle: 20 }; figs.set(id, f); }
        if (f.member !== s.member) { f.member = s.member; const L = look(s.member); if (L) f.rig.look = L; }
        if (f.x !== s.x || f.y !== s.y || f.a !== s.a) { f.x = s.x; f.y = s.y; f.a = s.a; f.rig.pos.x = s.x; f.rig.pos.y = s.y; f.rig.facing = s.a; f.settle = 20; }
      }
      for (const id of [...figs.keys()]) if (!keep.has(id)) figs.delete(id);
      return figs.size;
    },
    // (standing still, breathing: an idle input, its own clock; never the sim's)
    update(dt) {
      for (const f of figs.values()) {
        const r = f.rig;
        try {
          const n = f.settle > 0 ? f.settle : 1; f.settle = 0;
          for (let k = 0; k < n; k++) r.update(Math.min(dt, 1 / 30) || 1 / 60, IDLE);
          r.pos.x = f.x; r.pos.y = f.y; if (r.vel) { r.vel.x = 0; r.vel.y = 0; }
          r.facing = f.a;
        } catch { /* (a figure that can't pose stays as it is) */ }
      }
    },
    // [{ y, figure, draw(ctx, cam) }] to depth-sort with the players
    drawables(draw) { return [...figs.values()].map((f) => ({ y: f.y, figure: f, draw: (c, cam) => draw(c, [f.rig], cam) })); },
    dispose() { figs.clear(); },
  };
  return api;
}
const IDLE = Object.freeze({ dir: Object.freeze({ x: 0, y: 0 }), speed: 0, sprint: false, moves: Object.freeze([]) });
