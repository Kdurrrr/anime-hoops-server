// GOLD cinematics (directive 10 §8.9, §8.13; docs/anime/anim.md §13): ON A DIFFERENT LEVEL, I'm Better and Golden Eye,
// on A09's presentation templates (anim/templates3.js) through anime.anim.cineSync() - the page's own director, never
// the room's. Page only, presentation only: every def here is a presentation timeline (no logic event, nobody
// reserved, no body moved); the sim (index.js) runs the moves and these only frame its 'gold:*' events. Each timeline is
// keyed on the sim's event id, so a replayed start (a snapshot, a late joiner) is shown once, part-way when late.
import { ID, AWAKEN } from './config.js';

const isGold = (e) => (e?.style?.id ?? e?.style) === ID;
const runKey = (e, ab) => (e?.run?.id != null ? `${ab}#${e.run.id}` : null);

export function installCine(anime) {
  const A = anime.anim, bus = anime.layer?.bus;
  if (!bus || !A?.cineSync || !A?.templates3) return null;
  const T = A.templates3, sync = A.cineSync(), L = anime.layer;
  const since = (t0) => Math.max(0, (L.now?.() ?? 0) - (t0 ?? L.now?.() ?? 0));
  const offs = [];
  const on = (type, fn) => offs.push(bus.on(type, (e) => { try { fn(e); } catch (err) { L.report?.(err, `gold cine ${type}`); } }));

  // ON A DIFFERENT LEVEL: the pixel cutscene (anim/hd/scenes3.js 'gold.differentLevel'), held for the room's
  // AWAKEN_HOLD (3.3 s); the court stays black-gold geometry only
  on('awaken:start', (e) => {
    if (!isGold(e) || !e.who) return;
    const key = `${AWAKEN.cine}:${e.who.name}:${(L.now?.() ?? 0).toFixed(3)}`;
    sync.play(key, T.awakening3('gold', e.who, { eventId: key }));
  });
  // I'M BETTER: the template frames the sim's run; the rim gate opens on the shared finish's rim frame
  const ib = new Map();     // Gold -> the running key
  on('gold:imBetter', (e) => {
    if (e.stage === 'challenge') {
      const h = anime.layer.engine.attackHoop(e.who);
      const def = T.imBetter({ by: e.who, defenders: e.defenders || [], hoop: h, eventId: e.id, startAt: since(e.t0) });
      if (def && def.ok !== false) { sync.play(e.id, def); ib.set(e.who, e.id); }
    } else if (e.stage === 'destruction') { sync.open(e.id, 'rim'); ib.delete(e.who); }
  });
  on('play:finish.rim', (e) => { const k = e.who && ib.get(e.who); if (k) sync.open(k, 'rim'); });
  // GOLDEN EYE: the glint, the lunge, the snatch (gate 'snatch' opens on the sim's catch)
  on('gold:goldenEye', (e) => {
    if (e.stage === 'lock') sync.play(e.id, T.goldenEye({ by: e.who, at: e.ball, eventId: e.id, startAt: since(e.t0) }));
    else if (e.stage === 'catch') sync.open(e.id, 'snatch');
    else if (e.stage === 'miss') sync.cancel(e.id, 'missed');
  });
  // a cancelled run cancels its picture at once (nothing to undo: it never touched the sim)
  on('ability:end', (e) => {
    const id = e.ab?.id;
    if (id !== 'gold.imBetter' && id !== 'gold.goldenEye') return;
    if (String(e.why || '').startsWith('cancel')) { const k = runKey(e, id); if (k) sync.cancel(k); if (id === 'gold.imBetter') ib.delete(e.who); }
  });
  return { off: () => { for (const o of offs.splice(0)) o(); sync.clear('off'); }, sync };
}
