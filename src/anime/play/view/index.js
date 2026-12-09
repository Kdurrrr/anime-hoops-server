// play/view/ - the play layer's presentation (A8; directive 07 §5.1, §8.6, §9.8, §10.3-10.4, §12.6, §14.11, §16.4,
// §17.5, §29, §30; docs/anime/play-view.md). It listens to the play events (act:*, play:*, match:*) and draws them
// through the fx/ toolkit and anim/ poses: the evasive dribble apart from the bounce, steals, ankle breaks, shots,
// fakes and fades, blocks at the contact point, layups and dunks, passes and requests, team identity under auras, the
// dribble charges, failed-action feedback, the scoreboard and timer, sounds, and the ball in the right hand.
//
//   const pv = install(play, { world, view: window.anime })     after installFx and attachAnim (it uses anime.fx and
//                                                                anime.anim when they are there, and works without)
//   hooks.draw.screen.push((c, W, H) => pv.hud.draw(c, W, H))   the HUD pieces (the lead mounts them; or each alone:
//                                                                pv.hud.charges.draw / fails.draw / scoreboard.draw)
//   pv.debug.on = true                                           the dev overlays
//   pv.dispose()
//
// It registers on view.hooks: frame (the event queue, trails, timers), draw.ground and draw.air (kept LAST in their
// lists, so markers sit over every aura). It never writes to an athlete, a ball, p.play or the play layer: handlers
// only snapshot the event, and the work happens in the frame hook after the sim. No hit-stop (it would freeze the sim
// clock), no gameplay poses. The test (tests/play-view.test.js) pins the same trace hash with the view on and off.
import { EV } from '../contracts.js';
import { createReactions, A5_EV } from './reactions.js';
import { createReadability } from './readability.js';
import { createHud } from './hud.js';
import { createDebug } from './debug.js';
import { createMeterView } from './meter.js';
import { applyCrowd, restoreCrowd, lv, crowdFactor, LEVELS, ACTION_LEVEL } from './levels.js';
import { PP } from './util.js';
import './presets.js';
import './poses.js';
import './sfx.js';

// the events the view reacts to
export const VIEW_EVENTS = Object.freeze([
  EV.ACT_START, EV.ACT_PHASE, EV.ACT_END, EV.ACT_FAIL, EV.DRIBBLE, EV.CHARGES, EV.PROT_OPEN, EV.PROT_CLOSE,
  EV.STEAL, EV.ANKLE, EV.BLOCK, EV.LOOSE, EV.FAKE, EV.TRANSFER, EV.BALL_RELEASE, EV.BALL_SCORE, EV.HIGHLIGHT,
  EV.PASS_REQUEST, EV.PASS_CATCH, EV.PASS_INTERCEPT, A5_EV.DECIDE, A5_EV.RELEASE, A5_EV.RIM,
]);
const HUD_EVENTS = new Set([EV.CHARGES, EV.ACT_FAIL]);
const QMAX = 256;

export function install(play, { world = play?.world, view = null, hud: hudOpts = {} } = {}) {
  if (!play || play.disposed) throw new Error('play view: a live play layer is required');
  const anime = view || {};
  const hooks = anime.hooks || play.hooks;
  if (!hooks) throw new Error('play view: no hooks (pass { view: window.anime })');

  const stats = { frames: 0, events: {}, dropped: 0, bursts: 0, steals: {}, ankles: 0, blocks: 0, dunks: 0, fakes: 0, fades: 0, possessions: 0, ms: { frame: 0, ground: 0, air: 0, hud: 0 }, total: { frame: 0, ground: 0, air: 0, hud: 0 } };
  const errors = [];
  const timers = [];               // [sim seconds left, fn]
  let lastImpulse = -9, crowdN = -1, lastMatch = null, disposed = false;

  const V = {
    play, world, view: anime, stats, errors,
    fx: () => anime.fx || null,
    anim: () => anime.anim || null,
    you: () => anime.player ?? null,
    now: () => play.now(),
    alive: (p) => world.athletes.includes(p),
    holder: () => { for (const a of world.athletes) if (a.ball) return a; return null; },
    sameTeam: (a, b) => { try { return !!play.engine?.sameTeam?.(a, b); } catch { return false; } },
    report(e, where = '') { if (errors.length < 20) errors.push({ where, error: String(e?.stack || e) }); if (errors.length <= 3) (globalThis.console || {}).error?.(`[anime play view] ${where}`, e); },
    later(s, fn) { timers.push([s, fn]); },
    sfx(name, x, y, gain = 1, pitch = 1) { const F = anime.fx; if (!F?.sfx) return; try { F.sfx(name, x ?? null, y ?? null, { v: gain, pitch }); } catch (e) { V.report(e, `sfx ${name}`); } },
    // a camera impulse, capped by the reaction's level and at most one every 0.25 s
    impulse(dx, dy, name) {
      const cap = lv(name).impulse; if (!cap) return;
      const t = V.now(); if (t - lastImpulse < 0.25) return; lastImpulse = t;
      const l = Math.hypot(dx, dy), k = l > cap ? cap / l : 1;
      const cam = anime.anim?.camera;
      if (cam?.impulse) cam.impulse(dx * k, dy * k); else anime.fx?.kick?.(dx * k, dy * k);
    },
    // team identity: A7's teams.identity in a team match; else you and whoever is on your side vs the rest
    identity(p) {
      if (idCache.has(p)) return idCache.get(p);
      const v = identityOf(p); idCache.set(p, v); return v;
    },
    teamCol: (p) => V.identity(p)?.col || null,
    prevOwner: () => null,
  };
  const idCache = new Map();
  function identityOf(p) {
    const you = V.you();
    let id = null; try { id = play.teams?.identity?.(p) || null; } catch { id = null; }
    if (id) {
      let yt = -1; try { yt = you ? play.teams.teamOf(you) : -1; } catch { yt = -1; }
      return { team: id.team, col: id.col, mate: yt >= 0 ? id.team === yt : id.team === 0 };
    }
    if (!you || !p) return null;
    const cols = PP('match.team.colors', null, ['#e2483a', '#3a7fe2']) || ['#e2483a', '#3a7fe2'];
    const mate = p === you || V.sameTeam(p, you);
    return { team: mate ? 0 : 1, col: cols[mate ? 0 : 1], mate };
  }
  V.R = createReadability(V);
  const reactions = createReactions(V);
  const hud = createHud(V, hudOpts);
  const debug = createDebug(V);

  // ---------------------------------------------------------------- the bus: snapshot now, react after the sim
  const queue = [];
  function snap(type, e) {
    const o = { ...e };
    const w = e.who;
    if (w?.pos) o.whoAt = { x: w.pos.x, y: w.pos.y, z: w.z || 0 };
    const b = (e.ball && typeof e.ball.x === 'number' ? e.ball : null) || (w?.ball && typeof w.ball.x === 'number' ? w.ball : null);
    if (b) { o.ballAt = { x: b.x, y: b.y, z: b.z || 0 }; o.ballVel = { vx: b.vx || 0, vy: b.vy || 0 }; o.rimHits = b.rimHits || 0; o.shooter = b.shot?.by || null; }
    if (type === EV.STEAL && e.target?.pos && w?.pos) o.dirTo = { x: w.pos.x - e.target.pos.x, y: w.pos.y - e.target.pos.y };
    return o;
  }
  const offs = VIEW_EVENTS.map((type) => play.bus.on(type, (e) => {
    if (disposed) return;
    stats.events[type] = (stats.events[type] || 0) + 1;
    if (queue.length >= QMAX) { queue.shift(); stats.dropped++; }
    queue.push([type, snap(type, e)]);
  }));

  // ---------------------------------------------------------------- hooks
  const keepLast = (list, f) => { if (list[list.length - 1] !== f) { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); list.push(f); } };
  const ms = (k, t0) => { const d = performance.now() - t0; stats.ms[k] = stats.ms[k] * 0.9 + d * 0.1; stats.total[k] += d; };
  function frame(dt, sdt) {
    if (disposed) return;
    const t0 = performance.now();
    stats.frames++;
    idCache.clear();
    // a new match (or a reset): drop every marker and running cue
    const m = play.getMatch?.() || null;
    if (m !== lastMatch) { lastMatch = m; V.R.reset(); reactions.reset(); hud.reset(); queue.length = 0; }
    const n = world.athletes.length;
    if (n !== crowdN) { crowdN = n; applyCrowd(n); }
    V.prevOwner = () => null;
    for (let i = 0; i < queue.length; i++) {
      const [type, e] = queue[i];
      try {
        if (type === EV.LOOSE || type === EV.BLOCK) V.prevOwner = () => e.shooter || null;
        if (HUD_EVENTS.has(type)) hud.onEvent(type, e);
        reactions.handle(type, e);
      } catch (err) { V.report(err, `react ${type}`); }
    }
    queue.length = 0;
    for (let i = timers.length - 1; i >= 0; i--) { timers[i][0] -= sdt; if (timers[i][0] <= 0) { const f = timers[i][1]; timers.splice(i, 1); try { f(); } catch (err) { V.report(err, 'timer'); } } }
    try { reactions.tick(); V.R.tick(dt); hud.tick(dt); } catch (err) { V.report(err, 'tick'); }
    keepLast(hooks.draw.ground, ground); keepLast(hooks.draw.air, air);
    ms('frame', t0);
  }
  function ground(ctx) { if (disposed) return; const t0 = performance.now(); try { V.R.drawGround(ctx); } catch (err) { V.report(err, 'ground'); } ms('ground', t0); }
  // (the green shot meter beside your own player: the user's request 2026-12-06, view/meter.js)
  const meterView = createMeterView(play, anime);
  function air(ctx) { if (disposed || anime.live?.hudOff?.()) return; const t0 = performance.now(); try { V.R.drawAir(ctx); debug.draw(ctx); if (!anime.anim?.cinePlaying?.()) meterView.draw(ctx); } catch (err) { V.report(err, 'air'); } ms('air', t0); }
  hooks.frame.push(frame);
  hooks.draw.ground.push(ground);
  hooks.draw.air.push(air);

  const hudApi = {
    draw(ctx, W, H) { if (disposed) return; const t0 = performance.now(); try { hud.draw(ctx, W, H); } catch (err) { V.report(err, 'hud'); } ms('hud', t0); },
    charges: hud.charges, fails: hud.fails, scoreboard: hud.scoreboard,
  };

  const api = {
    hud: hudApi, debug, stats, errors, levels: { LEVELS, ACTION_LEVEL, crowdFactor },
    readability: V.R, reactions,
    get crowd() { return crowdN; },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const off of offs) off();
      for (const [list, f] of [[hooks.frame, frame], [hooks.draw.ground, ground], [hooks.draw.air, air]]) { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); }
      V.R.reset(); reactions.reset(); hud.reset(); queue.length = 0; timers.length = 0;
      restoreCrowd();
    },
  };
  return api;
}
