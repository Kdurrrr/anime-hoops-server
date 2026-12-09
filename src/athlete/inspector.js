// Developer-only Athlete Inspector (the dev panel - ` - opens it). Pick an athlete, edit any attribute live, see the
// derived capabilities with the attributes they come from, add test modifiers, and watch WHY the
// dribble brain did what it did (move choice, execution factors, graded outcomes, loss causes).
// Export writes the edited profile out as JSON for athletes/.
import { SCHEMA, GROUPS, MOVE_NAMES } from './schema.js';
import { CAP_LIST } from './athlete.js';
import { PROFILES, profileClone } from './profiles.js';
import { condOf, conditionWhy, conditionReport, requestedBand, BANDS, STAGES } from './condition.js';
import { dstatsSummary } from '../defense/dstats.js';
import { sstatsSummary } from '../shoot/sstats.js';
import { hstatsSummary, ballExposure, handlingPackage } from '../handle/hstats.js';

const CSS = `
#ath{position:fixed;right:12px;bottom:12px;width:430px;max-height:72vh;overflow:auto;background:#0b151cf2;border:2px solid #2d4a55;border-radius:4px;color:#d7e6e8;font:11px/1.35 ui-monospace,Consolas,monospace;padding:8px 10px;z-index:5;display:none}
#ath h3{margin:6px 0 3px;color:#ff7aa2;font-size:11px}
#ath details{margin:2px 0}#ath summary{cursor:pointer;color:#9fc3c9}
#ath .row{display:flex;gap:6px;align-items:center;margin:1px 0}#ath .row label{flex:1;color:#9fc3c9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ath input,#ath select,#ath textarea{background:#14232b;color:#fff;border:1px solid #2d4a55;font:inherit;padding:1px 3px}
#ath input[type=number]{width:62px}#ath textarea{width:100%;height:34px}
#ath button{background:#1e3640;color:#fff;border:1px solid #3d6370;font:inherit;padding:2px 6px;cursor:pointer;margin:1px}
#ath table{border-collapse:collapse;width:100%}#ath td{padding:0 4px;border-bottom:1px solid #1b2d35;vertical-align:top}
#ath .dim{color:#6f8f96}#ath .warn{color:#ffb35a}#ath .g1,#ath .g2{color:#7dffb0}#ath .g3,#ath .g4{color:#ffe14d}#ath .g5,#ath .g6{color:#ff9a4d}#ath .g7,#ath .g8{color:#ff5a7a}
`;

export function initInspector(first, getAthletes = () => [first]) {
  let player = first;              // the athlete being edited (switchable: you or the opponent)
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'ath'; document.body.appendChild(el);
  let open = false, liveEl = null, capEl = null, filter = '';

  const fmt = (v) => (typeof v === 'number' ? (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(3)) : typeof v === 'object' ? JSON.stringify(v) : String(v));
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  function build() {
    const a = player.ath, prof = a.profile;
    const opts = PROFILES.list.map((p) => `<option value="${esc(p.id)}" ${p.id === prof.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
    const who = getAthletes();
    if (!who.includes(player)) player = who[0] || first;
    let html = who.length > 1 ? `<div class="row"><b style="color:#ff7aa2">EDITING</b><select id="ath-who">${who.map((w, i) => `<option value="${i}" ${w === player ? 'selected' : ''}>${esc(w.isPlayer ? 'you' : w.name || 'athlete ' + i)}</option>`).join('')}</select></div>` : '';
    html += `<div class="row"><b style="color:#ff7aa2">ATHLETE</b><select id="ath-pick">${opts}<option value="__custom" ${PROFILES.byId[prof.id] ? '' : 'selected'}>(edited: ${esc(prof.name)})</option></select></div>
      <div class="row"><button id="ath-reset">reset to file</button><button id="ath-export">export JSON</button><button id="ath-copy">copy JSON</button></div>
      <div class="dim">${esc(prof.notes || '')}</div>`;
    const w = PROFILES.warnings[prof.id];
    if (w) html += `<div class="warn">${w.map(esc).join('<br>')}</div>`;
    html += `<h3>LIVE</h3><div id="ath-live"></div>`;
    html += `<h3>ATTRIBUTES <span class="dim">(provisional scales; edits apply instantly)</span></h3>`;
    for (const g of GROUPS) {
      const ids = Object.keys(SCHEMA).filter((id) => SCHEMA[id].group === g);
      html += `<details ${g === 'handling' || g === 'moves' ? '' : ''}><summary>${g} (${ids.length})</summary>`;
      for (const id of ids) {
        const def = SCHEMA[id], raw = prof.attrs[id], val = a.attrs[id];
        const set = raw !== undefined ? '' : ' dim';
        let input;
        if (def.kind === 'side') input = `<select data-attr="${id}"><option value="R" ${val === 1 ? 'selected' : ''}>R</option><option value="L" ${val === -1 ? 'selected' : ''}>L</option></select>`;
        else if (def.kind === 'map') input = `<textarea data-attr="${id}" data-json="1">${esc(JSON.stringify(val || {}))}</textarea>`;
        else if (def.kind === 'tag') input = `<input type="text" data-attr="${id}" data-tag="1" value="${esc(val || '')}" style="width:90px">`;
        else {
          const step = def.kind === 'style' || def.kind === 'ratio' ? 0.01 : def.kind === 'time' ? 5 : 1;
          input = `<input type="number" step="${step}" data-attr="${id}" value="${typeof val === 'number' ? +val.toFixed(3) : val}">`;
        }
        html += `<div class="row" title="${esc(def.desc + (def.unit ? ' (' + def.unit + ')' : '') + (def.reserved ? ' [reserved: not used yet]' : ''))}"><label class="${set}">${id}${def.reserved ? ' *' : ''}</label>${input}</div>`;
      }
      html += `</details>`;
    }
    const unused = a.unusedAttrs();
    if (unused.length) html += `<div class="dim">not used by any capability yet: ${unused.join(', ')}</div>`;
    html += `<h3>MODIFIERS (temporary)</h3><div id="ath-mods"></div>
      <div class="row"><button data-mod="offbalance">+ off balance</button><button data-mod="tired">+ tired hands</button><button data-mod="slick">+ slick ball</button><button data-mod="clear">clear</button></div>`;
    html += `<h3>DERIVED CAPABILITIES</h3><input id="ath-filter" placeholder="filter (e.g. crossover, speed)" value="${esc(filter)}" style="width:100%"><div id="ath-caps"></div>`;
    el.innerHTML = html;
    liveEl = el.querySelector('#ath-live'); capEl = el.querySelector('#ath-caps');

    const whoEl = el.querySelector('#ath-who');
    if (whoEl) whoEl.onchange = (e) => { player = getAthletes()[+e.target.value] || player; build(); };
    el.querySelector('#ath-pick').onchange = (e) => { const p = PROFILES.byId[e.target.value]; if (p) { player.setProfile(profileClone(p)); build(); } };
    el.querySelector('#ath-reset').onclick = () => { const p = PROFILES.byId[prof.id]; if (p) { player.setProfile(profileClone(p)); build(); } };
    el.querySelector('#ath-export').onclick = () => {
      const blob = new Blob([JSON.stringify(a.toJSON(), null, 2)], { type: 'application/json' });
      const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `${a.profile.id || 'athlete'}.json`; link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    };
    el.querySelector('#ath-copy').onclick = () => navigator.clipboard?.writeText(JSON.stringify(a.toJSON(), null, 2));
    el.querySelectorAll('[data-attr]').forEach((inp) => {
      inp.onchange = () => {
        const id = inp.dataset.attr; let v = inp.value;
        if (inp.dataset.json) { try { v = JSON.parse(v); } catch { return; } } else if (inp.dataset.tag) v = String(v).trim(); else if (SCHEMA[id].kind !== 'side') v = parseFloat(v);
        if (typeof v === 'number' && !Number.isFinite(v)) return;
        if (PROFILES.byId[a.profile.id]) a.profile.id = a.profile.id + '-edited';
        player.setStats({ [id]: v });
        renderCaps(); renderMods();
      };
    });
    el.querySelectorAll('[data-mod]').forEach((b) => { b.onclick = () => { testMod(b.dataset.mod); renderMods(); renderCaps(); }; });
    el.querySelector('#ath-filter').oninput = (e) => { filter = e.target.value; renderCaps(); };
    renderCaps(); renderMods(); renderLive();
  }

  function testMod(kind) {
    const a = player.ath;
    if (kind === 'clear') { for (const m of [...a.mods]) a.removeMod(m.id); return; }
    const M = {
      offbalance: { id: 'test-offbalance', source: 'inspector test', caps: { recover: { mul: 0.6 }, stability: { mul: 0.7 } }, life: 8 },
      tired: { id: 'test-tired', source: 'inspector test', caps: { handSpeed: { mul: 0.85 }, handSpeedLive: { mul: 0.85 }, livePeriod: { mul: 1.12 }, accel: { mul: 0.88 } }, life: 15 },
      slick: { id: 'test-slick', source: 'inspector test', caps: { plainPrecision: { mul: 1.8 }, lossPatience: { mul: 0.7 } }, life: 15 },
    }[kind];
    if (M) a.addMod(M);
  }

  function renderMods() {
    const m = el.querySelector('#ath-mods'); if (!m) return;
    const a = player.ath;
    m.innerHTML = a.mods.length ? a.mods.map((x) => `<div>${esc(x.id)} <span class="dim">(${esc(x.source || '')}${x.life != null ? ', ' + x.life.toFixed(1) + 's' : ''}): ${esc(Object.entries(x.caps).map(([k, e]) => `${k}${e.mul != null ? ' x' + e.mul : ''}${e.add != null ? ' +' + e.add : ''}`).join(', '))}</span></div>`).join('') : '<span class="dim">none</span>';
  }

  function renderCaps() {
    if (!capEl) return;
    const a = player.ath, f = filter.trim().toLowerCase();
    const rows = CAP_LIST.filter((c) => !f || c.key.toLowerCase().includes(f) || (c.desc || '').toLowerCase().includes(f) || a.inputsOf(c.key).some((i) => i.toLowerCase().includes(f)))
      .map((c) => {
        const base = a.base[c.key], eff = c.key.startsWith('mv.') ? base : player.d[c.key], modded = typeof eff === 'number' && Math.abs(eff - base) > 1e-9;
        return `<tr title="${esc(c.desc)}"><td>${esc(c.key)}</td><td>${fmt(eff)}${modded ? ` <span class="warn">(${fmt(base)})</span>` : ''} <span class="dim">${esc(c.unit || '')}</span></td><td class="dim">${esc(a.inputsOf(c.key).join(', ') || 'constant')}</td></tr>`;
      });
    capEl.innerHTML = `<table>${rows.join('')}</table>`;
  }

  function renderLive() {
    if (!liveEl || !open) return;
    const p = player, db = p.db, d = p.d, sp = Math.hypot(p.vel.x, p.vel.y);
    const tier = sp < d.tier.jog ? 'walk' : sp < d.tier.run ? 'jog' : sp < d.tier.sprint ? 'run' : 'sprint';
    const mv = p.move?.dribble ? p.move.plan : null;
    let html = `<div>speed ${sp.toFixed(1)} ft/s (${tier}; tiers ${d.tier.jog.toFixed(1)} / ${d.tier.run.toFixed(1)} / ${d.tier.sprint.toFixed(1)}) · control ${d.dribbleControlSpeed.toFixed(1)}${sp > d.dribbleControlSpeed ? ' <span class="warn">OVER</span>' : ''}</div>`;
    html += `<div>hand ${p.dr.hand > 0 ? 'R' : 'L'} ${p.dr.hand !== d.hand ? '<span class="warn">(weak)</span>' : ''} · live ${(db?.live || 0).toFixed(2)} · balance ${(100 - Math.min(100, p.bal.stumble * 100)).toFixed(0)}%</div>`;
    if (db) {
      html += `<div>move <b>${esc(db.info.move)}</b> ${esc(db.info.src || '')} <span class="dim">${esc(db.info.why || '')}</span></div>`;
      if (db.info.cands) html += `<div class="dim">candidates: ${esc(db.info.cands)}</div>`;
      if (mv?.X) html += `<div class="dim">execution: tempo ${mv.X.tempo.toFixed(2)} · precision ${mv.X.precision.toFixed(2)} · width ${mv.X.width.toFixed(2)} · sell ${mv.X.sell.toFixed(2)} · exit ${mv.X.exit.toFixed(2)} · q ${mv.q.toFixed(2)}${mv.comboPen ? ' · combo -' + (mv.comboPen * 100).toFixed(0) + '%' : ''}</div>`;
      const gs = db.grades.slice(-8);
      if (gs.length) html += `<div>outcomes: ${gs.map((g) => `<span class="g${g.g}" title="${esc(g.why)}">${g.g}</span>`).join(' ')}</div><div class="dim">last: ${esc(gs[gs.length - 1].why)}</div>`;
    }
    // the shot: in progress (technique, phase, why) and the last one (release, error and its causes)
    const sc = p.sc, sp2 = p.move?.shot ? p.move.plan : null, rec = sc?.log[sc.log.length - 1];
    if (sp2) html += `<div>shot <b>${esc(sp2.tech)}</b> [${esc(sp2.phase)}] <span class="dim">${esc(sp2.why || '')}${sp2.rhythm ? ' · ' + esc(sp2.rhythm) : ''}</span></div>`;
    if (rec) {
      const o = rec.outcome;
      html += `<div>last shot <b>${esc(rec.tech)}</b> ${rec.cat} ${rec.pts}pt ${rec.D}ft ${rec.hand}${rec.glass ? ' glass' : ''} → ${o ? (o.made ? '<b>made</b>' : 'missed') + ' (' + esc(o.kind) + ')' : 'in the air'}</div>`;
      html += `<div class="dim">release ${rec.relZ}ft · ${rec.held} · error long/short ${(rec.e.s * 100).toFixed(1)}% · arc ${rec.e.a.toFixed(1)}° · side ${rec.e.side.toFixed(1)}°${rec.place && (rec.place.a || rec.place.l) ? ` · placed ${rec.place.a.toFixed(2)}/${rec.place.l.toFixed(2)}ft` : ''}</div>`;
      html += `<div class="dim">why that hard: ${esc(rec.sig.causes.join(' · '))}</div>`;
      if (sc.tally.a2 + sc.tally.a3) html += `<div class="dim">practice: 2s ${sc.tally.m2}/${sc.tally.a2} · 3s ${sc.tally.m3}/${sc.tally.a3}</div>`;
    }
    html += handlingHtml(p);
    html += scoringHtml(p);
    html += defenseHtml(p);
    html += conditionHtml(p);
    liveEl.innerHTML = html;
    drawCondGraph(liveEl.querySelector('#ath-cond-g'), p.cond);
  }

  // ball handling (realism-04): the ball, the hand and the feet right now, the move and why, what the package
  // allows, the AI's read of its defender and its reasons, and the handling statistics (observed / estimated)
  function handlingHtml(p) {
    const d = p.d, w = p.world, m = w?.matchOf ? w.matchOf(p) : w?.match, def = m?.other ? m.other(p) : null;
    const sp = Math.hypot(p.vel.x, p.vel.y), top = p.cond?.perf?.vAvail, db = p.db, dr = p.dr, fw = p.fw;
    let h = `<h3>HANDLING</h3><div>speed ${sp.toFixed(1)} ft/s of ${(Number.isFinite(top) ? top : d.runSpeed * 1.09).toFixed(1)} · dribble control to ${d.dribbleControlSpeed.toFixed(1)} · moves clean to ${d.moveControlSpeed.toFixed(1)} · accel ${Math.hypot(p.acc?.x || 0, p.acc?.y || 0).toFixed(0)} ft/s² · balance ${(1 - (p.bal?.stumble || 0)).toFixed(2)}</div>`;
    if (p.ball) {
      const ex = def ? ballExposure(p, def) : 0;
      h += `<div>ball: ${dr.hand > 0 ? 'right' : 'left'} hand${dr.hand === d.hand ? '' : ' <span class="warn">(weak)</span>'} · ${esc(dr.phase)} · ${p.ball.z.toFixed(2)} ft up · exposure ${(ex * 100).toFixed(0)}%${db?.live > 0.25 ? ' · live' : ''}${dr.chase ? ' · <span class="warn">chasing it</span>' : ''}</div>`;
      if (db) h += `<div class="dim">move <b>${esc(db.info.move || '-')}</b> ${esc(db.info.src || '')} · ${esc(db.info.why || '')}${db.info.cands ? ' · tried ' + esc(db.info.cands) : ''} · chain ${db.chainLoad()} · buffered ${db.gest.buffer.filter((e) => !e.used).length}${db.lastGrade ? ' · last catch ' + db.lastGrade.g + ' (' + esc(db.lastGrade.why) + ')' : ''}</div>`;
    }
    if (fw && fw.state !== 'none') h += `<div class="dim">footwork: ${esc(fw.state)}${fw.state === 'held' ? ` · ${fw.moving ? 'steps after the gather ' + fw.steps : 'pivot ' + (fw.pivot == null ? 'either foot' : fw.pivot > 0 ? 'right foot' : 'left foot')}` : ''}${fw.dribbled ? ' · has dribbled' : ''}${fw.calls.length ? ' · last: ' + esc(fw.calls[fw.calls.length - 1].kind + ' (' + fw.calls[fw.calls.length - 1].why + ')') : ''}</div>`;
    const P = handlingPackage(p);
    h += `<div class="dim">package: practiced ${esc(P.practiced.join(' ') || '-')} · favourite ${esc(P.favourite || '-')} · drives ${esc(P.driveSide)} · weak hand ${(P.weak * 100).toFixed(0)} · combos ${esc(P.combos)} · height ${esc(P.height)} · rhythm ${P.rhythmS.toFixed(2)} s</div>`;
    const O = p.ctrl?.constructor?.name === 'AIBrain' ? p.ctrl.off : null;
    if (O?.read) h += `<div class="dim">AI read: ${esc(O.read)}${O.pick ? ' → <b>' + esc(O.pick) + '</b>' : ''}${O.rejected ? ' · rejected ' + esc(O.rejected) : ''}</div>`;
    const S = hstatsSummary(p), o = S.observed, e = S.estimated;
    if (o.secs > 0) h += `<div class="dim">stats: ${o.secs}s with it · ${o.dribbles} dribbles (${S.derived.dribblesPerPoss ?? '-'}/poss) · weak hand ${S.derived.weakHandPct ?? 0}% · ${o.moves} moves (worked ${e.movesWorked ?? '-'}%) · clean catches ${S.derived.cleanCatchPct ?? '-'}% · fumbles ${o.fumbles} (recovered ${o.recovered}) · steals suffered ${o.stealsSuffered} · deflected ${o.deflectedOff} · max ${o.maxSpeed} ft/s · separation ${e.sepFt} ft · overcommits ${e.overcommitsInduced} · energy ${o.energy}${Object.keys(o.violations).length ? ' · violations ' + esc(JSON.stringify(o.violations)) : ''}</div>`;
    return h;
  }

  // scoring (realism-03): range, power, the last shot's physics, and the shooting statistics / shot chart
  function scoringHtml(p) {
    const d = p.d, sh = d.shot, S = sstatsSummary(p), rec = p.sc?.log?.[p.sc.log.length - 1];
    let h = `<h3>SCORING</h3><div>range: comfortable ${(0.8 * sh.range).toFixed(1)} ft · reliable ${sh.range.toFixed(1)} · extended ${(1.15 * sh.range).toFixed(1)} · release power ${(sh.vmax || 0).toFixed(1)} ft/s (heave ${((sh.vmax || 0) * 1.22).toFixed(1)})</div>`;
    if (rec?.power) h += `<div class="dim">last shot: needed ${rec.power.need ?? '-'} ft/s of ${rec.power.vmax} · ${esc(rec.power.mode)} · ${rec.pts}pt (${rec.three ? 'feet behind the line' : 'inside / on the line'}) · from ${rec.D} ft · release ${rec.relZ} ft · contest ${rec.coverage?.score ?? 0}</div>`;
    h += `<div class="dim">stats: FG ${S.fg} (${S.fgPct ?? '-'}%) · 3P ${S.three} · eFG ${S.efg ?? '-'}% · ${S.pts} pts · open ${S.open} / contested ${S.contested} · fresh ${S.fresh} / tired ${S.tired} · strong ${S.strongHand} / weak ${S.weakHand} · avg release ${S.avgRelease ?? '-'} ft · longest ${S.maxDist} (made ${S.maxDistMade}) · heaves ${S.heaves}</div>`;
    if (Object.keys(S.byFamily).length) h += `<div class="dim">by family: ${esc(Object.entries(S.byFamily).map(([k, v]) => k + ' ' + v).join(' · '))}</div>`;
    return h;
  }

  // defense (realism-02): what this defender is doing and why, what its body can reach, the K state, and the
  // defensive statistics - so a defender standing still (or a block that shouldn't have happened) can be
  // traced to its cause: the decision, the read of the ball, the reach, or the input
  function defenseHtml(p) {
    const w = p.world, m = w?.matchOf ? w.matchOf(p) : w?.match, d = p.d, D = d.def || {};
    const ctl = p.ctrl, brain = ctl?.constructor?.name === 'AIBrain' ? ctl : ctl?.assist || null, I = brain?.info || {};
    const role = m?.poss ? m.poss.role(p) : 'practice';
    const reach = (d.shoulderZ ?? 4.9) + (d.armLen ?? 2.4) + (d.shrug ?? 0.35), rise = Math.pow(d.jumpVel ?? 14, 2) / 64;
    const opp = m?.other ? m.other(p) : null, ball = opp?.ball || null;
    let h = `<h3>DEFENSE <span class="dim">${esc(role)}${p.defAssign ? ' · assigned ' + esc(p.defAssign.kind) : ''}</span></h3>`;
    if (brain) h += `<div>${ctl === brain ? 'AI' : 'K assist'}: <b>${esc(I.state || '-')}</b> <span class="dim">${esc(I.why || '')}${I.gap ? ' · gap ' + I.gap.toFixed(1) + ' ft (' + esc(I.mode || '') + ')' : ''}</span></div>`;
    if (I.jump) h += `<div class="dim">jump read: trigger ${I.jump.trigger} · shooting ${I.jump.shooting} · eager ${I.jump.eager} · fakes seen ${I.jump.fakeH}</div>`;
    const cr = p._crowd;
    if (cr) h += `<div class="dim">ball handler idle ${cr.idle.toFixed(1)} s · ball exposure ${(cr.exposed * 100).toFixed(0)}% · crowding ${(cr.k * 100).toFixed(0)}% (appetite ${(D.crowd ?? 0).toFixed(2)})</div>`;
    h += `<div>reach: arm ${d.armLen.toFixed(2)} ft · standing ${reach.toFixed(2)} ft · in a jump now ${(reach + rise).toFixed(2)} ft${ball ? ' · ball at ' + ball.z.toFixed(2) + ' ft, ' + Math.hypot(ball.x - p.pos.x, ball.y - p.pos.y).toFixed(1) + ' ft away' : ''}</div>`;
    h += `<div class="dim">reaction lag ${(D.lag ?? 0).toFixed(2)} s · swipe ${(D.swipe ?? 0).toFixed(0)} ft/s · steal ${(D.steal ?? 0).toFixed(2)} · block ${(D.block ?? 0).toFixed(2)} (timing sd ${(D.blockTiming ?? 0).toFixed(3)} s) · gamble ${(D.gambleK ?? 0).toFixed(2)} · bite ${(D.bite ?? 0).toFixed(2)} · slide x${(d.slideMul ?? 0).toFixed(2)} · stance ${(D.stanceDrop ?? 0).toFixed(2)} ft</div>`;
    const K = ctl?.info?.k;
    if (K) h += `<div>K: ${K.down ? '<b>held</b> ' + K.t.toFixed(2) + ' s' : 'up'} · assist ${K.assist ? '<b>on</b>' + (K.manual ? ' (your feet)' : '') : 'off'} · rearm ${K.lock ? '<span class="warn">locked until released</span>' : 'ready'} · suppressed ${K.suppressed || 0} frames</div>`;
    const S = dstatsSummary(p);
    h += `<div class="dim">stats: ${S.steals} stl / ${S.stealAttempts} reaches (${S.stealTouchPct ?? '-'}% touched) · ${S.deflections} defl · ${S.blocks} blk / ${S.blockAttempts} · ${S.contests} contests (avg ${S.avgContest}) · opp FG ${S.oppFG ?? '-'}% · ${S.fouls} fouls · ${S.defRebounds} dreb · est: beaten ${S.estimated.beaten}, recovered ${S.estimated.recovered}, positioned ${S.estimated.positionedPct ?? '-'}%, gambles ${S.estimated.gambles}</div>`;
    return h;
  }

  // the physical condition (athlete/condition.js): every layer, what the body can give, why it's tired,
  // what it's choosing to do, and a 60 s graph (store / its ceiling / legs / exhaustion / breath / demand)
  function conditionHtml(p) {
    if (!p.d.cond) return '';
    const c = condOf(p), P = c.perf, R = conditionReport(p), st = c.stats, pc = (x) => (x * 100).toFixed(0) + '%';
    let h = `<h3>CONDITION <span class="dim">${esc(STAGES[c.look.stage])} (look ${c.look.tired.toFixed(2)})</span></h3>`;
    h += `<div>intensity <b>${esc(BANDS[c.band])}</b> <span class="dim">(asked: ${esc(BANDS[requestedBand(p)])})</span> · ${esc(c.act)} · demand ${c.D.toFixed(2)} cs · effort ${pc(c.effort)}${c.strain > 0.02 ? ' <span class="warn">straining ' + pc(c.strain) + '</span>' : ''}</div>`;
    h += `<div>immediate ${pc(c.imm)} <span class="dim">/ ceiling ${pc(c.cap)}</span> · heart ${pc(c.hr)} · breath ${pc(c.breath)} (${(c.look.breathHz * 60).toFixed(0)}/min)</div>`;
    h += `<div>legs ${pc(c.legs)} · upper ${pc(c.upper)} · core ${pc(c.core)} · exhaustion ${pc(c.exh)} · mind ${pc(c.mental)} · warm ${pc(c.ready)} · water ${pc(c.hyd)}</div>`;
    h += `<div>can give: top ${R.topSpeed.toFixed(1)} ft/s (${pc(R.speedPct)}) · holds ${P.vSus.toFixed(1)} · jump ${pc(P.jumpK)} (${R.maxJumpFt.toFixed(2)} ft) · accel ${pc(P.accelK)} · focus ${pc(P.focus)}${P.risk > 0.2 ? ' · <span class="warn">footing risk ' + pc(P.risk) + '</span>' : ''}</div>`;
    if (c.paceWhy) h += `<div class="dim">effort choice: ${esc(c.paceWhy)}</div>`;
    if (c.lastRest) h += `<div class="dim">last rest: ${esc(c.lastRest.kind)} (${esc(c.lastRest.stage)}, ${(c.t - c.lastRest.t).toFixed(0)}s ago)</div>`;
    h += `<div class="dim">why: ${esc(conditionWhy(p).join(' · ') || 'fresh')}</div>`;
    h += `<div class="dim">session: ${(st.dist.walk + st.dist.jog + st.dist.run + st.dist.sprint).toFixed(0)} ft (sprint ${st.dist.sprint.toFixed(0)}) · ${st.sprints} sprints · top ${st.maxSpeed.toFixed(1)} · ${st.jumps} jumps (${st.maxJumps} max) · ${st.dunks} dunks · ${st.accels} bursts · ${st.cuts} cuts · over ${st.overT.toFixed(0)}s · sprints asked ${st.pace.asked}, saved ${st.pace.conserved}</div>`;
    const mod = p.ath.mods.find((m) => m.id === 'fatigue');
    if (mod) h += `<div class="dim">modifiers: ${esc(Object.entries(mod.caps).map(([k, e]) => k + ' x' + e.mul.toFixed(3)).join(' '))}</div>`;
    h += `<canvas id="ath-cond-g" width="400" height="70" style="width:100%;height:70px;background:#06101a;margin-top:2px"></canvas><div class="dim">— store <span style="color:#7dffb0">■</span> ceiling <span style="color:#3c8f66">■</span> legs <span style="color:#ff9a4d">■</span> exhaustion <span style="color:#ff5a7a">■</span> breath <span style="color:#7ab8ff">■</span> demand/3 <span style="color:#ffe14d">■</span></div>`;
    return h;
  }
  function drawCondGraph(cv, c) {
    if (!cv || !c?.hist?.length) return;
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, n = c.hist.length;
    g.clearRect(0, 0, W, H);
    const cols = ['#7dffb0', '#3c8f66', '#ff9a4d', '#ff5a7a', '#7ab8ff', '#ffe14d'];
    for (let k = 0; k < 6; k++) {
      g.strokeStyle = cols[k]; g.lineWidth = k === 0 ? 2 : 1; g.beginPath();
      for (let i = 0; i < n; i++) { const v = k === 5 ? c.hist[i][5] / 3 : k === 0 ? c.hist[i][0] : k === 1 ? c.hist[i][1] : k === 2 ? c.hist[i][2] : k === 3 ? c.hist[i][3] : c.hist[i][4]; const x = W - (n - 1 - i) * (W / 240), y = H - 2 - v * (H - 4); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
  }

  setInterval(() => { if (open) { renderLive(); if (player.ath.mods.length) renderMods(); } }, 250);
  return {
    toggle() { open = !open; el.style.display = open ? 'block' : 'none'; if (open) build(); },
    refresh() { if (open) build(); },
    get open() { return open; },
  };
}
void MOVE_NAMES;
