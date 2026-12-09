// Directive 11, wave 2 (I2): the multiplayer page's world presentation (src/anime/world/*), headless:
//   membersLook       members -> looks: each human seat dressed in its member's outfit on the body of its name, an AI seat
//                     left in its kit, a member's new outfit re-dresses live, nothing redone when nothing changed, a look
//                     someone else put on (a new game's uniform) gets dressed again
//   jerseyByPhase     the jersey layer only in a match segment with rules.jerseys on, in the seat's team colour; toggled
//                     mid-match it is a layer change (setJersey), not a re-dress; the lobby has none; the real
//                     dressAthlete / setJersey give the jersey and take it off to the identical look
//   spectatorSpots    who watches (no seat / watching), in join order; spots nearest midcourt first, a second row past
//                     them, the same answer every time; figures follow the list and never enter a world
//   inputPipeline     with the phone open only W A S D reach the encoder, a key held when it opens is let go, a text
//                     field takes every key (a held W is let go too), nothing is held after it closes, auto-repeat and
//                     keys the game never saw are not released to it
//   plates            names over members (yours marked, the AI none), the team accent with jerseys off, watchers' plates
//   stageSwitch       a stage switch disposes the old renderer first, the fade lasts <= 0.6 s with the map's name
//   node tools/anime-test.mjs world-page
import { createAppearance, lookSpec, memberOfSeat, defaultOutfit, TEAM_COLS } from '../world/appearance.js';
import { watchers, assignSpots, createFigures } from '../world/spectators.js';
import { createInputGate } from '../world/input.js';
import { plates, SELF_EDGE } from '../world/nameplates.js';
import { createStageView, FADE_S } from '../world/stage-view.js';
import { dressAthlete, setJersey } from '../profile/look.js';
import { validOutfit } from '../profile/outfit.js';

const J = (x) => JSON.stringify(x);
const OUTFIT = validOutfit({
  wear: { top: { id: 'hoodie', c: ['#2f5fd0'], v: {} }, bottom: { id: 'cargoShorts', c: ['#6b6e3a'], v: {} }, shoes: { id: 'hiTops', c: ['#d8323c', '#f5f3ee'], v: {} }, head: { id: 'capBack', c: ['#1f2030', '#9a9aa6'], v: {} } },
  socks: '#f5f3ee', number: 7,
});
const mem = (id, name, extra = {}) => ({ id, session: id, name, outfit: null, loadout: null, seat: null, joinedAt: 0, host: false, spectator: false, watching: false, connected: true, ...extra });
const ath = (name) => ({ name, pos: { x: 100, y: 90 }, look: { jersey: '#8a8f9c' } });

export const tests = {
  membersLook() {
    const calls = [];
    const A = createAppearance({ dress: (a, spec) => { calls.push(['dress', a.name, spec.bodySeed, !!spec.jersey]); a.dress = { ...spec }; a.look = { by: 'dress', spec }; }, jersey: (a, j) => { calls.push(['jersey', a.name, j?.col ?? null]); a.look = { by: 'jersey', j }; } });
    const m0 = mem('s0', 'Kai', { outfit: OUTFIT, seat: 0 }), m1 = mem('s1', 'Bo', { seat: 1 });
    const seats = [{ slot: 0, team: 0, member: 's0', athlete: ath('s0') }, { slot: 1, team: 1, member: 's1', athlete: ath('s1') }, { slot: 2, team: 1, member: null, athlete: ath('AI') }];
    const aiLook = seats[2].athlete.look;
    const n1 = A.sync(seats, [m0, m1]);
    const n2 = A.sync(seats, [m0, m1]);                                  // nothing changed: nothing redone
    const m0b = { ...m0, outfit: { ...OUTFIT, number: 23 } };             // a members delta: a new object
    const n3 = A.sync(seats, [m0b, m1]);
    seats[1].athlete.look = { other: true };                               // someone else's look (a new game's uniform)
    const n4 = A.sync(seats, [m0b, m1]);
    const spec = lookSpec({ seat: seats[0], member: m0 });
    const specDefault = lookSpec({ seat: seats[1], member: m1 });
    const bySeat = memberOfSeat({ slot: 1, member: null }, [m0, m1]);
    const ok = n1 === 2 && n2 === 0 && n3 === 1 && n4 === 1 && seats[2].athlete.look === aiLook && calls.every((c) => c[1] !== 'AI')
      && spec.bodySeed === 'kai' && J(spec.outfit) === J(OUTFIT) && spec.jersey === null
      && specDefault.outfit && J(specDefault.outfit) === J(defaultOutfit('bo')) && bySeat === m1;
    return { ok, n: [n1, n2, n3, n4], calls: calls.length, defaultTop: specDefault.outfit?.wear?.top?.id };
  },

  jerseyByPhase() {
    const m0 = mem('s0', 'Kai', { outfit: OUTFIT, seat: 0 }), m1 = mem('s1', 'Bo', { seat: 1 });
    const cols = ['#aa0000', '#0000aa'];
    const lobby = lookSpec({ seat: { slot: 0, team: 0 }, member: m0, match: false, jerseys: true, cols });
    const off = lookSpec({ seat: { slot: 0, team: 0 }, member: m0, match: true, jerseys: false, cols });
    const on0 = lookSpec({ seat: { slot: 0, team: 0 }, member: m0, match: true, jerseys: true, cols });
    const on1 = lookSpec({ seat: { slot: 1, team: 1 }, member: m1, match: true, jerseys: true, cols });
    // the real dressing, live toggles
    const seats = [{ slot: 0, team: 0, member: 's0', athlete: ath('s0') }, { slot: 1, team: 1, member: 's1', athlete: ath('s1') }];
    const A = createAppearance();
    A.sync(seats, [m0, m1], { match: true, jerseys: false, cols });
    const plain = J(seats[0].athlete.look);
    A.sync(seats, [m0, m1], { match: true, jerseys: true, cols });
    const jer = seats[0].athlete.look, jerseysUsed = A.stats.jerseys;
    A.sync(seats, [m0, m1], { match: true, jerseys: false, cols });
    const back = J(seats[0].athlete.look);
    const outfitKept = J(seats[0].athlete.dress.outfit) === J(OUTFIT);
    const ok = lobby.jersey === null && off.jersey === null && on0.jersey?.col === cols[0] && on1.jersey?.col === cols[1]
      && on0.jersey.number === 7 && on1.jersey.number === 2
      && jer.wear?.top?.id === 'jersey' && jer.wear.top.c[0] === cols[0] && jerseysUsed === 2 && back === plain && outfitKept
      && seats[0].athlete.look.wear?.top?.id === 'hoodie';
    return { ok, on0: on0.jersey, on1: on1.jersey, top: jer.wear?.top, jerseysUsed };
  },

  spectatorSpots() {
    const ms = [mem('c', 'Cy', { seat: null, joinedAt: 30 }), mem('a', 'Al', { seat: 0, joinedAt: 10 }), mem('b', 'Bea', { seat: null, joinedAt: 20 }), mem('d', 'Di', { seat: 2, watching: true, joinedAt: 40 }), mem('e', 'Ed', { seat: -1, spectator: true, joinedAt: 5 })];
    const W = watchers(ms).map((m) => m.id);
    const spots = [{ x: 60, y: 60, a: 0.5 }, { x: 113, y: 60, a: 1.57 }, { x: 170, y: 120, a: -2.5 }];
    const A1 = assignSpots(watchers(ms), spots), A2 = assignSpots(watchers(ms), spots);
    const fourth = A1[3];
    // figures: follow the list, never enter a world
    const made = [];
    const F = createFigures({ make: (o) => { const r = { pos: { x: o.x, y: o.y }, vel: { x: 0, y: 0 }, facing: o.facing, look: o.look, n: 0, update() { this.n++; } }; made.push(r); return r; }, look: () => ({}) });
    F.sync(A1); F.update(1 / 60);
    const n1 = F.list.length, settled = made.every((r) => r.n >= 20);
    F.sync(A1.slice(0, 2));
    const n2 = F.list.length;
    const ok = J(W) === J(['e', 'b', 'c', 'd']) && J(A1) === J(A2) && A1[0].x === 113 && A1[0].a === 1.57
      && fourth.member.id === 'd' && Math.hypot(fourth.x - 113, fourth.y - 91) > Math.hypot(113 - 113, 60 - 91)
      && n1 === 4 && n2 === 2 && settled && F.drawables(() => {}).length === 2;
    return { ok, W, spots: A1.map((s) => [s.member.id, +s.x.toFixed(2), +s.y.toFixed(2)]), n1, n2 };
  },

  inputPipeline() {
    const log = [];
    let held = 0;
    const enc = { keydown: (c) => { log.push(`+${c}`); held++; }, keyup: (c) => { log.push(`-${c}`); held--; }, blur: () => log.push('blur') };
    // the phone's key contract (ui/phone/index.js): Esc toggles, arrows / Enter / Backspace are its own, W A S D pass
    const WALK = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
    const phone = { isOpen: false, typing: false,
      inputBlocked(code) { return this.isOpen && (this.typing || !WALK.has(code)); },
      key(code, down) { if (!this.isOpen) { if (down && code === 'Escape') { this.isOpen = true; return true; } return false; } if (!down) return this.inputBlocked(code); if (this.typing) return true; if (code === 'Escape') { this.isOpen = false; return true; } return code.startsWith('Arrow') || code === 'Enter' || code === 'Backspace'; } };
    const ui = { key: (code, down) => down && code === 'F8' };
    const g = createInputGate({ enc, phone, ui });
    const r = [];
    r.push(g.down('KeyK'), g.down('KeyW'), g.down('ShiftLeft'));      // playing: K held, W held, Shift held
    r.push(g.down('Escape'));                                          // the phone opens
    g.sync();
    const afterOpen = [...g.held].sort();
    r.push(g.down('KeyJ'), g.down('ArrowDown'), g.down('KeyD'));      // J blocked, the arrow is the phone's, D walks
    r.push(g.down('KeyD', { repeat: true }));                          // auto-repeat: never a second press
    phone.typing = true; g.sync();                                     // a text field: W and D go too
    const afterType = [...g.held];
    r.push(g.down('KeyA'));                                             // typing: the text field's
    r.push(g.up('KeyK'));                                              // K was let go already: not released twice
    phone.typing = false; r.push(g.down('Escape')); g.sync();          // closed
    const afterClose = [...g.held];
    r.push(g.down('F8'), g.up('KeyJ'));                                // the dev screen; J was never the game's
    const mouseClosed = g.mouseOk(); phone.isOpen = true; const mouseOpen = g.mouseOk(); phone.isOpen = false;
    const ok = J(r) === J(['game', 'game', 'game', 'phone', 'blocked', 'phone', 'game', 'repeat', 'phone', 'blocked', 'phone', 'ui', 'blocked'])
      && J(afterOpen) === J(['KeyW']) && afterType.length === 0 && afterClose.length === 0 && held === 0
      && log.filter((x) => x === '-KeyK').length === 1 && !log.includes('+KeyJ') && !log.includes('+KeyA') && mouseClosed && !mouseOpen;
    return { ok, r, afterOpen, log };
  },

  plates() {
    const m0 = mem('s0', 'Kai', { seat: 0 }), m1 = mem('s1', 'Bo', { seat: 1, connected: false }), m2 = mem('s2', 'Cy', { seat: null });
    const seats = [{ slot: 0, team: 0, member: 's0', athlete: { pos: { x: 1, y: 1 }, playTeam: { team: 0 } } }, { slot: 1, team: 1, member: 's1', athlete: { pos: { x: 2, y: 2 }, playTeam: { team: 1 } } }, { slot: 2, team: 1, member: null, athlete: { pos: { x: 3, y: 3 } } }];
    const toScreen = (a) => ({ x: a.pos.x * 10, y: a.pos.y * 10 });
    const figs = [{ rig: { pos: { x: 5, y: 5 } }, member: m2 }];
    const lobby = plates({ seats, members: [m0, m1, m2], figures: [], me: 's0', match: false, toScreen });
    const match = plates({ seats, members: [m0, m1, m2], figures: figs, me: 's0', match: true, jerseys: false, cols: TEAM_COLS, toScreen });
    const jer = plates({ seats, members: [m0, m1], figures: [], me: 's1', match: true, jerseys: true, cols: TEAM_COLS, toScreen });
    const ok = lobby.length === 2 && lobby[0].self && lobby[0].edge === SELF_EDGE && !lobby[1].self && lobby[1].kind === 'recovery'
      && match.length === 3 && match[0].edge === TEAM_COLS[0] && match[1].edge === TEAM_COLS[1] && match[0].accent && match[2].kind === 'watch'
      && !jer[0].accent && jer[1].self && jer[1].edge === TEAM_COLS[1];
    return { ok, lobby: lobby.map((p) => [p.text, p.edge]), match: match.map((p) => [p.text, p.edge, p.accent]) };
  },

  stageSwitch() {
    const events = [];
    const STAGES = { court: { id: 'court', name: 'The Court', camBounds: { x0: 0 } }, beach: { id: 'beach', name: 'The Beach', camBounds: { x0: 1 } } };
    const sv = createStageView({ getStage: (id) => STAGES[id], create: (S) => { events.push(`new ${S.id}`); return { id: S.id, dispose: () => events.push(`dispose ${S.id}`) }; } });
    sv.want('court');
    const firstFade = sv.fade(1 / 60);
    const same = sv.want('court');
    sv.want('beach');
    let t = 0, f, name = null;
    while ((f = sv.fade(1 / 60))) { t += 1 / 60; name = name || f.name; if (t > 2) break; }
    const ok = firstFade === null && !same && J(events) === J(['new court', 'dispose court', 'new beach']) && FADE_S <= 0.6 && t <= 0.6 + 1e-9 && t > 0.3
      && name === 'The Beach' && sv.camBounds().x0 === 1 && sv.switches === 2;
    sv.dispose();
    return { ok, events, fadeS: +t.toFixed(3), name };
  },

  realDress() {
    // dressAthlete / setJersey through the appearance module on a plain athlete-shaped object
    const p = ath('s9');
    const spec = lookSpec({ seat: { slot: 0, team: 1 }, member: mem('s9', 'Zed', { outfit: OUTFIT }), match: true, jerseys: true, cols: TEAM_COLS });
    dressAthlete(p, spec);
    const on = p.look.wear?.top?.id, col = p.look.wear?.top?.c?.[0];
    setJersey(p, null);
    const off = p.look.wear?.top?.id;
    return { ok: on === 'jersey' && col === TEAM_COLS[1] && off === 'hoodie' && p.name === 's9', on, col, off };
  },
};
