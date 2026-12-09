// ACE cinematics (directive 10 §6.9-§6.12; docs/anime/anim.md §13): BEST OF THE BEST, 100% Drive, Too Easy, Missile and
// the Fadeaway, on A09's presentation templates (anim/templates3.js) through anime.anim.cineSync() - the page's own
// director, never the room's. Page only, presentation only: every def is a presentation timeline (no logic event,
// nobody reserved, no body moved). The sim (index.js) runs the moves; these only frame its 'ace:*' events. Each
// timeline is keyed on the sim's event id (e.eid), so a replayed start (a snapshot, a late joiner) is shown once, and
// part-way when late (startAt from the event's sim time).
import { ID, AWAKEN, HUNDRED } from './config.js';

const isAce = (e) => (e?.style?.id ?? e?.style) === ID;

export function installCine(anime) {
  const A = anime.anim, bus = anime.layer?.bus, L = anime.layer;
  if (!bus || !A?.cineSync || !A?.templates3) return null;
  const T = A.templates3, sync = A.cineSync();
  const now = () => L.now?.() ?? 0;
  const since = (t0) => Math.max(0, now() - (t0 ?? now()));
  const hoopOf = (p) => { try { return L.engine.attackHoop(p); } catch { return null; } };
  const offs = [];
  const on = (type, fn) => offs.push(bus.on(type, (e) => { try { fn(e); } catch (err) { L.report?.(err, `ace cine ${type}`); } }));
  const play = (key, def) => (def && def.ok !== false ? sync.play(key, def) : null);

  // BEST OF THE BEST: the pixel cutscene (anim/hd/scenes3.js 'ace.bestOfTheBest'), held for the room's AWAKEN_HOLD
  on('awaken:start', (e) => {
    if (!isAce(e) || !e.who) return;
    const key = `${AWAKEN.cine}:${e.who.name}:${now().toFixed(3)}`;
    play(key, T.awakening3('ace', e.who, { eventId: key }));
  });

  // 100% DRIVE: the planning picture follows the sim's plan (route + endpoint verdict, read live each frame); the run
  // picture replaces it on 'run' with the committed route and the sim's eligibility; the gates open on the sim's beats
  const plans = new Map();      // eid -> { view } (the latest plan:step)
  const runs = new Map();       // Ace -> the running 100% Drive eid
  on('plan:step', (e) => { const eid = e.who && runs.get(e.who), s = eid && plans.get(eid); if (s && e.plan?.source === 'ace.hundred') s.view = e.plan; });
  on('ace:hundred', (e) => {
    const k = e.eid, p = e.who;
    if (!k || !p) return;
    if (e.stage === 'plan') {
      const s = { view: null }; plans.set(k, s); runs.set(p, k);
      play(`${k}:plan`, T.hundredPlan({
        by: p, route: () => s.view?.route || [], ok: () => !!s.view?.endPaint, maxT: e.timeout ?? HUNDRED.timeout,
        caption: e.prompt || HUNDRED.prompt, eventId: `${k}:plan`, startAt: since(e.t),
      }));
    } else if (e.stage === 'commit') {
      sync.cancel(`${k}:plan`, 'committed');
    } else if (e.stage === 'run') {
      sync.cancel(`${k}:plan`, 'committed');
      play(k, T.hundredRun({ by: p, route: e.route, eligible: !!e.eligible, hoop: hoopOf(p), runDur: e.runDur, eventId: k, startAt: since(e.t) }));
    } else if (e.stage === 'dunk') {
      sync.open(k, 'arrive');
    } else if (e.stage === 'stop') {
      if (e.arrived && !e.paint) sync.open(k, 'arrive'); else sync.cancel(k, e.why || 'stopped');
      plans.delete(k); runs.delete(p);
    } else if (e.stage === 'cancel' || e.stage === 'invalid') {
      sync.cancel(`${k}:plan`, e.why || e.stage); sync.cancel(k, e.stage);
      plans.delete(k); runs.delete(p);
    }
  });

  // TOO EASY: the lock starts the picture (seven crosses, the leap); the rim gate opens on the shared finish's rim frame
  const easy = new Map();       // Ace -> the running Too Easy eid
  on('ace:tooEasy', (e) => {
    const k = e.eid, p = e.who;
    if (!k || !p) return;
    if (e.stage === 'lock' && !e.fail && e.def) {
      play(k, T.tooEasy({ by: p, defender: e.def, hoop: hoopOf(p), eventId: k, startAt: since(e.t) }));
      easy.set(p, k);
    } else if (e.stage === 'end') {
      if (!e.dunk) sync.cancel(k, 'no dunk');
      easy.delete(p);
    }
  });

  // finishing frames: the shared finish's rim beat opens the 'rim' gate of whichever Ace picture is running
  on('play:finish.rim', (e) => {
    const p = e.who; if (!p) return;
    const he = runs.get(p); if (he) { sync.open(he, 'rim'); plans.delete(he); runs.delete(p); }
    const te = easy.get(p); if (te) sync.open(te, 'rim');
  });

  // MISSILE: anticipation on the hop, the 'score' gate on the sim's score; a block or a miss cancels the picture
  on('ace:missile', (e) => {
    const k = e.eid, p = e.who;
    if (!k || !p) return;
    if (e.stage === 'hop') play(k, T.missile({ by: p, hoop: hoopOf(p), side: e.side, eventId: k, startAt: since(e.t) }));
    else if (e.stage === 'score') sync.open(k, 'score');
    else if (e.stage === 'blocked') sync.cancel(k, 'blocked');
  });

  // THE FADEAWAY: two crosses, the drift back, the release pose
  on('ace:fade', (e) => {
    const k = e.eid, p = e.who;
    if (!k || !p) return;
    if (e.stage === 'cross1') play(k, T.aceFade({ by: p, hoop: hoopOf(p), side: e.side, eventId: k, startAt: since(e.t) }));
  });

  // a cancelled or interrupted run cancels its picture at once (nothing to undo: it never touched the sim)
  on('ability:end', (e) => {
    const id = e.ab?.id, p = e.who;
    if (!p || !/^ace\.(hundred|tooEasy|missile|fade)$/.test(id || '')) return;
    const why = String(e.why || '');
    if (!why.startsWith('cancel') && !why.startsWith('interrupt')) return;
    if (id === 'ace.hundred') { const k = runs.get(p); if (k) { sync.cancel(`${k}:plan`, why); sync.cancel(k, why); plans.delete(k); runs.delete(p); } }
    if (id === 'ace.tooEasy') { const k = easy.get(p); if (k) { sync.cancel(k, why); easy.delete(p); } }
  });

  return { off: () => { for (const o of offs.splice(0)) o(); sync.clear('off'); plans.clear(); runs.clear(); easy.clear(); }, sync };
}
