// STAR presentation (directive 10 s.7.2; docs/anime/fx.md s.17): the fx3 'star' aura on every Star wearer (red-orange
// meteor fire, a golden core, falling embers; awakened form in the Awakening; the restrained Animalistic Zone look),
// and every ability's choreography through A08's cue registry (v3.cues.register('star', ...)), so a borrowed or stolen
// Star move still draws Star's effects with the right overlay. Presentation only: it listens to the bus and draws;
// nothing here is read by the sim, the AI or the rules. Positions come from the 'star:*' events (exact sim positions).
import { ID, PALETTE as C } from './config.js';
import { zoneWear, v3Looks, v2Attach } from '../../fx/zonewear.js';
import { profile3, STAR_PAL } from '../../fx/profiles3.js';

const CYAN = '#54d8f1';           // PHANTOM's cyan: the chemical reaction's second colour (never mixed with Star's red)

// (q14 aura, fx.md s.18) FLAME, a METEOR's: tall licking tongues off his whole body that stream up and back against his
// run (bendGain), tapering to points, dissipating fast into many embers; a warm light. Silver's fire is low and heavy at
// the feet; Star's is the whole body burning on the way down from the sky. Idle low, awakened the full blaze.
const PROFS = new Map();
function starProf(awake) {
  let p = PROFS.get(awake); if (p) return p;
  const b = profile3('star', { awakened: awake }), S = STAR_PAL;
  p = {
    ...b, id: `${b.id}.q14`,
    family: [
      { type: 'flame', n: [3, awake ? 10 : 6], h: [0.25, 0.95], r: 0.45, len: [0.7, awake ? 2.4 : 1.5], w: [2, awake ? 4 : 3], rise: 1.6, turb: 0.35, turbFreq: 3.2, lick: 0.85, rate: [1.6, 2.8], bend: 1.6, taper: 0.9, jag: 0.25, dissipate: 0.6, embers: awake ? 0.9 : 0.5, cols: [S.white, S.gold, S.orange, S.maroon], front: 0.45 },
      { type: 'atmospheric', light: { col: S.orange, r: [0.6, awake ? 1.6 : 1.0], k: [0.04, awake ? 0.18 : 0.08] } },
    ],
    states: { idle: 0.3, walk: 0.5, sprint: 0.95, dribble: 0.6, ability: 0.3, awakened: 0.15 },
    bendGain: 1.3,
  };
  PROFS.set(awake, p);
  return p;
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v3 = fx?.v3;
  if (!fx || !layer || !v3) return null;
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis ? true : Vis.view(p) > 0.01;
  const isStar = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (p, z = 0) => ({ x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 });
  const xyz = (a, dir = 0) => (a ? { x: a.x, y: a.y, z: a.z || 0, dir } : null);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos.x ?? null, p?.pos.y ?? null, o); } catch { /* (no audio) */ } };
  const recs = new Map();       // athlete -> { au, awake, zone }
  // ANIMALISTIC follows its wearer (directive 11): a STAR carries the restrained Star variant as his aura's second (zone)
  // aura; anyone else gets the full ANIMALISTIC look alone (fx/zonewear.js 'zone.animalistic')
  const AZ = 'star.animalistic';
  const zw = zoneWear(anime, { style: ID, name: 'star', looks: v3Looks([AZ]), attach: v2Attach(fx, { observerVisible: (q) => seen(q) }) });

  // ------------------------------------------------------------ the aura on every STAR wearer
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isStar(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      if (!r) { r = { au: null, awake: false, zone: null }; recs.set(p, r); }
      const st = p.anime, awake = !!st?.awaken?.active, zone = st?.zone?.active ? st.zoneId : null;
      // (q14) his own profile object (fx3 'star' + the flame family): an awakening swaps the whole aura for the awake form
      if (!r.au || r.au.alive === false || awake !== r.awake) { r.au?.detach?.(); r.au = v3.aura(p, starProf(awake), 'hint', { observerVisible: (q) => seen(q) }); if (r.au) r.au.id = 'star'; r.awake = awake; r.zone = null; }   // (id: the Animalistic-on-Star look keys on it)
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('star.')) ? 'active' : 'hint');
      if (zone !== r.zone) { r.au?.setZone?.(zone === 'star.animalistic' ? zone : null); r.zone = zone; }
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'star fx sync'); } });

  // ------------------------------------------------------------ per-move handles (trails, the cosmic backdrop)
  const trails = new Map();     // athlete -> handle (meteorTrail / flameRibbon)
  const stopTrail = (p) => { const t = trails.get(p); if (t) { try { t.stop?.(); } catch { /* */ } trails.delete(p); } };
  const startTrail = (p, kind) => { stopTrail(p); try { trails.set(p, kind === 'meteor' ? v3.meteorTrail(p) : v3.flameRibbon(p, { id: 'star' })); } catch { /* */ } };
  const combos = new Map();     // dunker -> sim time of the reaction finish (the cyan accent on his next dunk impact)

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage;
    switch (e.type) {
      // Sky Leap: windup crouch, the launch, the catch, the landing
      case 'star:skyLeap':
        if (S === 'windup') { v3.skyLeap('windup', p, xyz(e.at)); sfx('star.crouch', p, { v: 0.6 }); }
        else if (S === 'launch') { v3.skyLeap('launch', p, xyz(e.at)); startTrail(p, 'ribbon'); sfx('star.whoosh', p, { v: 0.8 }); }
        else if (S === 'catch') { v3.skyLeap('catch', p, xyz(e.at)); sfx('star.catch', p, { v: 0.7 }); }
        else if (S === 'land') { stopTrail(p); v3.skyLeap('land', p, xyz(e.at)); sfx('star.land', p, { v: 0.7 }); }
        break;
      case 'star:superDunk':
        if (S === 'gather') sfx('star.crouch', p, { v: 0.5 });
        else if (S === 'takeoff') { cx.impact('dunkTakeoff'); startTrail(p, 'meteor'); sfx('star.whoosh', p, { v: 0.9 }); }
        else if (S === 'score') stopTrail(p);
        break;
      case 'star:sprint':
        if (S === 'prep') { cx.impact('sprintPrep'); sfx('star.ignite', p, { v: 0.6 }); }
        else if (S === 'run') startTrail(p, 'ribbon');
        else if (S === 'steal') { stopTrail(p); cx.impact('steal', { ...cx.at, tx: e.victim?.pos.x, ty: e.victim?.pos.y, tz: 3 }); sfx('star.snatch', p, { v: 0.8 }); }
        else if (S === 'ankle') { stopTrail(p); cx.impact('stumble'); sfx('star.stumble', p, { v: 0.6 }); }
        else stopTrail(p);
        break;
      case 'star:drive':
        if (S === 'cross') { cx.impact('cross'); sfx('star.cross', p, { v: 0.6 }); }
        else if (S === 'spin') { cx.impact('spin'); startTrail(p, 'ribbon'); sfx('star.whoosh', p, { v: 0.6 }); }
        else if (S === 'bypass') { v3.speedLines(pt(p), { dir: Math.atan2(e.exit.y - p.pos.y, e.exit.x - p.pos.x), n: 6, col: C.orange, core: C.core }); startTrail(p, 'ribbon'); sfx('star.whoosh', p, { v: 0.7 }); }
        else if (S === 'dunk') { cx.impact('dunkTakeoff'); sfx('star.whoosh', p, { v: 0.8 }); }
        else if (S === 'end' || S === 'score') stopTrail(p);
        break;
      // Meteor Strike / Self-Oop: the throw, the glass, the leap, the catch, the slam
      case 'star:meteor': case 'star:selfOop':
        if (S === 'throw') { cx.impact('meteorThrow'); sfx('star.throw', p, { v: 0.8 }); }
        else if (S === 'board') { v3.backboard(xyz(e.at), { dir: Math.atan2(e.vel?.vy || 0, e.vel?.vx || 0), n: 14, who: p }); sfx('star.glass', p, { v: 0.9 }); }
        else if (S === 'leap') { cx.impact(e.type === 'star:meteor' ? 'meteorLaunch' : 'selfOopJump'); startTrail(p, 'meteor'); sfx('star.whoosh', p, { v: 1 }); }
        else if (S === 'catch') { v3.skyLeap('catch', p, xyz(e.at)); sfx('star.catch', p, { v: 0.8 }); }
        else if (S === 'dunk') sfx('star.roar', p, { v: 0.9 });
        else if (S === 'miss' || S === 'kept' || S === 'score') { stopTrail(p); if (S === 'miss') sfx('star.fizzle', p, { v: 0.4 }); }
        break;
      case 'star:starDrive':
        if (S === 'pass') { cx.impact('passLink', { ...cx.at, tx: e.mate?.pos.x, ty: e.mate?.pos.y, tz: 4 }); if (e.ball) v3.passTrail(e.ball, 'star'); sfx('star.throw', p, { v: 0.6 }); }
        else if (S === 'received') { startTrail(p, 'ribbon'); sfx('star.ignite', p, { v: 0.5 }); }
        else if (S === 'cancel' || S === 'done') stopTrail(p);
        break;
      case 'star:starPass':
        if (S === 'return' && e.mate) cx.impact('passLink', { x: e.mate.pos.x, y: e.mate.pos.y, z: 4, dir: 0, tx: p.pos.x, ty: p.pos.y, tz: 4 }, e.mate);
        else if (S === 'dunk') { cx.impact('dunkTakeoff'); startTrail(p, 'meteor'); sfx('star.roar', p, { v: 0.8 }); }
        else if (S === 'score' || S === 'kept') stopTrail(p);
        break;
      case 'star:reaction':
        if (S === 'finish') {
          combos.set(p, layer.now());
          cx.impact('dunkTakeoff');
          v3.speedLines(pt(p, 3), { dir: e.partner ? Math.atan2(p.pos.y - e.partner.pos.y, p.pos.x - e.partner.pos.x) : 0, n: 8, col: CYAN, core: '#e6faff' });
          startTrail(p, 'meteor');
          sfx('star.roar', p, { v: 1 });
        } else if (S === 'score' || S === 'kept') stopTrail(p);
        break;
      default: break;
    }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `star fx ${type}`); } });
  // the cosmic backdrop for the Awakening (translucent, never hides the court; real time) and the awaken impact
  let cosmic = null;
  const offs = [
    on('awaken:start', (e) => {
      if (e.style?.id !== ID || !e.who) return;
      try { cosmic?.end?.(); } catch { /* */ }
      cosmic = v3.cosmic({ center: e.who, dur: 3.3, alpha: 0.45 });
      v3.impact('star', 'awaken', pt(e.who), e.who);
      sfx('star.chime', e.who, { v: 0.8 });
    }),
    on('awaken:end', (e) => { if (e.who && isStar(e.who)) { try { cosmic?.end?.(); } catch { /* */ } cosmic = null; } }),
    // the chemical reaction's dunk: the shared impact (A08's variant draws Star's meteor wave); the cyan accent is added
    // here until impact.js carries combo itself (an ask of the lead, docs/anime/star.md)
    on('play:dunk.impact', (e) => {
      const p = e.who, t = p && combos.get(p);
      if (p && isStar(p)) stopTrail(p);
      if (t == null) return;
      combos.delete(p);
      if (e.combo || layer.now() - t > 3) return;
      const at = { x: e.pos?.x ?? p.pos.x, y: e.pos?.y ?? p.pos.y, z: 0, dir: 0 };
      v3.speedLines(at, { n: 12, col: CYAN, core: '#e6faff', r: 4 });
      v3.impactFrame(at, p, { id: 'phantom', dur: 0.08 });
    }),
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('star.') && e.who?.isPlayer) sfx('star.fizzle', e.who, { v: 0.4 }); }),
    on('zone:on', (e) => { if (e.who && e.zone?.id === AZ) { zw.aura(e.who); sfx('star.ignite', e.who, { v: 0.7 }); } }),
  ];

  sync();
  return { recs, zones: zw, off: () => { offCues(); zw.off(); for (const o of offs) o(); for (const p of [...trails.keys()]) stopTrail(p); try { cosmic?.end?.(); } catch { /* */ } } };
}
