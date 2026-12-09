// The court as you find it, and the ball in a game (court-05) - gate part courtLife:
//   const { T } = await import('/src/devtest-def.js'); await T.regress('courtLife')
// T.courtLifeTests(): a dozen warm starts at different hours - nobody stood in a heap (everyone at their own
// place), bags on the benches and the stands' front row (the floor only once the seats near are full), most
// of them already settled, a few still walking in - and the fence round a game: a ball thrown off the
// baseline or past half court stops against it; one already outside it, or with the fence off (the tests that
// isolate one mechanic), is left alone.
import { people } from './people.js';
import { SPOTS } from './world.js';
import { Ball } from './rig.js';
import { fenceBox } from './game/ballfence.js';

const G = () => window.game;
export function courtParts(T) {
  T.courtLifeTests = (n = 12) => {
    const E = G().embody, sky = window.sky, hourWas = sky.hour, seedWas = E.seed, was = window.__testFreeze, out = { scenes: [] };
    window.__testFreeze = false;
    try {
      for (let k = 0; k < n; k++) {
        E.clear(); E.seed = 7100 + k * 31; E.enc = E.newModel(); sky.hour = [17.2, 18.5, 10.5, 15.4][k % 4];
        E.warmStart({ player: window.player, match: null, vgame: null });
        const emb = people.filter((x) => x.embodied);
        // (heaps among the people at their places - a group still walking in from the street comes in together)
        const placed = emb.filter((x) => x.state === 'act');
        let heaped = 0;
        for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) if (Math.hypot(placed[i].rig.pos.x - placed[j].rig.pos.x, placed[i].rig.pos.y - placed[j].rig.pos.y) < 1.4) heaped++;
        const st = E.stashList(), floor = st.filter((x) => x.floor).length;
        const seatsFree = SPOTS.filter((q) => !q.taken && !q.stuff && ((q.kind === 'bench' && q.watch) || (q.kind === 'stand' && q.tier === 0))).length;
        out.scenes.push({ n: emb.length, heaped, stash: st.length, floor, seatsFree, settled: emb.filter((x) => x.state === 'act').length, walking: emb.filter((x) => x.state === 'walk').length });
      }
    } finally { E.clear(); E.seed = seedWas; E.enc = E.newModel(); sky.hour = hourWas; window.__testFreeze = was; }
    const S = out.scenes;
    // the fence round a game
    const m = T.startMatch(() => ({})), F = fenceBox(m), dir = m.hoop.dir, mid = (m.half.x0 + m.half.x1) / 2;
    const throwBall = (x, y, vx, vy, on = true) => {
      window.__fenceOn = on;
      const b = new Ball(x, y); Object.assign(b, { z: 1.2, vx, vy, vz: 3, scene: m.scene });
      G().freeBalls.push(b);
      try { window.__input = { dir: { x: 0, y: 0 } }; window.__step(150); } finally { window.__fenceOn = false; window.__input = null; }
      const i = G().freeBalls.indexOf(b); if (i >= 0) G().freeBalls.splice(i, 1);
      return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), hits: b.fenceHit || 0, held: !!b.heldBy };
    };
    const base = throwBall(m.hoop.x + dir * 4, 72, -dir * 50, 0);
    const half = throwBall(mid, 72, dir * 45, 0);
    const outside = throwBall(dir > 0 ? F.x0 - 6 : F.x1 + 6, 72, -dir * 30, 0);
    const off = throwBall(m.hoop.x + dir * 4, 72, -dir * 50, 0, false);
    T.clearOpp(); G().stopMatch();
    const inside = (p) => p.x >= F.x0 - 0.01 && p.x <= F.x1 + 0.01;
    out.fence = { base, half, outside, off };
    out.checks = {
      noHeaps: S.every((s) => s.heaped === 0),
      bagsOnSeats: S.every((s) => s.floor === 0 || s.seatsFree <= 4),
      // (a group only now walking in can be most of a small scene: count them all together)
      mostSettled: S.reduce((a, s) => a + s.settled, 0) >= 0.6 * S.reduce((a, s) => a + s.n, 0),
      someWalkingIn: S.some((s) => s.walking > 0),
      fenceStopsBaseline: base.hits > 0 && inside(base),
      fenceStopsPastHalf: half.hits > 0 && inside(half),
      outsideLeftAlone: outside.hits === 0,
      offInIsolatedTests: off.hits === 0,
    };
    out.ok = Object.values(out.checks).every(Boolean);
    return out;
  };
  return { courtLife: () => { const r = T.courtLifeTests(); return { ok: !!r.ok, ...r.checks }; } };
}
