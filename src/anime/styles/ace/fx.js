// ACE presentation (directive 10 §6.2, §15): wild irregular cobalt flame, short blue lightning as an accent, a cyan-to-
// navy ribbon trail, the 100% Drive route ribbon. Presentation only: it listens to the layer's bus through A08's cue
// registry (docs/anime/fx.md §17.6) and draws through cx.impact / cx.play, so an Ace move borrowed by Copycat or
// stolen by Thief still draws Ace's effects with the right overlay (the registry adds it; never here). Nothing in this
// file is read by the sim, the AI or the rules, and it never draws random numbers (fx3's streams do that).
//
// The per-wearer aura is A08's fx3 'ace' profile (v3.aura): 'hint' at rest, 'active' while an Ace move runs, awakened
// (setAwakened) during BEST OF THE BEST, and the Zone look (ace.streetDribbler / ace.formless) as a second aura. The
// "eye" motifs (Instinct's read, Too Easy's lock, the Missile's aim) are A08's thin horizontal glint pair (v3.glint):
// never a drawn eye.
import { ID, PALETTE as C } from './config.js';
import { zoneWear, v3Looks, v2Attach } from '../../fx/zonewear.js';

export function installFx(anime) {
  const fx = anime?.fx, layer = anime?.layer, v3 = fx?.v3;
  if (!fx || !layer || !v3 || !v3.cues) return null;
  const Vis = layer.visibility;
  const seen = (p) => (!p || !Vis || !Vis.view ? true : Vis.view(p) > 0.01);
  const isAce = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const pt = (p, z = 0) => (p && p.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : null);
  const ptAt = (a, p, z = 0) => (a ? { x: a.x, y: a.y, z: (a.z ?? p?.z ?? 0) + z, dir: p?.bodyFacing ?? p?.facing ?? 0 } : pt(p, z));
  const headOf = (h, p) => (h && (h.x || h.y) ? Math.atan2(h.y, h.x) : (p?.bodyFacing ?? p?.facing ?? 0));
  // a point aimed at a target (the profile's toTarget actions read tx / ty / tz)
  const aim = (a, b, tz = 0) => { if (!a || !b) return a; const q = { ...a }; q.dir = Math.atan2(b.y - a.y, b.x - a.x); q.tx = b.x; q.ty = b.y; q.tz = b.z ?? tz; return q; };
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? null, p?.pos?.y ?? null, o); } catch { /* (no audio) */ } };
  const D3 = anime.anim?.dribble3, drib = anime.anim?.dribble;
  const segment = (p, list, key, o = {}) => { try { if (drib && D3 && p) drib(p, D3.pickSegment ? D3.pickSegment(p, list, key) : list[0], o); } catch { /* (no rig) */ } };
  const recs = new Map();     // athlete -> { au, runs, zone, awake }
  // STREET DRIBBLER / FORMLESS follow their wearer (directive 11): an ACE carries them as his aura's second (zone) aura;
  // anyone else gets the Zone look alone (fx/zonewear.js). Another Style's Zone on an ACE is drawn by that Style's fx
  const ZONES = ['ace.streetDribbler', 'ace.formless'];
  const zw = zoneWear(anime, { style: ID, name: 'ace', looks: v3Looks(ZONES), attach: v2Attach(fx, { observerVisible: (q) => seen(q) }) });

  // ------------------------------------------------------------ the per-wearer aura (synced every frame)
  // (q14) aura family FLAME + ELECTRIC on the fx3 'ace' base: a ragged, tall, fast blue flame (high jag and turbulence,
  // the tops breaking off) with short blue-white bolts crawling over the whole body. Not the Joker's acid flame, not
  // Cyber's limb circuits, not the Basketball God's gold crown. The object profile is rebuilt on an awake change.
  const famOf = (awake) => {
    const b = v3.profile?.('ace', { awakened: awake });
    if (!b) return 'ace';
    return {
      ...b, id: `${b.id}.q14`,
      family: [
        { type: 'flame', n: awake ? [7, 11] : [4, 8], h: [0.05, 0.9], r: 0.5, len: awake ? [1.4, 2.8] : [1.0, 2.2], w: [2, 3], rise: 1.3, turb: 0.5, turbFreq: 3.2, lick: 0.7, rate: [2.0, 3.2], bend: 1.2, taper: 0.8, jag: 0.65, dissipate: 0.45, embers: 0.6, cols: ['#f2ffff', '#8fdcff', '#2f86ff', '#071030'], front: 0.5 },
        { type: 'electric', n: awake ? [2, 3] : [1, 2], regen: [0.06, 0.14], segs: 6, jag: 0.3, branches: [0, 1], branchLen: 0.3, r: 0.8, anchors: 'body', reach: 1.0, duty: awake ? 0.65 : 0.4, crawl: 9, w: [1, 1], pressure: 0.6, bend: 0.6, cols: ['#f2ffff', '#8fdcff', '#2f86ff'], front: 0.6 },
      ],
      states: { idle: 0.3, walk: 0.5, sprint: 0.95, dribble: 0.7, ability: 1, awakened: 0.35 },
    };
  };
  const PROF = { 0: famOf(false), 1: famOf(true) };
  function sync() {
    const all = anime.world?.athletes || [];
    for (const p of all) {
      let r = recs.get(p);
      if (!isAce(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      if (!r) { r = { au: null, runs: new Set(), zone: null, awake: false }; recs.set(p, r); }
      const st = p.anime, awake = !!st?.awaken?.active, zone = st?.zone?.active && ZONES.includes(st.zone.id) ? st.zone.id : null;
      if (r.au && r.au.alive !== false && awake !== r.awake) { r.au.detach?.(); r.au = null; }
      if (!r.au || r.au.alive === false) { r.au = v3.aura(p, PROF[awake ? 1 : 0], 'hint', { observerVisible: (q) => seen(q) }); r.zone = null; r.awake = awake; }
      if (zone !== r.zone) { r.au.setZone?.(zone); r.zone = zone; }
      r.au.setLevel?.(awake ? 'awakened' : r.runs.size || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!all.includes(p)) { r.au?.detach?.(); recs.delete(p); }
    tickRoutes();
  }
  anime.hooks?.frame?.push?.(() => { try { sync(); } catch (e) { layer.report?.(e, 'ace fx sync'); } });
  const react = (p, name, at) => { if (p && seen(p)) recs.get(p)?.au?.react?.(name, at); };

  // ------------------------------------------------------------ handles that live for a run (ghosts, trails, the route)
  const live = new Map();     // eid -> { ghosts, trail, route, t0, runDur }
  const slot = (eid) => { let s = live.get(eid); if (!s) { s = { ghosts: null, trail: null, route: null, t0: 0, runDur: 0 }; live.set(eid, s); } return s; };
  const ghosts = (eid, p, o) => { if (!p || !v3.ghosts || !seen(p)) return; const s = slot(eid); s.ghosts?.stop?.(); try { s.ghosts = v3.ghosts(p, { col: C.main, ...o }); } catch { s.ghosts = null; } };
  function close(eid) {
    const s = live.get(eid); if (!s) return;
    s.ghosts?.stop?.(); s.trail?.stop?.(); s.route?.end?.();
    live.delete(eid);
  }
  // the 100% Drive ribbon: the plan follows the sim's plan:step views; the run burns along the route from the sim clock
  const routes = new Map();   // Ace -> eid of the route being drawn
  function routeOf(eid, p) { const s = slot(eid); if (!s.route && v3.route && p) { try { s.route = v3.route(p, { id: 'ace' }); } catch { s.route = null; } } return s.route; }
  function tickRoutes() {
    for (const [p, eid] of routes) {
      const s = live.get(eid);
      if (!s?.route) { routes.delete(p); continue; }
      if (s.route.state === 'run' && s.runDur > 0) s.route.execute(Math.min(1, (now() - s.t0) / s.runDur));
    }
  }
  const offPlan = layer.bus.on('plan:step', (e) => {
    const eid = e.who && routes.get(e.who), v = e.plan;
    if (!eid || !v || v.source !== 'ace.hundred') return;
    const r = live.get(eid)?.route;
    if (r && r.state === 'plan' && v.route?.length >= 2) r.set(v.route, { eligible: !!v.endPaint });
  });

  const off = v3.cues.register('ace', (e, cx) => {
    const p = e.who, own = cx.mode === 'own';
    if (cx.ability) {
      // the aura's 'active' level follows Ace's own running moves; a refused press fizzles for the presser only
      const id = e.run?.id ?? e.ab?.id;
      if (cx.name === 'start' && p && recs.has(p)) recs.get(p).runs.add(id);
      if (cx.name === 'end' && p && recs.has(p)) recs.get(p).runs.delete(id);
      if (cx.name === 'fail' && p?.isPlayer) sfx('ace.fizzle', p, { v: 0.4 });
      return;
    }
    const at = e.at ? ptAt(e.at, p) : cx.at, eid = e.eid;
    switch (cx.name) {
      // -------------------------------------------------- C on ball: ATHLETIC DRIVE (loose, first step, drive, knock)
      case 'drive':
        if (e.stage === 'loose') { cx.impact('driveStart', at); segment(p, D3?.ACE_LOOSE || ['aceLean'], 1, { tempo: 1.2 }); react(p, 'dribble', at); sfx('ace.loose', p); }
        else if (e.stage === 'step') { const a = { ...at, dir: headOf(e.heading, p) }; cx.impact('firstStep', a); v3.speedLines?.(a, { dir: a.dir, col: C.main, core: C.core }); sfx('ace.step', p); }
        else if (e.stage === 'drive') { cx.impact('drive', { ...at, dir: headOf(e.heading, p) }); if (own) ghosts(eid, p, { dur: 1.8 }); sfx('ace.drive', p); }
        else if ((e.stage === 'knock' && e.ok) || e.stage === 'ankle') { const v = e.victimAt ? ptAt(e.victimAt, e.victim) : pt(e.victim); if (v) cx.impact('ankle', aim(v, at), e.victim); sfx('ace.ankle', e.victim || p); }
        else if (e.stage === 'dunk') { /* (q14: no flat silhouette frame; the live ult's rail and flame sheet are the hit) */ }
        else if (e.stage === 'end') close(eid);
        break;
      // -------------------------------------------------- C off ball: INSTINCT DASH (the read, the dash, the reach)
      case 'instinct':
        if (e.stage === 'prep') { if (own && p) v3.glint?.(p, 'ace'); cx.impact('instinctPrep', e.toward ? aim(at, e.toward, 3) : at); sfx('ace.instinct', p); }
        else if (e.stage === 'dash') { const a = { ...at, dir: headOf(e.heading, p) }; v3.speedLines?.(a, { dir: a.dir, col: C.main, core: C.core }); if (own) ghosts(eid, p, { dur: 1.2 }); }
        else if (e.stage === 'turn') { cx.impact('instinctTurn', { ...at, dir: headOf(e.heading, p) }); sfx('ace.turn', p, { v: 0.6 }); }
        else if (e.stage === 'reach') { cx.impact('intercept', at); sfx('ace.intercept', p); close(eid); }
        else if (e.stage === 'jump') { cx.impact('instinctJump', at); close(eid); }
        else { cx.impact('whiff', at); sfx('ace.whiff', p, { v: 0.5 }); close(eid); }      // whiff / dribbled / ended
        break;
      // -------------------------------------------------- V: FADEAWAY (two crosses, the drift back, the release)
      case 'fade':
        if (e.stage === 'cross1' || e.stage === 'cross2') {
          cx.impact(e.stage, at); react(p, 'dribble', at);
          segment(p, e.stage === 'cross1' ? ['crossLR'] : ['crossRL'], 0, { tempo: 1.1 });
          sfx('ace.cross', p, { v: e.stage === 'cross2' ? 1 : 0.85 });
        } else if (e.stage === 'dash') { cx.impact('fadeDash', at); if (own) ghosts(eid, p, { dur: 0.4 }); sfx('ace.fadeDash', p); }
        else if (e.stage === 'release') { cx.impact('release', at); sfx('ace.release', p); close(eid); }
        break;
      // -------------------------------------------------- C (awakened): 100% DRIVE (the plan, the ribbon, the run)
      case 'hundred':
        if (e.stage === 'plan') { if (own && p) v3.glint?.(p, 'ace'); routeOf(eid, p); if (p) routes.set(p, eid); sfx('ace.planOpen', p); }
        else if (e.stage === 'commit') { const r = routeOf(eid, p); r?.set?.(e.route, { eligible: !!e.eligible }); sfx('ace.planLock', p); }
        else if (e.stage === 'run') {
          const s = slot(eid), r = routeOf(eid, p);
          r?.set?.(e.route, { eligible: !!e.eligible }); r?.execute?.(0);
          s.t0 = now(); s.runDur = e.runDur || 2.7;
          cx.impact('driveStart', at); if (own) ghosts(eid, p, { dur: s.runDur });
          sfx('ace.hundredGo', p);
        } else if (e.stage === 'knock' && e.ok) { const v = e.victimAt ? ptAt(e.victimAt, e.victim) : pt(e.victim); if (v) cx.impact('ankle', aim(v, at), e.victim); sfx('ace.ankle', e.victim || p); }
        else if (e.stage === 'dunk') { slot(eid).route?.execute?.(1); routes.delete(p); close(eid); }
        else if (e.stage === 'stop' || e.stage === 'cancel' || e.stage === 'invalid') { if (e.stage !== 'stop') sfx('ace.fizzle', p, { v: 0.5 }); routes.delete(p); close(eid); }
        break;
      // -------------------------------------------------- V (awakened): TOO EASY (the lock, seven crosses, the leap)
      case 'tooEasy':
        if (e.stage === 'lock') { if (own && p) v3.glint?.(p, 'ace'); cx.impact('instinctPrep', e.defAt ? aim(at, e.defAt, 3) : at); sfx('ace.lock', p); }
        else if (e.stage === 'cross') {
          const k = (e.beat ?? 0) % 2 ? 'cross2' : 'cross1';
          cx.impact(k, at); react(p, 'dribble', at);
          if (own && (e.beat ?? 0) >= 3) ghosts(eid, p, { dur: 0.3 });
          sfx('ace.cross', p, { v: 0.7 + 0.3 * (e.level ?? 0), rate: 1 + 0.08 * (e.beat ?? 0) });
        } else if (e.stage === 'takeoff') { cx.impact('firstStep', at); sfx('ace.step', p); }
        else if (e.stage === 'leap') { cx.impact('instinctJump', at); if (own) ghosts(eid, p, { dur: 0.6 }); sfx('ace.leap', p); }
        else if (e.stage === 'end') close(eid);
        break;
      // -------------------------------------------------- B (awakened): MISSILE (the hop, the throw, the score)
      case 'missile':
        if (e.stage === 'hop') { cx.impact('missileCharge', e.rim ? aim(at, e.rim, 10) : at); sfx('ace.missileCharge', p); }
        else if (e.stage === 'windup') { if (own && p) v3.glint?.(p, 'ace'); }
        else if (e.stage === 'release' && e.ball) {
          cx.impact('missileRelease', at);
          const s = slot(eid); s.trail?.stop?.();
          try { s.trail = v3.passTrail?.(e.ball, 'ace') || null; } catch { s.trail = null; }
          sfx('ace.missile', p);
        } else if (e.stage === 'score') { cx.impact('missileScore', { x: e.at?.x ?? at.x, y: e.at?.y ?? at.y, z: 10, dir: at.dir }); sfx('ace.missileScore', p); const s = live.get(eid); s?.trail?.stop?.(); }
        else if (e.stage === 'blocked') { cx.impact('whiff', at); sfx('ace.whiff', p); }
        else if (e.stage === 'end') close(eid);
        break;
      // -------------------------------------------------- the Awakening and the Zones (the aura follows them in sync())
      case 'awaken':
        if (e.stage === 'start') { cx.impact('awaken', at); if (own && p) v3.glint?.(p, 'ace'); sfx('ace.awakenHit', p); sfx('ace.awakenBed', p, { dur: 1.6, v: 0.5 }); }
        break;
      case 'zone':
        if (e.stage === 'on') { if (own && p) v3.glint?.(p, 'ace'); sfx(e.zone === 'ace.formless' ? 'ace.formlessOn' : 'ace.zoneOn', p, { v: 0.7 }); }
        break;
      default: break;
    }
  });

  try { sync(); } catch { /* (no world yet) */ }
  return {
    recs, live, off,
    zones: zw,
    stop() { off?.(); offPlan?.(); for (const eid of [...live.keys()]) close(eid); routes.clear(); for (const r of recs.values()) r.au?.detach?.(); recs.clear(); zw.off(); },
  };
}
