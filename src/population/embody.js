// Embodiment: the encounter model (encounters.js) running in the real game. Whoever arrives in the model
// walks into the park as a person (people.js: their own seeded look and body). What they do follows their
// intent:
//   challenge / askToRun   walk over to you and ask (Enter: play them, R: no thanks)
//   waitNext               take a seat by the court ("I got next")
//   watch / hesitate       find a spot and watch the action
//   shootAround / groupRun / practice   hang out by the free hoop (they get a ball and an athlete body
//                          when there's room for one - stage 8)
//   passBy                 stroll through
// Kids come with their parent; a creator's camera person and fans come with the creator.
// To play, a person turns into a full athlete on the spot (promote); afterwards they turn back into a
// person who stays, wants it back, watches or goes home (demote). Real play only: the moment the test
// harness freezes the world, everyone who came for the court is cleared.
import { Encounters } from './encounters.js';
import { willPlayYou } from './intents.js';
import { SETTINGS } from './config/settings.js';
import { lookFor, bodyFor, dressing } from '../looks.js';
import { playingLook } from '../wardrobe/dress.js';
import { spawnPerson, people, go, act, nextTask, leaveSeat, freeSpot, nodeNear, placeAt } from '../people.js';
import { EXITS, NODES, EDGES, SPOTS } from '../world.js';
import { kitFor } from './stuff.js';
import { pedestrianAnswer } from './ask.js';
import { cardOf, pedCard } from './card.js';
import { tellsYou } from './vibe.js';
import { makePerson } from './person.js';
import { AREA } from './config/area.js';
import { setDynamic, clearDynamic, blockedAt } from '../navgrid.js';
import { COURT, WORLD } from '../config.js';
import { makeAthlete, AI_LOOK } from '../game/match.js';
import { stream } from './rng.js';
import { when } from './calendar.js';
import { chooseIntent, ExprMemory } from '../expr/engine.js';
import { RECOGNIZE } from './config/fame.js';
import { PracticeController, kidProfile } from './practice.js';
import { Ball } from '../rig.js';

// Stepping on court in their own clothes: bag down, hands free, jacket off (wardrobe playingLook) - or the
// grey mannequin while the dev panel's switch is on.
export const athleteLook = (look) => (dressing.mannequin || !look?.wear ? AI_LOOK : playingLook(look));
// the bag someone wears is the bag their stash shows once it's down (stuff-draw has backpacks, duffels, totes;
// slings and waist packs stay on)
const BAG_KIND = { backpack: 'backpack', miniBackpack: 'backpack', oneStrap: 'backpack', hikingPack: 'backpack', gymSack: 'backpack', duffel: 'duffel', tote: 'tote', messenger: 'tote' };
const SMALL_BAG = new Set(['miniBackpack', 'gymSack']);

const MAX_PRESENT = 22;                // people who came for the court, walking around at once (the rest stay in the model)
const MAX_SHOOTERS = 4;                // full athletes shooting around at the free hoop at once (frame time)
const LINES = {
  challenge: { cocky: ['you and me. one on one.', 'lemme get you real quick', 'run it. to 11. you and me.', "I been watching you. let's go."], polite: ['wanna go one on one?', "you down for a game? 1v1?", "I'll run you one if you want"], shy: ['um... you wanna play one?', "you playing? I'm not that good though"] },
  askToRun: { cocky: ['you running? I got next', 'we playing or what'], polite: ['you wanna run one?', 'mind if I hop in?', "you playing? I'll run with you"], shy: ['um, you need somebody to play?', "can I... play?"] },
  rematch: { cocky: ['run it back. now.', 'nah that was luck. again.', "again. I wasn't warm"], polite: ['good game. run it back?', 'one more?'], shy: ['one more? please?'] },
  decline: ['nah I\'m good, just shooting', 'maybe later', "I'm waiting on my boys", 'nah I just got here', 'next time'],
  // asked again right after saying no
  askedAgain: ['bro I said no', 'still no', 'I told you, next time', 'nah. chill'],
  // voices on top of the tone: an old head, a kid, a Miami local who talks Spanglish
  oldhead: { challenge: ['young fella. you and me.', "let's see what you got, youngblood", "I been playing here since before you were born. let's go"], askToRun: ['you want a run? I still got a little left', 'need a body? I can play'], rematch: ['again. the old man ain\'t done', 'one more. I was just warming up'] },
  kid: { challenge: ['bet I can beat you', 'you and me! 1v1!', "I'm nice, watch"], askToRun: ['can I play?? please', 'you wanna play me?'], rematch: ['again! again!', 'that was luck! again'] },
  spanglish: { challenge: ['dale, you and me', 'oye, uno contra uno?', 'vamos, to 11'], askToRun: ['oye, you running?', 'dale, una?'], rematch: ['otra vez. dale', 'una más, mano'] },
  noThanks: { cocky: ['scared. aight.', 'yeah, figured', 'ok ok, I see you'], polite: ['all good', 'aight, next time', 'no worries'], shy: ['oh. ok'] },
};
// what to call somebody passing through (no name: you don't know them)
const PASSER = { walker: 'PASSER-BY', jogger: 'JOGGER', dogwalker: 'DOG WALKER', cyclist: 'CYCLIST', skater: 'SKATER', sitter: 'GUY ON THE BENCH', friends: 'PASSER-BY', photographer: 'PHOTOGRAPHER', exerciser: 'GUY WORKING OUT', beachgoer: 'BEACHGOER', foodie: 'PASSER-BY', hooper: 'HOOPER', fan: 'FAN' };
const toneOf = (p) => { const T = p.personality; return T.confidence > 0.6 || T.traits.trash > 0.55 ? 'cocky' : T.confidence < 0.3 ? 'shy' : 'polite'; };

export class Embodiment {
  // deps: { world, area, setting(), rarity, hoops, env, surfaceAt, fx, say(name, text), sky }
  constructor(deps) {
    this.d = deps; this.seed = (Date.now() % 1e9) + 3;
    this.r = stream(this.seed, 901);
    this.enc = this.newModel();
    this.stashes = new Map();         // visit id -> their things (on a seat or the floor)
    this.npcs = new Map();             // visit id -> npc
    this.invite = null;                // { npc, person, kind, t }
    this.lastInvite = 0; this.frozen = false;
    this.shooters = new Map();         // visit id -> athlete shooting around at the free hoop
    this.youNext = false;              // you called next on a game between two visitors
    this.scenes = new Map();           // hoop -> its shoot-around scene
  }
  newModel() {
    const D = this.d;
    return new Encounters({ area: D.area, setting: D.setting(), rarity: D.rarity, seed: this.seed, you: { age: 24, rep: D.area?.data.you.rep ?? 0, memory: (id) => D.area?.memoryOf(id) } });
  }
  minutesToSeconds(min) { return min / Math.max(1e-6, this.d.sky.speed * 60); }
  // everybody who came for the court goes away (the test harness took over, or a new neighborhood)
  clear() {
    for (const a of this.shooters.values()) this.dropShooter(a);
    this.shooters.clear();
    for (let i = people.length - 1; i >= 0; i--) if (people[i].embodied) { leaveSeat(people[i]); people.splice(i, 1); }
    this.npcs.clear(); this.invite = null; this.enc = this.newModel();
    for (const st of [...this.stashes.values()]) this.removeStash(st);
  }
  update(dt, ctx) {
    if (ctx.testFreeze) { if (!this.frozen) { this.clear(); this.frozen = true; } return; }
    this.frozen = false;
    // (the kind of court can change under us: the model follows)
    const set = this.d.setting(); if (this.enc.setting !== set) { this.enc.setting = set; this.enc.S = SETTINGS[set]; this.enc.court.rules = { ...(SETTINGS[set]?.rules || {}) }; }
    const sky = this.d.sky, dtMin = dt * sky.speed * 60;
    if (dtMin <= 0) return;
    this.simT = (this.simT || 0) + dt;                // (game time: what's throttled on it happens as often however fast the frames run)
    this.lastRain = !!ctx.raining;
    const out = this.enc.step(dtMin, sky.day, sky.hour, { raining: ctx.raining, youThere: true, gameOn: !!ctx.match, youPlaying: !!ctx.match });
    for (const e of out) {
      if (e.k === 'arrive') this.spawnGroup(e, ctx);
      else if (e.k === 'leave') this.sendHome(e.id);
    }
    // forget people who walked off
    for (const [id, npc] of this.npcs) if (!people.includes(npc) && !npc.promoted) this.npcs.delete(id);
    this.stashStep();
    this.shootAround(ctx);
    this.notice(ctx);
    // two people waiting for next and nobody playing: they run one (you can watch, call next, play the winner)
    // (or beside yours, on the other half - one at a time)
    if ((!ctx.match || (!ctx.match.visitorsOnly && !ctx.vgame)) && !this.invite && this.d.onVisitorGame && ctx.now - (this.lastGame || 0) > 6) {
      const w = [...this.npcs.values()].filter((n) => n.role === 'player' && !n.promoted && people.includes(n) && n.task?.kind === 'waitNext' && n.state === 'act');
      if (w.length >= 2) { this.lastGame = ctx.now; this.d.onVisitorGame(this.promote(w[0]), this.promote(w[1])); }
    }
    const youPlaying = !!ctx.match && !ctx.match.visitorsOnly;
    // somebody who came for a run picks who to ask - you, or anybody else here up for one (court-06: people ask
    // each other too, not only you); one who walked over to somebody else asks them
    for (const npc of this.npcs.values()) if (npc.task?.kind === 'approach' && npc.state === 'act' && !npc.apChosen && people.includes(npc)) this.chooseAsk(npc, youPlaying);
    for (const npc of [...this.npcs.values()]) if (npc.task?.kind === 'approach' && npc.apTarget && npc.near) this.askOther(npc);
    // somebody who walked over to you is close: they ask
    // (not while you're in a game - watching two others play is fine)
    if (!youPlaying && !this.invite && ctx.now - this.lastInvite > 4) {
      for (const npc of this.npcs.values()) {
        if (npc.task?.kind !== 'approach' || !npc.near || npc.apTarget) continue;
        const v = npc.visit, p = npc.person, kind = v.rematch ? 'rematch' : v.intent === 'challenge' ? 'challenge' : 'askToRun';
        this.invite = { npc, person: p, kind, t: ctx.now };
        const line = this.lineFor(p, kind);
        this.react(npc, kind === 'rematch' ? 'knownRematch' : kind === 'challenge' ? 'challengeYou' : 'askToRun');
        this.d.say(p.profile.name, line, npc.rig);          // (a bubble over them; the prompt shows Enter / R)
        break;
      }
    }
    // somebody on their way over to ask you, and you're in a game: they wait by the court till it's over
    // (watching it), then come over - not follow you round the court while you play
    if (youPlaying) {
      for (const npc of this.npcs.values()) {
        if (npc.task?.kind !== 'approach' || npc.state !== 'act' || !people.includes(npc) || npc.apTarget) continue;
        const s = this.placeFor(npc, npc.rig.pos, { seat: 0.5, max: 40 });
        npc.near = false;
        npc.tasks = [...(s ? [go({ spot: s }), act('waitYou', 1e6, { spot: s })] : [act('waitYou', 1e6)]), act('approach', 40), ...npc.tasks];
        npc.state = 'walk'; nextTask(npc);
      }
    } else for (const npc of this.npcs.values()) if (npc.task?.kind === 'waitYou' && npc.state === 'act') npc.task.dur = 0;
    // an invite nobody answers fades (they go back to what they were doing)
    if (this.invite && (ctx.now - this.invite.t > 14 || youPlaying || !people.includes(this.invite.npc))) { if (!youPlaying) this.redirect(this.invite.npc, 'watchGame'); this.invite = null; this.lastInvite = ctx.now; }
  }
  // the court before you got here: two hours of comings and goings in the model, then everybody still here put
  // where they'd be by now - their things already down, each at their own place (a seat, the rail, a spot by
  // the court) partway through what they came for; a few groups only now walking in. (A game starts straight
  // away if two of them are shooting around, already some way in: main.js startVisitorGame.)
  // Before, everybody was set down at the walkway point nearest where they were headed - most of them the same
  // one - and walked off from there: the crowd huddled by one hoop with their bags in a row on the floor.
  warmStart(ctx) {
    const sky = this.d.sky, h0 = sky.hour;
    for (let m = 120; m > 0; m -= 5) this.enc.step(5, sky.day, (h0 - m / 60 + 24) % 24, { raining: false, youThere: false });
    const groups = new Map();
    for (const v of this.enc.present) { const g = v.groupId || v.id; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(v); }
    for (const visits of groups.values()) { visits.sort((a, b) => (a.role === 'leader' ? -1 : 0) - (b.role === 'leader' ? -1 : 0)); this.spawnGroup({ k: 'arrive', visits, size: visits.length }, ctx); }
    for (const npc of this.npcs.values()) if (people.includes(npc)) this.settle(npc);
    this.warmT = this.d.now(); this.warmSim = this.simT || 0; this.lastGame = 0;
  }
  // somebody who's been here a while: things down, at their place, partway into it (passers-by are passing;
  // about one group in six is only now walking in from the street)
  settle(npc) {
    const v = npc.visit; if (!v || v.intent === 'passBy') return;
    const lead = npc.group?.leader || npc;
    if (lead.arriving == null) lead.arriving = this.r.R() < 0.16;
    if (lead.arriving) return;
    const seq = [npc.task, ...npc.tasks].filter(Boolean), st = this.stashes.get(v.id);
    let i = 0;
    if (st && seq[0]?.do === 'go' && seq[0].to?.spot === st.dropSpot) { this.putDown(st, npc); i = 2; }
    const g = seq[i], a = seq[i + 1];
    if (g?.do !== 'go' || !g.to?.spot || a?.do !== 'act') return;
    let s = g.to.spot;
    // (two of them planned the same place: the second gets the next one along)
    if ((s.taken && s.taken !== npc) || s.stuff) {
      const alt = s.kind === 'courtside' ? this.pickStand(s, npc, 30) : freeSpot([s.kind], s, 25, (q) => !!q.watch === !!s.watch, npc) || this.pickStand(s, npc, 30);
      if (!alt) return;
      for (const tk of seq) { if (tk.spot === s) tk.spot = alt; if (tk.to?.spot === s) tk.to = { ...tk.to, spot: alt }; }
      s = alt;
    }
    placeAt(npc, s, a, this.r.R() * Math.min(a.dur * 0.5, 240));
    npc.tasks = seq.slice(i + 2);
  }
  // Places by the court: a seat (a courtside bench, the stands) for some, the rail or a spot standing by the
  // court for the rest - each their own, beside their own people, a step apart from strangers. (Before, with
  // no seat near, everybody was sent to one walkway point: they stood in a heap.)
  placeFor(npc, near, { seat = 0.55, max = 55 } = {}) {
    const R = this.r.R();
    let s = null;
    if (R < seat) s = freeSpot(['bench', 'stand'], near, max, (q) => q.watch, npc);
    if (!s && R < seat + 0.2) s = freeSpot(['rail'], near, max * 0.8, (q) => q.watch, npc);
    return s || this.pickStand(near, npc, max + 20) || freeSpot(['rail', 'bench', 'stand'], near, 90, (q) => q.watch, npc) || this.pickStand(near, npc, 400);
  }
  // the standing places: a ring a few steps off the court lines (two deep), clear of anything solid, of the
  // walking routes and of the seats and rails - added to the world's spots once (kind 'courtside'), so
  // people.js claims and frees them like any other spot
  standSpots() {
    if (SPOTS.courtside) return SPOTS.courtside;
    const C = [], segD = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); };
    for (const off of [4.2, 6.6]) {
      for (let x = COURT.x + 2.5; x <= COURT.x + COURT.w - 2.5; x += 2.6) { C.push({ x, y: COURT.y - off, a: Math.PI / 2 }); C.push({ x, y: COURT.y + COURT.h + off, a: -Math.PI / 2 }); }
      for (let y = COURT.y + 2.5; y <= COURT.y + COURT.h - 2.5; y += 2.6) { C.push({ x: COURT.x - off, y, a: 0 }); C.push({ x: COURT.x + COURT.w + off, y, a: Math.PI }); }
    }
    const fixed = SPOTS.slice();
    const L = C.filter((c) => !blockedAt(c.x, c.y) && EDGES.every(([a, b]) => segD(c, NODES[a], NODES[b]) > 1.3) && fixed.every((q) => Math.hypot(q.x - c.x, q.y - c.y) > 1.9))
      .map((c) => ({ kind: 'courtside', x: c.x, y: c.y, a: c.a, watch: true, taken: null, stuff: null }));
    for (const s of L) SPOTS.push(s);
    SPOTS.courtside = L;
    return L;
  }
  pickStand(near, npc, maxD = 70) {
    const all = this.standSpots(), mates = (npc?.group?.members || []).filter((m) => m !== npc && m.spot).map((m) => m.spot);
    let best = null, bs = Infinity;
    for (const s of all) {
      if (s.taken || s.stuff) continue;
      const d = Math.hypot(s.x - near.x, s.y - near.y); if (d > maxD) continue;
      let c = d;
      for (const q of all) if (q !== s && q.taken && Math.hypot(q.x - s.x, q.y - s.y) < 2.8) c += 4;          // (not shoulder to shoulder with a stranger)
      if (mates.some((m) => Math.hypot(m.x - s.x, m.y - s.y) < 3.2)) c -= 12;                                 // (beside their own people)
      if ([...this.stashes.values()].some((x) => x.floor && Math.hypot(x.x - s.x, x.y - s.y) < 1.6)) continue; // (not on somebody's bag)
      if (c < bs) { bs = c; best = s; }
    }
    return best;
  }
  // the first minute after you walked up (game time): whatever was going on was already going
  justArrived() { return this.warmT != null && this.warmSim != null && (this.simT || 0) - this.warmSim < 60;
  }
  // a group from the model walks in
  spawnGroup(e, ctx) {
    const live = [...this.npcs.values()].filter((n) => people.includes(n)).length;
    if (live >= MAX_PRESENT) return;
    // (the exits sit just past the world's edge, where people.js forgets anybody: start a step inside it)
    const exitId = EXITS[Math.floor(this.r.R() * EXITS.length)], group = { members: [] }, xn = NODES[exitId];
    const at = (k) => ({ x: Math.max(1, Math.min(WORLD.w - 1, xn.x)) + (xn.x < 0 ? k * 0.9 : -k * 0.9), y: xn.y + (k % 2 ? 0.8 : -0.8) });
    for (const v of e.visits) {
      const role = v.role === 'kid' ? 'kid' : v.role === 'crew' ? 'crew' : v.role === 'fan' ? 'fan' : 'player';
      // (a crew member or a fan has no generated person: a seed from their id gives them their own look)
      const person = v.person.seed != null ? v.person : { ...v.person, seed: [...String(v.id)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) }, kind = role === 'player' ? 'hooper' : role;
      const npc = spawnPerson(kind, exitId, group, { at: at(group.members.length), facing: xn.x < 0 ? 0 : Math.PI, look: lookFor(person, role, { intent: v.intent }), stats: bodyFor(person), person: person.identity ? person : null, visit: v });
      npc.embodied = true; npc.role = role; npc.visit = v; npc.person = person;
      // (how they'll watch: into it, chatting with their people, or on their phone - more of those at a quiet court)
      const ra = this.r.R(); npc.attn = role === 'crew' ? 'engaged' : ra < 0.22 ? 'phone' : ra < 0.42 && e.visits.length > 1 ? 'chat' : 'engaged';
      if (npc.attn === 'phone' && !npc.rig.look.item) npc.rig.look.item = 'phone';
      group.members.push(npc); this.npcs.set(v.id, npc);
    }
    group.leader = group.members[0];
    for (const npc of group.members) this.plan(npc, ctx);
  }
  // (dev panel) somebody in particular walks up now: a group from the model with them as its leader, set
  // down a few steps from `near` (so you don't wait for the walk in)
  bring(person, ctx, { intent = null, near = null, alone = false } = {}) {
    const sky = this.d.sky, e = this.enc.arrive(when(sky.day, sky.hour), { youThere: true, gameOn: !!ctx.match }, { person, intent });
    if (!e) return null;
    if (alone) { for (const v of e.visits.slice(1)) this.enc.court.remove(v.id); e.visits = e.visits.slice(0, 1); e.size = 1; }
    this.spawnGroup(e, ctx);
    if (near) e.visits.forEach((v, i) => { const npc = this.npcs.get(v.id); if (!npc) return; npc.rig.pos.x = near.x + (i % 3) * 2.5 - 2.5; npc.rig.pos.y = near.y + Math.floor(i / 3) * 2.5; npc.state = 'walk'; npc.path = null; });
    return e;
  }
  // what they say (tone from who they are; an old head, a kid or a Miami local in their own voice)
  lineFor(p, kind) {
    const T = p.personality.traits, age = p.identity.age, R = this.r.R;
    const voice = age >= 45 && R() < 0.7 ? 'oldhead' : age < 16 && R() < 0.7 ? 'kid' : (T.spanglish ?? 0) > 0.5 && R() < 0.5 ? 'spanglish' : null;
    const L = voice && LINES[voice][kind] ? LINES[voice][kind] : LINES[kind][toneOf(p)];
    return L[Math.floor(R() * L.length)];
  }
  // how a person shows it (the expression framework picks the intent from who they are; the walking body
  // shows it as an emote over the head)
  react(npc, sid, role = 'doer') {
    if (!npc?.rig?.d?.persona) return null;
    const mem = (npc.exprMem ||= new ExprMemory());
    const intent = chooseIntent(sid, role, npc.rig, { t: this.d.now(), window: 'dead', lead: 0 }, this.r.R, mem, { force: true });
    const icon = { challenge: '!', brag: '!', dominate: '!', hypeCrowd: '!', celebrate: 'heart', gratitude: 'heart', greet: 'note', acknowledge: 'note', respect: 'heart', encourage: 'heart', angry: 'angry', sore: 'angry', dismiss: 'angry', question: '?', disbelief: '?', selfDeprecate: '?', watch: null, cool: 'note', lockIn: null, vow: '!' }[intent];
    if (icon) npc.emote = { icon, t: 1.6 };
    (this.log ||= []).push({ t: +this.d.now().toFixed(1), who: npc.person?.profile?.name || npc.role, sid, intent });
    if (this.log.length > 200) this.log.shift();
    return intent;
  }
  // who somebody watching is for: their own people on the court (a kid's parents and friends, teammates); you,
  // if they know you (they've played you, or your name gets around); otherwise nobody in particular
  rootsFor(npc) {
    const v = npc.visit; if (!v) return null;
    const own = this.d.world.athletes.find((a) => a.visit && a.visit.id !== v.id && v.groupId && a.visit.groupId === v.groupId);
    if (own) return own;
    const met = npc.person?.id && (this.d.area?.memoryOf(npc.person.id)?.met || 0) > 0, rep = this.d.area?.data.you.rep ?? 0;
    if (met || rep > 0.35 || npc.role === 'fan' && v.leaderId == null) return 'you';
    return null;
  }
  // a shot was judged (main.js world.fx.judged): the people who came for the court react to it by who they're
  // for - their person scores: up out of their seat; misses: a groan; the other one scores: a groan; anybody
  // on their phone misses it all unless it's a dunk (then they look up)
  onShot(rec, made, player) {
    if (made && rec.by?.visit) this.cheerFor(rec.by);
    const by = rec.by; if (!by) return;
    const game = this.d.world.match, other = game?.isIn?.(by) ? game.other(by) : null, big = rec.cat === 'dunk';
    for (const npc of this.npcs.values()) {
      if (!people.includes(npc) || npc.state !== 'act' || npc.react || !/watch|wait|hang/i.test(npc.task?.kind || '')) continue;
      if (Math.hypot(npc.rig.pos.x - by.pos.x, npc.rig.pos.y - by.pos.y) > 100) continue;            // (the court and round it)
      const tgt = this.rootsFor(npc), forShooter = tgt === by || (tgt === 'you' && by === player), against = tgt && (tgt === other || (tgt === 'you' && other === player));
      if (npc.attn === 'phone' && !big) continue;
      if (npc.attn === 'phone' && big) { npc.react = { kind: 'look', delay: 0.3 + this.r.R() * 0.3, t: 0, dur: 1.4, at: { x: by.pos.x, y: by.pos.y } }; continue; }
      let kind = null;
      if (forShooter) kind = made ? (big || this.r.R() < 0.5 ? 'cheer' : 'clap') : this.r.R() < 0.6 ? 'groan' : null;
      else if (against) kind = made ? (this.r.R() < 0.5 ? 'groan' : null) : this.r.R() < 0.35 ? 'clap' : null;
      else if (npc.attn === 'engaged' && made && big) kind = 'ooh';
      if (!kind) continue;
      npc.react = { kind, delay: 0.1 + this.r.R() * 0.35, t: 0, dur: kind === 'cheer' ? 1.8 : 1.3, at: { x: by.pos.x, y: by.pos.y } };
      if (kind === 'cheer') { npc.emote = { icon: by === player && tgt === 'you' ? '!' : 'heart', t: 1.4 }; if (this.r.R() < 0.35) this.react(npc, 'friendCheer'); }
    }
  }
  // the people around notice: somebody with a name on the court gets recognised (they point, the phones
  // come out, word gets around); a creator's camera person films them; friends cheer their own
  notice(ctx) {
    if (this.simT - (this.lastNotice ?? -9) < 1.5) return; this.lastNotice = this.simT;
    const on = [];
    if (ctx.match) for (const a of ctx.match.players) if (a.person) on.push({ p: a.person, at: a.pos, visit: a.visit });
    for (const a of this.shooters.values()) if (a.person?.fame) on.push({ p: a.person, at: a.pos, visit: a.visit });
    for (const o of on) {
      const scope = o.p.fame?.top || 0; if (scope < 2) continue;
      for (const n of people) {
        if (n.embodied || n.vehicle || n.react) continue;
        const d = Math.hypot(n.rig.pos.x - o.at.x, n.rig.pos.y - o.at.y); if (d > 35) continue;
        if (this.r.R() > RECOGNIZE[Math.min(7, scope)] * (0.3 + 1.1 * n.traits.fan) * 0.35) continue;
        n.emote = { icon: '!', t: 1.6 }; n.react = { kind: n.rig.look.item === 'phone' || this.r.R() < 0.3 ? 'film' : 'point', delay: 0.2, t: 0, dur: 2.5, at: { x: o.at.x, y: o.at.y } };
        if (o.visit && !o.visit.recognized) { o.visit.recognized = true; this.d.say(null, `people here know ${o.p.profile.name}: ${o.p.notable?.label || o.p.class.label}`); }
      }
    }
    // a creator's camera person films them
    for (const n of this.npcs.values()) {
      if (n.role !== 'crew' || !people.includes(n)) continue;
      const lead = on.find((o) => o.visit?.groupId && o.visit.groupId === n.visit?.groupId);
      if (lead) n.react = { kind: 'film', delay: 0, t: 0, dur: 2, at: { x: lead.at.x, y: lead.at.y } };
    }
  }
  // a bucket by somebody whose people are here: they cheer
  cheerFor(a) {
    const g = a.visit?.groupId; if (!g) return;
    let n = 0; for (const x of this.npcs.values()) if (x !== a && people.includes(x) && x.visit?.groupId === g && x.attn !== 'phone') { x.react = { kind: 'cheer', delay: 0.15, t: 0, dur: 1.6, at: { x: a.pos.x, y: a.pos.y } }; x.emote = { icon: 'heart', t: 1.4 }; n++; if (n === 1) this.react(x, 'friendCheer'); }
  }
  // how much what's on the court pulls passers-by in (people.js: chance to stop and watch)
  significance(ctx) {
    let s = this.enc.buzz.v * 0.8, top = 0;
    if (ctx.match) { for (const a of ctx.match.players) top = Math.max(top, a.person?.fame?.top || 0); const sc = ctx.match.score, to = ctx.match.rules.to; if (Math.max(sc.human, sc.ai) >= to - 2 && Math.abs(sc.human - sc.ai) <= 2) s += 0.6; }
    for (const a of this.shooters.values()) top = Math.max(top, a.person?.fame?.top || 0);
    return s + [0, 0.05, 0.15, 0.4, 0.7, 1, 1.5, 2.5][Math.min(7, top)];
  }
  // the errand for an intent
  plan(npc, ctx) {
    // (how long they're staying from now - at the warm start some have been here a while)
    const v = npc.visit, dur = this.minutesToSeconds(Math.max(5, v.until - Math.max(v.since, this.enc.t ?? v.since))), court = { x: COURT.x + COURT.w / 2, y: COURT.y + COURT.h / 2 };
    const freeHoop = this.freeHoop(ctx) || court, T = [];
    const intent = npc.role === 'kid' ? (npc.person.shootsAround ? 'hangOut' : 'watch') : npc.role !== 'player' ? 'watch' : v.intent;
    const hang = intent === 'shootAround' || intent === 'groupRun' || intent === 'practice' || intent === 'hangOut';
    const near = hang ? { x: freeHoop.x, y: freeHoop.y } : court;
    // their things first (a seat on a courtside bench or the stands' front row - the floor only with no seat
    // anywhere near), then their own place near them: the seat beside the bag if it's free
    const st = intent === 'passBy' ? null : this.reserveStash(npc, near);
    const byBag = st?.spot?.row?.find((q) => Math.abs(q.slot - st.spot.slot) === 1 && !q.taken && !q.stuff) || null;
    const nearBag = st ? { x: st.x, y: st.y } : near;
    const at = (s, kind, d) => (s ? [go({ spot: s }), act(kind, d, { spot: s })] : [go(nodeNear(near.x, near.y)), act(kind, d)]);
    if (intent === 'challenge' || intent === 'askToRun') {
      // (a look at the court first, then over to you; back to the same place afterwards)
      const s = this.placeFor(npc, { x: court.x, y: COURT.y + COURT.h }, { seat: 0.3 });
      T.push(...at(s, 'watchGame', 3 + this.r.R() * 12), act('approach', Math.min(dur, 70)), ...at(s, 'watchGame', dur));
    } else if (intent === 'waitNext') T.push(...at(byBag || this.placeFor(npc, nearBag, { seat: 0.75 }), 'waitNext', dur));
    else if (hang) T.push(...at((this.r.R() < 0.6 && byBag) || this.placeFor(npc, nearBag, { seat: 0.45, max: 45 }), 'hangOut', dur));
    else if (intent === 'passBy') T.push(go(nodeNear(court.x + (this.r.R() - 0.5) * 60, COURT.y + COURT.h + 8)));
    else T.push(...at(this.placeFor(npc, court, { seat: 0.8 }), 'watchGame', dur));
    if (st) T.unshift(go({ spot: st.dropSpot }), act('drop', 1.4, { spot: st.dropSpot, at: { x: st.x, y: st.y, z: st.z } }));
    T.push(...this.homeTasks(npc));
    npc.tasks = T; npc.state = 'walk'; nextTask(npc);
  }
  // the hoop nobody's playing at (the far one from you, or from the game)
  freeHoop(ctx) {
    const hs = this.d.hoops, used = ctx.match?.hoop || hs.reduce((a, b) => (Math.hypot(b.x - ctx.player.pos.x, b.y - ctx.player.pos.y) < Math.hypot(a.x - ctx.player.pos.x, a.y - ctx.player.pos.y) ? b : a));
    // (a second game on the other half: no hoop to shoot around at - they watch instead)
    if (ctx.vgame) return null;
    return hs.find((h) => h !== used) || hs[0];
  }
  // the info card for somebody (court-06): a person at the court (who), somebody shooting around or in a game (an
  // athlete with a person), or somebody passing through. Only what you could know: population/card.js
  cardFor(who, { playing = null } = {}) {
    const person = who?.person;
    if (!person?.profile) return who?.kind || who?.role ? pedCard(who, who.role === 'kid' || who.kind === 'kid' ? 'KID' : who.role === 'crew' ? 'CAMERA' : who.role === 'fan' ? 'FAN' : PASSER[who.kind]) : null;     // (a kid, a camera person, a fan, a passer-by: what they're doing is what you see)
    const v = who.visit || null, area = this.d.area, mem = person.id ? area?.memoryOf(person.id) : null;
    const nameOf = (q) => String(q?.person?.profile?.name || q?.name || '').split(' from ')[0];
    // who they came with (here now: people and athletes from their group) and, from the area, who they run with
    const cameWith = [];
    if (v?.groupId) {
      for (const n of this.npcs.values()) if (n !== who && n.visit?.groupId === v.groupId && n.person?.profile && people.includes(n)) cameWith.push(nameOf(n));
      for (const a of this.d.world.athletes) if (a !== who && a.visit?.groupId === v.groupId && a.person?.profile) cameWith.push(nameOf(a));
    }
    const g = area?.data?.people?.[person.id]?.group, grp = g ? area.group(g) : null;
    const friends = grp && grp.kind !== 'family' ? grp.members.filter((id) => id !== person.id).slice(0, 3).map((id) => String(area.person(id)?.profile?.name || '').split(' from ')[0]).filter(Boolean) : [];
    return cardOf(person, { visit: v, mem, cameWith: [...new Set(cameWith)].filter(Boolean), friends, playing, known: { met: (mem?.met || 0) > 0, recognized: !!v?.recognized, told: tellsYou(person) } });
  }
  // who somebody who came for a run asks (court-06): you, or anybody else at the court up for one - whoever's
  // about their age more likely; somebody watching seldom. A challenge or a rematch is for you, and so is
  // somebody you asked over yourself. You in a game: anybody else
  chooseAsk(npc, youPlaying) {
    npc.apChosen = true; npc.apTarget = null;
    const v = npc.visit;
    if (!v || v.intent === 'challenge' || v.rematch || v.agreed) return;
    const UP = { shootAround: 1, groupRun: 1.2, hangOut: 0.8, waitNext: 1.1, askToRun: 1, practice: 0.35, watch: 0.25, hesitate: 0.15 };
    const age = npc.person?.identity?.age ?? 25, opts = [[null, youPlaying ? 0 : 1.5]];
    for (const o of this.npcs.values()) {
      if (o === npc || o.role !== 'player' || o.promoted || !people.includes(o) || !o.person?.profile || o.state !== 'act' || o.apTarget || o.askedBy || o.pairedWith) continue;
      if (!['hangOut', 'waitNext', 'watchGame'].includes(o.task?.kind)) continue;
      const up = UP[o.visit?.intent] ?? 0; if (!up) continue;
      opts.push([o, 0.5 * up / (1 + Math.abs((o.person.identity?.age ?? age) - age) / 12)]);
    }
    let sum = 0; for (const [, w] of opts) sum += w;
    if (sum <= 0) return;
    let r = this.r.R() * sum;
    for (const [o, w] of opts) { r -= w; if (r <= 0) { if (o) { npc.apTarget = o; o.askedBy = npc; } return; } }
  }
  // ...and asks them where they stand: a yes, and both go and wait for the court (two waiting run one); a no, and
  // they go back to watching
  askOther(npc) {
    const o = npc.apTarget; npc.apTarget = null; npc.apChosen = false;
    if (o) o.askedBy = null;
    if (!o || !people.includes(o) || !o.person?.profile) { this.redirect(npc, 'watchGame'); return; }
    const YES = { shootAround: 0.8, groupRun: 0.9, hangOut: 0.55, waitNext: 0.9, askToRun: 0.9, practice: 0.25, watch: 0.2, hesitate: 0.1 };
    const yes = this.r.R() < (YES[o.visit?.intent] ?? 0.3);
    this.d.say(npc.person.profile.name, this.lineFor(npc.person, 'askToRun'), npc.rig);
    const R = yes ? ['bet', "aight let's run it", 'dale', 'I got you', "let's go"] : LINES.decline;
    this.d.say(o.person.profile.name, R[Math.floor(this.r.R() * R.length)], o.rig);
    o.emote = { icon: yes ? '!' : '?', t: 1.2 };
    if (!yes) { this.redirect(npc, 'watchGame'); return; }
    npc.pairedWith = o; o.pairedWith = npc;
    for (const q of [npc, o]) {
      leaveSeat(q); const s = this.placeFor(q, q.rig.pos, { seat: 0.7, max: 40 });
      q.tasks = [...(s ? [go({ spot: s }), act('waitNext', this.minutesToSeconds(30), { spot: s })] : [act('waitNext', this.minutesToSeconds(30))]), ...this.homeTasks(q)];
      q.state = 'walk'; nextTask(q);
    }
  }
  redirect(npc, kind) { if (!npc || !people.includes(npc)) return; leaveSeat(npc); const s = this.placeFor(npc, npc.rig.pos, { seat: 0.55, max: 45 }); npc.tasks = s ? [go({ spot: s }), act(kind, this.minutesToSeconds(30), { spot: s }), ...this.homeTasks(npc)] : [...this.homeTasks(npc)]; npc.state = 'walk'; nextTask(npc); }
  sendHome(id) { if (this.shooters.has(id)) { this.demoteShooter(this.shooters.get(id), 'leave'); return; } const npc = this.npcs.get(id); if (!npc || npc.promoted || !people.includes(npc)) return; leaveSeat(npc); npc.tasks = [...this.homeTasks(npc)]; npc.state = 'walk'; nextTask(npc); }
  // who you could ask to run right now: somebody who came to play, a few steps away and roughly in front of
  // you - standing around, or shooting around at the other hoop (null: nobody close enough)
  askable(player) {
    const f = { x: Math.cos(player.facing), y: Math.sin(player.facing) }, P = player.pos;
    let best = null, bs = 1e9;
    const consider = (pos, target) => {
      const dx = pos.x - P.x, dy = pos.y - P.y, d = Math.hypot(dx, dy); if (d > 6 || d < 1e-3) return;
      const front = (dx * f.x + dy * f.y) / d, score = d * (1.6 - front);       // (closer and more in front wins)
      if (front > -0.3 && score < bs) { bs = score; best = target; }
    };
    for (const npc of this.npcs.values()) if (npc.role === 'player' && !npc.promoted && people.includes(npc) && npc.person?.profile && !npc.fetch) consider(npc.rig.pos, { kind: 'npc', npc, who: npc.rig, person: npc.person });
    for (const a of this.shooters.values()) if (!a.kid && a.person?.profile) consider(a.pos, { kind: 'shooter', a, who: a, person: a.person });
    // (anybody else passing through the park - they'll probably say no - a touch behind the people who came to play)
    const pre = best;
    for (const npc of people) {
      if (npc.embodied || npc.fetch || npc.state === 'gone' || npc.kind === 'kid' || (npc.vehicle && Math.hypot(npc.rig.vel.x, npc.rig.vel.y) > 4)) continue;
      const dx = npc.rig.pos.x - P.x, dy = npc.rig.pos.y - P.y, d = Math.hypot(dx, dy); if (d > 6 || d < 1e-3) continue;
      const front = (dx * f.x + dy * f.y) / d, score = d * (1.6 - front) + 1.5;
      if (front > -0.3 && score < bs) { bs = score; best = { kind: 'ped', npc, who: npc.rig, person: null }; }
    }
    void pre;
    return best;
  }
  // you ask them: yes -> { person, athlete } (they're yours to play); no -> null (they say why)
  ask(target) {
    if (target.kind === 'ped') return this.askPasserBy(target.npc);
    const p = target.person, v = target.kind === 'npc' ? target.npc.visit : target.a.visit, now = this.d.now();
    const say = (L) => this.d.say(p.profile.name, L[Math.floor(this.r.R() * L.length)], target.kind === 'npc' ? target.npc.rig : target.a);
    const who = target.kind === 'npc' ? target.npc : null;
    if (v && v.saidNoAt != null && now - v.saidNoAt < 60) { say(LINES.askedAgain); if (who) who.emote = { icon: 'angry', t: 1.4 }; return null; }
    const yes = this.r.R() < 0.25 + 1.6 * willPlayYou(p, { you: this.enc.you, youThere: true, groupSize: 1 });
    if (!yes) {
      if (v) v.saidNoAt = now;
      say(LINES.decline);
      if (who) { who.emote = { icon: '?', t: 1.2 }; this.react(who, 'declined'); }
      return null;
    }
    if (target.kind === 'npc') return { person: p, athlete: this.promote(target.npc) };
    return { person: p, athlete: this.releaseShooter(target.a) };
  }
  // somebody passing through: most say no (busy, the dog, flip flops); yes, and they become somebody - a
  // person with a history like anyone who came to play - put down what they're carrying and come over
  askPasserBy(npc) {
    const sky = this.d.sky, now = this.d.now();
    const who = { kind: npc.kind, item: npc.rig.look.item, dog: !!npc.dog, watching: npc.state === 'act' && /watch/i.test(npc.task?.kind || ''), friendOfPlayer: false, knowsYou: false, askedBefore: npc.askedAt != null && now - npc.askedAt < 90, kid: npc.kind === 'kid', crew: npc.kind === 'crew' };
    const ans = pedestrianAnswer(who, { raining: this.lastRain, night: sky.night > 0.5, rep: this.d.area?.data.you.rep ?? 0 }, this.r.R);
    npc.askedAt = now;
    const label = PASSER[npc.kind] || 'SOMEBODY';
    this.d.say(label.toLowerCase(), ans.line, npc.rig);
    if (!ans.yes) { npc.emote = { icon: ans.why === 'asked' ? 'angry' : '?', t: 1.4 }; return null; }
    npc.emote = { icon: '!', t: 1.2 };
    const pathway = this.r.wpick(npc.kind === 'hooper' ? { regular: 3, rec: 3, compLocal: 2, streetballer: 1 } : { casual: 4, rec: 3, beginner: 2, formerHS: 1.5, expRec: 1 });
    const person = makePerson((7919 * npc.id + 101) >>> 0, { setting: this.d.setting(), rarity: 'realistic', exclude: AREA.visitorExclude, constraints: { notable: false, pathway } });
    const id = 'ped-' + npc.id, t = this.enc.t;
    npc.embodied = true; npc.role = 'player'; npc.person = person; npc.walkin = true;
    npc.flipflops = npc.kind === 'beachgoer' || !npc.rig.look.shoes;
    npc.visit = { id, person, intent: 'askToRun', since: t, until: t + 60, groupId: null, role: 'leader', agreed: true };
    this.npcs.set(id, npc);
    leaveSeat(npc);
    // (out of the group they were walking with: the others carry on)
    if (npc.group) { const g = npc.group; g.members = g.members.filter((m) => m !== npc); if (g.leader === npc && g.members.length) { const nl = g.members[0]; g.leader = nl; nl.tasks = npc.tasks.slice(); nl.state = 'walk'; nextTask(nl); } npc.group = null; }
    const st = this.reserveStash(npc, npc.rig.pos);
    const T = st ? [go({ spot: st.dropSpot }), act('drop', 1.4, { spot: st.dropSpot, at: { x: st.x, y: st.y, z: st.z } })] : [];
    T.push(act('approach', 40), ...this.homeTasks(npc));
    npc.tasks = T; npc.state = 'walk'; nextTask(npc);
    npc.rig.look.item = null;
    return null;
  }
  // somebody shooting around stops to play you: their own ball goes, they stay on the court
  releaseShooter(a) {
    const W = this.d.world;
    for (let i = W.balls.length - 1; i >= 0; i--) if (W.balls[i].scene === a.scene && W.balls[i].by === a) W.balls.splice(i, 1);
    a.ball = null; a.ctrl = null; this.shooters.delete(a.visit?.id);
    return a;
  }
  decline() {
    const I = this.invite; if (!I) return false;
    const L = LINES.noThanks[toneOf(I.person)]; this.d.say(I.person.profile.name, L[Math.floor(this.r.R() * L.length)], I.npc?.rig);
    this.react(I.npc, 'declined');
    I.npc.emote = { icon: I.person.personality.traits.temper > 0.6 ? 'angry' : '?', t: 1.4 };
    this.redirect(I.npc, 'watchGame'); this.invite = null; this.lastInvite = this.d.now(); return true;
  }
  // the person becomes a full athlete where they stand (for your game)
  promote(npc) {
    const p = npc.person, D = this.d, at = { x: npc.rig.pos.x, y: npc.rig.pos.y };
    leaveSeat(npc); const i = people.indexOf(npc); if (i >= 0) people.splice(i, 1);
    npc.promoted = true;
    const a = makeAthlete(D.world, { name: p.profile.name, x: at.x, y: at.y, facing: npc.rig.facing, look: athleteLook(npc.rig.look), seed: (p.seed % 9973) + 31, profile: JSON.parse(JSON.stringify(p.profile)), hoops: D.hoops, env: D.env, surfaceAt: D.surfaceAt, fx: D.fx, ctrl: null });
    a.person = p; a.visit = npc.visit; a.npcLook = npc.rig.look;
    if (npc.flipflops) a.ath.addMod({ id: 'flipflops', caps: { runSpeed: { mul: 0.86 }, walkSpeed: { mul: 0.95 }, accel: { mul: 0.85 }, agility: { mul: 0.85 } } });
    if (this.invite?.npc === npc) this.invite = null;
    return a;
  }
  // after the game: back to being a person - the winner sticks around, a sore loser wants it back
  demote(a, { winner } = {}) {
    const D = this.d, p = a.person, v = a.visit || { id: 'g-' + p.id, intent: 'watch', since: 0, until: 30 };
    D.world.remove(a);
    if (a.ball) a.ball = null;
    const npc = spawnPerson('hooper', null, null, { at: { x: a.pos.x, y: a.pos.y }, facing: a.facing, look: a.npcLook || lookFor(p), stats: bodyFor(p), person: p, visit: v });
    npc.embodied = true; npc.role = 'player'; npc.person = p; npc.visit = v; this.npcs.set(v.id, npc);
    const won = winner === 'ai', T = p.personality, wantsIt = !won && (T.competitive > 0.55 || T.traits.temper > 0.6 || T.traits.ego > 0.4);
    if (wantsIt && this.r.R() < 0.7) { v.rematch = true; npc.tasks = [act('waitNext', this.minutesToSeconds(4)), act('approach', 40), ...this.homeTasks(npc)]; }
    else { const s = this.placeFor(npc, npc.rig.pos, { seat: 0.6, max: 45 }); npc.tasks = won ? (s ? [go({ spot: s }), act('waitNext', this.minutesToSeconds(25), { spot: s }), ...this.homeTasks(npc)] : [...this.homeTasks(npc)]) : this.r.R() < 0.5 && s ? [go({ spot: s }), act('watchGame', this.minutesToSeconds(15), { spot: s }), ...this.homeTasks(npc)] : [...this.homeTasks(npc)]; }
    npc.state = 'walk'; nextTask(npc);
    return npc;
  }
  // ---- their things (population/stuff.js): on a courtside seat (spot.stuff: nobody sits there), the front
  // row of the stands, or the floor just off the court where there's no seat - or no seats at all (the
  // forest). Reserved as they walk in, put down (a crouch), picked up on the way out.
  stashRole(npc) {
    const v = npc.visit, p = npc.person; if (!v || !p?.identity) return null;
    if (npc.walkin) return 'walkin';
    if (npc.role === 'kid') return p.shootsAround ? 'kid' : null;
    if (npc.role !== 'player') return null;
    if (p.notable?.entourage?.camera) return 'creator';
    if (['challenge', 'askToRun', 'waitNext', 'shootAround', 'groupRun', 'practice'].includes(v.intent)) return 'player';
    if (npc.group?.leader === npc && npc.group.members.some((m) => m.role === 'kid')) return 'parent';
    return null;
  }
  reserveStash(npc, near) {
    const v = npc.visit; if (!v) return null;
    const have = this.stashes.get(v.id); if (have) return have;
    const role = this.stashRole(npc); if (!role) return null;
    const mine = [...this.stashes.values()].find((x) => x.groupId && x.groupId === v.groupId);
    let place = null, best = Infinity;
    // a courtside seat by the half they'll use (beside their group's things if they can): a courtside bench,
    // or the stands' front row (a bench keeps a seat for sitting, the front row a third). The floor by
    // the court only when there's no seat for it anywhere near - before, the floor won whenever it was a few
    // steps nearer, and the bags lay in a row on the ground with the benches empty
    for (const q of SPOTS) {
      if (q.taken || q.stuff || !(q.kind === 'bench' && q.watch) && !(q.kind === 'stand' && q.tier === 0)) continue;
      if (q.row && q.row.filter((x) => x.stuff).length >= Math.floor(q.row.length * (q.kind === 'stand' ? 2 / 3 : 3 / 4))) continue;
      let d = Math.hypot(q.x - near.x, q.y - near.y) + (q.kind === 'stand' ? 8 : 0);
      if (mine?.spot && q.row === mine.spot.row && Math.abs(q.slot - mine.spot.slot) === 1) d -= 40;
      if (d < best) { best = d; place = q; }
    }
    const fl = this.floorSpot(near, mine), fd = fl ? Math.hypot(fl.x - near.x, fl.y - near.y) + 85 - (mine?.floor && Math.hypot(mine.x - fl.x, mine.y - fl.y) < 3.2 ? 110 : 0) : Infinity;
    if (fd < best) place = null;
    let st;
    if (place && best < 120) {
      const a = place.a, along = place.row?.length > 1 ? { x: place.row[1].x - place.row[0].x, y: place.row[1].y - place.row[0].y } : { x: 1, y: 0 }, L = Math.hypot(along.x, along.y) || 1;
      st = { spot: place, x: place.x, y: place.y, z: place.seatZ ?? 0, axis: { x: along.x / L, y: along.y / L }, dropSpot: { kind: 'stashDrop', x: place.x + Math.cos(a) * 1.3, y: place.y + Math.sin(a) * 1.3, a: a + Math.PI } };
      place.stuff = st;
    } else {
      const f = fl; if (!f) return null;
      const toCourt = Math.atan2(COURT.y + COURT.h / 2 - f.y, COURT.x + COURT.w / 2 - f.x);
      st = { floor: true, x: f.x, y: f.y, z: 0, axis: null, dropSpot: { kind: 'stashDrop', x: f.x - Math.cos(toCourt) * 1.6, y: f.y - Math.sin(toCourt) * 1.6, a: toCourt } };    // (outside the pile's walk-round zone: navgrid.js)
    }
    Object.assign(st, { id: v.id, groupId: v.groupId, owner: npc, items: kitFor(npc.person, { role, carried: npc.rig.look.item }), down: false });
    // (the bag they came in with is the bag in the pile)
    const worn = npc.rig.look.wear?.bag, kind = worn && BAG_KIND[worn.id];
    if (kind) {
      const bag = { kind, color: worn.c?.[0], small: SMALL_BAG.has(worn.id) }, i = st.items.findIndex((x) => x.kind === 'backpack' || x.kind === 'duffel' || x.kind === 'tote');
      if (i >= 0) st.items[i] = bag; else st.items.unshift(bag);
    }
    this.stashes.set(v.id, st);
    return st;
  }
  // the floor just off the court lines (outside the sidelines and baselines), clear of anything solid and
  // of the walking routes, not on top of somebody else's things; nearest `near`
  floorSpot(near, mine) {
    if (!this.floorCands) {
      const C = [], add = (x, y) => C.push({ x, y });
      for (let x = COURT.x + 3; x <= COURT.x + COURT.w - 3; x += 2.5) { add(x, COURT.y - 2.2); add(x, COURT.y + COURT.h + 2.2); }
      for (let y = COURT.y + 3; y <= COURT.y + COURT.h - 3; y += 2.5) { add(COURT.x - 2.6, y); add(COURT.x + COURT.w + 2.6, y); }
      const segD = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); };
      this.floorCands = C.filter((c) => !blockedAt(c.x, c.y) && EDGES.every(([a, b]) => segD(c, NODES[a], NODES[b]) > 1.8));
    }
    let best = null, bd = Infinity;
    for (const c of this.floorCands) {
      if ([...this.stashes.values()].some((x) => x.floor && Math.hypot(x.x - c.x, x.y - c.y) < 2.2)) continue;
      let d = Math.hypot(c.x - near.x, c.y - near.y);
      if (mine?.floor && Math.hypot(mine.x - c.x, mine.y - c.y) < 3.2) d -= 40;
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  // the way out: back to their things, pick them up, then go
  homeTasks(npc) {
    const st = npc.visit && this.stashes.get(npc.visit.id);
    if (!st) return [{ do: 'leave' }];
    return [go({ spot: st.dropSpot }), act('pickup', 1.2, { spot: st.dropSpot, at: { x: st.x, y: st.y, z: st.z } }), { do: 'leave' }];
  }
  stashStep() {
    for (const st of [...this.stashes.values()]) {
      const npc = this.npcs.get(st.id), live = npc && people.includes(npc);
      if (live && npc.state === 'act' && npc.task?.kind === 'drop' && npc.t > 0.7 && !st.down) this.putDown(st);
      else if (live && npc.state === 'act' && npc.task?.kind === 'pickup' && npc.t > 0.6) this.removeStash(st, npc);
      // (they're gone - or never made it down: it goes with them)
      else if (!npc && ![...this.shooters.values()].some((a) => a.visit?.id === st.id) && !this.d.world.athletes.some((a) => a.visit?.id === st.id || a.person?.id === st.owner?.person?.id)) this.removeStash(st);
    }
  }
  putDown(st, npc = this.npcs.get(st.id)) {
    st.down = true; if (st.floor) setDynamic('stash:' + st.id, st.x, st.y, 0.7);
    // (their bag comes off with the rest: it's in the pile now)
    const L = npc?.rig?.look, bag = L?.wear?.bag;
    if (bag && BAG_KIND[bag.id] && !st.bagWorn) { const { bag: _off, ...rest } = L.wear; L.wear = rest; st.bagWorn = bag; }
  }
  removeStash(st, npc = null) {
    // (picked up: the bag goes back on)
    const L = npc?.rig?.look;
    if (L && st.bagWorn && L.wear && !L.wear.bag) L.wear = { ...L.wear, bag: st.bagWorn };
    if (st.spot && st.spot.stuff === st) st.spot.stuff = null;
    if (st.floor) clearDynamic('stash:' + st.id);
    this.stashes.delete(st.id);
  }
  stashList() { return [...this.stashes.values()].filter((x) => x.down); }
  // ---- shooting around at the free hoop
  sceneFor(hoop) { let s = this.scenes.get(hoop); if (!s) this.scenes.set(hoop, (s = { kind: 'shootAround', hoop, id: 'shoot-' + this.scenes.size })); return s; }
  shootAround(ctx) {
    // a game starting at their hoop: they make room - and watch it, or wait their turn if they came for a run
    for (const a of [...this.shooters.values()]) if ((ctx.match && a.scene.hoop === ctx.match.hoop) || (ctx.vgame && a.scene.hoop === ctx.vgame.hoop)) this.demoteShooter(a, a.visit?.intent === 'groupRun' ? 'wait' : 'watchGame');
    // (a game on at the hoop they're hanging out by: the ones who came to run are waiting for next now)
    const busy = [ctx.match?.hoop, ctx.vgame?.hoop].filter(Boolean);
    if (busy.length) for (const npc of this.npcs.values()) {
      if (npc.role !== 'player' || npc.state !== 'act' || npc.task?.kind !== 'hangOut' || npc.visit?.intent !== 'groupRun' || !people.includes(npc)) continue;
      if (busy.some((h) => Math.hypot(h.x - npc.rig.pos.x, h.y - npc.rig.pos.y) < 50)) npc.task.kind = 'waitNext';
    }
    const hoop = this.shooters.size < MAX_SHOOTERS && this.freeHoop(ctx);
    if (hoop) {
      // one at a time, a few seconds apart, the nearest first - somebody from the far end of the court only
      // once in a while. (All at once, the moment a hoop came free everybody ran over to it together.)
      // When you've just walked up, whoever's by it is already shooting.
      const now = this.simT || 0, warm = this.justArrived() && now - (this.warmSim || 0) < 1.5;
      if (warm || now >= (this.nextShooterT || 0)) {
        let best = null, bd = Infinity;
        for (const npc of this.npcs.values()) {
          if (npc.promoted || !people.includes(npc) || npc.state !== 'act' || npc.task?.kind !== 'hangOut') continue;
          if (!(npc.role === 'player' || (npc.role === 'kid' && npc.person.shootsAround))) continue;
          const d = Math.hypot(npc.rig.pos.x - hoop.x, npc.rig.pos.y - hoop.y);
          if (warm) { if (d < 50 && this.shooters.size < MAX_SHOOTERS) this.promoteShooter(npc, hoop); continue; }
          if (d < bd) { bd = d; best = npc; }
        }
        if (best && (bd < 50 || now - (this.farT ?? -99) > 30)) {
          if (bd >= 50) this.farT = now;
          this.promoteShooter(best, hoop); this.nextShooterT = now + 4 + this.r.R() * 10;
        }
      }
    }
    this.runFromShooters(ctx);
  }
  // Two people shooting at the same hoop run one after a while: most who came for a run or to shoot around are
  // up for it, few who came to practice alone. Each decides once how long they shoot first (or never). The
  // court you walk up to may have one going already (warm start: right away, mid-game). One visitor game at a
  // time; beside yours it goes on the other half.
  runFromShooters(ctx) {
    if (this.noRuns || !this.d.onVisitorGame || this.invite || (ctx.match && (ctx.match.visitorsOnly || ctx.vgame)) || ctx.now - (this.lastGame || 0) < 6) return;
    const warm = this.justArrived(), byHoop = new Map();
    for (const a of this.shooters.values()) { if (a.kid) continue; if (!byHoop.has(a.scene)) byHoop.set(a.scene, []); byHoop.get(a.scene).push(a); }
    for (const list of byHoop.values()) {
      if (list.length < 2) continue;
      for (const a of list) if (a.runAfter === undefined) a.runAfter = this.runAfterFor(a, warm);
      const ready = list.filter((a) => a.runAfter != null && (this.simT || 0) - (a.shootSince ?? Infinity) >= a.runAfter);
      if (ready.length < 2) continue;
      this.lastGame = ctx.now;
      const x = this.demoteShooter(ready[0], 'run'), y = this.demoteShooter(ready[1], 'run');
      this.d.onVisitorGame(this.promote(x), this.promote(y));
      return;
    }
  }
  runAfterFor(a, warm) {
    const intent = a.visit?.intent, will = intent === 'groupRun' ? 0.95 : intent === 'shootAround' ? 0.8 : intent === 'practice' ? 0.35 : 0.5;
    if (this.r.R() > will) return null;
    return warm ? 0 : 20 + this.r.R() * 90;            // (seconds of shooting first)
  }
  promoteShooter(npc, hoop) {
    const D = this.d, p = npc.person, scene = this.sceneFor(hoop), kid = npc.role === 'kid';
    leaveSeat(npc); const i = people.indexOf(npc); if (i >= 0) people.splice(i, 1); npc.promoted = true;
    const prof = kid ? kidProfile(p) : JSON.parse(JSON.stringify(p.profile));
    const a = makeAthlete(D.world, { name: prof.name, x: npc.rig.pos.x, y: npc.rig.pos.y, facing: npc.rig.facing, look: athleteLook(npc.rig.look), seed: ((p.seed ?? 7) % 9973) + 61, profile: prof, hoops: D.hoops, env: D.env, surfaceAt: D.surfaceAt, fx: D.fx, ctrl: null });
    a.scene = scene; a.visitor = true; a.person = p; a.visit = npc.visit; a.npcLook = npc.rig.look; a.kid = kid;
    a.ctrl = new PracticeController({ scene, person: kid ? null : p, world: D.world, seed: (p.seed ?? 7) + 5 });
    a.ball = new Ball(a.pos.x, a.pos.y); Object.assign(a.ball, { z: 3, scene }); a.dr.phase = 'hand';
    a.shootSince = this.simT || 0;                      // (game time: the same however fast the frames run)
    this.shooters.set(npc.visit.id, a);
    return a;
  }
  // off the court: the ball goes with them, the athlete becomes a person again (to watch, or to go home)
  dropShooter(a) {
    const W = this.d.world;
    for (let i = W.balls.length - 1; i >= 0; i--) if (W.balls[i].scene === a.scene && W.balls[i].by === a) W.balls.splice(i, 1);
    a.ball = null; W.remove(a);
  }
  demoteShooter(a, next = 'leave') {
    this.dropShooter(a); this.shooters.delete(a.visit?.id);
    const npc = spawnPerson(a.kid ? 'kid' : 'hooper', null, null, { at: { x: a.pos.x, y: a.pos.y }, facing: a.facing, look: a.npcLook || lookFor(a.person), stats: bodyFor(a.person), person: a.person, visit: a.visit });
    npc.embodied = true; npc.role = a.kid ? 'kid' : 'player'; npc.person = a.person; npc.visit = a.visit; this.npcs.set(a.visit.id, npc);
    if (next === 'leave') npc.tasks = [...this.homeTasks(npc)];
    else if (next === 'run') npc.tasks = [act('waitNext', 60), ...this.homeTasks(npc)];          // (about to play: promote() takes them straight on)
    else {
      // (off to the side of this end of the court - to watch, or to wait for next - not across it)
      const s = this.placeFor(npc, npc.rig.pos, { seat: next === 'wait' ? 0.6 : 0.4, max: 35 }), kind = next === 'wait' ? 'waitNext' : 'watchGame';
      npc.tasks = s ? [go({ spot: s }), act(kind, this.minutesToSeconds(20), { spot: s }), ...this.homeTasks(npc)] : [...this.homeTasks(npc)];
    }
    npc.state = 'walk'; nextTask(npc);
    return npc;
  }
  // a game between two visitors ended: winners stay - against you if you called next, against whoever's
  // waiting otherwise; the loser goes back to being a person. Returns { next: 'you' | athlete | null, winner }
  afterVisitorGame(m) {
    const W = m.winner() === 'human' ? m.human : m.opponent, L = W === m.human ? m.opponent : m.human;
    this.demote(L, { winner: 'ai' });
    if (this.youNext) { this.youNext = false; return { next: 'you', winner: W }; }
    const w = [...this.npcs.values()].find((n) => n.role === 'player' && !n.promoted && people.includes(n) && n.task?.kind === 'waitNext');
    if (w) return { next: this.promote(w), winner: W };
    this.demote(W, { winner: 'ai' });
    return { next: null, winner: null };
  }
  // what the HUD says about the court
  summary() {
    let here = 0, waiting = 0, watching = 0;
    for (const npc of this.npcs.values()) { if (!people.includes(npc)) continue; here++; if (npc.task?.kind === 'waitNext') waiting++; if (npc.task?.kind === 'watchGame') watching++; }
    here += this.shooters.size;
    return { here, waiting, watching, shooting: this.shooters.size, buzz: +this.enc.buzz.v.toFixed(2) };
  }
}
