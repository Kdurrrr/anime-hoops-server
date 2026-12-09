// The anime game's dev panel (spec s.18): `=` opens it (or anime.html?dev=1). Developer-only: it turns the layer's
// DEV switch on while open (force / refill / resetCooldowns refuse otherwise) and off when closed, so ordinary games
// never see a forced roll. There's no networking here, so nothing else can reach it.
//
//   STYLE      equip any Style on you (and any of its Zones); the rival's Style
//   METERS     refill Awakening / Zone, reset cooldowns, INF (refill + reset every frame)
//   FORCE      each Style's dev.forces: the next roll of that stream gives that value (Lucky Dash, Winning JACKPOT...)
//   RIVAL      AI on / stand still; put them on you (a defender between you and the rim) or on the ball
//   BALL       to you / to the rival / loose at your feet; you to a spot (rim, paint, wing 3, corner 3, top 3,
//              half court, your own half)
//   VIEW       slow motion (1, 1/2, 1/4, 1/10); overlays: targeting areas, collision volumes, statuses over heads,
//              the ability state (slots, meters, runs, flags) live in the panel
//   QUALITY    the fx settings (fx/quality.js): low / medium / high, reduced motion, reduced flashes, shake
//   ABILITY    (directive 10 s.19) put any of your Style's abilities (awakened ones too) on C for one use; +/- a slot's
//              shared uses (Star Drive's count); steal the rival's last move (THIEF); lift the rival's / your
//              suppressions (the disconnect / unequip cleanup path); the inspect lines: everyone's move history, each
//              suppression and its time left, the play layer's modifiers and planning hold, fx particle counts, crater
//              ages / lifetimes, the running cinematic and who is in it
// The multiplayer page has no such panel: there the server decides and a client sends inputs only; its F8 panel
// (ui/net/dev.js) shapes that client's own network (latency, jitter, loss, reorder), never the game.
//
// It changes the game only through the Styles layer's own API (layer.dev, layer.engine) and the page's
// (anime.setStyle, anime.setRivalStyle), so what it tests is what plays.
import { U, TXT, txt, mixHex } from '../../ui/pixkit.js';
import { pixelText } from '../../render/pixelfont.js';
import { listStyles, listZones, getAbility, getStyle, listAbilities, DEV } from '../core/index.js';
import { Q, setFx } from '../fx/quality.js';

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
`;
const SLOW = [1, 0.5, 0.25, 0.1];

export function installDevPanel(anime) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = document.createElement('div'); root.className = 'adev off'; document.body.appendChild(root);
  const S = { on: false, slow: 1, inf: false, stand: false, target: true, volumes: false, heads: true, state: true, inspect: true, rivalStyle: null, msg: '', msgT: 0 };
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
  const SPOTS = {
    rim: (h) => ({ x: h.x + h.dir * 4, y: h.y + 1 }),
    paint: (h) => ({ x: h.x + h.dir * 11, y: h.y + 4 }),
    'top 3': (h) => ({ x: h.x + h.dir * 26, y: h.y }),
    'wing 3': (h) => ({ x: h.x + h.dir * 18.5, y: h.y - 18 }),
    'corner 3': (h) => ({ x: h.x + h.dir * 3, y: h.y + 22.4 }),
    'half court': (h) => ({ x: h.x + h.dir * 41.5, y: h.y }),
    'own half': (h) => ({ x: h.x + h.dir * 62, y: h.y - 6 }),
  };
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
  const forceList = (p) => getStyle(p?.anime?.style?.id)?.dev?.forces || p?.anime?.style?.dev?.forces || [];

  // ---------------------------------------------------------------- the page's hooks (installed once)
  const H = anime.hooks;
  H.freeze.push(() => (S.on ? S.slow : 1));
  H.inputs.push((world) => {
    const L = layer(), p = you();
    if (S.on && S.inf && L && p?.anime?.style) { L.dev.refill(p, 'both', 1); L.dev.resetCooldowns(p); }
    const q = rival();
    if (S.on && S.stand && q) world.frameInputs.set(q, { dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false, walk: false, hold: false, protect: false });
  });
  const PPF = anime.engine.PPF;
  const circle = (ctx, x, y, r, col, dots = true) => {
    ctx.fillStyle = col; const n = Math.max(24, Math.round(r * PPF * 0.9));
    for (let i = 0; i < n; i++) { if (dots && i & 1) continue; const a = i / n * Math.PI * 2; ctx.fillRect(Math.round((x + Math.cos(a) * r) * PPF), Math.round((y + Math.sin(a) * r) * PPF), 1, 1); }
  };
  H.draw.ground.push((ctx) => {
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
      for (const a of anime.world.athletes) circle(ctx, a.pos.x, a.pos.y, a.bodyR ?? 1, '#9affb0', false);
      for (const b of anime.balls) circle(ctx, b.x, b.y, 0.4, '#ffb070', false);
      for (const h of anime.hoops) circle(ctx, h.x, h.y, 0.75, '#ff6a6a', false);
    }
    // a Style's own overlays (fields, zones of control): style.dev.draw(ctx, p, layer, PPF)
    if ((S.target || S.volumes) && L) for (const a of anime.world.athletes) { const d = a.anime?.style?.dev?.draw; if (d) d(ctx, a, L, PPF); }
  });
  H.draw.air.push((ctx) => {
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
  });
  H.frame.push((dt) => { if (S.msgT > 0) { S.msgT -= dt; if (S.msgT <= 0) draw(); } if (S.on && S.state) live(dt); });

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
      btn('inf', () => { S.inf = !S.inf; }, S.inf)));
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
      btn('ai', () => { S.stand = false; }, !S.stand), btn('stand', () => { S.stand = true; }, S.stand),
      btn('on you', guardYou), btn('none', () => { anime.setRivalStyle(null); S.rivalStyle = null; }, !q?.anime?.style)),
    row(...styles.map((s) => btn(s.name, () => { anime.setRivalStyle(s.id); S.rivalStyle = s.id; }, q?.anime?.style?.id === s.id, s.palette?.main))));
    kids.push(head('ball'), row(btn('to you', () => ballTo(p)), btn('to rival', () => ballTo(q)), btn('drop', () => { const h = E()?.holderOf?.(); if (h) E().dropBall(h, { vx: 0, vy: 0, vz: 2 }, 'dev'); })));
    kids.push(head('you to'), row(...Object.entries(SPOTS).map(([k, f]) => btn(k, () => { const h = hoopOf(), pt = f(h); moveTo(p, pt.x, pt.y, h); }))));
    kids.push(head('view'), row(...SLOW.map((v) => btn(v === 1 ? 'x1' : `x${v}`, () => { S.slow = v; }, S.slow === v))),
      row(btn('targets', () => { S.target = !S.target; }, S.target), btn('volumes', () => { S.volumes = !S.volumes; }, S.volumes),
        btn('statuses', () => { S.heads = !S.heads; }, S.heads), btn('state', () => { S.state = !S.state; }, S.state)));
    kids.push(head('quality'), row(...['low', 'medium', 'high'].map((k) => btn(k, () => setFx({ quality: k }), Q.quality === k))),
      row(btn('calm motion', () => setFx({ reducedMotion: !Q.reducedMotion }), Q.reducedMotion), btn('calm flashes', () => setFx({ reducedFlash: !Q.reducedFlash }), Q.reducedFlash),
        btn('shake', () => setFx({ shake: Q.shake ? 0 : 1 }), !!Q.shake)));
    if (S.msgT > 0) kids.push(txt(S.msg.toLowerCase(), TXT.gold || TXT.white));
    if (S.state) { stateBox = el('st'); lastText = ''; kids.push(head('state'), stateBox); live(1); } else stateBox = null;
    root.replaceChildren(...kids);
  }
  const panel = {
    get on() { return S.on; },
    get slow() { return S.on ? S.slow : 1; },
    open() { S.on = true; DEV.on = true; root.classList.remove('off'); draw(); },
    close() { S.on = false; DEV.on = false; S.slow = 1; S.inf = false; S.stand = false; root.classList.add('off'); },
    toggle() { if (S.on) panel.close(); else panel.open(); },
    redraw: draw,
    S,
  };
  return panel;
}
