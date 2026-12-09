// fx/v4.js - the Styles vol IV presentation (anime-34; docs/anime/styles4-core.md §13). It draws the vol IV SIM records
// - play.forms (tints, outlines, props at joints, mounts, tails), play.actors (cosmetic clones and cinematic actors,
// drawn with the owner's OWN renderer through fx/afterimage.js's silhouettes: the real customised puppet, never a
// stand-in), play.tether (webs, tendrils, rubber, elastic), play.challenge (the prompts, for the page's viewer) and
// layer.visibility's observer-only effects (for the page's viewer) - and reads nothing else. Presentation only: no sim
// state is written, no sim stream is drawn from (fx/prng.js for every random pixel), and with no records it draws
// nothing. Pixel art only: shapes are filled rectangles / raster lines; no faces, eyes, creatures or logos.
//
//   const v4 = createV4(core, { sil, getPlay: () => play, getLayer: () => layer })     (fx/index.js does this: fx.v4)
//   v4.draw('ground' | 'under' | 'over' | 'air' | 'screen', c, a1, a2)                  (fx/index.js's passes)
//   v4.registerProp(kind, fn(c, x, y, prop, ctx))     a prop kind of a Style's own (pixel drawer; x, y = anchor px)
//   v4.stats -> { forms, actors, tethers, effects, renders }
// Props: kind 'box' | 'disc' | 'stick' | 'ring' | 'crown' | 'tails' | 'sprite' (prop.draw) | a registered kind.
// Actors: look { alpha, tint, tintA, mirror, pose 'live' | 'snapshot', add, layer: 'ground' (behind everyone, default) |
//   'air' (in front) }. Live poses re-render at most LIVE_PER_FRAME a frame (round robin); the rest reuse their last.
// Effects: desat, invert, dark, blur (pixelated, not smoothed), tint, vignette (dithered), noise; 'predict' is a marker
//   for a Style's own drawing (nothing here). Reduced flash: invert at half strength and eased in, noise halved.
import { SIL_W, SIL_H } from './afterimage.js';
import { line, disc, ring, rect, bayerOn } from './raster.js';
import { textSprite } from './type.js';
import { prng, noise1, seedOf } from './prng.js';
import { anchor as simAnchor } from '../play/tether.js';

const LIVE_PER_FRAME = 6;
const MAT = {
  web: { col: '#eef3f8', hi: '#ffffff', w: 1, sag: 0.18 },
  tendril: { col: '#2a1030', hi: '#5a2a66', w: 2, sag: 0.1, jit: 1.2 },
  rubber: { col: null, hi: null, w: 3, sag: 0.25 },
  elastic: { col: '#ff4fd0', hi: '#ffd0f4', w: 2, sag: 0.12, a: 0.75 },
};

export function createV4(core, { sil, getPlay = () => null, getLayer = () => null } = {}) {
  const PPF = core.PPF, HZ = core.HZ;
  const PX = (x, y, z = 0) => [Math.round(x * PPF), Math.round((y - z * HZ) * PPF)];
  const stats = { forms: 0, actors: 0, tethers: 0, effects: 0, renders: 0 };
  const kinds = new Map();
  const r = prng(seedOf('fx.v4'));
  let clock = 0, gcT = 0, liveCursor = 0;

  // ---------------------------------------------------------------- joints (the SIM anchors, plus the feet)
  const tmp = { x: 0, y: 0, z: 0 };
  function jointPx(p, at) {
    if (at === 'footL' || at === 'footR' || at === 'feet') {
      const J = p.J, s = at === 'footL' ? -1 : 1, a = J?.ankle?.[s];
      return a && at !== 'feet' ? PX(a.x, a.y, a.z || 0) : PX(p.pos.x, p.pos.y, 0);
    }
    const q = simAnchor(p, at === 'ball' ? 'ball' : at, tmp);
    return q ? PX(q.x, q.y, q.z) : PX(p.pos.x, p.pos.y, 3);
  }

  // ---------------------------------------------------------------- silhouettes (cached canvases per key)
  const canv = new Map();             // key -> { a: ctx, b: ctx, ox, oy, at }
  function slot(key) { let s = canv.get(key); if (!s) { s = { a: sil.mk(), b: sil.mk(), ox: 0, oy: 0, at: -1, ok: false }; canv.set(key, s); } return s; }
  const out = { x: 0, y: 0 };
  // (a body the engine can draw: a fresh athlete before his first rig step has a hip and nothing else yet)
  const drawable = (p) => !!(p && p.J && p.J.hip && p.J.sh && p.J.elbow && p.J.hand && p.J.knee && p.J.ankle);
  function renderInto(s, p, tint) {
    if (!drawable(p)) { s.ok = false; return false; }
    try { s.ok = sil.render(s.a, p, null, out); } catch (e) { s.ok = false; }
    if (!s.ok) return false;
    s.ox = out.x - p.pos.x * PPF; s.oy = out.y - p.pos.y * PPF; s.at = clock; stats.renders++;
    if (tint) sil.retint(s.a, s.b, tint);
    return true;
  }
  function blit(c, s, x, y, alpha, mirror, comp) {
    c.save();
    c.globalAlpha = alpha; if (comp) c.globalCompositeOperation = comp;
    const X = Math.round(x * PPF + s.ox), Y = Math.round(y * PPF + s.oy);
    if (mirror) { c.translate(X + SIL_W, Y); c.scale(-1, 1); c.drawImage(s.cv || s.a.canvas, 0, 0); }
    else c.drawImage(s.cv || s.a.canvas, X, Y);
    c.restore();
  }

  // ---------------------------------------------------------------- forms
  const tails = new Map();            // `${uid}|${prop.id}` -> [[x, y]...]
  function drawProp(c, p, pr, F) {
    const [x, y] = jointPx(p, pr.at);
    const X = x + Math.round((pr.dx || 0) * PPF), Y = y + Math.round(((pr.dy || 0) - (pr.dz || 0) * HZ) * PPF);
    const w = Math.max(1, Math.round((pr.w ?? 0.6) * PPF)), h = Math.max(1, Math.round((pr.h ?? 0.6) * PPF));
    const col = pr.col || '#e8e8f0', col2 = pr.col2 || null, rot = (pr.rot || 0) + (pr.spin || 0) * clock;
    c.fillStyle = col;
    switch (pr.kind) {
      case 'box': rect(c, X - (w >> 1), Y - (h >> 1), w, h); if (col2) { c.fillStyle = col2; rect(c, X - (w >> 1), Y - (h >> 1), w, 1); } break;
      case 'disc': disc(c, X, Y, w >> 1, h >> 1); if (col2) { c.fillStyle = col2; disc(c, X - 1, Y - 1, Math.max(1, w >> 2), Math.max(1, h >> 2)); } break;
      case 'ring': ring(c, X, Y, w >> 1, h >> 1, 1); break;
      case 'stick': { const L = Math.max(w, h); line(c, X, Y, X + Math.cos(rot) * L, Y + Math.sin(rot) * L, pr.px || 1); if (col2) { c.fillStyle = col2; rect(c, X + Math.cos(rot) * L - 1, Y + Math.sin(rot) * L - 1, 2, 2); } break; }
      case 'crown': { const y0 = Y - h; rect(c, X - (w >> 1), y0 + (h >> 1), w, h - (h >> 1)); for (let i = 0; i < 3; i++) rect(c, X - (w >> 1) + Math.round(i * (w - 1) / 2), y0, 1, h >> 1); if (col2) { c.fillStyle = col2; rect(c, X, y0 + (h >> 1), 1, 1); } break; }
      case 'tails': drawTails(c, p, pr, F, X, Y); break;
      default: {
        const fn = pr.draw || kinds.get(pr.kind);
        if (fn) { c.save(); try { fn(c, X, Y, pr, { p, t: clock, PPF, HZ, form: F }); } catch (e) { /* a Style's drawer: never breaks the frame */ } c.restore(); }
      }
    }
  }
  // decorative tails (Ninja): presentation-only verlet chains from the anchor, swaying on a seeded noise clock
  function drawTails(c, p, pr, F, X, Y) {
    const n = pr.n || 1, segs = pr.segs || 6, L = (pr.h ?? 3) * PPF / segs, back = Math.cos(p.facing || 0) >= 0 ? -1 : 1;
    for (let k = 0; k < n; k++) {
      const key = `${F.uid}|${pr.id}|${k}`;
      let pts = tails.get(key);
      if (!pts) { pts = Array.from({ length: segs + 1 }, (_, i) => [X + back * i * L, Y]); tails.set(key, pts); }
      const spread = n > 1 ? (k / (n - 1) - 0.5) * (pr.spread ?? 1.6) : 0, sway = noise1(seedOf(key), clock * 1.3) * 0.5;
      pts[0][0] = X; pts[0][1] = Y;
      for (let i = 1; i <= segs; i++) {
        const a = Math.atan2(-0.6 + spread + sway * (i / segs), back) , P = pts[i], Q = pts[i - 1];
        const tx = Q[0] + Math.cos(a) * L, ty = Q[1] + Math.sin(a) * L;
        P[0] += (tx - P[0]) * 0.35; P[1] += (ty - P[1]) * 0.35;
        const dx = P[0] - Q[0], dy = P[1] - Q[1], d = Math.hypot(dx, dy) || 1;       // keep the segment length
        P[0] = Q[0] + dx / d * L; P[1] = Q[1] + dy / d * L;
      }
      for (let i = 1; i <= segs; i++) { c.fillStyle = i > segs - 2 && pr.col2 ? pr.col2 : pr.col || '#f0a040'; line(c, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], Math.max(1, Math.round((pr.px || 3) * (1 - i / (segs + 2))))); }
    }
  }
  function drawForms(c, rigs, front) {
    const play = getPlay(); if (!play?.forms) return;
    const all = play.forms.all(); stats.forms = all.length;
    if (!all.length) return;
    for (const f of all) {
      const p = f.who; if (rigs && !rigs.includes(p)) continue;
      if (!front) {
        if (f.mount) drawMount(c, p, f);
        for (const pr of f.props || []) if (pr.at === 'back' || pr.behind) drawProp(c, p, pr, f);
        if (f.look?.outline) { const s = slot(`o|${f.uid}`); if (renderInto(s, p, f.look.outline)) { s.cv = s.b.canvas; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) blit(c, s, p.pos.x + dx / PPF, p.pos.y + dy / PPF, 1); s.cv = null; } }
      } else {
        if (f.look?.tint) { const s = slot(`t|${f.uid}`); if (renderInto(s, p, f.look.tint)) { s.cv = s.b.canvas; blit(c, s, p.pos.x, p.pos.y, f.look.tintA ?? 0.35); s.cv = null; } }
        if (f.look?.glow) { const [x, y] = PX(p.pos.x, p.pos.y, 0); c.fillStyle = f.look.glow; c.globalAlpha = 0.25; for (let i = -3; i <= 3; i++) if (bayerOn(x + i, y, 0.5)) rect(c, x + i * 2, y - 1, 2, 1); c.globalAlpha = 1; }
        for (const pr of f.props || []) if (!(pr.at === 'back' || pr.behind)) drawProp(c, p, pr, f);
      }
    }
  }
  function drawMount(c, p, f) {
    const m = f.mount, [x, y] = PX(p.pos.x, p.pos.y, 0), w = Math.round((m.w ?? 3) * PPF), h = Math.round((m.h ?? 1) * PPF);
    if (m.draw) { c.save(); try { m.draw(c, x, y, m, { p, t: clock, PPF, HZ }); } catch (e) { /* */ } c.restore(); return; }
    c.fillStyle = m.col || '#6a5a8a'; rect(c, x - (w >> 1), y - h + 1, w, h);
    if (m.col2) { c.fillStyle = m.col2; rect(c, x - (w >> 1), y - h + 1, w, 1); }
  }

  // ---------------------------------------------------------------- actors (clones / cinematic actors)
  const teamOf = (q) => { try { return getLayer()?.engine?.teamOf?.(q) ?? q?.team ?? null; } catch { return null; } };
  const viewer = () => { try { return getLayer()?.visibility?.viewer?.() ?? null; } catch { return null; } };
  function seesActor(A, v) {
    if (A.observers === 'all' || !v) return true;
    if (A.observers === 'opponents') return teamOf(v) !== teamOf(A.owner);
    if (A.observers === 'team') return teamOf(v) === teamOf(A.owner);
    return true;
  }
  function drawActors(c, where) {
    const play = getPlay(); if (!play?.actors) return;
    const L = play.actors.list(); stats.actors = L.length;
    if (!L.length) return;
    const v = viewer();
    let budget = LIVE_PER_FRAME, i0 = liveCursor++ % L.length;
    for (let k = 0; k < L.length; k++) {
      const A = L[(i0 + k) % L.length];
      if ((A.look.layer || 'ground') !== where || A.state !== 'live' || !seesActor(A, v)) continue;
      const s = slot(`a|${A.id}`), snap = A.look.pose === 'snapshot';
      if (!s.ok || (!snap && s.at !== clock && budget > 0)) { budget--; if (!renderInto(s, A.owner, A.look.tint)) continue; }
      const flip = (Math.cos(A.facing) >= 0) !== (Math.cos(A.owner.facing || 0) >= 0);
      const mirror = !!A.look.mirror !== flip;
      blit(c, s, A.pos.x, A.pos.y, A.look.alpha ?? 0.6, mirror, A.look.add ? 'lighter' : null);
      if (A.look.tint) { s.cv = s.b.canvas; blit(c, s, A.pos.x, A.pos.y, (A.look.alpha ?? 0.6) * (A.look.tintA ?? 0.5), mirror, A.look.add ? 'lighter' : null); s.cv = null; }
    }
  }

  // ---------------------------------------------------------------- tethers
  const ta = { x: 0, y: 0, z: 0 };
  function drawTethers(c) {
    const play = getPlay(); if (!play?.tether) return;
    const L = play.tether.list(); stats.tethers = L.length;
    for (const T of L) {
      if (T.state === 'ended' || !simAnchor(T.from, T.fromAt, ta)) continue;
      const M = MAT[T.kind] || MAT.web, look = T.look || {};
      const col = look.col || M.col || T.from?.look?.skin || '#c08860', hi = look.col2 || M.hi || col;
      const [x0, y0] = PX(ta.x, ta.y, ta.z), [x1, y1] = PX(T.tip.x, T.tip.y, T.tip.z);
      const len = Math.hypot(x1 - x0, y1 - y0), taut = T.taut ?? 0;
      let sag = (1 - taut) * len * M.sag;
      if (T.state === 'retracting') sag += Math.sin(clock * 30) * Math.min(4, len * 0.05);
      const n = Math.max(2, Math.min(24, Math.round(len / 4))), w = look.w ? Math.max(1, Math.round(look.w * PPF)) : M.w;
      c.globalAlpha = M.a ?? 1; c.fillStyle = col;
      let px = x0, py = y0;
      const seed = seedOf('tether', T.id);
      for (let i = 1; i <= n; i++) {
        const k = i / n, j = M.jit ? noise1(seed, k * 6 + clock * 2) * M.jit : 0;
        const qx = x0 + (x1 - x0) * k - (y1 - y0) / (len || 1) * j, qy = y0 + (y1 - y0) * k + sag * 4 * k * (1 - k) + (x1 - x0) / (len || 1) * j;
        line(c, px, py, qx, qy, w);
        px = qx; py = qy;
      }
      if (taut > 0.6 && hi !== col) { c.fillStyle = hi; c.globalAlpha = (M.a ?? 1) * (taut - 0.6) * 2.5; line(c, x0, y0 - 1, x1, y1 - 1, 1); }
      c.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- challenge prompts (the viewer's own)
  const PAL = { K: '#ffe066', good: '#7fe08a', perfect: '#ffffff', miss: '#ff6b6b', dim: '#8a8aa0', bg: '#0e0c18' };
  function drawChallenge(c, W, H) {
    const play = getPlay(), v = viewer(); if (!play?.challenge || !v) return;
    const C = play.challenge.list().find((x) => x.who.includes(v)); if (!C) return;
    const cx = W >> 1, cy = Math.round(H * 0.3);
    c.globalAlpha = 0.75; c.fillStyle = PAL.bg; rect(c, cx - 60, cy - 18, 120, 36); c.globalAlpha = 1;
    if (C.kind === 'wheel' && C.wheel) {
      const R = 14, z = C.wheel.zone || [0.4, 0.55], a = C.wheel.angle * Math.PI * 2 - Math.PI / 2;
      c.fillStyle = PAL.dim; ring(c, cx, cy, R, R, 1);
      c.fillStyle = PAL.good; ring(c, cx, cy, R, R, 2, z[0] * Math.PI * 2 - Math.PI / 2, z[1] * Math.PI * 2 - Math.PI / 2);
      c.fillStyle = PAL.K; line(c, cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 1);
      const t = textSprite(C.wheel.key || 'K', [PAL.K, PAL.dim]); c.drawImage(t, cx + R + 6, cy - (t.height >> 1));
      return;
    }
    if (C.kind === 'vote' && C.vote) {
      let y = cy - 12;
      for (const [tok, opt] of Object.entries(C.vote.options)) {
        const n = C.vote.votes.filter((x) => x.vote === opt).length, mine = C.vote.votes.find((x) => x.who === v)?.vote === opt;
        const t = textSprite(`${tok} ${String(opt).toUpperCase()} ${n}`, [mine ? PAL.K : '#ffffff', PAL.dim]); c.drawImage(t, cx - 54, y); y += t.height + 2;
        if (y > cy + 14) break;
      }
      return;
    }
    // qte / rhythm: the next open beat's key, a ring closing on it, the beats left as pips
    const key = (x) => x.anime?.key ?? x.name, mineDone = (b) => b.done[key(v)];
    const beats = C.beats.filter((b) => !b.who || b.who === v), next = beats.find((b) => !mineDone(b));
    if (next) {
      const dt = next.at - C.t, k = Math.max(0, Math.min(1, dt / 0.8)), R = 6 + Math.round(k * 14);
      c.fillStyle = Math.abs(dt) <= next.late ? PAL.good : PAL.dim; ring(c, cx, cy, R, R, 1);
      const t = textSprite(next.keys.join('/'), [PAL.K, PAL.dim]); c.drawImage(t, cx - (t.width >> 1), cy - (t.height >> 1));
    }
    let x = cx - beats.length * 3;
    for (const b of beats) { const g = mineDone(b); c.fillStyle = g === 'perfect' ? PAL.perfect : g === 'good' ? PAL.good : g ? PAL.miss : PAL.dim; rect(c, x, cy + 14, 4, 2); x += 6; }
  }

  // ---------------------------------------------------------------- observer-only effects (the viewer's)
  let scratch = null;
  function scr(W, H) { if (!scratch || scratch.canvas.width !== W || scratch.canvas.height !== H) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; scratch = cv.getContext('2d'); scratch.imageSmoothingEnabled = false; } return scratch; }
  function drawEffects(c, W, H) {
    const V = getLayer()?.visibility, v = viewer();
    if (!V?.effectsFor || !v) { stats.effects = 0; return; }
    const L = V.effectsFor(v); stats.effects = L.length;
    if (!L.length) return;
    const rf = !!core.Q?.reducedFlash, cam = core.cam;
    for (const e of L) {
      const ease = Math.min(1, e.age / (rf ? 0.4 : 0.12), e.left / 0.25), amt = e.amt * Math.max(0, ease);
      if (amt <= 0.01) continue;
      c.save();
      if (e.center && e.r) { const [x, y] = PX(e.center.x, e.center.y, 0); c.beginPath(); c.ellipse(x - cam.x, y - cam.y, e.r * PPF, e.r * PPF * 0.6, 0, 0, Math.PI * 2); c.clip(); }
      switch (e.kind) {
        case 'desat': { const s = scr(W, H); s.globalCompositeOperation = 'copy'; s.filter = `grayscale(${amt})`; s.drawImage(c.canvas, 0, 0); s.filter = 'none'; c.drawImage(s.canvas, 0, 0); break; }
        case 'invert': { c.globalCompositeOperation = 'difference'; c.globalAlpha = rf ? amt * 0.5 : amt; c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); break; }
        case 'dark': c.globalAlpha = amt * 0.7; c.fillStyle = '#000000'; c.fillRect(0, 0, W, H); break;
        case 'tint': c.globalCompositeOperation = 'multiply'; c.globalAlpha = amt; c.fillStyle = e.col || '#8040c0'; c.fillRect(0, 0, W, H); break;
        case 'blur': { // pixelated: down, then up with no smoothing (pixel style), 2..4 px blocks
          const k = 1 + Math.round(amt * 3), s = scr(W, H), w = Math.ceil(W / k), h = Math.ceil(H / k);
          s.globalCompositeOperation = 'copy'; s.imageSmoothingEnabled = true; s.drawImage(c.canvas, 0, 0, w, h); s.imageSmoothingEnabled = false;
          c.imageSmoothingEnabled = false; c.drawImage(s.canvas, 0, 0, w, h, 0, 0, w * k, h * k); break;
        }
        case 'vignette': {
          c.fillStyle = e.col || '#000000'; const b = Math.round(Math.min(W, H) * 0.35);
          for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
            const d = Math.min(x, y, W - 1 - x, H - 1 - y); if (d >= b) { if (x < W - b) x = W - b - 2; continue; }
            if (bayerOn(x >> 1, y >> 1, amt * (1 - d / b))) c.fillRect(x, y, 2, 2);
          }
          break;
        }
        case 'noise': {
          const n = Math.round(W * H * 0.004 * amt * (rf ? 0.5 : 1)); c.fillStyle = e.col || '#d8d8e0'; c.globalAlpha = 0.6;
          for (let i = 0; i < n; i++) c.fillRect((r() * W) | 0, (r() * H) | 0, 1, 1);
          break;
        }
        default: break;           // 'predict': a Style's own drawing
      }
      c.restore();
    }
  }

  function draw(layer, c, a1, a2) {
    switch (layer) {
      case 'ground': drawActors(c, 'ground'); break;
      case 'under': drawForms(c, a1, false); break;
      case 'over': drawForms(c, a1, true); break;
      case 'air': drawTethers(c); drawActors(c, 'air'); break;
      case 'screen': drawEffects(c, a1, a2); drawChallenge(c, a1, a2); break;
      default: break;
    }
  }
  // forget the canvases / tails of records that ended
  function update(dt) {
    clock += dt; gcT += dt;
    if (gcT < 2) return;
    gcT = 0;
    const play = getPlay(), keep = new Set();
    for (const A of play?.actors?.list?.() || []) keep.add(`a|${A.id}`);
    for (const f of play?.forms?.all?.() || []) { keep.add(`o|${f.uid}`); keep.add(`t|${f.uid}`); }
    for (const k of [...canv.keys()]) if (!keep.has(k)) canv.delete(k);
    for (const k of [...tails.keys()]) if (!keep.has(`o|${k.split('|')[0]}`)) tails.delete(k);
  }
  return {
    draw, update, stats,
    registerProp(kind, fn) { kinds.set(kind, fn); return () => { if (kinds.get(kind) === fn) kinds.delete(kind); }; },
    clear() { canv.clear(); tails.clear(); },
    MAT,
  };
}
