// THIEF presentation (directive 10 §9.2-9.12; docs/anime/fx.md §17): the fx3 'thief' aura (near-black, violet and
// crimson flames whose particles move INWARD; the awakened form under USURPATION; the Devour look while the Zone is on),
// the 'thief' cue handler (A08's registry: a stolen move's own look comes from ITS origin's handler with the corrupted
// overlay added by the registry - nothing here draws an overlay), the Move Viewer labels over the opponents the local
// Thief can see, the Total Theft countdown, and Thief's refusals / Devour's toast.
// Presentation only: it listens to the layer's bus and draws; nothing here is read by the sim, the AI or the rules.
// The Move Viewer draws only what moveViewer() returns (visibility-honest: core/visibility.js canSee); sounds play
// only where the page's viewer can see the athlete.
import { PPF, HZ } from '../../../config.js';
import { ID, IDS, PALETTE as C, TOTAL_THEFT, TOAST } from './config.js';
import { moveViewer, totalTheftRun } from './index.js';
import { textSprite } from '../../fx/type.js';
import { zoneWear, v3Looks, v2Attach } from '../../fx/zonewear.js';

const CHEST = 1.4;
export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v3 = fx?.v3;
  if (!fx || !layer) return null;
  const isThief = (p) => layer.styleOf?.(p)?.id === ID;
  const vis = (p) => !p || (layer.visibility?.view?.(p) ?? 1) > 0.05;
  const sfx = (name, p, o = {}) => { if (!vis(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? null, p?.pos?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: 0 } : null);
  const toward = (a, q, z = CHEST) => (a && q ? { ...a, tx: q.pos ? q.pos.x : q.x, ty: q.pos ? q.pos.y : q.y, tz: (q.z || 0) + z } : a);
  const anim = anime.anim;
  const pose = (p, name, dur) => { try { anim?.pose?.(p, name, dur); } catch { /* (no anim) */ } };
  const drib = (p, id, o) => { try { anim?.dribble?.(p, id, o); } catch { /* (no anim) */ } };

  // ------------------------------------------------------------ the aura: level from what he is doing, the awakened form, the Zone look
  const recs = new Map();     // athlete -> { A, awake, zone, busy }
  // DEVOUR follows its wearer (directive 11): a THIEF carries it as his aura's second (zone) aura; anyone else gets the
  // Zone look alone (fx/zonewear.js). Another Style's Zone on a THIEF is drawn by that Style's fx
  const DZ = IDS.devour;
  const zw = v3 ? zoneWear(anime, { style: ID, name: 'thief', looks: v3Looks([DZ]), attach: v2Attach(fx, { observerVisible: (q) => vis(q) }) }) : null;
  // (q14) aura family GEOMETRIC converge + ATMOSPHERIC dark smoke on the fx3 'thief' base: small violet-black
  // triangles that orbit him and keep being drawn IN to his body (converge high, a pull inward, not out), with a thin
  // low smoke the colour of the taken light; crimson only at the vertices. Not Fetch's fetch, not Vampire's crown.
  const famOf = (awake) => {
    const b = v3?.profile?.('thief', { awakened: awake });
    if (!b) return 'thief';
    return {
      ...b, id: `${b.id}.q14`,
      family: [
        { type: 'geometric', n: awake ? [6, 9] : [4, 6], sides: 3, size: awake ? [0.6, 0.8] : [0.48, 0.64], r: [1.6, awake ? 2.2 : 1.9], h: [0.3, 0.8], rings: 1, spin: -0.3, step: 0, selfSpin: 1.2, layout: 'orbit', converge: 0.85, lattice: false, fill: 0.5, cols: ['#ff2a55', '#c08cff', '#3d1480'], front: 0.7 },
        { type: 'atmospheric', mist: null, light: null, ghost: null, smoke: { n: awake ? [2, 3] : [1, 2], rise: 0.7, col: '#4a2478', w: 2, life: [0.9, 1.4] }, front: 0 },
      ],
      states: { idle: 0.3, walk: 0.45, sprint: 0.8, dribble: 0.6, ability: 1, awakened: 0.35 },
    };
  };
  const PROF = { 0: null, 1: null };
  function sync() {
    if (!v3) return;
    if (!PROF[0]) { PROF[0] = famOf(false); PROF[1] = famOf(true); }
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isThief(p)) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === DZ ? DZ : null;
      if (r && r.A?.alive !== false && r.awake !== awake) { r.A?.detach?.(); r = null; recs.delete(p); }
      if (!r || r.A?.alive === false) { r = { A: v3.aura(p, PROF[awake ? 1 : 0], 'hint', { awakened: awake }), awake, zone: null, busy: 0 }; recs.set(p, r); }
      if (r.zone !== zone) { r.A.setZone(zone); r.zone = zone; }
      const held = !!layer.theft?.stolenIn?.(p, 'a1'), running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('thief.'));
      r.A.setLevel(awake ? 'awakened' : running || held || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'thief fx sync'); } });

  // ------------------------------------------------------------ the cue handler (A08's registry, prefix 'thief')
  const devoured = new Map();          // Thief -> [opponents marked]
  const offCue = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage;
    switch (e.type) {
      case 'thief:pillage':
        if (s === 'focus' && e.target) { cx.impact('pillageTarget', toward(pt(e.target), p), e.target); v3.mark(e.target, 'pillage', 0.7); sfx('thief.focus', p, { v: 0.5 }); }
        else if (s === 'rip' && e.target) { cx.impact('pillageTear', toward(pt(e.target, CHEST), p), e.target); sfx('thief.rip', p, { v: 0.8 }); }
        else if (s === 'absorb') { cx.impact('absorb', pt(p, CHEST), p); sfx('thief.absorb', p, { v: 0.7 }); }
        break;
      case 'thief:stolen':
        if (s === 'start' && e.victim) {
          cx.impact('suppress', pt(e.victim, CHEST), e.victim);
          if (p === anime.player) fx.moveName?.(`STOLEN: ${e.name}`, { pal: ['#ffffff', C.violet], rim: C.black });
          else if (vis(p)) fx.label?.(e.name, p.pos.x, p.pos.y, 7.5, { pal: [C.pale, C.violet], follow: p });
        } else if (s === 'end' && e.why === 'time') { cx.impact('expire', pt(p, CHEST), p); sfx('thief.expire', p, { v: 0.5 }); }
        else if (s === 'end' && e.why === 'used') cx.impact('unstable', pt(p, CHEST), p);
        break;
      case 'thief:rough':
        if (s === 'lower') { cx.impact('roughStart', pt(p), p); pose(p, 'shoulderCharge', 0.75); sfx('thief.lower', p, { v: 0.5 }); }
        else if (s === 'charge') { cx.impact('roughMove', pt(p), p); v3.ghosts?.(p, { col: C.burgundy, every: 0.05, life: 0.25, dur: 0.45 }); sfx('thief.charge', p, { v: 0.7 }); }
        else if (s === 'contact' && e.victim) { cx.impact('contact', toward(pt(e.victim, CHEST), p), e.victim); if (e.stunned) cx.impact('stun', pt(e.victim, 2), e.victim); sfx('thief.contact', p, { v: 0.9 }); if (e.stunned) sfx('thief.stun', e.victim, { v: 0.5 }); }
        else if (s === 'ball') { cx.impact('contact', pt(e.ball, 0), p); sfx('thief.blocked', p, { v: 0.4 }); }
        else if (s === 'countered' || s === 'refused') { cx.impact('recover', pt(p), p); sfx('thief.blocked', p, { v: 0.7 }); }
        else if (s === 'recover') cx.impact('recover', pt(p), p);
        break;
      case 'thief:dribble':
        if (s === 'btw1') { cx.impact('dribble1', pt(p), p); drib(p, 'thiefBtw', { dur: e.dur }); sfx('thief.bounce', p, { v: 0.6 }); }
        else if (s === 'btw2') { cx.impact('dribble2', pt(p), p); drib(p, 'thiefBtw2', { dur: e.dur }); sfx('thief.bounce', p, { v: 0.75, hard: true }); }
        break;
      case 'thief:drive':
        if (s === 'spin') { cx.impact('spin', pt(p), p); drib(p, 'spin'); sfx('thief.spin', p, { v: 0.6 }); }
        else if (s === 'nutmeg') { cx.impact('nutmeg', toward(pt(p), e.victim || p, 0.5), p); drib(p, 'btwLegs'); sfx('thief.nutmeg', p, { v: 0.8 }); if (e.stunned && e.victim) { cx.impact('stun', pt(e.victim, 2), e.victim); sfx('thief.stun', e.victim, { v: 0.5 }); } }
        else if (s === 'burst') cx.impact('roughMove', pt(p), p);
        break;
      case 'thief:totalTheft':
        if (s === 'open') { cx.impact('theft', pt(p, CHEST), p); sfx('thief.totalOpen', p, { v: 0.8 }); if (p === anime.player) fx.banner?.('TOTAL THEFT', { pal: [C.pale, C.violet], band: C.black }); }
        else if (s === 'count') { if (p === anime.player) sfx('thief.tick', p, { v: 0.6, last: e.n === 0 }); }
        else if (s === 'end') { cx.impact('expire', pt(p, CHEST), p); sfx('thief.totalEnd', p, { v: 0.6 }); }
        break;
      case 'thief:itsMine':
        if (s === 'appear' && e.victim) cx.impact('itsMine', toward(pt(p, CHEST), e.victim), p);
        else if (s === 'theft' && e.victim) { cx.impact('theft', toward(pt(p, CHEST), e.victim), p); v3.glint?.(p, ID); }
        break;
      case 'thief:devour':
        if (s === 'on') {
          const list = (e.enemies || []).filter(vis);
          v3.devour(p, list, { dur: e.dur || 2 });
          devoured.set(p, list);
          sfx('thief.devour', p, { v: 0.9 });
          if (p === anime.player) fx.moveName?.(e.toast, { pal: [C.pale, C.crimson], rim: C.black });
        } else if (s === 'off') { for (const q of devoured.get(p) || []) v3.unmark(q, 'devour'); devoured.delete(p); }
        break;
      case 'thief:refused':
        if (p === anime.player && e.toast) fx.label?.(e.toast, p.pos.x, p.pos.y, 7.5, { pal: ['#d9d9d9', '#5a5a5a'], follow: p });
        sfx('thief.fizzle', p, { v: 0.35 });
        break;
      case 'thief:awaken':
        if (s === 'start') { cx.impact('awaken', pt(p), p); v3.glint?.(p, ID); }
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('thief.')) sfx('thief.fizzle', p, { v: 0.35 });
    }
  });

  // ------------------------------------------------------------ Move Viewer: a label over every opponent your Thief can see
  const MV = { col: { ok: C.violet, no: '#5a5a5a' } };
  anime.hooks.draw.air.push((ctx) => {
    try {
      const me = anime.player;
      if (!me || !isThief(me) || !anime.world.athletes.includes(me)) return;
      for (const L of moveViewer(layer, me)) {
        const q = L.who, X = Math.round(q.pos.x * PPF), Y = Math.round((q.pos.y - ((q.z || 0) + 7.4) * HZ) * PPF);
        const txt = L.x ? 'X' : (L.name || '?');
        const spr = textSprite(txt, L.stealable ? ['#ffffff', MV.col.ok] : ['#bdbdbd', MV.col.no], { slant: 0, bold: false });
        ctx.drawImage(spr, X - (spr.width >> 1), Y - spr.height);
        if (L.focus) { ctx.fillStyle = C.edge; ctx.fillRect(X - (spr.width >> 1) - 3, Y - spr.height + 2, 1, spr.height - 3); ctx.fillRect(X + (spr.width >> 1) + 2, Y - spr.height + 2, 1, spr.height - 3); }
      }
    } catch (e) { layer.report?.(e, 'thief move viewer'); }
  });

  // ------------------------------------------------------------ Total Theft: the seconds left (screen space, your Thief)
  anime.hooks.draw.screen.push((ctx, W, H) => {
    try {
      const me = anime.player;
      if (!me || !isThief(me)) return;
      const run = totalTheftRun(layer, me);
      if (!run) return;
      const win = run.ab.phases[1][1], left = Math.max(0, Math.ceil((run.phaseIdx >= 1 ? win - run.phaseT : win) - 1e-9));
      const s = Math.max(1, Math.floor(Math.min(W, H) / 360));
      const spr = textSprite(`TOTAL THEFT ${Math.min(left, TOTAL_THEFT.window)}`, [C.pale, C.violet], { slant: 0, rim: C.black });
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(spr, Math.round(W / 2 - (spr.width * s) / 2), Math.round(H * 0.16), spr.width * s, spr.height * s);
      ctx.restore();
    } catch (e) { layer.report?.(e, 'thief total theft hud'); }
  });

  void IDS; void TOAST;
  return { zones: zw, off: () => { offCue?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); devoured.clear(); zw?.off(); } };
}
