// STAR cinematics (directive 10 s.7.2; docs/anime/anim.md s.13): THE BRIGHTEST STAR (awakening3('star'), cine id
// star.brightestStar, 3.3 s, the cosmic backdrop from fx.js), Meteor Strike, Self-Oop, Star Drive (pass / finish) and
// the Phantom x Star chemical reaction, on A09's presentation-only templates through anime.anim.cineSync() (the page's
// presenting director, never the room's). Each picture is keyed on the sim's move and follows the sim's events: the
// templates' gates (board / catch / rim) open when the sim says the moment happened; a cancelled move stops at once.
// Nothing here moves a body or the ball: the sim (index.js) does, and the picture only frames it.
import { ID } from './config.js';
import { awakening3, meteorStrike, selfOop, starDrive, reaction3 } from '../../anim/templates3.js';
import { FINISH_EV } from '../../play/finish.js';

export function installCine(anime) {
  const bus = anime.layer?.bus, A = anime.anim;
  if (!bus || !A?.cineSync) return null;
  const sync = A.cineSync();
  const E = anime.layer.engine;
  let n = 0;
  const live = new Map();          // athlete -> { key, kind } (the picture his move is on)
  const keyOf = (p, kind) => `star:${kind}:${p.name ?? p.id ?? '?'}:${++n}`;
  const play = (p, kind, def) => { if (!def || def.ok === false) return null; const key = keyOf(p, kind); live.set(p, { key, kind }); sync.play(key, def); return key; };
  const open = (p, gate) => { const r = live.get(p); if (r) sync.open(r.key, gate); };
  const cancel = (p, why) => { const r = live.get(p); if (r) { sync.cancel(r.key, why); live.delete(p); } };
  const done = (p) => live.delete(p);
  const safe = (fn) => (e) => { try { fn(e); } catch (err) { anime.layer.report?.(err, 'star cine'); } };

  const offs = [
    bus.on('awaken:start', safe((e) => {
      if (e.style?.id !== ID || !e.who) return;
      sync.play(keyOf(e.who, 'awaken'), awakening3('star', e.who, { eventId: `star.brightestStar:${e.who.name ?? ''}` }));
    })),
    bus.on('star:meteor', safe((e) => {
      const p = e.who;
      if (e.stage === 'throw') play(p, 'meteor', meteorStrike({ by: p, hoop: e.hoop || E.attackHoop(p), eventId: `star.meteor:${p.name ?? ''}` }));
      else if (e.stage === 'board') open(p, 'board');
      else if (e.stage === 'catch') open(p, 'catch');
      else if (e.stage === 'miss' || e.stage === 'kept') cancel(p, e.stage);
    })),
    bus.on('star:selfOop', safe((e) => {
      const p = e.who;
      if (e.stage === 'throw') play(p, 'selfOop', selfOop({ by: p, hoop: e.hoop || E.attackHoop(p), eventId: `star.selfOop:${p.name ?? ''}` }));
      else if (e.stage === 'catch') open(p, 'catch');
      else if (e.stage === 'miss' || e.stage === 'kept') cancel(p, e.stage);
    })),
    bus.on('star:starDrive', safe((e) => {
      const p = e.who;
      if (e.stage === 'pass' && e.mate) play(p, 'starDrivePass', starDrive({ star: p, mate: e.mate, hoop: E.attackHoop(p), mode: 'pass', eventId: `star.starDrive:${p.name ?? ''}` }));
      else if (e.stage === 'cancel') cancel(p, 'cancelled');
    })),
    bus.on('star:starPass', safe((e) => {
      const p = e.who;
      if (e.stage === 'return' && e.mate) play(p, 'starDriveFinish', starDrive({ star: p, mate: e.mate, hoop: E.attackHoop(p), mode: 'finish', eventId: `star.starPass:${p.name ?? ''}` }));
      else if (e.stage === 'catch') open(p, 'catch');
      else if (e.stage === 'kept') cancel(p, 'kept');
    })),
    // the chemical reaction: framed from the trigger (Phantom's commit); Star's catch and rim open its gates
    bus.on('reaction:trigger', safe((e) => {
      if (e.id !== 'star-phantom' || !e.who || !e.partner) return;
      play(e.partner, 'reaction', reaction3({ phantom: e.who, star: e.partner, hoop: E.attackHoop(e.who), eventId: `star-phantom:${e.partner.name ?? ''}` }));
    })),
    bus.on('reaction:catch', safe((e) => { if (e.id === 'star-phantom' && e.who) open(e.who, 'catch'); })),
    bus.on('reaction:end', safe((e) => { if (e.id === 'star-phantom' && e.partner && e.why !== 'finished') cancel(e.partner, e.why); })),
    bus.on('star:reaction', safe((e) => { if (e.stage === 'kept') cancel(e.who, 'kept'); })),
    // the rim frame of any of his dunks opens the picture's last gate
    bus.on(FINISH_EV.RIM, safe((e) => { if (e.who && live.has(e.who)) { open(e.who, 'rim'); done(e.who); } })),
  ];
  return { sync, off: () => { for (const o of offs) o(); sync.clear('off'); } };
}
