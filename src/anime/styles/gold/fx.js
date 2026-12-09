// GOLD presentation (directive 10 §8, §15): black-and-gold, controlled and precise - angular gold tongues, broken
// geometric arcs and rings, metallic glints, a sharp 'blade' pass trail. Darker and sharper than Copycat's gold.
// Presentation only: it listens to the layer's bus through A08's cue registry (docs/anime/fx.md §17.6) and draws
// through cx.impact / cx.play, so a Gold move borrowed by Copycat or stolen by Thief still draws Gold's effects with
// the right overlay. Nothing here is read by the sim, the AI or the rules.
//
// The per-wearer aura is A08's fx3 'gold' profile (v3.aura): 'hint' at rest, 'active' while a Gold move runs,
// awakened (setAwakened) during ON A DIFFERENT LEVEL, and the Gold Vision Zone as a second aura (setZone).
// The "eye" motifs are A08's thin horizontal glint pair (v3.glint / v3.goldenEye): never a drawn eye.
import { ID, PALETTE as C } from './config.js';
import { zoneWear, v3Looks, v2Attach } from '../../fx/zonewear.js';

export function installFx(anime) {
  const fx = anime?.fx, layer = anime?.layer, v3 = fx?.v3, v2 = fx?.v2;
  if (!fx || !layer || !v3 || !v3.cues) return null;
  const Vis = layer.visibility;
  const seen = (p) => (!p || !Vis || !Vis.view ? true : Vis.view(p) > 0.01);
  const isGold = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (p, z = 0) => (p && p.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : null);
  const toward = (a, b) => (a && b ? Math.atan2(b.y - a.y, b.x - a.x) : 0);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? null, p?.pos?.y ?? null, o); } catch { /* (no audio) */ } };
  const recs = new Map();     // athlete -> { au, runs, zone }
  // GOLD VISION follows its wearer (directive 11): a GOLD carries it as his aura's second (zone) aura; anyone else gets
  // the Zone look alone (fx/zonewear.js). Another Style's Zone on a GOLD is drawn by that Style's fx
  const VZ = 'gold.vision';
  const zw = zoneWear(anime, { style: ID, name: 'gold', looks: v3Looks([VZ]), attach: v2Attach(fx, { observerVisible: (q) => seen(q) }) });

  // ------------------------------------------------------------ the per-wearer aura (synced every frame)
  // (q14) aura family GEOMETRIC + ATMOSPHERIC light on top of the fx3 'gold' base: a ring of small flat gold diamonds
  // orbiting at the waist, each turning on its own axis (the facets catching the light), stepping round in eight
  // hard snaps (straight edges, nothing smooth or smoky), a little gold light under him. Low at rest, up with a move,
  // up again awakened. Not Vampire's ticking crown over the head, not the Basketball God's lightning.
  const famOf = (awake) => {
    const b = v3.profile?.('gold', { awakened: awake });
    if (!b) return 'gold';
    return {
      ...b, id: `${b.id}.q14`,
      family: [
        { type: 'geometric', n: awake ? [5, 8] : [3, 6], sides: 4, size: awake ? [0.32, 0.46] : [0.26, 0.36], r: [1.1, awake ? 1.5 : 1.35], h: [0.4, 0.55], rings: 1, spin: awake ? 0.3 : 0.2, step: 8, selfSpin: 1.6, layout: 'orbit', converge: 0.45, lattice: false, fill: 0.55, cols: [C.cream || '#FFF0B5', C.yellow || '#FFD746', C.bronze || '#6D4310'], front: 0.7 },
        { type: 'atmospheric', mist: null, smoke: null, ghost: null, light: { col: C.gold || '#E4AA24', r: [0.7, 1.1], k: [0.03, awake ? 0.14 : 0.08] }, front: 0 },
      ],
      states: { idle: 0.3, walk: 0.45, sprint: 0.8, dribble: 0.6, ability: 0.95, awakened: 0.3 },
    };
  };
  const PROF = { 0: famOf(false), 1: famOf(true) };
  function sync() {
    const all = anime.world?.athletes || [];
    for (const p of all) {
      let r = recs.get(p);
      if (!isGold(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      if (!r) { r = { au: null, runs: new Set(), zone: false, awake: false }; recs.set(p, r); }
      const st = p.anime, awake = !!st?.awaken?.active, zone = !!st?.zone?.active && st.zone.id === VZ;
      // (the family profile is an object, so the awakened form is a fresh aura on the other profile)
      if (r.au && r.au.alive !== false && awake !== r.awake) { r.au.detach?.(); r.au = null; }
      if (!r.au || r.au.alive === false) { r.au = v3.aura(p, PROF[awake ? 1 : 0], 'hint', { observerVisible: (q) => seen(q) }); r.zone = false; r.awake = awake; }
      if (zone !== r.zone) { r.au.setZone?.(zone ? 'gold.vision' : null); r.zone = zone; }
      r.au.setLevel?.(awake ? 'awakened' : r.runs.size || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!all.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks?.frame?.push?.(() => { try { sync(); } catch (e) { layer.report?.(e, 'gold fx sync'); } });

  const react = (p, name, at) => { if (p && seen(p)) recs.get(p)?.au?.react?.(name, at); };
  const visionOn = (p) => !!p?.anime?.zone?.active && p.anime.zone.id === VZ;

  // pass trails: a sharp gold blade, 'gold.vision' while the Zone is on; stopped on the catch or after 1.2 s
  const trails = new Set();
  function trail(ball, p) {
    if (!ball || !v3.passTrail) return;
    let tr = null;
    try { tr = v3.passTrail(ball, visionOn(p) ? 'gold.vision' : 'gold'); } catch { tr = null; }
    if (!tr) return;
    trails.add(tr);
    setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, 1200);
  }
  const stopTrails = () => { for (const tr of trails) tr?.stop?.(); trails.clear(); };
  layer.bus.on('play:pass.catch', () => { if (trails.size) stopTrails(); });
  layer.bus.on('play:pass.intercept', () => { if (trails.size) stopTrails(); });
  // GOLD VISION worn by another Style (directive 11, zones.md §5): his ordinary passes get the vision trail too - a new
  // pass in the air from a non-GOLD wearer of the Zone, once per flight (Gold's own passes trail from his moves above)
  const trailed = new WeakSet();
  anime.hooks?.frame?.push?.(() => {
    try {
      const F = layer.play?.ball?.flight?.();
      if (!F || F.done || !F.ball || trailed.has(F)) return;
      const by = F.by || F.from || null;
      if (!by || isGold(by) || !visionOn(by) || !seen(by)) return;
      trailed.add(F); trail(F.ball, by);
    } catch (e) { layer.report?.(e, 'gold vision trail'); }
  });

  // a point aimed from p at a target (tx/ty/tz for the profile's toTarget actions)
  const aim = (p, q, z = 4) => { const a = pt(p); if (!a || !q) return a; const b = q.pos || q; a.dir = toward(a, b); a.tx = b.x; a.ty = b.y; a.tz = q.pos ? (q.z || 0) + z : (b.z ?? z); return a; };

  const off = v3.cues.register('gold', (e, cx) => {
    const p = e.who, own = cx.mode === 'own';
    // the aura's 'active' level follows Gold's own running moves
    if (cx.ability) {
      if (cx.name === 'start' && p && recs.has(p)) recs.get(p).runs.add(e.run?.id ?? e.run ?? e.ab?.id);
      if (cx.name === 'end' && p && recs.has(p)) recs.get(p).runs.delete(e.run?.id ?? e.run ?? e.ab?.id);
      if (cx.name === 'fail' && p?.isPlayer) sfx('gold.fizzle', p, { v: 0.4 });
      return;
    }
    const at = e.at ? { x: e.at.x, y: e.at.y, z: e.at.z || 0, dir: e.dir ? Math.atan2(e.dir.y, e.dir.x) : (cx.at?.dir ?? 0) } : cx.at;
    switch (cx.name) {
      // -------------------------------------------------- Street Dribble: two crossovers, the spin, the ankles
      case 'street':
        if (e.stage === 'cross1' || e.stage === 'cross2') { cx.impact(e.stage, cx.at); react(p, 'dribble', cx.at); sfx('gold.cross', p, { v: e.stage === 'cross2' ? 1 : 0.85 }); }
        else if (e.stage === 'spin') { cx.impact('spin', cx.at); if (own && p) v3.ghosts?.(p, { col: C.gold, dur: 0.35 }); sfx('gold.spin', p); }
        else if (e.stage === 'ankle' && e.ok && e.victim) { cx.impact('react', pt(e.victim), e.victim); sfx('gold.ankle', e.victim); }
        break;
      // -------------------------------------------------- Elbow Pass -> RETURN PASS
      case 'elbow':
        if (e.stage === 'turn') { cx.impact('passPrep', aim(p, e.to)); sfx('gold.cross', p, { v: 0.5 }); }
        else if (e.stage === 'release') { cx.impact('passRelease', aim(p, e.to)); trail(e.ball, p); sfx('gold.elbow', p); }
        else if (e.stage === 'catch' && e.to) { cx.impact('receive', pt(e.to), e.to); sfx('gold.catchPass', e.to, { v: 0.6 }); }
        break;
      case 'return':
        if (e.stage === 'call' && p) { if (own) v3.glint?.(p, 'gold'); sfx('gold.glint', p, { v: 0.5 }); }
        else if (e.stage === 'throw' && e.from) { cx.impact('passRelease', aim(e.from, p), e.from); const b = e.from.ball || (layer.engine?.holderOf?.() === e.from ? e.from.ball : null); trail(b, p); sfx('gold.return', e.from); }
        else if (e.stage === 'catch' && p) { cx.impact('receive', cx.at); sfx('gold.catchPass', p); }
        break;
      // -------------------------------------------------- Needle Pass: the threaded pass, the receiver's boost
      case 'needle':
        if (e.stage === 'prep') { cx.impact('passPrep', aim(p, e.to)); sfx('gold.needlePrep', p); }
        else if (e.stage === 'ankle' && e.ok && e.victim) { cx.impact('react', pt(e.victim), e.victim); sfx('gold.ankle', e.victim, { v: 0.8 }); }
        else if (e.stage === 'release') { cx.impact('passRelease', aim(p, e.to)); trail(e.ball, p); sfx('gold.needle', p); }
        else if (e.stage === 'boost' && e.to) { cx.impact('receive', pt(e.to), e.to); sfx('gold.boost', e.to, { v: 0.6 }); }
        break;
      // -------------------------------------------------- Pressure -> Catch
      case 'pressure':
        if (e.stage === 'close') { cx.impact('pressure', e.victim ? aim(p, e.victim, 3) : cx.at); sfx('gold.pressure', p); }
        else if (e.stage === 'loose') { cx.impact('decisive', at); sfx('gold.strip', p); }
        else if (e.stage === 'countered') { sfx('gold.countered', p, { v: 0.6 }); }
        break;
      case 'catch':
        if (e.stage === 'dash') { cx.impact('passPrep', e.ball ? aim(p, e.ball, 0) : cx.at); }
        else if (e.stage === 'caught') { cx.impact('receive', cx.at); sfx('gold.catch', p); }
        break;
      // -------------------------------------------------- Chain Handles and its branches
      case 'handles':
        if (e.stage === 'start') { cx.impact('chainBeat', cx.at); sfx('gold.beat', p, { accent: true }); }
        else if (e.stage === 'beat') {
          cx.impact('chainBeat', at);
          if (own && p && (e.seg === 'crossRL' || e.seg === 'crossLR' || e.seg === 'spin')) v3.ghosts?.(p, { col: C.gold, dur: 0.22 });
          sfx('gold.beat', p, { v: 0.7, accent: e.n % 4 === 0 });
        } else if (e.stage === 'branch') react(p, 'dribble', cx.at);
        break;
      case 'drive':
        if (e.stage === 'start') { cx.impact('decisive', cx.at); if (own && p) v3.ghosts?.(p, { col: C.gold, dur: 0.9 }); sfx('gold.slash', p); }
        else if (e.stage === 'leg') { cx.impact('chainBeat', cx.at); if (v3.speedLines) v3.speedLines(cx.at, { dir: cx.at?.dir, col: C.yellow }); }
        else if (e.stage === 'stun' && e.ok && e.victim) { cx.impact('react', pt(e.victim), e.victim); sfx('gold.stun', e.victim); }
        break;
      case 'fake':
        if (e.stage === 'feint') { cx.impact('feint', at); if (own && p && v3.falseSilhouette && e.dir) v3.falseSilhouette(p, Math.atan2(e.dir.y, e.dir.x), { col: C.gold, life: 0.45 }); sfx('gold.feint', p); }
        else if (e.stage === 'snatch') { cx.impact('snatch', at); if (e.ok && e.victim) cx.impact('react', pt(e.victim), e.victim); sfx('gold.snatch', p); }
        else if (e.stage === 'shot') { cx.impact('shot', e.hoop ? aim(p, e.hoop, 0) : cx.at); sfx('gold.shot', p); }
        break;
      // -------------------------------------------------- Golden Eye: the glint locks, the snatch
      case 'goldenEye':
        if (e.stage === 'lock') {
          if (own && v3.goldenEye) v3.goldenEye(p, e.ball, 'lock');
          else cx.impact('goldenEyeLock', e.ball ? aim(p, e.ball, 0) : cx.at);
          sfx('gold.glint', p);
        } else if (e.stage === 'catch') {
          if (own && v3.goldenEye) v3.goldenEye(p, e.ball?.pos || null, 'catch');
          else cx.impact('goldenEye', cx.at);
          sfx('gold.snatchPass', p);
        }
        break;
      // -------------------------------------------------- I'm Better: the beats, the reverse, the destruction
      case 'imBetter':
        if (e.stage === 'challenge') { if (own && p) v3.glint?.(p, 'gold'); cx.impact('chainBeat', cx.at); sfx('gold.glint', p); }
        else if (e.stage === 'deception') { cx.impact('feint', cx.at); if (own && p) v3.ghosts?.(p, { col: C.gold, dur: 0.4 }); sfx('gold.feint', p); }
        else if (e.stage === 'control') { cx.impact('chainBeat', cx.at); }
        else if (e.stage === 'beat' && e.ok && e.victim) { cx.impact('react', pt(e.victim), e.victim); sfx('gold.ibBeat', e.victim); }
        else if (e.stage === 'gather') { cx.impact('decisive', cx.at); sfx('gold.gather', p); }
        else if (e.stage === 'destruction') { cx.impact('decisive', at); sfx('gold.boom', p); }   // (q14: no flat silhouette frame; the live ult's struck-metal finish is the hit)
        break;
      // -------------------------------------------------- Awakening and the Zone
      case 'awaken':
        if (e.stage === 'start') { cx.impact('awaken', cx.at); if (own && p) v3.glint?.(p, 'gold'); sfx('gold.awakenHit', p); sfx('gold.awakenBed', p, { dur: 1.6, v: 0.5 }); }
        break;
      case 'vision':
        if (e.stage === 'on') { if (own && p) v3.glint?.(p, 'gold'); sfx('gold.zoneOn', p, { v: 0.7 }); }
        break;
      default: break;
    }
  });

  try { sync(); } catch { /* (no world yet) */ }
  return { recs, off, zones: zw, stop() { off?.(); stopTrails(); for (const r of recs.values()) r.au?.detach?.(); recs.clear(); zw.off(); } };
}
