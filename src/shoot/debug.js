// Development overlay for shots (G toggles debug). Drawn in world space (camera transform set):
// the ideal flight (dotted), what the ball actually did (solid), the aim point, the release point,
// and the takeoff footprints. Nothing here exists in normal play.
import { PPF, HZ } from '../config.js';
import { rect, line } from '../pixel.js';
import { RIM_Z } from '../config.js';
import { needHeight, dunkWindow, bodyState } from '../dunk/reach.js';

const P = (x, y, z) => ({ x: x * PPF, y: (y - z * HZ) * PPF });

export function drawShotDebug(ctx, player, balls) {
  const sc = player.sc, rec = sc?.log[sc.log.length - 1];
  drawDunkDebug(ctx, player);
  if (!rec) return;
  // ideal path (what a perfect release from that exact point would have done)
  if (rec.idealPath) for (let i = 0; i < rec.idealPath.length; i += 2) { const q = P(rec.idealPath[i].x, rec.idealPath[i].y, rec.idealPath[i].z); rect(ctx, q.x, q.y, 1, 1, '#7dfcff'); }
  // actual path of that ball
  const b = balls.find((fb) => fb.shot === rec);
  const tr = b?.trail || rec.trail;
  if (tr) for (let i = 1; i < tr.length; i++) { const a = P(tr[i - 1].x, tr[i - 1].y, tr[i - 1].z), c = P(tr[i].x, tr[i].y, tr[i].z); line(ctx, a.x, a.y, c.x, c.y, rec.outcome ? (rec.outcome.made ? '#7dff8a' : '#ff6b6b') : '#ffe36b', 1); }
  // aim point and release point
  const A = P(rec.aim.x, rec.aim.y, rec.aim.z); rect(ctx, A.x - 1, A.y, 3, 1, '#ff4fd8'); rect(ctx, A.x, A.y - 1, 1, 3, '#ff4fd8');
  const R = P(rec.R.x, rec.R.y, rec.R.z); rect(ctx, R.x - 1, R.y - 1, 3, 3, '#ffffff');
  // takeoff spot (decides 2 or 3)
  const F = P(rec.from.x, rec.from.y, 0); rect(ctx, F.x - 2, F.y, 5, 1, rec.pts === 3 ? '#ffd23f' : '#9fd1ff');
}

// HUD lines (debug on): the shot in progress / the last one
export function shotHud(player) {
  const sc = player.sc; if (!sc) return '';
  const m = player.move?.shot ? player.move.plan : null, rec = sc.log[sc.log.length - 1];
  let s = '';
  if (m) s += `shot    ${m.tech} [${m.phase}]\n  ${String(m.why).slice(0, 34)}\n`;
  if (rec) {
    const o = rec.outcome, ide = rec.ideal;
    s += `last    ${rec.tech} ${rec.cat} ${rec.pts}pt ${rec.D}ft ${rec.hand}\n`;
    s += `  rel ${rec.relZ}ft ${rec.held} t${rec.tRel}/${rec.tPref}\n`;
    if (ide) s += `  v ${ide.speed.toFixed(1)} ${(ide.elev * 57.3).toFixed(0)}deg in ${(ide.entry * 57.3).toFixed(0)}deg\n`;
    s += `  err s${(rec.e.s * 100).toFixed(1)}% a${rec.e.a.toFixed(1)} side${rec.e.side.toFixed(1)}\n`;
    s += `  sig ${(rec.sig.s * 100).toFixed(2)}% ${rec.sig.a.toFixed(1)} ${rec.sig.side.toFixed(2)}\n`;
    for (const c of rec.sig.causes.slice(1, 4)) s += `   ${c.slice(0, 32)}\n`;
    if (o) s += `  => ${o.made ? 'MADE' : 'miss'}: ${o.kind}\n`;
  }
  return s;
}

// Dunks: the reach envelope along the flight (highest the palm can be over the rim at each moment;
// green where it clears what the dunk needs), the need line at the rim, the slam / release points,
// the grips while hanging.
function drawDunkDebug(ctx, player) {
  const m = player.move?.shot ? player.move.plan : null;
  if (!m || m.family !== 'dunk') return;
  const h = m.hoop, hands = m.hands || 1;
  const win = m.win || (player.ball && !player.grounded ? dunkWindow(player, h, bodyState(player), hands) : null);
  const need = needHeight(hands);
  const N0 = P(h.x - 0.9, h.y, need), N1 = P(h.x + 0.9, h.y, need);
  line(ctx, N0.x, N0.y, N1.x, N1.y, '#ffb347', 1);
  if (win?.samples) for (const q of win.samples) {
    if (!Number.isFinite(q.maxPalm)) continue;
    const a = P(q.x, q.y, Math.min(q.maxPalm, RIM_Z + 2));
    rect(ctx, a.x, a.y, 1, 1, q.ok ? '#7dff8a' : '#8a8f9a');
  }
  if (m.slamPt) { const S = P(m.slamPt.x, m.slamPt.y, m.slamPt.z); rect(ctx, S.x - 1, S.y, 3, 1, '#ff4fd8'); rect(ctx, S.x, S.y - 1, 1, 3, '#ff4fd8'); }
  if (m.releasePt) { const R = P(m.releasePt.x, m.releasePt.y, m.releasePt.z); rect(ctx, R.x - 1, R.y - 1, 3, 3, '#ffffff'); }
  if (m.hang) for (const g of m.hang.pivot().g) { const G2 = P(g.x, g.y, g.z); rect(ctx, G2.x - 1, G2.y - 1, 3, 3, '#ffd23f'); }
}

// HUD lines for a dunk in progress, and the rim
export function dunkHud(player, hoops) {
  const m = player.move?.shot ? player.move.plan : null;
  let s = '';
  if (m?.family === 'dunk') {
    s += `dunk    ${m.tech || '...'} [${m.phase}] ${m.foot}${m.feet ? ' ' + m.feet + 'ft' : ''}
  ${String(m.why).slice(0, 34)}
`;
    if (m.win) s += `  window ${m.win.t0?.toFixed(2) ?? '-'}..${m.win.t1?.toFixed(2) ?? '-'}s spare ${m.sel?.spare?.toFixed(2) ?? '-'}ft
`;
    if (m.cands) s += `  ${String(m.cands).slice(0, 34)}
`;
    if (m.hang) s += `  hang ${m.hang.t.toFixed(2)}s pull ${Math.round(m.hang.peak)}lb
`;
  }
  const h = hoops.reduce((a, b) => (b.tilt > a.tilt || Math.abs(b.load || 0) > Math.abs(a.load || 0) ? b : a), hoops[0]);
  if (h && (h.tilt > 0.005 || !h.latched)) s += `rim     ${(h.tilt * 57.3).toFixed(1)}deg ${h.latched ? 'latched' : 'RELEASED'} load ${Math.round((h.load || 0) / Math.max(0.3, h.arm(h.x + h.dir * 0.75)))}lb
`;
  const rec = player.sc?.log[player.sc.log.length - 1];
  if (rec?.cat === 'dunk' && rec.dunk) s += `  last dunk wow ${rec.wow ?? '-'} head ${rec.dunk.head}ft${rec.dunk.hang ? ' hung' : ''}
`;
  return s;
}
