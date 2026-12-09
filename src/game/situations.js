// Situation recognition for the call-outs (game/callouts.js holds the words). Read only from what
// physically happened - the world's events, the bodies, the shot records, the score - and never
// changing any of it: nothing here feeds the moods, the AI or the rules (game/highlights.js keeps the
// handful of moments that do). It answers "what would the people watching shout right now?":
//   the shot itself     green release, splash, from downtown, in your face, step-back, fade, glass,
//                       shooter's roll; euro, reverse, 360, floater, scoop, circus; every dunk by name,
//                       thunder, out of the gym; airball (which way), in-and-out, brick, rim won
//   what came before    off the pump fake, after the ankles, after a combo, a putback, after a steal
//   streaks             heating up / on fire / in the zone, brick city, finally, cooled off, heat check
//   the defense         lockdown (a contested miss stopped), lockdown mode (stops in a row), clutch
//                       stop, the charge, trucked / bodied, bit on the fake, pinned, into the crowd
//   the score           first bucket, tied, lead change, runs, game point, next bucket wins, still
//                       alive, and how it was won (game winner, skunk, comeback, blowout, slam the door)
// Everything goes to Highlights.call(key, by, on, ctx); Highlights decides what shows (one banner per
// moment, the rest as chips, small things as tags over the athlete).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MOVE = { crossover: 'crossover', betweenLegs: 'between-the-legs', behindBack: 'behind-the-back', hesitation: 'hesi', go: 'burst', inout: 'in-and-out', retreat: 'retreat dribble', spin: 'spin' };
const LAY = { euro: 'euro', reverse: 'reverseLay', hop: 'hop', r360: 'spinLay', spinLayup: 'spinLay', floater: 'floater', fingerRoll: 'fingerRoll', scoop: 'scoop', extend: 'extendLay', power: 'powerLay', airLayup: 'airLay', layup: 'layup' };
const JUMP = { stepback: 'stepback', fade: 'fade', turnaround: 'turnaround', pullUp: 'pullUp', sideStep: 'sideStep', air: 'airShot' };
const DUNK = { windmill: 'windmill', tomahawk: 'tomahawk', tomahawk2: 'tomahawk', d360: 'd360', d180: 'd180', betweenLegs: 'betweenLegs', behindBack: 'behindBack', cradle: 'cradle', liberty: 'liberty', reverse: 'reverseDunk', reverse2: 'reverseDunk', backscratcher: 'backscratcher', cockBack: 'cockBack', clutch: 'doubleClutch', switchHands: 'switchHands', standing: 'standing', dropIn: 'dropIn', extend: 'extendDunk', power: 'powerSlam' };
const DIR = { 'airball short': 'way short', 'airball long': 'way long', 'airball left': 'wide left', 'airball right': 'wide right' };
// a release that needed nothing fixing: timing, balance, the gather, the turn - all clean
const DIRTY = /^(timing|off balance|rushed|turning|unplanned|arm hit)/;

export class Situations {
  constructor() { this.reset(); }
  reset() {
    this.ath = new Map();                 // athlete -> { makes, misses, ... } (in a row)
    this.stops = { human: 0, ai: 0 };     // stops in a row, by the defending side
    this.deficit = { human: 0, ai: 0 };   // the most each side has been behind this game
    this.run = { side: null, pts: 0, shown: 0 };
    this.prevScore = null;
    this.bite = null; this.shook = null; this.combo = null; this.offReb = null; this.steal = null; this.picked = -9;
    this.blocks = []; this.heavy = []; this.lastCatch = null; this.defTouch = -9; this.charge = -9;
    this.seenAir = new Map(); this.seenFall = new Map(); this.seenHang = new Map(); this.seenCombo = new Map();
  }
  S(p) { let s = this.ath.get(p); if (!s) this.ath.set(p, (s = { makes: 0, misses: 0 })); return s; }
  side(p) { return p?.isPlayer ? 'human' : 'ai'; }
  moveName(p) { const h = p?.db?.hist; const n = h?.length ? h[h.length - 1].name : null; return MOVE[n] || n || 'move'; }
  // what the HUD badges show over each athlete (hot / cold / lockdown)
  badges(p) { const s = this.ath.get(p) || {}, st = this.stops[this.side(p)] || 0; return { hot: s.makes >= 3 ? s.makes : 0, cold: s.misses >= 3 ? s.misses : 0, lock: st >= 2 ? st : 0 }; }
  // highlights.js tells us about its own moments (ankles, a block...) so later plays can refer back
  note(kind, by, on, t, extra = {}) {
    if (kind === 'ankles' || kind === 'stagger') this.shook = { by, on, t, big: kind === 'ankles' };
    else if (kind === 'picked') this.picked = t;
    else if (kind === 'block') this.blocks.push({ by, on, t, b: extra.b, boarded: !!extra.b?.boarded, done: false });
  }

  frame(world, events, dt, H, env = {}) {
    const t = H.t, m = world.match, ath = m?.players || world.athletes;
    const other = (p) => ath.find((q) => q !== p) || null;
    if (!m) { this.prevScore = null; return; }
    for (const e of events) {
      if (m.involves && !m.involves(e)) continue;
      if (e.k === 'free' && e.why === 'shot' && e.b?.shot) this.released(e, H, other);
      else if (e.k === 'judged' && e.by && !e.rec?.test) this.judged(e, H, other, m, env);
      else if (e.k === 'touch' && e.by && e.holder && e.holder !== e.by && e.kind !== 'brush') this.defTouch = t;
      else if (e.k === 'touch' && (e.kind === 'goaltend' || e.kind === 'interference') && e.by) H.call('goaltend', e.by, other(e.by), {});
      else if (e.k === 'catch') this.lastCatch = { p: e.p, z: e.from?.z ?? 0, air: !e.p.grounded, t };
      else if (e.k === 'contact' && e.grade === 'heavy') this.heavy.push({ a: e.a, b: e.b, t });
      else if (e.k === 'foul') this.foul(e, H, t);
      else if (e.k === 'whistle' && e.kind === 'out of bounds' && e.on) H.call('oob', e.on, other(e.on), {});
      else if (e.k === 'possession') this.possession(e, H, other, m, t, world);
    }
    this.bodies(world, H, other, m, t);
    this.followBlocks(world, H, m, t);
    // the score each side has been behind by (for the comeback)
    const sc = m.score;
    this.deficit.human = Math.max(this.deficit.human, sc.ai - sc.human);
    this.deficit.ai = Math.max(this.deficit.ai, sc.human - sc.ai);
    this.prevScore = { human: sc.human, ai: sc.ai };
    if (this.heavy.length && t - this.heavy[0].t > 2) this.heavy = this.heavy.filter((h) => t - h.t < 2);
  }

  // the human's own jumper leaving the hand: how the release timing was (early / late) - the only
  // feedback before the ball gets there (a clean release says nothing: it has to go in to be green)
  released(e, H) {
    const rec = e.b.shot, by = e.by;
    if (!by?.isPlayer || rec.cat === 'dunk' || rec.cat === 'layup') return;
    if (rec.meterShown) return;                // (the shot meter said it already: render/player-fx.js - meter-01)
    const c = (rec.sig?.causes || []).find((x) => x.startsWith('timing'));
    if (!c) return;
    const ms = +(c.match(/(\d+)ms/)?.[1] || 0), late = c.includes('late');
    H.call(late ? 'releaseLate' : 'releaseEarly', by, null, { lineIdx: ms < 60 ? 0 : ms < 130 ? 1 : 2, ms });
  }

  isGreen(rec, o) {
    // (meter-01: a green is a release let go in its green window on the shot meter - shoot/green.js. Before
    // the meter, a clean swish with a small error counted; that's kept for a shot nobody timed: the AI's)
    if (rec.metered) return !!rec.green;
    if (rec.by?.isPlayer) return false;        // (your tap: the shot's own natural release - no green)
    if (rec.cat === 'dunk' || rec.cat === 'layup' || o.kind !== 'swish') return false;
    if ((rec.sig?.causes || []).some((c) => DIRTY.test(c))) return false;
    const sg = rec.sig || {}, e = rec.e || {};
    const n = Math.hypot((e.s || 0) / Math.max(1e-4, sg.s || 0), (e.a || 0) / Math.max(1e-4, sg.a || 0), (e.side || 0) / Math.max(1e-4, sg.side || 0));
    return n <= 1;
  }

  judged(e, H, other, m, env) {
    const rec = e.rec, by = e.by, on = other(by), o = e.o || {}, made = e.made, t = H.t;
    const st = this.S(by);
    const cat = rec.cat, tech = rec.tech || '', dunk = cat === 'dunk', lay = cat === 'layup', jumper = !dunk && !lay;
    const D = rec.D || 0, three = rec.pts === 3, cov = rec.coverage?.cat || 'open', heavy = cov === 'heavy' || cov === 'smothered';
    const side = this.side(by), os = side === 'human' ? 'ai' : 'human';
    const ctx = { d: Math.round(D), move: this.moveName(by), dunk: rec.dunk?.label || 'the dunk' };
    const call = (key, extra) => H.call(key, by, on, { ...ctx, ...extra });
    const prevMakes = st.makes, prevMisses = st.misses;
    if (made) {
      st.makes++; st.misses = 0;
      const prev = this.prevScore || { human: 0, ai: 0 }, now = m.score, pts = now[side] - prev[side];
      if (pts <= 0) { call('noCount'); return; }                     // (made before clearing: no basket)
      this.stops[os] = 0;
      ctx.score = `you ${now.human} - ${now.ai} AI`;
      if (jumper) {
        if (this.isGreen(rec, o)) call('green');
        if (three && D >= 26.5) call('deepSplash');
        else if (three && o.kind === 'swish') call('splash');
        else if (three) call('three');
        else if (o.kind === 'swish') call('swishTwo');
        if (o.kind?.startsWith('bank') || o.kind === 'rim, glass, in') call('bank');
        if (o.kind === 'rolled in') call('rolledIn');
        if (heavy) call('inYaFace');
        if (JUMP[tech]) call(JUMP[tech]);
        if (prevMakes >= 2 && D >= 24) call('heatCheck', { n: st.makes });
        if (env.raining && three) call('makeItRain');
      } else if (lay) {
        call(LAY[tech] || 'layup');
        if (heavy) call('circus');
        if (rec.wrongFoot) call('wrongFoot');
      } else {
        const dk = rec.dunk || {};
        call(DUNK[dk.tech] || 'dunk');
        if ((dk.power || 0) >= 0.95 && DUNK[dk.tech] !== 'powerSlam') call('powerSlam');
        if ((dk.height || 0) >= 3.2) call('skyDunk', { h: (dk.height || 0).toFixed(1) });
      }
      if (!dunk && rec.hand && by.d?.hand && (rec.hand === 'R' ? 1 : -1) !== by.d.hand) call('weakHand');
      if (this.bite && this.bite.by === by && t - this.bite.t < 3.2) call('fakeScore');
      if (this.shook && this.shook.by === by && t - this.shook.t < 4.5) call('ankleScore');
      else if (this.combo && this.combo.p === by && this.combo.n >= 3 && t - this.combo.t < 3.5) call('comboScore', { n: this.combo.n });
      if (this.offReb && this.offReb.p === by && t - this.offReb.t < 4 && D < 10) call('putback');
      if (this.steal && this.steal.p === by && t - this.steal.t < 10) { call('stealScore'); this.steal = null; }
      if ((by.fatigue?.energy ?? 1) < 0.36) call('onFumes');
      if (on && D < 12) { const dh = (by.d.H || 6.5) - (on.d.H || 6.5); if (dh >= 0.4) call('mismatch'); else if (dh <= -0.4 && !jumper) call('giantSlayer'); }
      if (prevMisses >= 3) call('iceBreaker', { n: prevMisses });
      if (st.makes === 4) call('onFire', { n: st.makes });
      else if (st.makes >= 5 && st.makes % 2 === 1) call('zone', { n: st.makes });
      if ((env.night || 0) > 0.6 && (three || dunk)) call('nightOwl');
      this.scoreContext(by, on, side, os, prev, now, pts, m, rec, call);
    } else {
      st.misses++; st.makes = 0;
      const blocked = this.blocks.some((b) => b.on === by && t - b.t < 3);
      if (!blocked) {
        if (dunk) { if (rec.dunk?.slipped) call('slipDunk'); else if (!rec.dunk?.stuffed) call('missedDunk'); }
        else if (o.kind?.startsWith('airball')) call('airball', { dir: DIR[o.kind] || 'missed everything' });
        else if (o.kind === 'in and out') call('inAndOut');
        else if (lay && !heavy) call('layupMiss');
        else if (o.kind === 'front rim') call('brick');
        else if (o.kind === 'back rim') call('backIron');
        else if (o.kind === 'off the glass') call('glassMiss');
        if (jumper && cov === 'open' && D > 10 && (!on || Math.hypot(on.pos.x - rec.from.x, on.pos.y - rec.from.y) > 7)) call('openMiss');
        if ((rec.sig?.causes || []).some((c) => c.startsWith('tired legs')) && (o.kind === 'front rim' || o.kind === 'airball short')) call('deadLegs');
      }
      if (prevMakes >= 2 && D >= 24) call('heatCheckMiss');
      else if (prevMakes >= 3) call('coolOff');
      if (st.misses >= 3 && st.misses % 2 === 1) call('brickCity', { n: st.misses });
    }
    // what the shooter's man did on this shot (for a "lockdown" if the defense secures it)
    this.lastShot = { by, rec, heavy: heavy || this.blocks.some((b) => b.on === by && t - b.t < 3), t };
  }

  // after a counted basket: what it did to the game
  scoreContext(by, on, side, os, prev, now, pts, m, rec, call) {
    const to = m.rules.to, over = m.poss?.state === 'over';
    // the run: unanswered points
    if (this.run.side === side) this.run.pts += pts; else this.run = { side, pts, shown: 0 };
    if (over) {
      const margin = now[side] - now[os];
      call('win', { s: by.isPlayer ? '' : 's' });
      if (now[os] === 0) call('skunk');
      if (this.deficit[side] >= 4) call('comeback', { n: this.deficit[side] });
      if (prev[side] === prev[os]) call('gameWinner');
      if (rec.cat === 'dunk') call('winDunk');
      if (margin >= 7) call('blowout');
      return;
    }
    if (prev.human === 0 && prev.ai === 0) call('firstBlood');
    if (now[side] === now[os]) call('tied');
    else if (prev[side] < prev[os] && now[side] > now[os]) call('leadChange');
    if (this.run.pts >= 4 && this.run.pts >= this.run.shown + 2 && now[os] < now[side]) { this.run.shown = this.run.pts; call('run', { run: this.run.pts }); }
    if (prev[os] >= to - 1 && prev[os] >= prev[side]) call('savedGP');
    if (now[side] >= to - 1 && now[os] >= to - 1 && now[side] === now[os]) call('nextWins');
    else if (now[side] >= to - 1 && now[side] > now[os]) call('gamePoint');
  }

  possession(e, H, other, m, t, world) {
    const p = e.off, q = other(p), why = e.why || '';
    if (why === 'defensive rebound') {
      // a stop for the side that got it
      const s = this.side(p), sc = m.score, gp = sc[s === 'human' ? 'ai' : 'human'] >= m.rules.to - 1;
      this.stops[s]++;
      const shot = this.lastShot, contested = shot && shot.by === q && t - shot.t < 6 && shot.heavy;
      if (gp) H.call('clutchStop', p, q, {});
      if (contested) H.call('lockdown', p, q, {});
      if (this.stops[s] >= 3 && this.stops[s] % 2 === 1) H.call('lockdownMode', p, q, { n: this.stops[s] });
      if (!gp && !contested) H.call('stop', p, q, {});
      // the box-out: a body battle with the shooter on the way down
      if (this.heavy.some((h) => t - h.t < 2 && (h.a === p || h.b === p)) || (p.wideArms || 0) > 0.2) H.call('boxOut', p, q, {});
      if (q && (q.d.H || 6.5) - (p.d.H || 6.5) >= 0.4) H.call('outReb', p, q, {});
      if (this.lastCatch?.p === p && this.lastCatch.z > 10.3) H.call('skyBoard', p, q, {});
    } else if (why === 'offensive rebound') {
      this.offReb = { p, t };
      H.call('offBoard', p, q, {});
      if (this.lastCatch?.p === p && this.lastCatch.z > 10.3) H.call('skyBoard', p, q, {});
    } else if (why === 'steal') {
      const s = this.side(p); this.stops[s]++;
      this.steal = { p, t };
      if (t - this.picked > 1.5) H.call('steal', p, q, {});
      if (this.stops[s] >= 3 && this.stops[s] % 2 === 1) H.call('lockdownMode', p, q, { n: this.stops[s] });
    } else if (why === 'recovered') H.call('hustle', p, q, {});
    else if (why === 'tie-up') H.call('jumpBall', p, q, {});
    else if (e.state === 'loose' && (why === 'lost' || why === 'stumble') && t - this.defTouch > 0.6) H.call('fumble', p, q, {});
  }

  foul(e, H, t) {
    if (!e.by || !e.victim) return;
    if (e.kind === 'charge') { this.charge = t; H.call('charge', e.victim, e.by, {}); }
    else if (e.severity === 'clear' || e.severity === 'flagrant') H.call('hardFoul', e.by, e.victim, {});
  }

  // the bodies: a defender leaving the floor on a fake, falls after a collision, dribble combos, a hang
  bodies(world, H, other, m, t) {
    const live = m.phase === 'live' || m.phase === 'clear';
    for (const p of m.players || world.athletes) {
      const q = other(p); if (!q) continue;
      // q bit: off the floor while the ball handler is still on it, holding, not shooting
      const air = !q.grounded, wasAir = this.seenAir.get(q) ?? air; this.seenAir.set(q, air);
      if (live && air && !wasAir && (q.vz || 0) > 3 && p.ball && p.grounded && !p.move?.shot && Math.hypot(p.pos.x - q.pos.x, p.pos.y - q.pos.y) < 9) {
        this.bite = { by: p, on: q, t };
        H.call('bit', p, q, {});
      }
      // a fall right after a heavy collision with the other one (ankles - no contact - is highlights')
      const fall = p.bal?.state === 'fall', wasFall = this.seenFall.get(p) ?? fall; this.seenFall.set(p, fall);
      if (fall && !wasFall && this.heavy.some((h) => t - h.t < 0.7 && (h.a === p || h.b === p)) && t - this.charge > 1.2) {
        const pOff = m.poss?.off === p;
        if (!pOff) H.call('trucked', q, p, {}); else H.call('bodied', q, p, {});
      }
      // a dribble combo while guarded (4+ moves in 2.5 s)
      const hist = p.db?.hist || [];
      const n = p.ball ? hist.filter((h) => p.time - h.t < 2.5).length : 0;
      const last = this.seenCombo.get(p) || -9;
      if (n >= 3) this.combo = { p, n, t };
      if (n >= 4 && t - last > 4 && live && Math.hypot(p.pos.x - q.pos.x, p.pos.y - q.pos.y) < 9) { this.seenCombo.set(p, t); H.call('combo', p, q, { n }); }
      // hanging on the rim after a dunk
      const hang = !!p.hangState, wasHang = this.seenHang.get(p) ?? false; this.seenHang.set(p, hang);
      if (hang && !wasHang) H.call('rimHang', p, q, {});
    }
  }

  // what happened to a blocked ball: pinned on the glass, or sent out of the court
  followBlocks(world, H, m, t) {
    for (const k of this.blocks) {
      if (k.done || !k.b) continue;
      const b = k.b, age = t - k.t;
      if (age > 2.5 || b.heldBy) { k.done = true; continue; }
      if (!k.boarded && b.boarded && age < 0.8 && b.z > 7) { k.done = true; H.call('pinned', k.by, k.on, {}); continue; }
      if (!m.inside(b.x, b.y, 1.5)) { k.done = true; H.call('swatOut', k.by, k.on, {}); }
    }
    if (this.blocks.length > 8) this.blocks = this.blocks.filter((k) => t - k.t < 4);
  }
}
