// Linked transactions (directive 10 §6.9, A07; docs/anime/styles3-core.md §9): one move made of several hand-offs that
// must stay one story - GOLD's Force Pass (the receiver must still hold THAT ball, then passes it straight back) and
// STAR's Star Drive / Star Pass (the pass is caught -> the catcher advances -> an off-ball follow-up -> the return pass
// -> the finish). Each step checks the ball's identity token (play.reserve.ball), so an interception, a loose ball, a
// dead ball or a steal in between cancels the whole chain - never a return pass from someone who lost the ball.
//
//   install(play) -> play.link
//     open({ kind, by, partner, window, data, onEnd(L, why) }) -> L
//     of(p) -> L | null        list() -> [L]
//   L (a link): { id, kind, by, partner, state: 'open' | 'done' | 'cancelled', stage, why, data, token, history }
//     L.expectCatch(from, to, { window, onCatch(L, e), onFail(L, why) }) -> L   the pass from -> to must be CAUGHT by `to`
//         within `window` s: EV.PASS_CATCH { who: to, from } -> stage 'received' (the ball's token is kept); a catch by
//         anybody else / an interception / a loose ball / a dead ball / the window -> cancel ('intercepted' | 'loose' |
//         'dead' | 'time')
//     L.holds(p) -> bool       p still holds the ball he caught in this link (same token: no change of hands since)
//     L.returnPass(from, to, { category, speed, protect, window, reserve = true, ...throw opts }) -> { ok, reason }
//         a FORCED pass back: refused unless L.holds(from); with reserve, both athletes and the ball are reserved
//         (kind 'link') for the flight and the throw goes through that reservation; then expects the catch by `to`
//     L.stage = 'x' / L.mark(stage, data)   the Style's own stage markers ('advance', 'followup', 'finish')
//     L.done(why = 'done') / L.cancel(why)
// Events: 'link:open', 'link:received', 'link:return', 'link:stage', 'link:end' { why, state }.
import { EV, PASS_CAT } from './contracts.js';

export function install(play) {
  const world = play.world, E = play.engine, now = () => play.now();
  const links = [];
  let seq = 0;

  function end(L, state, why) {
    if (L.state !== 'open') return false;
    L.state = state; L.why = why;
    if (L.wait) L.wait = null;
    if (L.R && L.R.state === 'live') { if (state === 'done') L.R.end(why); else L.R.cancel('link ' + why); }
    L.R = null;
    const i = links.indexOf(L); if (i >= 0) links.splice(i, 1);
    play.emit('link:end', { who: L.by, link: L.id, kind: L.kind, state, why, stage: L.stage });
    try { L.onEnd?.(L, why); } catch (e) { play.report(e, 'link onEnd'); }
    return true;
  }
  function fail(L, why) {
    const W = L.wait; L.wait = null;
    if (W?.onFail) { try { W.onFail(L, why); } catch (e) { play.report(e, 'link onFail'); } }
    end(L, 'cancelled', why);
  }

  function open(o = {}) {
    if (!o.by || !world.athletes.includes(o.by)) throw new Error('link.open: an initiating athlete is required');
    const L = {
      id: ++seq, kind: o.kind || 'link', by: o.by, partner: o.partner || null, state: 'open', stage: 'open', why: null, data: o.data || {},
      token: null, holder: null, wait: null, R: null, t0: now(), t1: o.window != null ? now() + o.window : Infinity, history: [], onEnd: o.onEnd || null,
    };
    L.mark = (stage, data = {}) => { if (L.state !== 'open') return L; L.stage = stage; L.history.push({ stage, t: now() }); play.emit('link:stage', { who: L.by, link: L.id, kind: L.kind, stage, ...data }); return L; };
    L.expectCatch = (from, to, w = {}) => {
      if (L.state !== 'open') return L;
      L.wait = { from, to, t1: now() + (w.window ?? play.P('pass.maxT')), onCatch: w.onCatch || null, onFail: w.onFail || null };
      L.mark('pass', { from, to });
      return L;
    };
    L.holds = (p) => L.state === 'open' && !!p && !!p.ball && L.holder === p && play.reserve.ball.same(L.token);
    L.returnPass = (from, to, w = {}) => {
      if (L.state !== 'open') return { ok: false, reason: 'link over' };
      if (!L.holds(from)) { fail(L, 'ball changed hands'); return { ok: false, reason: 'ball changed hands' }; }
      if (!to || !E.inPlay(to)) { fail(L, 'gone'); return { ok: false, reason: 'gone' }; }
      const { category = PASS_CAT.PROTECTED, window, reserve = true, ...rest } = w;
      let r;
      if (reserve) {
        const t = play.reserve.take({ by: from, who: [to], ball: true, kind: 'link', prio: 2, cancelOn: ['stun', 'leave', 'dead', 'score'], dur: (window ?? play.P('pass.maxT')) + 0.5 });
        if (!t.ok) { fail(L, t.reason || 'reserved'); return { ok: false, reason: t.reason }; }
        L.R = t.R;
        r = t.R.throw(from, { ...rest, to, category, named: true });
      } else r = play.pass.throw(from, { ...rest, to, category, named: true });
      if (!r?.ok) { fail(L, r?.reason || 'refused'); return { ok: false, reason: r?.reason || 'refused' }; }
      play.emit('link:return', { who: from, to, link: L.id, kind: L.kind, category });
      L.expectCatch(from, to, { window, onCatch: w.onCatch, onFail: w.onFail });
      return { ok: true, reason: null };
    };
    L.done = (why = 'done') => end(L, 'done', why);
    L.cancel = (why = 'cancelled') => fail(L, why);
    links.push(L);
    play.emit('link:open', { who: L.by, link: L.id, kind: L.kind, partner: L.partner });
    return L;
  }

  const onCatch = (e) => {
    for (const L of [...links]) {
      const W = L.wait;
      if (!W || L.state !== 'open') continue;
      if (e.who === W.to && (!W.from || e.from === W.from)) {
        L.wait = null; L.holder = W.to; L.token = play.reserve.ball.token();
        if (L.R && L.R.state === 'live') { L.R.end('caught'); L.R = null; }
        L.mark('received', { from: W.from, to: W.to });
        play.emit('link:received', { who: W.to, from: W.from, link: L.id, kind: L.kind });
        try { W.onCatch?.(L, e); } catch (err) { play.report(err, 'link onCatch'); }
      } else if (e.from === W.from) fail(L, 'intercepted');
    }
  };
  const onTransfer = (e) => {
    for (const L of [...links]) {
      if (L.state !== 'open') continue;
      if (L.wait) { if (e.who && e.who !== L.wait.to && e.how !== 'pass') fail(L, e.how === 'restart' ? 'dead' : 'intercepted'); }
      else if (L.holder && e.who !== L.holder) fail(L, 'ball changed hands');
    }
  };
  const onLoose = () => { for (const L of [...links]) if (L.state === 'open' && (L.wait || L.holder)) fail(L, 'loose'); };
  const offs = [
    play.bus.on(EV.PASS_CATCH, onCatch),
    play.bus.on(EV.PASS_INTERCEPT, (e) => { for (const L of [...links]) if (L.state === 'open' && L.wait && e.from === L.wait.from && e.who !== L.wait.to) fail(L, 'intercepted'); }),
    play.bus.on(EV.TRANSFER, onTransfer),
    play.bus.on(EV.LOOSE, onLoose),
    play.bus.on('source:cleanup', (e) => { for (const L of [...links]) if (L.by === e.who || L.partner === e.who) fail(L, e.why || 'cleanup'); }),
  ];
  const offStep = play.resolve.register('custom', 'link.step', () => [{ by: null, d: 0, kind: 'linkStep', apply: () => {
    const t = now();
    for (const L of [...links]) {
      if (L.state !== 'open') continue;
      if (!E.inPlay(L.by) || (L.partner && !E.inPlay(L.partner))) { fail(L, 'leave'); continue; }
      if (!E.isLive()) { fail(L, 'dead'); continue; }
      if (L.wait && t > L.wait.t1 + 1e-9) { fail(L, 'time'); continue; }
      if (t > L.t1 + 1e-9) fail(L, 'time');
    }
    return false;
  } }]);
  return {
    open,
    of: (p) => links.find((L) => L.state === 'open' && (L.by === p || L.partner === p)) || null,
    list: () => links.slice(),
    reset() { for (const L of [...links]) end(L, 'cancelled', 'reset'); },
    dispose() { for (const L of [...links]) end(L, 'cancelled', 'dispose'); offStep(); for (const o of offs) o(); },
  };
}
