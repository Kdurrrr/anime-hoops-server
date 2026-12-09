// KING OF NYC on the play layer (request 13 s.12; docs/anime/kingnyc.md): Redline (two crossovers, the plant stuns
// whoever is in front, the dash the way the stick says - both sides - and the shot; refused away from the arc), Counter
// Step (the wrap: that defender alone stunned, the boost), Clash (the movement QTE through play.challenge: a hit
// steals, a miss trips him, a handler's dribble frames hold), the 3 s global cooldown, Liberty Drive -> Floater (the
// follow-up, the knockdown, the high arc; refused from his own half), Liberty Crown (30 s of caps, the prop, five
// warnings), Clutch (the standoff, the ankles, the step back, +3), Liberty (the caps; an ordinary shot inside the arc
// becomes the floater, outside it stays a jump shot), freedom, a determinism hash and the no-leak checks. Every sim
// test watches the ball's integrity.
import { makeSim } from './harness.js';
import { ACT, EV, PROT } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { GCD, REDLINE, COUNTER, CLASH, DRIVE, FLOATER, CROWN, CLUTCH, LIBERTY } from '../styles/kingnyc/config.js';

await import('../styles/kingnyc/index.js');

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
function guard(sim) {
  const G = { frames: 0, twoHolders: 0, balls: 0, bad: null };
  sim.hooks.frame.push(() => {
    G.frames++;
    const holders = sim.world.athletes.filter((a) => a.ball);
    if (holders.length > 1) G.twoHolders++;
    if (holders.length + sim.balls.filter((b) => !b.heldBy && !b.test).length > 1) G.balls++;
    const I = sim.play.ball.integrity();
    if (!I.ok && !G.bad) G.bad = { t: r3(sim.world.time), problems: I.problems.slice(0, 3) };
  });
  G.ok = () => G.twoHolders === 0 && G.balls === 0 && !G.bad && sim.play.integrity.twoHolders === 0;
  G.brief = () => ({ frames: G.frames, twoHolders: G.twoHolders, extraBalls: G.balls, bad: G.bad });
  return G;
}
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
// a practice court with the play layer: you (KING OF NYC unless style says otherwise, team 0) and the listed athletes, in feet
// from the hoop you attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'kingnyc' } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos };
    for (const o of others) {
      const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: o.brain || 'idle', ball: !!o.ball, facing: 0, style: o.style });
      a.animeTeam = o.team ?? 0; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    place(sim, p, pos(at).x, pos(at).y, at.face ?? toward(pos(at), h));
    for (const o of others) place(sim, out[o.name], pos(o).x, pos(o).y, o.face ?? toward(pos(o), pos(at)));
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.holder = () => pl.holder()?.name ?? null;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); return L.activate(p, 'awaken'); };
    out.kingStatuses = (q = p) => (q.anime?.statuses || []).filter((s) => String(s.id).startsWith('kingnyc.') || String(s.source || '').startsWith('kingnyc.')).map((s) => s.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
// a full-court team game (2v2) with every other athlete standing still (a real match: the special scoring needs one).
// `at` = { d, s }: feet out from the rim KING OF NYC attacks, sideways; `ball`: he gets the ball
async function team({ seed = 5, ball = true, at = { d: 15, s: 0 } } = {}, fn) {
  const sim = await makeSim({ seed, mode: '2v2', play: true, you: { style: 'kingnyc', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'kingnyc') L.equip(p, 'kingnyc');
    const h = E.attackHoop(p), c = rimOf(h), mid = (sim.world.hoops[0].x + sim.world.hoops[1].x) / 2;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: c.y + (o.s || 0) });
    const others = sim.world.athletes.filter((a) => a !== p);
    if (ball) pl.ball.restart(p, { why: 'test' });
    place(sim, p, pos(at).x, pos(at).y, Math.atan2(c.y - pos(at).y, c.x - pos(at).x));
    others.forEach((a, i) => place(sim, a, mid + h.dir * (10 + i * 6) * (i % 2 ? 1 : -1), c.y + (i % 2 ? 18 : -18), 0));
    sim.run(0.1, null, NO_STOP);
    const out = { sim, m, pl, L, E, p, h, c, mid, others, pos, G: guard(sim) };
    out.team = m.teamOf(p);
    out.mates = others.filter((a) => m.teamOf(a) === out.team);
    out.opps = others.filter((a) => m.teamOf(a) !== out.team);
    out.score = () => m.score[out.team];
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(3.4, null, NO_STOP); return r; };
    out.holder = () => pl.holder();
    out.kingStatusesOf = (q) => (q.anime?.statuses || []).filter((x) => String(x.id).startsWith('kingnyc.') || String(x.source || '').startsWith('kingnyc.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const scoredBy = (ev, who) => ev.filter((e) => e.type === SHOOT_EV.SCORED && e.who === who);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;

const stunnedBy = (q, src) => (q.anime?.statuses || []).some((x) => x.cat === 'stun' && x.source === src);
const anklesOf = (q) => q.down || (q.anime?.statuses || []).some((x) => x.cat === 'ankle');
const lat = (o, p0, p1) => { const c = rimOf(o.h), F = { x: c.x - p0.x, y: c.y - p0.y }, l = Math.hypot(F.x, F.y), R = { x: -F.y / l, y: F.x / l }; return (p1.x - p0.x) * R.x + (p1.y - p0.y) * R.y; };

export const tests = {
  // ---------------------------------------------------------------- C on ball: REDLINE
  // near the arc, a defender 5 ft in front: two crossovers, the plant stuns him, the dash goes the side the stick (the
  // intent) says - both sides - and the shot leaves; the other moves are on the 3 s global cooldown
  async redlineStunsDashesShoots() {
    const one = (side) => court({ ball: true, at: { d: 24, s: 0 }, others: [{ name: 'D', d: 19, s: 1, team: 1 }, { name: 'B', d: 24, s: -18, team: 1 }] }, async (o) => {
      const { sim, p, L, h, D, B, G } = o;
      const c = rimOf(h), R = (() => { const F = { x: c.x - p.pos.x, y: c.y - p.pos.y }, l = Math.hypot(F.x, F.y); return { x: -F.y / l, y: F.x / l }; })();
      const ev = listen(sim, ['kingnyc:redline', SHOOT_EV.RELEASE]);
      const p0 = { x: p.pos.x, y: p.pos.y };
      const r = L.activate(p, 'a1', { dir: { x: R.x * side, y: R.y * side } });
      let stun = false, far = false, gcd = null;
      sim.run(0.2, () => { if (stunnedBy(D, 'kingnyc.redline')) stun = true; if (stunnedBy(B, 'kingnyc.redline')) far = true; }, NO_STOP);
      gcd = cdOf(L, p, 'a2');
      sim.run(2.2, () => { if (stunnedBy(D, 'kingnyc.redline')) stun = true; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'kingnyc:redline'), dash = ev.find((e) => e.stage === 'dash');
      const moved = dash ? lat(o, p0, dash.to) : 0;
      return { r: r.ok || r.reason, st, stun, far, moved: r3(moved), rel: ev.some((e) => e.type === SHOOT_EV.RELEASE && e.who === p), gcd: r3(gcd), cd: cdOf(L, p, 'a1'), ok: G.ok() };
    });
    const R1 = await one(1), R2 = await one(-1);
    const good = (x, s) => x.r === true && ['cross', 'plant', 'dash', 'shot', 'release'].every((k) => x.st.includes(k)) && x.stun && !x.far && Math.sign(x.moved) === s && Math.abs(x.moved) > 3 && x.rel && x.gcd > GCD.dur - 0.5 && x.gcd <= GCD.dur + 1e-6 && x.cd > 50 && x.ok;
    return { ok: good(R1, 1) && good(R2, -1), R1, R2 };
  },
  async redlineRange() {
    return court({ ball: true, at: { d: 10, s: 0 } }, async (o) => {
      const r = o.L.activate(o.p, 'a1');
      return { ok: !r.ok && r.reason === REDLINE.toast && cdOf(o.L, o.p, 'a1') === 0 && cdOf(o.L, o.p, 'a2') === 0, r: r.reason };
    });
  },
  // ---------------------------------------------------------------- V on ball: COUNTER STEP
  // the defender in front: the wrap around him, he alone is stunned (a second opponent close by is not), the run boost
  async counterStepWraps() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'D', d: 21.5, s: 0, team: 1 }, { name: 'B', d: 27, s: 6, team: 1 }] }, async (o) => {
      const { sim, p, L, h, D, B, G, pl } = o;
      const run0 = P('move.run', p);
      const ev = listen(sim, ['kingnyc:counterStep']);
      const r = L.activate(p, 'a2');
      let stun = false, other = false, boost = 0;
      sim.run(0.9, () => { if (stunnedBy(D, 'kingnyc.counterStep')) stun = true; if (stunnedBy(B, 'kingnyc.counterStep')) other = true; boost = Math.max(boost, P('move.run', p) / run0); }, NO_STOP);
      ev.off();
      const c = rimOf(h), past = D2(p.pos, c) < D2(D.pos, c);
      const st = stages(ev, 'kingnyc:counterStep');
      const ok = r.ok && ['turn', 'wrap', 'out'].every((k) => st.includes(k)) && stun && !other && past && Math.abs(boost - COUNTER.speed) < 1e-6 && !!p.ball && G.ok() && cdOf(L, p, 'a1') > 0;
      return { ok, r: r.ok || r.reason, st, stun, other, past, boost: r3(boost), ball: !!p.ball, guard: G.brief(), a1: r3(cdOf(L, p, 'a1')) };
    });
  },
  // (request 14 F-C: with nobody in front the step runs into open space; meeting nobody refunds the cooldown)
  async counterStepOpenSpace() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'B', d: 30, s: 9, team: 1 }] }, async (o) => {
      const r = o.L.activate(o.p, 'a2');
      o.sim.run(1.0, null, NO_STOP);
      return { ok: r.ok && cdOf(o.L, o.p, 'a2') === 0 && !!o.p.ball, r: r.ok || r.reason };
    });
  },
  // ---------------------------------------------------------------- V off ball: CLASH
  // the QTE through play.challenge (the AI's seeded 'skill' policy; aiHit pinned for the test): a hit with the handler in
  // reach steals it and dashes away; a miss trips him (the shared ankle-break) and the handler keeps it
  async clashSteals() {
    const keep = CLASH.aiHit; CLASH.aiHit = 1;
    try {
      return await court({ at: { d: 30, s: 0 }, others: [{ name: 'H', d: 20, s: 2, team: 1, ball: true }] }, async (o) => {
        const { sim, p, L, H, G, pl } = o;
        const ev = listen(sim, ['kingnyc:clash', 'challenge:open', 'challenge:end']);
        const r = L.activate(p, 'a2');
        sim.run(2, null, NO_STOP);
        ev.off();
        const st = stages(ev, 'kingnyc:clash'), q = ev.find((e) => e.stage === 'qte');
        const ok = r.ok && ev.some((e) => e.type === 'challenge:open') && q?.outcome === 'success' && CLASH.keys.includes(q?.key) && st.includes('steal') && !!p.ball && !H.ball && !anklesOf(p) && G.ok() && pl.challenge.list().length === 0;
        return { ok, r: r.ok || r.reason, st, key: q?.key, holder: o.holder(), guard: G.brief() };
      });
    } finally { CLASH.aiHit = keep; }
  },
  async clashFailTrips() {
    const keep = CLASH.aiHit; CLASH.aiHit = 0;
    try {
      return await court({ at: { d: 30, s: 0 }, others: [{ name: 'H', d: 20, s: 2, team: 1, ball: true }] }, async (o) => {
        const { sim, p, L, H, G } = o;
        const none = await court({ at: { d: 30, s: 0 } }, async (o2) => o2.L.activate(o2.p, 'a2'));
        const ev = listen(sim, ['kingnyc:clash', EV.ANKLE]);
        const r = L.activate(p, 'a2');
        let fell = false;
        sim.run(2.4, () => { if (anklesOf(p)) fell = true; }, NO_STOP);
        ev.off();
        const st = stages(ev, 'kingnyc:clash'), f = ev.find((e) => e.stage === 'fail');
        const ok = !none.ok && none.reason === CLASH.toastNone && r.ok && st.includes('fail') && !st.includes('steal') && f?.why === 'missed the key' && fell && !!H.ball && G.ok() && cdOf(L, p, 'a2') > 50;
        return { ok, none: none.reason, r: r.ok || r.reason, st, why: f?.why, fell, holder: o.holder() };
      });
    } finally { CLASH.aiHit = keep; }
  },
  // the counterplay: the handler dribbles through the burst - his dribble frames hold, a hit key still trips the
  // stealer (protected)
  async clashDribbleFrames() {
    const keep = CLASH.aiHit; CLASH.aiHit = 1;
    try {
      return await court({ at: { d: 30, s: 0 }, others: [{ name: 'H', d: 16, s: 0, team: 1, ball: true }] }, async (o) => {
        const { sim, p, L, H, G } = o;
        const ev = listen(sim, ['kingnyc:clash']);
        const r = L.activate(p, 'a2');
        let n = 0;
        sim.run(2, () => { if (H.ball && !o.pl.actions.is(H, ACT.DRIBBLE) && n < 3) { const d = o.pl.actions.start(H, ACT.DRIBBLE, { dir: { x: 0, y: 1 } }); if (d.ok) n++; } }, NO_STOP);
        ev.off();
        const f = ev.find((e) => e.stage === 'fail');
        return { ok: r.ok && n > 0 && f?.why === 'protected' && !!H.ball && G.ok(), r: r.ok || r.reason, why: f?.why ?? null, dribbles: n, st: stages(ev, 'kingnyc:clash') };
      });
    } finally { CLASH.aiHit = keep; }
  },
  // ---------------------------------------------------------------- the global cooldown
  // after one move every other move of the kit waits GCD.dur (shown as an ordinary cooldown), then is ready again;
  // the move used keeps its own 60 s
  async globalCooldown() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'D', d: 21.5, s: 0, team: 1 }] }, async (o) => {
      const { sim, p, L } = o;
      const r = L.activate(p, 'a2');
      sim.run(0.1, null, NO_STOP);
      const a1 = cdOf(L, p, 'a1'), st = L.abilities.stateOf(p, { id: 'kingnyc.clash', cooldown: 60 });
      const clash = L.state(p).slots.a2.cd;
      const tooSoon = L.check(p, 'a1');
      sim.run(GCD.dur + 0.1, null, NO_STOP);
      const after = cdOf(L, p, 'a1');
      const ok = r.ok && a1 > GCD.dur - 0.2 && a1 <= GCD.dur && !tooSoon.ok && after === 0 && clash > 50;
      return { ok, a1: r3(a1), after, counter: r3(clash), tooSoon: tooSoon.reason, st: !!st };
    });
  },
  // ---------------------------------------------------------------- awakened: LIBERTY DRIVE -> LIBERTY FLOATER
  // the drive, the follow-up in C, the big floater: the defender beside him is knocked down, the ball leaves on its high
  // arc; a floater from his own half is refused ("Wrong side of court!")
  async libertyDriveFloater() {
    return team({ ball: true, at: { d: 27, s: 0 } }, async (o) => {
      const { sim, p, L, pl, pos, G } = o;
      const aw = o.awaken();
      const q = o.opps[0], qa = pos({ d: 15, s: 2.5 });
      place(sim, q, qa.x, qa.y, 0);
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['kingnyc:libertyDrive', 'kingnyc:libertyFloater', SHOOT_EV.RELEASE, 'play:ragdoll.start']);
      const r1 = L.activate(p, 'a1');
      sim.run(0.5, null, NO_STOP);
      const fu = p.anime?.slots?.a1?.followup?.id ?? null;
      const r2 = L.activate(p, 'a1');
      let maxZ = 0;
      sim.run(2.6, () => { maxZ = Math.max(maxZ, p.z || 0); }, NO_STOP);
      ev.off();
      const d = stages(ev, 'kingnyc:libertyDrive'), f = stages(ev, 'kingnyc:libertyFloater'), hop = ev.find((e) => e.stage === 'hop');
      const rel = ev.find((e) => e.type === 'kingnyc:libertyFloater' && e.stage === 'release');
      const ok = aw.ok && r1.ok && fu === 'kingnyc.libertyFloater' && r2.ok && d.includes('drive') && d.includes('set') && ['gather', 'hop', 'release'].every((k) => f.includes(k))
        && (hop?.victims || []).includes(q) && !!rel && rel.odds >= 0.65 && maxZ > 2 && L.abilities.usesLeft(p, 'kingnyc.libertyDrive') === 0 && G.ok();
      return { ok, aw: aw.ok || aw.reason, r1: r1.ok || r1.reason, fu, r2: r2.ok || r2.reason, d, f, knocked: (hop?.victims || []).map((x) => x.name), rel: rel ? { odds: rel.odds, made: rel.made, pts: rel.pts } : null, maxZ: r3(maxZ), guard: G.brief() };
    });
  },
  async floaterWrongSide() {
    return team({ ball: true, at: { d: 27, s: 0 } }, async (o) => {
      const { sim, p, L, pos } = o;
      o.awaken();
      const r1 = L.activate(p, 'a1');
      sim.run(0.45, null, NO_STOP);
      const back = pos({ d: 60, s: 0 });
      place(sim, p, back.x, back.y, 0);
      sim.run(0.05, null, NO_STOP);
      const r2 = L.activate(p, 'a1');
      return { ok: r1.ok && !r2.ok && r2.reason === FLOATER.toastSide, r1: r1.ok || r1.reason, r2: r2.reason };
    });
  },
  // ---------------------------------------------------------------- awakened: LIBERTY CROWN
  // off the ball: 30 s of run and dribble speed, the crown on his head (a form prop), a warning each of the last five
  // seconds, then everything off
  async libertyCrown() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 40, s: 0, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, Q } = o;
      const aw = o.awaken();
      sim.run(3.4, null, NO_STOP);
      pl.ball.transfer(p, Q, 'test', { force: true });
      sim.run(0.05, null, NO_STOP);
      const run0 = P('move.run', p), dr0 = P('dribble.speedMul', p);
      const ev = listen(sim, ['kingnyc:libertyCrown']);
      const r = L.activate(p, 'a1');
      sim.run(0.4, null, NO_STOP);
      const on = { run: r3(P('move.run', p) / run0), dribble: r3(P('dribble.speedMul', p) / dr0), form: pl.forms.has(p, 'kingnyc.crown') };
      sim.run(CROWN.dur, null, NO_STOP);
      ev.off();
      const warns = ev.filter((e) => e.stage === 'warn').map((e) => e.left), off = ev.find((e) => e.stage === 'off');
      const after = { run: r3(P('move.run', p) / run0), form: pl.forms.has(p, 'kingnyc.crown'), st: o.kingStatuses().filter((x) => x === 'kingnyc.crown').length };
      const ok = aw.ok && r.ok && Math.abs(on.run - CROWN.run) < 1e-3 && Math.abs(on.dribble - CROWN.dribble) < 1e-3 && on.form && JSON.stringify(warns) === '[5,4,3,2,1]' && !!off && off.toast === CROWN.toastOff
        && after.run === 1 && !after.form && after.st === 0 && L.abilities.usesLeft(p, 'kingnyc.libertyCrown') === 0;
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, on, warns, off: off?.toast ?? null, after };
    });
  },
  // ---------------------------------------------------------------- awakened B: CLUTCH
  // at the arc, a defender in front: the hesitation, three dribbles, the cross with his moment slowed, his ankles go,
  // the step back behind the arc and the three (+3); refused with nobody in front
  async clutchThree() {
    return team({ ball: true, at: { d: 22, s: 0 } }, async (o) => {
      const { sim, p, L, pl, pos, G } = o;
      const aw = o.awaken();
      const none = L.activate(p, 'a3');
      const q = o.opps[0], qa = pos({ d: 17, s: 0.5 });
      place(sim, q, qa.x, qa.y, 0);
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['kingnyc:clutch', SHOOT_EV.RELEASE, SHOOT_EV.SCORED]);
      const s0 = o.score();
      const r = L.activate(p, 'a3');
      let slowed = false, fell = false;
      sim.run(4, () => { if (pl.time.all().some((x) => x.who === q || x.p === q)) slowed = true; if (anklesOf(q)) fell = true; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'kingnyc:clutch'), bounces = ev.filter((e) => e.stage === 'bounce').length, shot = ev.find((e) => e.stage === 'shot');
      const ok = aw.ok && !none.ok && none.reason === CLUTCH.toastNone && r.ok && ['hesi', 'cross', 'ankle', 'shot', 'release', 'score'].every((k) => st.includes(k)) && bounces === CLUTCH.bounces
        && slowed && fell && shot?.D > 23.75 && o.score() - s0 === CLUTCH.pts && pl.reserve.list().length === 0 && G.ok();
      return { ok, aw: aw.ok || aw.reason, none: none.reason, r: r.ok || r.reason, st, bounces, slowed, fell, D: shot?.D, dScore: o.score() - s0, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- T: LIBERTY
  // the caps; inside the arc his ordinary jump shot is converted to the floater (a hop, its own arc: rec 'libertyZone'),
  // and he may drift in the air; outside the arc the same shot stays an ordinary jump shot
  async libertyZoneFloater() {
    const one = (d) => court({ ball: true, at: { d, s: 0 } }, async (o) => {
      const { sim, p, L, pl, h } = o;
      const dr0 = P('dribble.speedMul', p), lg0 = P('layup.gather', p);
      L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const caps = { dribble: r3(P('dribble.speedMul', p) / dr0), layup: r3(P('layup.gather', p) / lg0) };
      const ev = listen(sim, ['kingnyc:liberty', SHOOT_EV.RELEASE]);
      const c = rimOf(h);
      const b = pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true });
      let maxZ = 0;
      sim.run(2.5, () => { maxZ = Math.max(maxZ, p.z || 0); }, NO_STOP);
      ev.off();
      const rel = ev.find((e) => e.type === SHOOT_EV.RELEASE && e.who === p);
      return { z: z.ok || z.reason, b: b.ok || b.buffered || b.reason, caps, st: stages(ev, 'kingnyc:liberty'), kind: rel?.rec?.anime ?? rel?.rec?.cat ?? null, maxZ: r3(maxZ) };
    });
    const inside = await one(14), outside = await one(26);
    const ok = inside.z === true && Math.abs(inside.caps.dribble - LIBERTY.dribble) < 1e-3 && Math.abs(inside.caps.layup - LIBERTY.layup) < 1e-3
      && ['float.gather', 'float.hop', 'float.release'].every((k) => inside.st.includes(k)) && inside.kind === null && inside.maxZ > 1.5
      && !outside.st.some((k) => k.startsWith('float.')) && outside.kind !== 'libertyZone' && outside.kind != null;
    return { ok, inside, outside };
  },
  // ---------------------------------------------------------------- freedom
  async freedom() {
    return court({ ball: true, at: { d: 25, s: -4 } }, async (o) => {
      const { sim, p, L, G } = o;
      const r = L.activate(p, 'a1'); sim.run(2.5, null, NO_STOP);
      const keys = Object.keys(L.state(p).slots);
      const ok = r.ok && keys.every((k) => ['a1', 'a2', 'a3', 'awaken', 'zone'].includes(k)) && G.ok();
      return { ok, redline: r.ok || r.reason, keys };
    });
  },
  // ---------------------------------------------------------------- determinism
  async determinism() {
    const runOnce = () => team({ seed: 21, ball: true, at: { d: 24, s: 3 } }, async (o) => {
      const { sim, p, L, pos } = o;
      const q = o.opps[0], qa = pos({ d: 19, s: 3 });
      place(sim, q, qa.x, qa.y, 0);
      const ev = listen(sim, ['kingnyc:redline', 'kingnyc:clash', SHOOT_EV.RELEASE, SHOOT_EV.SCORED, 'challenge:end']);
      const trace = [];
      let f = 0;
      L.activate(p, 'a1');
      sim.run(2.5, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z || 0), r3(q.pos.x), r3(q.pos.y)]); }, NO_STOP);
      // Clash: the opponent with the ball, the seeded key and QTE
      sim.play.ball.restart(q, { why: 'test' }); const qb = pos({ d: 30, s: 0 }); place(sim, q, qb.x, qb.y, 0);
      const pa = pos({ d: 40, s: 0 }); place(sim, p, pa.x, pa.y, 0);
      sim.run(3.2, null, NO_STOP);
      L.activate(p, 'a2');
      sim.run(2, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z || 0)]); }, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, e.key ?? null, e.outcome ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events > 5, a, b };
  },
  async noLeaks() {
    return team({ ball: true, at: { d: 22, s: 0 } }, async (o) => {
      const { sim, p, L, pl, pos } = o;
      const q = o.opps[0];
      const all = () => sim.world.athletes.flatMap((a) => o.kingStatusesOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      o.awaken();
      const qa = pos({ d: 17, s: 0.5 });
      place(sim, q, qa.x, qa.y, 0);
      sim.run(0.05, null, NO_STOP);
      const cr = L.activate(p, 'a3'); sim.run(0.6, null, NO_STOP);
      out.clutch = cr.ok || cr.reason;
      out.midR = pl.reserve.list().length; out.midT = pl.time.all().length;
      L.meters.endAwaken(p, 'test');
      sim.run(4, null, NO_STOP);
      out.awaken = { statuses: all(), R: pl.reserve.list().length, time: pl.time.all().length };
      L.meters.add(p, 'zone', 1); const zr = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      out.zoneOn = all().length; out.zr = zr.ok || zr.reason;
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      out.zone = { statuses: all(), mods: sim.world.athletes.reduce((n, a) => n + pl.mods.list(a).length, 0) };
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), runs: (p.anime?.runs || []).filter((r) => !r.done).length, time: pl.time.all().length, ch: pl.challenge.list().length, forms: pl.forms.all().length };
      L.equip(p, 'kingnyc'); sim.run(0.1, null, NO_STOP);
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all(), R: pl.reserve.list().length };
      const ok = out.clutch === true && out.midR === 1 && out.awaken.statuses.length === 0 && out.awaken.R === 0 && out.awaken.time === 0 && out.zoneOn > 0
        && out.zone.statuses.length === 0 && out.zone.mods === 0 && out.leave.statuses.length === 0 && out.leave.runs === 0 && out.leave.time === 0 && out.leave.ch === 0 && out.leave.forms === 0
        && out.end.statuses.length === 0 && out.end.R === 0;
      return { ok, ...out };
    });
  },
};
