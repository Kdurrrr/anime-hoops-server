// Timed-input challenges (Styles vol IV, anime-34; docs/anime/styles4-core.md §2): QTEs, rhythm sequences, timing
// wheels and votes on the keys that already exist (K J Space E L, the arrows, the WASD stick), checked in the SIM:
// a human's presses come from his replicated input frame (play.input.claim takes his raw keys while the challenge
// holds him, so K doesn't also shoot), an AI's from a seeded policy. Results, branches and timeouts are decided by
// the sim the server runs; clients only draw the prompts (fx/v4.js). No new mandatory key.
//
//   install(play) -> play.challenge
//     open(spec) -> C | null
//       spec: { kind: 'qte' | 'rhythm' | 'wheel' | 'vote', by, source, who: [participants] (default [by]),
//               beats: [{ at, key | keys: [tokens], early = 0.12, late = 0.12, perfect = 0.05, who }]   qte / rhythm
//               wheel: { period = 1.2, zone: [from, to] (fractions of a turn), tries = 1, key = 'K', phase = 0 }
//               vote: { options: { Up: 'a', Down: 'b', ... } (token -> option), dur, change = false, tie = 'first' }
//               strict = false (a wrong key / a press outside every beat is a miss), pass = 1 (the share of beats a
//               participant must hit), dur (default: the last beat's end + 0.2; clamped to CHALLENGE.maxDur),
//               consume = true (humans' keys go to the challenge), blockAbilities = true, blockActions = false,
//               ai: 'skill' (default: p.d-free seeded odds = aiHit) | 'perfect' | 'fail' | fn(view, p, beat) -> token | null,
//               aiHit = 0.75, aiReact = [0.14, 0.26] (s after the beat opens), onInput(C, e), onBeat(C, r), onEnd(C, res) }
//     C: { id, kind, by, source, who, t0, until, state: 'open' | 'done' | 'cancelled', results, view(), cancel(why), finish(why) }
//     of(p) -> C | null (the one p takes part in)        list()        TOKENS
//   result (onEnd, 'challenge:end'): { id, kind, state, why, outcome: 'success' | 'fail' | 'cancelled',
//     per: [{ who, hits, misses, perfect, score (0..1), pass }], vote: { option, counts } | null }
//   Events: 'challenge:open' { who: by, C }, 'challenge:input' { who, token, grade: 'perfect' | 'good' | 'miss' |
//     'wrong' | 'vote', beat, err }, 'challenge:beat' { who, beat, grade }, 'challenge:end' { who: by, result }
// One challenge per participant at a time ('busy'). A participant who leaves misses his remaining beats (and his
// vote is dropped); the source's 'source:cleanup', play.reset and the match ending cancel it.
export const CHALLENGE = Object.freeze({ maxDur: 10 });
// the tokens: key codes the play layer already reads (play/input.js BINDINGS), plus the WASD stick's edges (C V B: the
// ability keys, for a move that says "press it again" - styles4-p2, Rubberman's Liberation Dribble)
export const TOKENS = Object.freeze({ KeyK: 'K', KeyJ: 'J', Space: 'Space', KeyE: 'E', KeyL: 'L', KeyC: 'C', KeyV: 'V', KeyB: 'B', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', KeyW: 'W', KeyA: 'A', KeyS: 'S', KeyD: 'D' });
const STICK = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];

export function install(play) {
  const world = play.world, layer = play.layer, now = () => play.now();
  const live = [];
  let seq = 0;
  const of = (p) => live.find((C) => C.who.includes(p)) || null;

  function open(spec = {}) {
    const by = spec.by || null, kind = spec.kind || 'qte';
    const who = (spec.who || (by ? [by] : [])).filter((q) => q && world.athletes.includes(q));
    if (!who.length) return null;
    if (who.some((q) => of(q))) { play.emit('challenge:refused', { who: by, reason: 'busy', source: spec.source || null }); return null; }
    const t0 = now();
    const beats = (spec.beats || []).map((b, i) => ({ i, at: b.at ?? 0, keys: b.keys || [b.key || 'K'], early: b.early ?? 0.12, late: b.late ?? 0.12, perfect: b.perfect ?? 0.05, who: b.who || null, done: new Map() }));
    const wheel = kind === 'wheel' ? { period: 1.2, zone: [0.4, 0.55], tries: 1, key: 'K', phase: 0, ...(spec.wheel || {}) } : null;
    const vote = kind === 'vote' ? { options: {}, change: false, tie: 'first', ...(spec.vote || {}) } : null;
    const end0 = beats.length ? Math.max(...beats.map((b) => b.at + b.late)) + 0.2 : wheel ? wheel.period * (wheel.tries + 1) : vote?.dur ?? 3;
    const dur = Math.min(spec.dur ?? end0, CHALLENGE.maxDur);
    const C = {
      id: ++seq, kind, by, source: spec.source || null, who, t0, until: t0 + dur, state: 'open', why: null, spec, beats, wheel, vote,
      per: new Map(who.map((q) => [q, { hits: 0, misses: 0, perfect: 0, tries: 0, grades: [], vote: null, left: false, prevDown: new Set() }])),
      ai: new Map(), offs: [], result: null,
    };
    C.view = () => view(C);
    C.cancel = (why = 'cancelled') => close(C, 'cancelled', why);
    C.finish = (why = 'finished') => close(C, 'done', why);
    // the participants' keys: claimed (humans); abilities / actions held off while it runs
    for (const q of who) {
      if (spec.consume !== false && play.input.isHuman?.(q)) C.offs.push(play.input.claim(q, (p, raw, t) => human(C, p, raw, t)));
      else if (!play.input.isHuman?.(q)) planAI(C, q);
    }
    live.push(C);
    play.emit('challenge:open', { who: by, C, kind, participants: who, source: C.source });
    return C;
  }

  // ---------------------------------------------------------------- input
  function human(C, p, raw, t) {
    if (C.state !== 'open') return;
    const P = C.per.get(p); if (!P) return;
    const down = raw.down || new Set();
    for (const code of raw.pressed || []) { const tok = TOKENS[code]; if (tok && !STICK.includes(code)) press(C, p, tok, t); }
    for (const code of STICK) if (down.has(code) && !P.prevDown.has(code)) press(C, p, TOKENS[code], t);
    P.prevDown = new Set(STICK.filter((c) => down.has(c)));
  }
  // the AI: decided once per beat at the open, from a seeded stream (the same on every replica)
  function planAI(C, q) {
    const pol = C.spec.ai || 'skill', rng = play.rng(q, `challenge.${C.source || C.kind}`), hit = C.spec.aiHit ?? 0.75, [r0, r1] = C.spec.aiReact || [0.14, 0.26];
    const plan = [];
    const want = (keys) => keys[0];
    const decide = (keys) => {
      if (typeof pol === 'function') return null;
      const ok = pol === 'perfect' ? true : pol === 'fail' ? false : rng.next() < hit;
      return ok ? want(keys) : null;
    };
    if (C.kind === 'qte' || C.kind === 'rhythm') {
      for (const b of C.beats) {
        if (b.who && b.who !== q) continue;
        const tok = decide(b.keys), d = r0 + (r1 - r0) * rng.next();
        if (tok) plan.push({ t: C.t0 + b.at - b.early + Math.min(d, b.early + b.late - 0.01), tok });
      }
    } else if (C.kind === 'wheel') {
      const W = C.wheel;
      for (let k = 0; k < W.tries; k++) {
        const ok = decide([W.key]), mid = (W.zone[0] + W.zone[1]) / 2, off = ok ? (rng.next() - 0.5) * (W.zone[1] - W.zone[0]) * 0.6 : 0.5;
        const frac = ((mid + off - W.phase) % 1 + 1) % 1;
        plan.push({ t: C.t0 + (k + frac) * W.period, tok: W.key });
      }
    } else if (C.kind === 'vote') {
      const toks = Object.keys(C.vote.options);
      if (toks.length) plan.push({ t: C.t0 + r0 + (r1 - r0) * rng.next(), tok: toks[Math.floor(rng.next() * toks.length) % toks.length] });
    }
    plan.sort((a, b) => a.t - b.t);
    C.ai.set(q, { plan, fn: typeof pol === 'function' ? pol : null });
  }
  function stepAI(C, t) {
    for (const [q, A] of C.ai) {
      if (C.per.get(q)?.left) continue;
      if (A.fn) {
        // (a policy function: asked once per open beat (qte / rhythm), every substep (wheel: view.wheel.angle), or once
        // after its reaction time (vote); it returns a token or null)
        if (C.kind === 'vote') { if (!A.asked && A.plan.length && A.plan[0].t <= t + 1e-9) { A.asked = true; const tok = A.fn(C.view(), q, null); if (tok) press(C, q, tok, t); } continue; }
        if (C.kind === 'wheel') { const tok = A.fn(C.view(), q, null); if (tok) press(C, q, tok, t); continue; }
        const b = openBeat(C, q, t), tok = b && !b.done.has(q) ? A.fn(C.view(), q, b) : null;
        if (tok) press(C, q, tok, t);
        continue;
      }
      while (A.plan.length && A.plan[0].t <= t + 1e-9) press(C, q, A.plan.shift().tok, t);
    }
  }
  const openBeat = (C, q, t) => C.beats.find((b) => (!b.who || b.who === q) && !b.done.has(q) && t >= C.t0 + b.at - b.early - 1e-9 && t <= C.t0 + b.at + b.late + 1e-9) || null;

  function press(C, p, tok, t) {
    const P = C.per.get(p); if (!P || P.left) return;
    let grade = null, beat = null, err = null;
    if (C.kind === 'vote') {
      const opt = C.vote.options[tok];
      if (opt == null || (P.vote != null && !C.vote.change)) return;
      P.vote = opt; grade = 'vote';
    } else if (C.kind === 'wheel') {
      const W = C.wheel;
      if (tok !== W.key || P.tries >= W.tries) return;
      P.tries++;
      const a = (((t - C.t0) / W.period + W.phase) % 1 + 1) % 1;
      const inZ = W.zone[0] <= W.zone[1] ? a >= W.zone[0] && a <= W.zone[1] : a >= W.zone[0] || a <= W.zone[1];
      grade = inZ ? 'good' : 'miss'; err = a;
      if (inZ) P.hits++; else P.misses++;
      P.grades.push(grade);
    } else {
      const b = openBeat(C, p, t);
      if (!b) { if (C.spec.strict) { grade = 'miss'; P.misses++; P.grades.push(grade); } else return; }
      else if (!b.keys.includes(tok)) { if (!C.spec.strict) return; grade = 'wrong'; b.done.set(p, grade); P.misses++; P.grades.push(grade); beat = b.i; }
      else {
        err = t - (C.t0 + b.at); beat = b.i;
        grade = Math.abs(err) <= b.perfect + 1e-9 ? 'perfect' : 'good';
        b.done.set(p, grade); P.hits++; if (grade === 'perfect') P.perfect++; P.grades.push(grade);
      }
      if (beat != null) { play.emit('challenge:beat', { who: p, C, beat, grade }); try { C.spec.onBeat?.(C, { who: p, beat, grade, err }); } catch (e) { play.report(e, 'challenge onBeat'); } }
    }
    play.emit('challenge:input', { who: p, C, token: tok, grade, beat, err });
    try { C.spec.onInput?.(C, { who: p, token: tok, grade, beat, err }); } catch (e) { play.report(e, 'challenge onInput'); }
  }

  // ---------------------------------------------------------------- every substep
  function step() {
    const t = now();
    for (const C of [...live]) {
      if (C.state !== 'open') continue;
      for (const q of C.who) if (!world.athletes.includes(q) && !C.per.get(q).left) leave(C, q);
      if (C.who.every((q) => C.per.get(q).left)) { close(C, 'cancelled', 'left'); continue; }
      stepAI(C, t);
      // beats whose window closed unanswered are misses
      for (const b of C.beats) for (const q of C.who) {
        if ((b.who && b.who !== q) || b.done.has(q) || C.per.get(q).left) continue;
        if (t > C.t0 + b.at + b.late + 1e-9) { b.done.set(q, 'miss'); const P = C.per.get(q); P.misses++; P.grades.push('miss'); play.emit('challenge:beat', { who: q, C, beat: b.i, grade: 'miss' }); }
      }
      const beatsDone = C.beats.length && C.beats.every((b) => C.who.every((q) => (b.who && b.who !== q) || b.done.has(q) || C.per.get(q).left));
      const wheelDone = C.wheel && C.who.every((q) => C.per.get(q).tries >= C.wheel.tries || C.per.get(q).left);
      const voteDone = C.vote && C.who.every((q) => C.per.get(q).vote != null || C.per.get(q).left);
      if (beatsDone || wheelDone || voteDone) close(C, 'done', 'complete');
      else if (t >= C.until - 1e-9) close(C, 'done', 'timeout');
    }
  }
  function leave(C, q) { const P = C.per.get(q); P.left = true; P.vote = null; }

  function close(C, state, why) {
    if (C.state !== 'open') return false;
    C.state = state; C.why = why;
    const i = live.indexOf(C); if (i >= 0) live.splice(i, 1);
    for (const off of C.offs) off();
    C.offs.length = 0;
    const res = { id: C.id, kind: C.kind, state, why, outcome: 'cancelled', per: [], vote: null };
    const need = C.spec.pass ?? 1;
    for (const [q, P] of C.per) {
      const n = C.kind === 'wheel' ? C.wheel.tries : C.beats.filter((b) => !b.who || b.who === q).length;
      const score = n ? P.hits / n : 0;
      res.per.push({ who: q, hits: P.hits, misses: P.misses, perfect: P.perfect, score, pass: !P.left && score >= need - 1e-9, left: P.left });
    }
    if (C.vote) {
      const counts = {};
      for (const opt of Object.values(C.vote.options)) counts[opt] = 0;
      for (const P of C.per.values()) if (P.vote != null) counts[P.vote] = (counts[P.vote] || 0) + 1;
      let best = null;
      for (const opt of Object.values(C.vote.options)) if (best == null || counts[opt] > counts[best]) best = opt;   // ties: the first option listed
      if (C.vote.tie === 'none' && Object.values(counts).filter((n) => n === counts[best]).length > 1) best = null;
      res.vote = { option: best, counts };
    }
    if (state === 'done') res.outcome = C.vote ? (res.vote.option != null ? 'success' : 'fail') : res.per.every((r) => r.pass || r.left) && res.per.some((r) => r.pass) ? 'success' : 'fail';
    C.result = res;
    play.emit('challenge:end', { who: C.by, C, result: res });
    try { C.spec.onEnd?.(C, res); } catch (e) { play.report(e, 'challenge onEnd'); }
    return true;
  }
  function view(C) {
    const t = now();
    return { id: C.id, kind: C.kind, state: C.state, t: t - C.t0, left: Math.max(0, C.until - t), source: C.source, by: C.by, who: [...C.who],
      beats: C.beats.map((b) => ({ i: b.i, at: b.at, keys: [...b.keys], early: b.early, late: b.late, who: b.who, done: Object.fromEntries([...b.done].map(([q, g]) => [q.anime?.key ?? q.name, g])) })),
      wheel: C.wheel ? { ...C.wheel, angle: (((t - C.t0) / C.wheel.period + C.wheel.phase) % 1 + 1) % 1 } : null,
      vote: C.vote ? { options: { ...C.vote.options }, votes: [...C.per].map(([q, P]) => ({ who: q, vote: P.vote })) } : null,
      per: [...C.per].map(([q, P]) => ({ who: q, hits: P.hits, misses: P.misses, perfect: P.perfect, grades: [...P.grades] })) };
  }

  const offStep = play.resolve.register('custom', 'challenge.step', () => (live.length ? [{ by: null, d: 0, kind: 'challengeStep', apply: () => { step(); return false; } }] : null));
  const offGate = layer.addGate((q) => { const C = live.length ? of(q) : null; return C && C.spec.blockAbilities !== false ? 'challenge' : null; });
  const cancelAll = (why) => { for (const C of [...live]) close(C, 'cancelled', why); };
  const offs = [
    play.bus.on('source:cleanup', (e) => { for (const C of [...live]) if (C.by === e.who) close(C, 'cancelled', e.why || 'cleanup'); }),
    ...['results', 'stopped'].map((s) => play.bus.on('match:' + s, () => cancelAll('match end'))),
  ];
  return {
    open, of, TOKENS,
    list: () => live.map((C) => C.view()),
    actionGate: (p, id, args, o = {}) => { if (o.force || !live.length) return null; const C = of(p); return C && C.spec.blockActions ? 'challenge' : null; },
    reset() { cancelAll('reset'); },
    dispose() { cancelAll('dispose'); offStep(); offGate(); for (const o of offs) o(); },
  };
}
