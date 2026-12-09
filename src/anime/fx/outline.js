// fx/outline.js - Layer B: energy around the athlete's real silhouette (spec 5.1 B). Drawn BEHIND the body (the
// 'under' layer): the silhouette tinted and blitted at whole-pixel offsets, so the body and clothes stay intact and
// only a rim of energy shows. Irregular: the outer tone's offsets change ~14 times a second; it pulses at intervals,
// and small tapered protrusions flick off the head, shoulders and hands.
//
//   const ol = fx.outline(p, { cols: [outer, inner], thick: [0.3, 1], pulse: 1.4, protrude: [0, 6], alpha: [0.5, 1], add: true })
//   ol.k = 0..1 (intensity);  ol.flash('#ffffff', 0.15);  ol.stop()
import { line } from './raster.js';
import { Pool } from './pool.js';
import { V, hash } from './util.js';
import { prng } from './prng.js';

const R1 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const R2 = [[2, 0], [-2, 0], [0, -2], [0, 2], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, -1], [-2, -1], [1, -2], [-1, -2]];
const R3 = [[0, -3], [3, -1], [-3, -1], [2, -2], [-2, -2]];
const PROT_J = ['head', 'shL', 'shR', 'handL', 'handR', 'hipL', 'hipR'];

export function createOutlines(core, sil) {
  const list = [];
  const A = sil.mk(), B = sil.mk(), O = { x: 0, y: 0 };
  const prots = new Pool(() => ({ owner: null, j: 0, ang: 0, len: 3, age: 0, life: 0.2, col: '#fff' }), 48);
  let clock = 0;
  const rnd = prng(0x0b1e);                  // presentation stream (prng.js), never Math.random
  // a cap on outlines drawn per frame (Q.budget.outlines, default none): each costs a silhouette render plus ~20
  // additive blits, so a 10-Style 5v5 sets one. The strongest are kept (the human first on ties); chosen in update().
  let allowed = null;

  function outline(p, cfg = {}) {
    const st = {
      p, cfg: { cols: ['#22e978', '#c8ffdc'], thick: [0.25, 1], pulse: 1.4, protrude: [0, 6], alpha: [0.45, 1], add: true, ...cfg },
      k: 1, flashT: 0, flashMax: 0, flashCol: '#ffffff', seed: (rnd() * 1000) | 0, protAcc: 0, alive: true,
      flash(col = '#ffffff', dur = 0.15) { this.flashCol = col; this.flashT = this.flashMax = dur; },
      stop() { this.alive = false; },
    };
    list.push(st);
    return st;
  }
  function jointOf(p, j) {
    const J = p.J;
    switch (j) {
      case 0: return J.head; case 1: return J.sh && J.sh[-1]; case 2: return J.sh && J.sh[1];
      case 3: return J.hand && J.hand[-1]; case 4: return J.hand && J.hand[1];
      case 5: return J.hip && J.hip[-1]; default: return J.hip && J.hip[1];
    }
  }
  function update(dtR, dtS) {
    clock += dtS;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      if (!s.alive) { list.splice(i, 1); prots.killWhere((q) => q.owner === s); continue; }
      if (s.flashT > 0) s.flashT = Math.max(0, s.flashT - dtR);
      // protrusions at a rate that grows with intensity
      s.protAcc += V(s.cfg.protrude, s.k) * dtS;
      while (s.protAcc >= 1) {
        s.protAcc -= 1;
        const q = prots.get();
        if (!q) break;
        q.owner = s; q.j = (rnd() * PROT_J.length) | 0; q.ang = -Math.PI / 2 + (rnd() - 0.5) * 2.2;
        q.len = 2 + rnd() * 4 * (0.5 + s.k); q.age = 0; q.life = rnd.range(0.1, 0.24); q.col = s.cfg.cols[0];
      }
    }
    for (let i = prots.n - 1; i >= 0; i--) { const q = prots.items[i]; q.age += dtS; if (q.age >= q.life) { q.owner = null; prots.kill(i); } }
    const cap = core.Q.budget.outlines;
    if (cap == null || list.length <= cap) allowed = null;
    else {
      const live = list.filter((s) => s.k > 0.01).sort((a, b) => (b.k + (b.p.isPlayer ? 0.5 : 0)) - (a.k + (a.p.isPlayer ? 0.5 : 0)));
      allowed = new Set(live.slice(0, Math.max(0, cap)));
    }
  }
  // ctx in camera transform; draws the outlines of the athletes in rigs
  function draw(c, rigs) {
    const two = core.Q.budget.outlineTones > 1;
    for (let i = 0; i < list.length; i++) {
      const s = list[i], p = s.p;
      if (s.k <= 0.01 || (allowed && !allowed.has(s)) || (rigs && rigs.indexOf(p) < 0)) continue;
      const fl = s.flashT > 0 ? s.flashT / s.flashMax : 0;
      const outer = fl > 0.3 ? s.flashCol : s.cfg.cols[0], inner = fl > 0 ? s.flashCol : s.cfg.cols[1] || s.cfg.cols[0];
      // (q14) the body as drawn: a cinematic poses (and may slide) a render proxy; the outline hugs that, not the real stance
      const q = core.rigOf ? core.rigOf(p) || p : p;
      if (!sil.render(A, q, inner, O)) continue;
      if (two) sil.retint(A, B, outer);
      const k = Math.min(1, s.k + fl);
      const ph = (clock * s.cfg.pulse) % 1, pulse = ph < 0.18 ? 1 - ph / 0.18 : 0;
      const thick = Math.min(1, V(s.cfg.thick, k) + pulse * 0.5 + fl);
      const tick = (clock * 14) | 0;
      c.globalCompositeOperation = s.cfg.add ? 'lighter' : 'source-over';
      c.globalAlpha = Math.round(Math.min(1, V(s.cfg.alpha, k) + fl) * 8) / 8;
      // outer tone: an irregular subset of the radius-2 ring (plus radius 3 flares on a pulse)
      const src = two ? B.canvas : A.canvas;
      for (let j = 0; j < R2.length; j++) if (hash(tick * 131 + j * 17 + s.seed) < thick) c.drawImage(src, O.x + R2[j][0], O.y + R2[j][1]);
      if (pulse > 0.4 || fl > 0.5) for (let j = 0; j < R3.length; j++) if (hash(tick * 71 + j + s.seed) < 0.6) c.drawImage(src, O.x + R3[j][0], O.y + R3[j][1]);
      // protrusions (tapered flicks off the body)
      c.fillStyle = outer;
      for (let n = 0; n < prots.n; n++) {
        const pr = prots.items[n];
        if (pr.owner !== s) continue;
        const jt = jointOf(q, pr.j);
        if (!jt) continue;
        const X = jt.x * core.PPF, Y = (jt.y - (jt.z || 0) * core.HZ) * core.PPF - (pr.j === 0 ? 4 : 0);
        const e = Math.sin(Math.PI * (pr.age / pr.life)), L = pr.len * e;
        const ex = X + Math.cos(pr.ang) * (L + 2), ey = Y + Math.sin(pr.ang) * (L + 2);
        line(c, X + Math.cos(pr.ang) * 2, Y + Math.sin(pr.ang) * 2, (X + ex) / 2, (Y + ey) / 2, 2);
        line(c, (X + ex) / 2, (Y + ey) / 2, ex, ey, 1);
      }
      // inner tone: the tight radius-1 rim
      for (let j = 0; j < R1.length; j++) c.drawImage(A.canvas, O.x + R1[j][0], O.y + R1[j][1]);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  return { outline, update, draw, get count() { return list.length; }, clear() { list.length = 0; prots.clear(); } };
}
