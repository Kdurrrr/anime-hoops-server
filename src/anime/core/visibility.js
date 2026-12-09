// Who can see whom (directive 08 §8.3; docs/anime/styles2-core.md §4). A gameplay AND presentation state, per
// observer: the human's view is his team's view, and each AI brain sees what its team sees. Hidden is not
// intangible: nothing here touches collision, catches or the ball - only what is drawn and what the AI perceives.
//
//   layer.visibility = createVisibility(layer)      (core/layer.js; stepped in the layer's stage, cleared on reset)
//   V.set(p, mode, opts) -> entry { id, end(why) }    mode: 'translucent' | 'hidden'
//       opts: observers 'opponents' (default) | 'all' | [athletes or team keys]   who it applies to
//             alpha       translucent: the alpha the observers see (default VIS_DEFAULTS.translucent)
//             selfAlpha   hidden: what p sees of himself (a ghost, so control stays comfortable)
//             mateAlpha   hidden: what teammates outside `observers` see
//             dur         seconds (capped at VIS_DEFAULTS.maxDur: no permanent invisibility, whatever overlaps)
//             revealOn    ['ball', 'zone', 'stun'] (default): the events that end it at once; also 'score', 'ability'
//             reveal      the 'revealing' fade-in after a reveal (s); source  a tag (clear(p, source))
//   V.reveal(p, why, { fade }) -> bool               every entry of p goes; a 'revealing' fade starts (visible to all)
//   V.clear(p, source?)                              entries gone, no fade
//   V.alpha(observer, p) -> 0..1                     observer: an athlete | { team } | a team key | null (spectator: 1)
//   V.canSee(observer, p) -> bool                    alpha > 0 (a ghost counts as seen)
//   V.state(p) -> { mode, entries, revealing } | null      V.any() -> bool (a fast "nobody is hidden")
//   V.viewer: () => athlete | null                   the page's observer (main.js sets it); V.view(p) = alpha(viewer, p)
// Events: vis:set { who, mode, entry }, vis:reveal { who, why }, vis:end { who, why, entry }.
// Reveal sources: 'ball' = p holds the ball, or a 'play:transfer' / 'play:loose' names him; 'zone' = his 'zone:on';
// 'stun' = no control or down; 'score' = 'play:ball.score' by him; 'ability' = 'ability:start' by him.
// Page-only drawing: installVisibilityDraw (below) - the body, held through hooks.draw.under / over.

export const VIS = Object.freeze({ VISIBLE: 'visible', TRANSLUCENT: 'translucent', HIDDEN: 'hidden', REVEALING: 'revealing' });
// adaptation (no reference numbers): a ghost you can still steer, a short fade back in, and a hard cap on any one hide
export const VIS_DEFAULTS = { translucent: 0.5, selfAlpha: 0.45, mateAlpha: 0.45, reveal: 0.25, maxDur: 20, revealOn: ['ball', 'zone', 'stun'], maxEffect: 15 };
// anime-34: the observer-only effects fx/v4.js knows how to draw (V.effect)
export const EFFECT_KINDS = Object.freeze(['desat', 'invert', 'dark', 'blur', 'tint', 'vignette', 'noise', 'predict']);

export function createVisibility(layer) {
  const bus = layer.bus, E = layer.engine;
  const entries = new Map();          // p -> [entry]
  const revealing = new Map();        // p -> { t0, dur }
  let seq = 0;
  const now = () => layer.now();
  const teamKey = (x) => (x == null ? null : typeof x === 'object' && 'team' in x && !x.pos ? x.team : x.pos ? E.teamOf(x) : x);

  function applies(en, obsKey, p) {
    const o = en.observers;
    if (o === 'all') return true;
    if (o === 'opponents') return obsKey !== E.teamOf(p);
    if (Array.isArray(o)) return o.some((x) => (x?.pos ? E.teamOf(x) === obsKey : x === obsKey));
    return false;
  }
  function entryAlpha(en, observer, obsKey, p) {
    if (observer === p) return en.mode === VIS.HIDDEN ? en.selfAlpha : en.alpha;
    const on = applies(en, obsKey, p);
    if (en.mode === VIS.TRANSLUCENT) return on ? en.alpha : 1;
    // hidden
    if (on) return 0;
    return obsKey === E.teamOf(p) ? en.mateAlpha : 1;
  }

  const V = {
    viewer: () => null,
    any: () => entries.size > 0 || revealing.size > 0,
    set(p, mode, opts = {}) {
      if (!p || (mode !== VIS.HIDDEN && mode !== VIS.TRANSLUCENT)) return null;
      const dur = Math.min(opts.dur ?? Infinity, VIS_DEFAULTS.maxDur);
      const en = {
        id: ++seq, mode, observers: opts.observers || 'opponents', alpha: opts.alpha ?? (mode === VIS.TRANSLUCENT ? VIS_DEFAULTS.translucent : 0),
        selfAlpha: opts.selfAlpha ?? VIS_DEFAULTS.selfAlpha, mateAlpha: opts.mateAlpha ?? VIS_DEFAULTS.mateAlpha,
        t0: now(), t1: now() + dur, revealOn: opts.revealOn || VIS_DEFAULTS.revealOn, reveal: opts.reveal ?? VIS_DEFAULTS.reveal, source: opts.source || null,
      };
      en.end = (why = 'ended') => V.endEntry(p, en.id, why);
      let L = entries.get(p); if (!L) entries.set(p, (L = []));
      L.push(en);
      revealing.delete(p);
      bus.emit('vis:set', { who: p, mode, entry: en });
      return en;
    },
    endEntry(p, id, why = 'ended') {
      const L = entries.get(p); if (!L) return false;
      const i = L.findIndex((e) => e.id === id); if (i < 0) return false;
      const [en] = L.splice(i, 1);
      if (!L.length) entries.delete(p);
      bus.emit('vis:end', { who: p, why, entry: en });
      return true;
    },
    clear(p, source = null) {
      const L = entries.get(p); if (!L) return 0;
      let n = 0;
      for (const en of [...L]) if (!source || en.source === source) { V.endEntry(p, en.id, 'cleared'); n++; }
      return n;
    },
    // every entry of p (that lists `why` in revealOn, unless why is 'force') goes, and he fades back in
    reveal(p, why = 'force', { fade = null } = {}) {
      const L = entries.get(p); if (!L) return false;
      const hit = L.filter((en) => why === 'force' || en.revealOn.includes(why));
      if (!hit.length) return false;
      const f = fade ?? Math.max(...hit.map((e) => e.reveal));
      for (const en of hit) V.endEntry(p, en.id, 'reveal:' + why);
      if (!entries.has(p) && f > 0) revealing.set(p, { t0: now(), dur: f });
      bus.emit('vis:reveal', { who: p, why });
      return true;
    },
    alpha(observer, p) {
      if (!p) return 1;
      const L = entries.get(p), R = revealing.get(p);
      if (!L && !R) return 1;
      if (observer == null) return 1;
      const obsKey = teamKey(observer);
      let a = 1;
      if (L) for (const en of L) a = Math.min(a, entryAlpha(en, observer, obsKey, p));
      if (R) a = Math.min(a, Math.max(0.15, Math.min(1, (now() - R.t0) / Math.max(1e-6, R.dur))));
      return a;
    },
    canSee(observer, p) { return V.alpha(observer, p) > 1e-6; },
    view(p) { let v = null; try { v = V.viewer?.() ?? null; } catch { v = null; } return V.alpha(v, p); },
    state(p) {
      const L = entries.get(p), R = revealing.get(p);
      if (!L && !R) return null;
      return { mode: L ? (L.some((e) => e.mode === VIS.HIDDEN) ? VIS.HIDDEN : VIS.TRANSLUCENT) : VIS.REVEALING, entries: (L || []).map((e) => ({ ...e })), revealing: R ? { ...R } : null };
    },
    hidden: () => [...entries.keys()],
    step() {
      if (!entries.size && !revealing.size) return;
      const t = now();
      for (const [p, R] of [...revealing]) if (t - R.t0 >= R.dur - 1e-9 || !layer.world.athletes.includes(p)) revealing.delete(p);
      for (const [p, L] of [...entries]) {
        if (!layer.world.athletes.includes(p)) { entries.delete(p); continue; }
        if (p.ball && L.some((e) => e.revealOn.includes('ball'))) V.reveal(p, 'ball');
        if ((layer.status.noControl(p) || p.down) && entries.get(p)?.some((e) => e.revealOn.includes('stun'))) V.reveal(p, 'stun');
        for (const en of [...(entries.get(p) || [])]) if (t >= en.t1 - 1e-9) V.endEntry(p, en.id, 'time');
      }
    },
    reset() { entries.clear(); revealing.clear(); effects.length = 0; },

    // ------------------------------------------------------------ anime-34: observer-only visual effects
    // (docs/anime/styles4-core.md §12). What some observers SEE changes - desaturated, inverted, darker, blurred,
    // tinted, a vignette, noise - for them only, for a while; nobody's settings are touched, and fx/v4.js draws it for
    // the page's viewer (a calmer version under reduced flash). Sim state (the AI may read it), never a gameplay rule.
    //   V.effect({ observers: athlete | [athletes] | 'opponents' | 'team' | team key, by, kind, amt = 1, col, dur,
    //              source, center: athlete | { x, y } | null, r (ft) }) -> entry { id, end(why) }
    //   V.effectsFor(observer) -> [{ id, kind, amt, col, left, dur, center, r, source }]   (null / spectators: [])
    //   V.clearEffects({ by, source }, why) -> n
    effect(o = {}) {
      if (!EFFECT_KINDS.includes(o.kind)) return null;
      const dur = Math.min(o.dur ?? VIS_DEFAULTS.maxEffect, VIS_DEFAULTS.maxEffect);
      const en = { id: ++seq, kind: o.kind, amt: Math.max(0, Math.min(1, o.amt ?? 1)), col: o.col || null, observers: o.observers || 'opponents', by: o.by || null,
        source: o.source || null, center: o.center || null, r: o.r ?? null, t0: now(), t1: now() + dur, dur };
      en.end = (why = 'ended') => endEffect(en, why);
      effects.push(en);
      bus.emit('vis:effect', { who: en.by, entry: en, kind: en.kind });
      return en;
    },
    effectsFor(observer) {
      if (!effects.length || observer == null) return [];
      const t = now(), key = teamKey(observer), out = [];
      for (const en of effects) {
        if (!effectApplies(en, observer, key)) continue;
        const c = en.center ? (en.center.pos ? { x: en.center.pos.x, y: en.center.pos.y } : { x: en.center.x, y: en.center.y }) : null;
        out.push({ id: en.id, kind: en.kind, amt: en.amt, col: en.col, left: Math.max(0, en.t1 - t), dur: en.dur, age: t - en.t0, center: c, r: en.r, source: en.source });
      }
      return out;
    },
    clearEffects(f = {}, why = 'cleared') { let n = 0; for (const en of [...effects]) if ((!f.by || en.by === f.by) && (!f.source || en.source === f.source) && endEffect(en, why)) n++; return n; },
  };
  const effects = [];
  function effectApplies(en, observer, key) {
    const o = en.observers;
    if (o === 'opponents') return !!en.by && key != null && key !== E.teamOf(en.by);
    if (o === 'team') return !!en.by && key === E.teamOf(en.by);
    if (Array.isArray(o)) return o.includes(observer);
    if (o && o.pos) return o === observer;
    return o === key;
  }
  function endEffect(en, why) {
    const i = effects.indexOf(en); if (i < 0) return false;
    effects.splice(i, 1);
    bus.emit('vis:effectEnd', { who: en.by, entry: en, why });
    return true;
  }
  const step0 = V.step;
  V.step = () => {
    step0();
    if (!effects.length) return;
    const t = now();
    for (const en of [...effects]) {
      if (t >= en.t1 - 1e-9) endEffect(en, 'time');
      else if (Array.isArray(en.observers) && !en.observers.some((q) => layer.world.athletes.includes(q))) endEffect(en, 'left');
    }
  };
  bus.on('source:cleanup', (e) => { if (effects.length && e.who) V.clearEffects({ by: e.who }, e.why || 'cleanup'); });
  // event reveals (the play layer's names, contracts.js EV: TRANSFER 'play:transfer', LOOSE 'play:loose', BALL_SCORE)
  const on = (type, fn) => bus.on(type, (e) => { if (entries.size) { try { fn(e); } catch (err) { layer.report(err, `visibility ${type}`); } } });
  on('zone:on', (e) => e.who && V.reveal(e.who, 'zone'));
  on('play:transfer', (e) => { if (e.who) V.reveal(e.who, 'ball'); if (e.from) V.reveal(e.from, 'ball'); });
  on('play:loose', (e) => e.who && V.reveal(e.who, 'ball'));
  on('play:ball.score', (e) => e.who && V.reveal(e.who, 'score'));
  on('ability:start', (e) => e.who && V.reveal(e.who, 'ability'));
  return V;
}

// ---------------------------------------------------------------- the page's drawing gate (main.js installs it)
// The body: a draw.under hook (before anim's proxy swap) takes every rig the viewer can't fully see out of the group;
// a fully hidden one is not drawn at all (no body, contact shadow, afterimages, held-ball shadow); a translucent one is
// drawn by the over hook into a scratch canvas and composited at its alpha. drawPlayers / rigFor are passed in, so
// core/ stays headless-safe. -> off()
export function installVisibilityDraw({ hooks, layer, viewer, drawPlayers, rigFor = (a) => a }) {
  const V = layer.visibility, stash = [];
  let cv = null, g = null;
  V.viewer = viewer;
  const under = (ctx, rigs) => {
    stash.length = 0;
    if (!V.any()) return;
    const v = viewer();
    for (let i = rigs.length - 1; i >= 0; i--) {
      const a = V.alpha(v, rigs[i]);
      if (a >= 0.999) continue;
      const [r] = rigs.splice(i, 1);
      if (a > 0.01) stash.push({ r, a });
    }
  };
  const over = (ctx, rigs, cam) => {
    if (!stash.length || typeof document === 'undefined') { stash.length = 0; return; }
    const W = ctx.canvas.width, H = ctx.canvas.height;
    if (!cv) { cv = document.createElement('canvas'); g = cv.getContext('2d'); }
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    for (const { r, a } of stash) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
      drawPlayers(g, [rigFor(r)], cam);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(cv, 0, 0); ctx.restore();
    }
    stash.length = 0;
  };
  hooks.draw.under.unshift(under); hooks.draw.over.push(over);
  return () => {
    for (const [list, fn] of [[hooks.draw.under, under], [hooks.draw.over, over]]) { const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); }
    if (V.viewer === viewer) V.viewer = () => null;
  };
}
