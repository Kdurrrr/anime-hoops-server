// Temporary transformations, props and body proportions on the REAL player (Styles vol IV, anime-34;
// docs/anime/styles4-core.md §5). A form is sim state on the athlete - who he is, his controller, team, position, ball,
// abilities and cooldowns never change - that the presentation (fx/v4.js) draws on his own puppet: a tint / outline
// over his real silhouette, props held at his joints, a mount under him. A form may also change his body: the
// athlete's own measurements (heightIn, wingspanIn, legRatio...) are swapped and his capabilities recomputed, so the
// rig's limbs, hand reach, release height, block volume and ball attachment all follow (Alien) - and are restored
// exactly when the last body form ends. Nothing here is a second player, a collider or a ball.
//
//   install(play) -> play.forms
//     set(p, { id, source, by, dur, look, props, mount, body, caps, endOn, name }) -> F | null
//         id: the form's name ('cyber.moon'); a second set with the same id on p replaces the first ('replaced')
//         look:  { tint: '#hex', tintA: 0..1 (default 0.35), outline: '#hex', alpha: 0..1 (the body's own), glow: '#hex' }
//         props: [{ id, kind: 'box' | 'disc' | 'stick' | 'ring' | 'crown' | 'sprite', at: 'handR' | 'handL' | 'hand' |
//                   'head' | 'chest' | 'body' | 'back' | 'footL' | 'footR' | 'ball' | 'feet', dx, dy, dz (ft),
//                   w, h (ft), col, col2, rot, spin (rad/s), draw(g, x, y, ctx) (a custom pixel drawer) }]
//         mount: { kind, col, col2, w, h (ft), draw } (drawn under him at the feet)
//         body:  athlete attributes to override while the form lasts ({ heightIn: 96, wingspanIn: 110 })
//         caps:  play.mods caps (parity keys) applied with the form, family 'form.<id>'
//         endOn: ['score', 'possession', 'dead', 'stun'] (any of them ends it)
//     end(p, idOrF, why) -> bool ; clear(p, why) ; of(p) -> [view] ; has(p, id) ; all() -> [{ who, ...view }]
//     prop(p, spec, { source, dur }) -> F               (one prop alone: a form with props only)
//   Events: 'form:start' { who, form }, 'form:end' { who, form, why }
// Cleanup: dur (capped at FORMS.maxDur unless keep: true), endOn, 'source:cleanup' of the athlete who placed it on
// someone else, the athlete leaving, play.reset, the match ending. A human taking over an AI keeps the form.
import { EV } from './contracts.js';

export const FORMS = Object.freeze({ maxDur: 60, tintA: 0.35 });
// the attributes a body form may change (athlete/capabilities.js derives everything else from them)
export const BODY_ATTRS = Object.freeze(['heightIn', 'wingspanIn', 'legRatio', 'weightLb', 'handSpanIn', 'shoulderWidthIn', 'hipWidthIn', 'footLenIn']);

export function install(play) {
  const world = play.world, now = () => play.now();
  const byP = new Map();               // p -> [F]
  const orig = new Map();              // p -> { attr: value | undefined }  (the body before the first body form)
  let seq = 0;

  const view = (F) => ({ id: F.id, uid: F.uid, source: F.source, by: F.by, name: F.name, look: F.look, props: F.props, mount: F.mount, body: F.body, t0: F.t0, left: Math.max(0, F.until - now()) });
  function set(p, o = {}) {
    if (!p || !world.athletes.includes(p) || !o.id) return null;
    const old = (byP.get(p) || []).find((F) => F.id === o.id);
    if (old) end(p, old, 'replaced');
    const dur = o.keep ? o.dur ?? Infinity : Math.min(o.dur ?? FORMS.maxDur, FORMS.maxDur);
    const F = { uid: ++seq, id: o.id, who: p, source: o.source || o.id, by: o.by || null, name: o.name || null, t0: now(), until: now() + dur,
      look: o.look ? { tintA: FORMS.tintA, ...o.look } : null, props: (o.props || []).map((x, i) => ({ id: x.id || `${o.id}#${i}`, at: x.at || 'handR', kind: x.kind || 'box', ...x })),
      mount: o.mount || null, body: o.body ? pickBody(o.body) : null, caps: o.caps || null, endOn: new Set(o.endOn || []), state: 'live', mod: null };
    const L = byP.get(p) || []; L.push(F); byP.set(p, L);
    if (F.body) applyBody(p);
    if (F.caps && play.mods) F.mod = play.mods.apply(p, { family: `form.${F.id}`, by: F.by || p, source: F.source, caps: F.caps, dur: dur === Infinity ? undefined : dur, cat: 'buff', show: false });
    play.emit('form:start', { who: p, form: view(F) });
    return F;
  }
  function pickBody(b) { const out = {}; for (const k of BODY_ATTRS) if (b[k] != null) out[k] = b[k]; return out; }
  // the body: originals + every live body form in order (the last one wins per attribute), then recompute
  function applyBody(p) {
    const ath = p.ath; if (!ath?.profile) return;
    const forms = (byP.get(p) || []).filter((F) => F.body);
    if (!orig.has(p)) { const o = {}; for (const k of BODY_ATTRS) o[k] = ath.profile.attrs[k]; orig.set(p, o); }
    const base = orig.get(p);
    for (const k of BODY_ATTRS) { if (base[k] === undefined) delete ath.profile.attrs[k]; else ath.profile.attrs[k] = base[k]; }
    for (const F of forms) Object.assign(ath.profile.attrs, F.body);
    ath.recompute();
    if (!forms.length) orig.delete(p);
    play.emit('form:body', { who: p, attrs: forms.length ? { ...forms.reduce((a, F) => Object.assign(a, F.body), {}) } : null });
  }
  function end(p, x, why = 'ended') {
    const L = byP.get(p); if (!L) return false;
    const F = typeof x === 'string' ? L.find((f) => f.id === x) : x;
    if (!F || F.state !== 'live') return false;
    F.state = 'ended';
    L.splice(L.indexOf(F), 1);
    if (!L.length) byP.delete(p);
    if (F.body) applyBody(p);
    if (F.mod && play.mods) play.mods.remove(p, `form.${F.id}`, F.by || p);
    play.emit('form:end', { who: p, form: view(F), why });
    return true;
  }
  function clear(p, why = 'cleared') { let n = 0; for (const F of [...(byP.get(p) || [])]) if (end(p, F, why)) n++; return n; }
  const clearAll = (why) => { for (const p of [...byP.keys()]) clear(p, why); };

  function step() {
    const t = now();
    for (const [p, L] of [...byP]) {
      if (!world.athletes.includes(p)) { clear(p, 'left'); orig.delete(p); continue; }
      for (const F of [...L]) {
        if (t >= F.until - 1e-9) end(p, F, 'time');
        else if (F.endOn.has('stun') && (p.down || play.layer?.status?.noControl?.(p))) end(p, F, 'stun');
      }
    }
  }
  const endOnEvent = (kind) => () => { for (const [p, L] of [...byP]) for (const F of [...L]) if (F.endOn.has(kind)) end(p, F, kind); };
  const offStep = play.resolve.register('custom', 'forms.step', () => (byP.size ? [{ by: null, d: 0, kind: 'formsStep', apply: () => { step(); return false; } }] : null));
  const offs = [
    play.bus.on(EV.BALL_SCORE, endOnEvent('score')),
    play.bus.on(EV.TRANSFER, endOnEvent('possession')),
    play.bus.on('match:scoreReset', endOnEvent('dead')),
    play.bus.on('source:cleanup', (e) => { for (const [p, L] of [...byP]) for (const F of [...L]) if (F.by === e.who && p !== e.who) end(p, F, e.why || 'cleanup'); }),
    ...['results', 'stopped'].map((s) => play.bus.on('match:' + s, () => clearAll('match end'))),
  ];
  return {
    set, end, clear,
    prop: (p, spec, o = {}) => set(p, { id: o.id || `prop.${spec.id || spec.kind || 'x'}`, source: o.source, by: o.by, dur: o.dur, props: [spec] }),
    of: (p) => (byP.get(p) || []).map(view),
    has: (p, id) => !!(byP.get(p) || []).find((F) => F.id === id),
    all: () => [...byP].flatMap(([p, L]) => L.map((F) => ({ who: p, ...view(F) }))),
    reset() { clearAll('reset'); },
    dispose() { clearAll('dispose'); offStep(); for (const o of offs) o(); },
  };
}
