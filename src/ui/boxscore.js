// A team game on screen (nba-06, spec 05 sections 39-41): while a full-court game is being watched (team/spectate.js),
// a score bug is always on (the teams, the score, the period and its clock, the shot clock, team fouls and the
// penalty, timeouts, the speed), and X opens the box score and the play-by-play. Built like the HUD: DOM panels with
// the game's own pixel text (ui/pixkit.js), redrawn only when what they show has changed.
import { txt, TXT, U } from './pixkit.js';
import { injectStyle } from './widgets.js';

const CSS = () => `
.nb-bug { position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 40; display: flex; gap: 12px; align-items: center;
  padding: 6px 12px; background: rgba(14,12,28,.84); border: 2px solid #0b0a14; box-shadow: 0 2px 0 rgba(0,0,0,.35); pointer-events: none; }
.nb-col { display: flex; flex-direction: column; align-items: center; gap: 3px; }
.nb-team { display: flex; align-items: center; gap: 6px; }
.nb-sw { width: ${Math.round(4 * U)}px; height: ${Math.round(4 * U)}px; border: 1px solid #0b0a14; }
.nb-box { position: fixed; left: 50%; top: 64px; transform: translateX(-50%); z-index: 40; background: rgba(14,12,28,.92); border: 2px solid #0b0a14;
  padding: 8px 10px; display: none; pointer-events: none; max-height: 80vh; overflow: hidden; }
.nb-box.on { display: block; }
.nb-row { display: flex; gap: ${Math.round(3 * U)}px; align-items: center; min-height: ${Math.ceil(8 * U)}px; }
.nb-cell { flex: none; display: flex; justify-content: flex-end; }
.nb-cell.l { justify-content: flex-start; }
.nb-gap { height: ${Math.round(4 * U)}px; }
.nb-help { position: fixed; bottom: 10px; left: 50%; transform: translateX(-50%); z-index: 40; pointer-events: none; opacity: .85; }
`;
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; };
const clockStr = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : s.toFixed(1));
const periodStr = (g) => (g.period <= g.rules.quarters ? `Q${g.period}` : `OT${g.period - g.rules.quarters}`);

export function createBoxScore() {
  injectStyle('ui-nba-box', CSS());
  const bug = el('div', 'nb-bug'), box = el('div', 'nb-box'), help = el('div', 'nb-help');
  help.append(txt('1-4 speed   p pause   x box score   f camera', TXT.faint));
  document.body.append(bug, box, help);
  let lastBug = '', lastBox = '', boxT = 0;
  const cell = (s, w, pal = TXT.white, left = false) => { const c = el('div', left ? 'nb-cell l' : 'nb-cell', txt(s, pal, U, { lower: false })); c.style.width = `${Math.round(w * U)}px`; return c; };
  function paintBug(g, S) {
    const T = g.teams, tint = (i) => T[i].look?.tint || (i ? '#7fb2ff' : '#ffb43c');
    const pen = (i) => (g.ref.penalty(i) ? ' BONUS' : '');
    const side = (i) => {
      const sw = el('div', 'nb-sw'); sw.style.background = tint(i);
      return el('div', 'nb-col', el('div', 'nb-team', sw, txt(T[i].abbr || T[i].name.toUpperCase(), TXT.white, U, { lower: false }), txt(String(g.score[i]), TXT.gold, U * 2, { lower: false })),
        txt(`fouls ${T[i].qFouls || 0}${pen(i)}  to ${T[i].timeouts}`, TXT.faint));
    };
    const st = g.state === 'over' ? 'FINAL' : g.state === 'break' ? `END ${periodStr(g)}` : g.state === 'timeout' ? 'TIMEOUT' : g.state === 'ft' ? 'FREE THROW' : '';
    const mid = el('div', 'nb-col', txt(`${periodStr(g)}  ${clockStr(Math.max(0, g.clock))}`, TXT.white, U, { lower: false }),
      txt(st || `shot ${Math.max(0, Math.ceil(g.shotClock))}`, st ? TXT.teal : TXT.dim, U, { lower: false }),
      txt(S.paused ? 'PAUSED' : S.speed > 1 ? `x${S.speed}` : '', TXT.faint, U, { lower: false }));
    bug.replaceChildren(side(0), mid, side(1));
  }
  function paintBox(g) {
    const b = g.stats.box(), rows = [];
    const W = [62, 18, 18, 28, 26, 26, 20, 20, 20, 20, 16, 16, 22];
    const head = ['', 'MIN', 'PTS', 'FG', '3P', 'FT', 'REB', 'AST', 'STL', 'BLK', 'TO', 'PF', '+-'];
    for (const t of b.teams) {
      rows.push(el('div', 'nb-row', cell(`${t.team.toUpperCase()}  ${t.pts}`, 200, TXT.gold, true)));
      rows.push(el('div', 'nb-row', ...head.map((h, i) => cell(h, W[i], TXT.faint))));
      for (const p of t.players) {
        if (p.min < 0.05 && !p.starter) continue;
        const v = [p.name.toUpperCase().slice(0, 11), p.min.toFixed(0), p.pts, p.fg, p.three, p.ft, p.reb, p.ast, p.stl, p.blk, p.tov, p.pf, (p.pm > 0 ? '+' : '') + p.pm];
        rows.push(el('div', 'nb-row', ...v.map((s, i) => cell(String(s), W[i], i === 0 && p.starter ? TXT.white : TXT.dim, i === 0))));
      }
      rows.push(el('div', 'nb-row', cell(`FG ${t.fg} ${t.fgPct ?? '-'}%  3P ${t.three}  FT ${t.ft}  REB ${t.reb} (${t.oreb} OFF)  AST ${t.ast}  TO ${t.tov}  PACE ${t.pace}`, 300, TXT.faint, true)));
      rows.push(el('div', 'nb-gap'));
    }
    for (const e of g.stats.log.filter((q) => q.k !== 'poss' && q.k !== 'look' && q.k !== 'cut').slice(-8)) rows.push(el('div', 'nb-row', cell(`Q${e.q} ${clockStr(e.clock)}  ${e.score.join('-')}  ${e.text}`, 300, TXT.dim, true)));
    box.replaceChildren(...rows);
  }
  return {
    update(g, S, dt) {
      if (!g) { bug.style.display = box.style.display = help.style.display = 'none'; return; }
      bug.style.display = help.style.display = '';
      const key = [g.score, g.period, Math.ceil(g.clock * (g.clock < 60 ? 10 : 1)), Math.ceil(g.shotClock), g.state, g.teams.map((t) => `${t.qFouls}${t.timeouts}`), S.speed, S.paused].join('|');
      if (key !== lastBug) { lastBug = key; paintBug(g, S); }
      box.classList.toggle('on', !!S.box);
      if (S.box && (boxT -= dt) <= 0) { boxT = 0.5; const k2 = g.stats.log.length + ':' + g.score.join(); if (k2 !== lastBox) { lastBox = k2; paintBox(g); } }
    },
  };
}
