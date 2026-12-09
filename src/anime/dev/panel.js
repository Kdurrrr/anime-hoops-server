// The anime game's dev panel (spec s.18): `=` opens it (or anime.html?dev=1). Developer-only: it turns the layer's
// DEV switch on while open (force / refill / resetCooldowns refuse otherwise) and off when closed, so ordinary games
// never see a forced roll. There's no networking here, so nothing else can reach it.
//
//   STYLE      equip any Style on you (and any of its Zones); the rival's Style
//   METERS     refill Awakening / Zone, or set either to 0 / 25 / 50 / 75 %; reset cooldowns; INF (refill + reset
//              every frame); dribble charges 0 / 1 / 2 / full (the play layer's; there is no stamina in this game)
//   FORCE      each Style's dev.forces: the next roll of that stream gives that value (Lucky Dash, Winning JACKPOT...)
//   RIVAL      AI on / stand still / press (hard, tight, eager reaches) / steal (reaches through play.input whenever
//              you hold the ball near); put them on you (a defender between you and the rim) or on the ball
//   BALL       to you / to the rival / loose at your feet; THROW a loose ball from 2 ft in front of you at a height
//              (1 / 4 / 8 / 12 ft) and a velocity (still, straight up, to the rim, away, a fast pass)
//   PLACE      you, the rival or a team-mate to a spot (rim, paint, wing 3, corner 3, top 3, half court, own half)
//   MATCH      1v1 / 2v2 / 3v3 / 5v5 now (no reload); the map (court / beach / forest) reloads with ?stage=
//   TIME       pause, one frame, slow motion (1, 1/2, 1/4, 1/10)
//   CINEMATIC  the running live cinematic: pause, a frame back / on, seek on its timeline bar; replay the last one
//   LOOK       presentation switches (fx/quality.js DEVFX, never saved, never read by gameplay): aura, particles,
//              trails, lighting, distortion, camera, sound, debris, craters
//   VIEW       overlays: targeting areas, collision volumes (+ steal reach, block radius, the ball and the hand it
//              hangs on), statuses over heads, the ability state (slots, meters, runs, flags) live in the panel
//   QUALITY    the fx settings (fx/quality.js): low / medium / high, reduced motion, reduced flashes, shake
//   SCENARIOS  (s.22) pick one of your Style's abilities: A-J sets that scene in this game (open court, opponent
//              ahead / side / behind, steal attempt, defensive special, boundary, during a dribble, no resources,
//              interrupted); RUN presses it (the real key) in each and lists the answer; anime.devlab.* in the console
//   ABILITY    (directive 10 s.19) put any of your Style's abilities (awakened ones too) on C for one use; +/- a slot's
//              shared uses (Star Drive's count); steal the rival's last move (THIEF); lift the rival's / your
//              suppressions (the disconnect / unequip cleanup path); the inspect lines: everyone's move history, each
//              suppression and its time left, the play layer's modifiers and planning hold, fx particle counts, crater
//              ages / lifetimes, the running cinematic and who is in it
// The multiplayer page has no such panel: there the server decides and a client sends inputs only; its F8 panel
// (ui/net/dev.js) shapes that client's own network (latency, jitter, loss, reorder), never the game.
//
// It changes the game only through the Styles layer's own API (layer.dev, layer.engine) and the page's
// (anime.setStyle, anime.setRivalStyle), so what it tests is what plays. The request 14 s.22 controls live in
// dev/devlab.js (anime.devlab), which the console, tools/anime-campaign.py --devlab and the tests drive too.
import { U, TXT, txt, mixHex } from '../../ui/pixkit.js';
import { pixelText } from '../../render/pixelfont.js';
import { listStyles, listZones, getAbility, getStyle, listAbilities, DEV } from '../core/index.js';
import { Q, setFx } from '../fx/quality.js';
import { createDevLab, SPOT_NAMES, FX_KEYS, RIVAL_MODES } from './devlab.js';

const px = (v) => `${(v * U).toFixed(3)}px`;
const CSS = `
.adev{position:fixed;right:${px(4)};top:${px(4)};bottom:${px(4)};width:min(${px(150)},38vw);z-index:9;overflow-y:auto;overflow-x:hidden;
  background:rgba(8,7,18,.9);box-shadow:inset 0 0 0 ${px(1)} rgba(236,235,247,.18);padding:${px(4)};display:flex;flex-direction:column;gap:${px(3)};pointer-events:auto}
.adev.off{display:none}
.adev .h{margin-top:${px(2)}}
.adev .r{display:flex;flex-wrap:wrap;gap:${px(2)}}
.adev .b{padding:${px(1)} ${px(2)};background:rgba(34,30,58,.95);box-shadow:inset 0 0 0 ${px(1)} rgba(236,235,247,.14);cursor:pointer}
.adev .b:hover{background:rgba(52,46,88,.95)}
.adev .b.on{background:var(--k,#4a3f8a);box-shadow:inset 0 0 0 ${px(1)} rgba(255,255,255,.5)}
.adev .st{display:flex;flex-direction:column;gap:${px(1)}}
.adev .tl{position:relative;flex:1;min-width:${px(60)};height:${px(4)};background:rgba(34,30,58,.95);box-shadow:inset 0 0 0 ${px(1)} rgba(236,235,247,.14);cursor:pointer}
.adev .tf{position:absolute;left:0;top:0;bottom:0;background:#7fd6ff}
`;
const SLOW = [1, 0.5, 0.25, 0.1];

export function installDevPanel(anime) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = document.createElement('div'); root.className = 'adev off'; document.body.appendChild(root);
  const S = { on: false, inf: false, target: true, volumes: false, heads: true, state: true, inspect: true, rivalStyle: null, msg: '', msgT: 0,
    who: 'you', ballZ: 4, ballV: 'still', scAb: null, scRes: [], scBusy: false };
  const lab = createDevLab(anime);
  const layer = () => anime.layer || null;
  const you = () => anime.player;
  const game = () => anime.match;
  const rival = () => game()?.opponent || null;
  const E = () => layer()?.engine || null;
  const say = (m) => { S.msg = m; S.msgT = 2.5; };

  // ---------------------------------------------------------------- building blocks
  const el = (cls, ...kids) => { const d = document.createElement('div'); d.className = cls; d.append(...kids); return d; };
  const btn = (label, fn, on = false, col = null) => {
    const b = el('b' + (on ? ' on' : ''), txt(label, on ? TXT.white : TXT.dim));
    if (col && on) b.style.setProperty('--k', mixHex(col, '#000000', 0.3));
    b.onclick = (e) => { e.stopPropagation(); try { fn(); } catch (err) { say(String(err.message || err)); window.__reportError?.(err, 'dev'); } draw(); };
    return b;
  };
  const head = (s) => el('h', txt(s, TXT.gold || TXT.white));
  const row = (...k) => el('r', ...k);

  // ---------------------------------------------------------------- actions
  const hoopOf = () => { const g = game(), p = you(); return (g?.team ? g.hoopOf(p) : g?.hoop) || anime.hoops[0]; };
  function moveTo(p, x, y, face = null) {
    const e = E(), f = face ? Math.atan2(face.y - y, face.x - x) : null;
    if (e?.blink) e.blink(p, x, y, { anywhere: true, stop: true, face: f });
    else { p.pos.x = x; p.pos.y = y; p.vel.x = p.vel.y = 0; if (f != null) p.facing = p.bodyFacing = f; }
  }
  function ballTo(p) {
    if (!p || p.ball) return;
    const e = E(), h = e?.holderOf?.();
    if (h && h !== p && e.steal) { const r = e.steal(h, p, { anyPhase: true, teammate: true, shooting: true, how: 'dev' }); if (!r.ok) say(`no: ${r.reason}`); return; }
    const b = e?.looseBalls?.()[0] || anime.balls.find((q) => !q.heldBy);
    if (b && e?.grab) { const r = e.grab(p, b, { anyPhase: true, how: 'dev' }); if (!r.ok) say(`no: ${r.reason}`); return; }
    say('no ball to give');
  }
  function guardYou() {
    const p = you(), q = rival(), h = hoopOf(); if (!p || !q) return say('no rival');
    const dx = h.x - p.pos.x, dy = h.y - p.pos.y, l = Math.hypot(dx, dy) || 1;
    moveTo(q, p.pos.x + dx / l * 4.5, p.pos.y + dy / l * 4.5, p.pos);
  }
  // (directive 10 s.19) one use of any ability on C: awakened ones get a full Awakening first so their gates pass
  function forceAbility(p, ab) {
    const L = layer(); if (!L || !p?.anime?.style) return say('no style on you');
    if (ab.kind === 'awakened' || ab.kind === 'ultimate' || ab.requires?.awakened) { L.dev.refill(p, 'awaken', 1); if (!L.state(p)?.awaken?.active) L.activate(p, 'awaken', {}); }
    const O = L.abilities.override(p, 'a1', ab.id, { uses: 1, tag: 'dev' });
    say(O ? `c: ${ab.name}` : 'refused');
  }
  function stealLast() {
    const L = layer(), p = you(), q = rival(); if (!L?.theft || !q) return say('no rival / no theft api');
    const e = L.history.last(q); if (!e) return say('rival has no move yet');
    const r = L.theft.steal(p, q, e.abilityId, { dev: true }); say(r?.ok ? `stole ${e.abilityId}` : `no: ${r?.reason}`);
  }
  // (s.22) a loose ball from 2 ft in front of you: height S.ballZ, velocity S.ballV (ft/s, in your facing / to the rim)
  const THROWS = { still: [0, 0, 0], up: [0, 0, 14], 'to rim': [1, 0, 6], away: [-1, 0, 4], fast: [2.4, 0, 2] };
  function throwIt() {
    const p = you(), h = hoopOf(), f = p.facing ?? 0, [k, , vz] = THROWS[S.ballV], x = p.pos.x + Math.cos(f) * 2, y = p.pos.y + Math.sin(f) * 2;
    const dx = h.x - x, dy = h.y - y, l = Math.hypot(dx, dy) || 1, sp = 9;
    lab.throwBall({ x, y, z: S.ballZ, vx: dx / l * sp * k, vy: dy / l * sp * k, vz });
  }
  const modeNow = () => game()?.mode || anime.teamGame?.mode || '1v1';
  function startMode(m) {
    if (anime.play && anime.startPlay) anime.startPlay(m);
    else if (m === '1v1') anime.startGame(); else if (m === '5v5') say('5v5 needs ?play=1'); else anime.startTeam(+m[0]);
  }
  const QS = () => new URLSearchParams(location.search);
  const mapNow = () => QS().get('stage') || 'court';
  function goMap(m) { const q = QS(); if (m === 'court') q.delete('stage'); else q.set('stage', m); q.set('dev', '1'); location.search = q.toString(); }
  // the running cinematic's timeline: a bar, click to seek (the live lab's scrub)
  function timeline(C) {
    const bar = el('tl'), fill = el('tf'); bar.appendChild(fill);
    fill.style.width = `${Math.round(Math.min(1, C.T / (C.end || 1)) * 100)}%`;
    bar.onclick = (e) => { e.stopPropagation(); const r = bar.getBoundingClientRect(); lab.seek(((e.clientX - r.left) / r.width) * (C.end || 0)); draw(); };
    return el('r', bar, txt(`${C.id} ${C.T.toFixed(2)}/${C.dur.toFixed(1)}`, TXT.dim));
  }
  async function runAll() {
    if (S.scBusy || !S.scAb) return;
    S.scBusy = true; S.scRes = []; draw();
    try { for (const sc of lab.scenarios(S.scAb)) { if (!sc.relevant) continue; const r = await lab.run(S.scAb, sc.id); S.scRes.push(r); lastText = ''; draw(); } lab.rivalMode('ai'); }
    catch (err) { say(String(err.message || err)); }
    S.scBusy = false; draw();
  }
  const forceList = (p) => getStyle(p?.anime?.style?.id)?.dev?.forces || p?.anime?.style?.dev?.forces || [];

  // ---------------------------------------------------------------- the page's hooks (installed once)
  const H = anime.hooks;
  H.inputs.push((world) => {
    const L = layer(), p = you();
    if (S.on && S.inf && L && p?.anime?.style) { L.dev.refill(p, 'both', 1); L.dev.resetCooldowns(p); }
  });
  const PPF = anime.engine.PPF;
  const circle = (ctx, x, y, r, col, dots = true) => {
    ctx.fillStyle = col; const n = Math.max(24, Math.round(r * PPF * 3.2));        // (about a pixel apart: dots every other one)
    for (let i = 0; i < n; i++) { if (dots && i & 1) continue; const a = i / n * Math.PI * 2; ctx.fillRect(Math.round((x + Math.cos(a) * r) * PPF), Math.round((y + Math.sin(a) * r) * PPF), 1, 1); }
  };
  const overGround = (ctx) => {
    if (!S.on) return;
    const L = layer(), p = you();
    if (S.target && L && p?.anime?.style) {
      const s = L.state(p);
      for (const k of ['a1', 'a2', 'a3']) {
        const v = s?.slots?.[k]; if (!v) continue;
        const ab = getAbility(v.followup ? v.followup.id : v.id), T = ab?.target; if (!T || !Number.isFinite(T.range)) continue;
        const col = k === 'a1' ? '#7fd6ff' : k === 'a2' ? '#ffd34d' : '#ff7ad9';
        circle(ctx, p.pos.x, p.pos.y, T.range, col);
        if (T.cone != null && T.cone < Math.PI) {
          const f = p.facing;
          for (const a of [f - T.cone, f + T.cone]) for (let r = 1; r < T.range; r += 0.6) ctx.fillRect(Math.round((p.pos.x + Math.cos(a) * r) * PPF), Math.round((p.pos.y + Math.sin(a) * r) * PPF), 1, 1);
        }
      }
    }
    if (S.volumes) {
      for (const a of anime.world.athletes) {
        circle(ctx, a.pos.x, a.pos.y, a.bodyR ?? 1, '#9affb0', false);
        // (s.22) the gameplay reaches: the steal range (front x steal.dirMul.front) and the block volume's radius
        const R = lab.reach(a);
        if (R.steal) circle(ctx, a.pos.x, a.pos.y, R.steal, '#ffd34d');
        if (R.blockR) circle(ctx, a.pos.x, a.pos.y, R.blockR, '#ff7ad9');
      }
      for (const b of anime.balls) circle(ctx, b.x, b.y, 0.4, '#ffb070', false);
      for (const h of anime.hoops) circle(ctx, h.x, h.y, 0.75, '#ff6a6a', false);
    }
    // a Style's own overlays (fields, zones of control): style.dev.draw(ctx, p, layer, PPF)
    if ((S.target || S.volumes) && L) for (const a of anime.world.athletes) { const d = a.anime?.style?.dev?.draw; if (d) d(ctx, a, L, PPF); }
  };
  const overAir = (ctx) => {
    // (s.22) the ball's attachment: a line from the hand it hangs on to the ball, a cross on the hand anchor
    if (S.on && S.volumes) {
      const B = lab.ballInfo(), bs = anime.engine.ballScreen;
      if (B?.ball && B.anchor) {
        const a = bs(B.anchor), b = bs(B.ball), n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
        ctx.fillStyle = '#7fd6ff'; for (let i = 0; i <= n; i += 2) ctx.fillRect(Math.round(a.x + (b.x - a.x) * i / n), Math.round(a.y + (b.y - a.y) * i / n), 1, 1);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(a.x) - 2, Math.round(a.y), 5, 1); ctx.fillRect(Math.round(a.x), Math.round(a.y) - 2, 1, 5);
      } else if (B?.ball) { const b = bs(B.ball); ctx.fillStyle = '#ffb070'; ctx.fillRect(Math.round(b.x) - 2, Math.round(b.y) - 2, 5, 1); ctx.fillRect(Math.round(b.x) - 2, Math.round(b.y) + 2, 5, 1); }
    }
    if (!S.on || !S.heads) return;
    const L = layer(); if (!L) return;
    for (const a of anime.world.athletes) {
      const list = L.status?.list?.(a) || []; if (!list.length) continue;
      const P = anime.engine.ballScreen({ x: a.pos.x, y: a.pos.y, z: 9.5 });
      list.slice(0, 4).forEach((s, i) => {
        const c = pixelText(`${String(s.label || s.name || s.id).toUpperCase()} ${Number.isFinite(s.left) ? s.left.toFixed(1) : ''}`, s.cat === 'debuff' || s.cat === 'control' ? ['#ffc0c0', '#ff6a6a'] : ['#c8ffdc', '#4fe39a']);
        ctx.drawImage(c, Math.round(P.x - c.width / 2), Math.round(P.y - 10 - i * 8));
      });
    }
  };
  // the overlays go on top of every other ground / air layer (the stage's floor and the Styles' fields are installed
  // after the panel: kept last, or they paint over the overlays)
  const last = (list, f) => { if (list[list.length - 1] === f) return; const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); list.push(f); };
  last(H.draw.ground, overGround); last(H.draw.air, overAir);
  let seen = '';
  H.frame.push((dt) => {
    if (S.msgT > 0) { S.msgT -= dt; if (S.msgT <= 0) draw(); }
    if (!S.on) return;
    last(H.draw.ground, overGround); last(H.draw.air, overAir);
    if (S.state) live(dt);
    // redraw when something the buttons show changed outside the panel (a Style set from the console, a cinematic
    // starting or ending, the rival's mode, the clock paused)
    const C = lab.cine(), key = `${you()?.anime?.style?.id}|${you()?.anime?.zoneId}|${C ? C.id + (C.paused ? 'p' : '') : ''}|${lab.S.mode}|${lab.time.paused}|${lab.time.slow}|${game()?.mode}`;
    if (key !== seen) { seen = key; draw(); }
  });

  // ---------------------------------------------------------------- the panel
  let stateBox = null, acc = 0, lastText = '';
  function live(dt) {
    acc += dt; if (acc < 0.2 || !stateBox) return; acc = 0;
    const L = layer(), p = you(), s = L && p ? L.state(p) : null, lines = [];
    if (!s) lines.push('no style on you');
    else {
      for (const k of ['a1', 'a2', 'a3']) {
        const v = s.slots[k]; if (!v) continue;
        lines.push(`${k} ${v.followup ? v.followup.name + ' ' + v.followup.left.toFixed(1) + 'S' : v.name} ${v.ready ? 'READY' : v.cd.toFixed(1)}${Number.isFinite(v.usesMax) ? ` ${v.uses}/${v.usesMax}` : ''}${v.active ? ' GO' : ''}`);
        if (v.lastFail) lines.push(`  no: ${v.lastFail.reason}`);
      }
      if (s.awaken) lines.push(`awaken ${s.awaken.active ? 'ON ' + s.awaken.left.toFixed(1) : Math.round(s.awaken.value * 100) + '%'}`);
      if (s.zone) lines.push(`zone ${s.zone.name} ${s.zone.active ? 'ON ' + s.zone.left.toFixed(1) + (s.zone.outcomeName ? ' ' + s.zone.outcomeName : '') : Math.round(s.zone.value * 100) + '%'}`);
      for (const r of s.running) lines.push(`run ${r.id} ${r.phase} ${r.t.toFixed(2)}`);
      const fl = Object.entries(s.flags || {}).filter(([, v]) => v).map(([k]) => k);
      if (fl.length) lines.push(`flags ${fl.join(' ')}`);
      for (const x of s.statuses) lines.push(`${x.label || x.name || x.id} ${Number.isFinite(x.left) ? x.left.toFixed(1) : ''}`);
    }
    const q = rival(), rs = L && q ? L.state(q) : null;
    if (S.inspect && L) inspect(L, lines);
    if (rs) lines.push(`rival ${rs.style.name}: ${rs.statuses.map((x) => x.label || x.name || x.id).join(' ') || '-'}`);
    if (S.inspect) {
      const B = lab.ballInfo();
      if (B) lines.push(`ball ${B.holder ? B.holder + (B.hand ? ' ' + B.hand + ' hand ' + B.gap.toFixed(1) + 'ft' : '') : 'loose'}${B.state ? ' ' + B.state : ''}${B.ball ? ' z ' + B.ball.z.toFixed(1) : ''}${B.flight ? ' flight' : ''}${B.reserved ? ' for ' + B.reserved : ''}`);
      const c = p && lab.charges(p); if (c) lines.push(`charges ${c.n}/${c.max}${c.refillAt != null ? ' back ' + Math.max(0, c.refillAt - layer().now()).toFixed(1) + 's' : ''}`);
      const T = lab.time; if (T.paused || T.slow < 1) lines.push(`time ${T.paused ? 'paused' : 'x' + T.slow}`);
    }
    for (const r of S.scRes) lines.push(`${r.scenario} ${r.verdict}${r.stealTries ? ' reaches ' + r.stealTries : ''}${r.steals ? ' steals ' + r.steals : ''}${r.blocks ? ' blocks ' + r.blocks : ''}`);
    const text = lines.join('|'); if (text === lastText && stateBox.childElementCount) return; lastText = text;
    stateBox.replaceChildren(...lines.map((l) => txt(l.toLowerCase(), TXT.dim)));
  }
  function inspect(L, lines) {
    const nm = (a) => a?.name || a?.anime?.key || '?';
    for (const a of anime.world.athletes) {
      if (!a.anime?.style) continue;
      const h = L.history?.list?.(a, 3) || [];
      if (h.length) lines.push(`moves ${nm(a)}: ${h.map((e) => e.abilityId + (e.result && e.result !== 'ok' ? '(' + e.result + ')' : '')).join(' ')}`);
      for (const x of L.abilities.suppressions?.(a) || []) lines.push(`sealed ${nm(a)} ${x.abilityId} ${Number.isFinite(x.left) ? x.left.toFixed(1) + 's' : ''} by ${nm(x.by)}`);
      const pl = anime.play, mods = pl?.mods?.list?.(a) || [];
      if (mods.length) lines.push(`mods ${nm(a)}: ${mods.map((m) => m.family + (Number.isFinite(m.left) ? ' ' + m.left.toFixed(1) : '')).join(' ')}`);
    }
    const plan = anime.play?.plan?.active?.(); if (plan) lines.push(`plan ${plan.id || plan.kind || ''} ${Number.isFinite(plan.left) ? plan.left.toFixed(1) : ''}`);
    const fx = anime.fx, c = fx?.counts?.(); if (c) lines.push(`fx parts ${c.particles} drop ${c.dropped} auras ${c.auras} trails ${c.trails} ghosts ${c.ghosts}`);
    const dk = fx?.dunk; if (dk?.recs?.length) lines.push(`craters ${dk.recs.map((r) => `${r.age.toFixed(1)}/${(r.cr?.life ?? 0).toFixed(1)}`).join(' ')} (cached ${dk.craters?.size ?? 0})`);
    const cine = anime.anim?.cinePlaying?.(); if (cine) { const w = cine.who; lines.push(`cine ${cine.name || '?'} ${(cine.t ?? 0).toFixed(1)}/${(cine.dur ?? 0).toFixed(1)} cast ${(Array.isArray(w) ? w : w ? [w] : []).map(nm).join(' ') || '-'}`); }
  }
  function draw() {
    if (!S.on) return;
    const L = layer(), p = you(), styles = listStyles(), mine = p?.anime?.style?.id, zone = p?.anime?.zoneId;
    const kids = [txt('dev panel', TXT.white, U * 2), txt('=: close   devs only', TXT.faint)];
    if (!L) kids.push(txt('styles layer not installed', TXT.red || TXT.dim));
    kids.push(head('style'), row(...styles.map((s) => btn(s.name, () => anime.setStyle(s.id), s.id === mine, s.palette?.main))));
    const zs = mine ? listZones(mine) : [];
    if (zs.length) kids.push(head('zone'), row(...zs.map((z) => btn(z.name, () => anime.setStyle(mine, { zone: z.id }), z.id === zone))));
    kids.push(head('meters'), row(
      btn('awaken', () => { L.dev.refill(p, 'awaken', 1); }),
      btn('zone', () => { L.dev.refill(p, 'zone', 1); }),
      btn('cooldowns', () => { L.dev.resetCooldowns(p); }),
      btn('inf', () => { S.inf = !S.inf; }, S.inf)),
    row(txt('awaken', TXT.faint), ...[0, 0.25, 0.5, 0.75].map((v) => btn(`${v * 100}`, () => lab.setMeter(p, 'awaken', v))),
      txt('zone', TXT.faint), ...[0, 0.25, 0.5, 0.75].map((v) => btn(`${v * 100}`, () => lab.setMeter(p, 'zone', v)))));
    if (anime.play) { const c = lab.charges(p); kids.push(row(txt('charges', TXT.faint), ...[0, 1, 2].map((n) => btn(String(n), () => lab.setCharges(p, n), c?.n === n)), btn('full', () => lab.setCharges(p, 99), c && c.n === c.max), txt('no stamina', TXT.faint))); }
    const F = forceList(p), q = rival();
    if (F.length) kids.push(head('force next roll'), row(...F.map((f) => btn(f.label, () => { const who = f.on === 'rival' ? q : p; if (L.dev.force(who, f.key, f.value)) say(`forced: ${f.label}`); else say('force refused'); }))));
    if (mine && L) {
      const abs = listAbilities(mine);
      if (abs.length) kids.push(head('ability on c (1 use)'), row(...abs.map((ab) => btn(ab.name || ab.id, () => forceAbility(p, ab)))));
      const s = L.state(p), ug = ['a1', 'a2', 'a3'].map((k) => s?.slots?.[k]).filter((v) => v?.useGroup);
      if (ug.length) kids.push(head('uses'), row(...ug.flatMap((v) => [btn(`${v.name} +1`, () => L.abilities.refundUse(p, v.useGroup)), btn(`${v.name} -1`, () => L.abilities.spendUse(p, v.useGroup))])));
    }
    if (L) kids.push(head('theft / cleanup'), row(
      btn('steal rival last', stealLast),
      btn('lift rival seals', () => { const q = rival(); if (q) L.cleanupSource(q, 'dev'); }),
      btn('lift your seals', () => { L.abilities.unsuppress(p, null, { why: 'dev' }); }),
      btn('inspect', () => { S.inspect = !S.inspect; }, S.inspect)));
    kids.push(head('rival'), row(
      ...RIVAL_MODES.map((m) => btn(m, () => { const r = lab.rivalMode(m); if (r.note) say(r.note); else if (!r.ok) say(r.reason); }, lab.S.mode === m)),
      btn('on you', guardYou), btn('none', () => { anime.setRivalStyle(null); S.rivalStyle = null; }, !q?.anime?.style)),
    row(...styles.map((s) => btn(s.name, () => { anime.setRivalStyle(s.id); S.rivalStyle = s.id; }, q?.anime?.style?.id === s.id, s.palette?.main))));
    kids.push(head('ball'), row(btn('to you', () => ballTo(p)), btn('to rival', () => ballTo(q)), btn('drop', () => { const h = E()?.holderOf?.(); if (h) E().dropBall(h, { vx: 0, vy: 0, vz: 2 }, 'dev'); })),
      row(txt('height', TXT.faint), ...[1, 4, 8, 12].map((z) => btn(`${z}ft`, () => { S.ballZ = z; }, S.ballZ === z))),
      row(txt('velocity', TXT.faint), ...Object.keys(THROWS).map((k) => btn(k, () => { S.ballV = k; }, S.ballV === k)), btn('throw', throwIt, false, '#ffb070')));
    kids.push(head('place'), row(...['you', 'rival', 'mate'].map((w) => btn(w, () => { S.who = w; }, S.who === w))),
      row(...SPOT_NAMES.map((k) => btn(k, () => { if (!lab.place(S.who, k)) say(`no ${S.who}`); }))));
    kids.push(head('match'), row(...['1v1', '2v2', '3v3', '5v5'].map((m) => btn(m, () => startMode(m), modeNow() === m))),
      row(txt('map (reloads)', TXT.faint), ...['court', 'beach', 'forest'].map((m) => btn(m, () => goMap(m), mapNow() === m))));
    const T = lab.time;
    kids.push(head('time'), row(btn(T.paused ? 'resume' : 'pause', () => lab.pause(!T.paused), T.paused), btn('frame', () => lab.step(1)), ...SLOW.map((v) => btn(v === 1 ? 'x1' : `x${v}`, () => lab.slow(v), T.slow === v))));
    const C = lab.cine();
    kids.push(head('cinematic'), row(btn('replay', () => { if (!lab.replay()) say('nothing to replay'); }),
      ...(C ? [btn(C.paused ? 'play' : 'pause', () => lab.cinePause(!C.paused), C.paused), btn('<', () => lab.seek(Math.max(0, C.T - 1 / 30))), btn('>', () => lab.seek(C.T + 1 / 30))] : [txt('none running', TXT.faint)])));
    if (C) kids.push(timeline(C));
    kids.push(head('look'), row(...FX_KEYS.map((k) => btn(k, () => lab.fx(k, !lab.fxState()[k]), lab.fxState()[k]))));
    kids.push(head('view'),
      row(btn('targets', () => { S.target = !S.target; }, S.target), btn('volumes', () => { S.volumes = !S.volumes; }, S.volumes),
        btn('statuses', () => { S.heads = !S.heads; }, S.heads), btn('state', () => { S.state = !S.state; }, S.state)));
    kids.push(head('quality'), row(...['low', 'medium', 'high'].map((k) => btn(k, () => setFx({ quality: k }), Q.quality === k))),
      row(btn('calm motion', () => setFx({ reducedMotion: !Q.reducedMotion }), Q.reducedMotion), btn('calm flashes', () => setFx({ reducedFlash: !Q.reducedFlash }), Q.reducedFlash),
        btn('shake', () => setFx({ shake: Q.shake ? 0 : 1 }), !!Q.shake)));
    if (mine && L) {
      const abs = lab.abilities(mine);
      if (!abs.some((a) => a.id === S.scAb)) S.scAb = abs[0]?.id || null;
      kids.push(head('scenarios'), row(...abs.map((ab) => btn(ab.name || ab.id, () => { S.scAb = ab.id; S.scRes = []; }, S.scAb === ab.id))));
      if (S.scAb) {
        const list = lab.scenarios(S.scAb);
        kids.push(row(...list.map((sc) => btn(sc.relevant ? sc.id : sc.id.toLowerCase(), () => { const r = lab.setup(sc.id, { ability: S.scAb }); say(`${sc.id} ${sc.name}: on ${r.slot || '-'}`); }, false)),
          btn(S.scBusy ? 'running' : 'run all', runAll, S.scBusy, '#4fe39a')));
      }
    }
    if (S.msgT > 0) kids.push(txt(S.msg.toLowerCase(), TXT.gold || TXT.white));
    if (S.state) { stateBox = el('st'); lastText = ''; kids.push(head('state'), stateBox); live(1); } else stateBox = null;
    root.replaceChildren(...kids);
  }
  const panel = {
    get on() { return S.on; },
    get slow() { return S.on ? lab.time.slow : 1; },
    open() { S.on = true; DEV.on = true; root.classList.remove('off'); draw(); },
    close() { lab.reset(); S.on = false; DEV.on = false; S.inf = false; root.classList.add('off'); },
    toggle() { if (S.on) panel.close(); else panel.open(); },
    redraw: draw,
    S, lab,
  };
  return panel;
}
