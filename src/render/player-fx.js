// Over your own player (controls-01, meter-01), on the call-out layer next to the prompts, in the UI's hi-bit
// pixel art:
//  - the move label: the move you just did, in quiet text over your head for about half a second ("hesi",
//    "cross", "jab", "fade", "euro"...), so you learn what fired. Setup: "show my moves".
//  - the shot meter (meter-01/02, 2K26-style): hold K into a jumper and a curved horn beside you fills up from its
//    point as you rise. Let go at the green near the top. The green block (and its tab) is this release's green
//    window (shoot/green.js) - your rating's, the shot's and the moment's: it shrinks live as a defender closes
//    out. Let go inside it: GREEN - the meter flashes, EXCELLENT, and the shot gets a boost (its release error
//    halved: controller.js). Outside it: slightly / very early or late - and nothing lost, the shooter's own odds.
//    A tap is the shot's own natural release: no meter, no green. Setup: "shot meter".
// main.js calls update(player, callouts, view) every frame (the sound and the rest of a green: game/green-moment.js).
import { U, TXT, txt, canvas, show } from '../ui/pixkit.js';
import { GRADE_TEXT } from '../shoot/green.js';

const px = (v) => `${v * U}px`;
let styled = false;
function style() {
  if (styled) return; styled = true;
  const s = document.createElement('style'); s.id = 'pfx-style';
  s.textContent = `
#pfx-layer{position:absolute;inset:0;pointer-events:none}
.pfx-tag{position:absolute;left:0;top:0;translate:-50% -100%;filter:drop-shadow(0 ${px(1)} 0 rgba(4,3,12,.55));transition:opacity .25s}
.pfx-tag.in{animation:pfx-in .18s steps(3) both}
@keyframes pfx-in{from{opacity:0;transform:translateY(${px(3)})}to{opacity:1;transform:none}}
.pfx-meter{position:absolute;left:0;top:0;translate:-50% -100%;display:flex;flex-direction:column;align-items:center;gap:${px(1)};transition:opacity .2s}
.pfx-meter>canvas{filter:drop-shadow(0 ${px(1)} 0 rgba(4,3,12,.45))}
.pfx-mtext{height:${px(9)};display:flex;align-items:flex-end;white-space:nowrap}
.pfx-mtext.pop{animation:pfx-pop .32s steps(4) both}
@keyframes pfx-pop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.18);opacity:1}100%{transform:scale(1)}}
`;
  document.head.append(s);
}

// what the label calls each move
const DRIBBLE = { crossover: 'cross', betweenLegs: 'between', behindBack: 'behind', hesitation: 'hesi', inout: 'in-out', retreat: 'step-back', spin: 'spin', go: 'go' };
const MOVE = { pumpFake: 'pump fake', jab: 'jab', rocker: 'rocker step' };
const JUMPER = { set: 'jumper', pullUp: 'pull-up', moving: 'drift', fade: 'fade', stepback: 'step-back', sideStep: 'side-step', turnaround: 'turnaround', air: 'jumper' };
const FINISH = { layup: 'layup', fingerRoll: 'finger roll', scoop: 'scoop', extend: 'reach', reverse: 'reverse', euro: 'euro', hop: 'hop step', spinLayup: 'spin layup', r360: '360', floater: 'floater', power: 'power layup', airLayup: 'layup' };
// the J fakes (dribble/brain.js p.lastFake - controls-02; the held-ball ones - controls-03)
const FAKE = { hesitation: 'hesi', shoulder: 'shoulder fake', retreat: 'step-back', rocker: 'rocker', jab: 'jab', rockerStep: 'rocker step', upFake: 'up-fake' };
export function moveLabel(p) {
  const m = p.move;
  if (p.lastFake && p.time - p.lastFake.t < 0.05) return FAKE[p.lastFake.name] || p.lastFake.name;     // (a fake: some are no move of their own)
  if (!m) return null;
  if (m.dribble && m.fake === 'rocker') return 'rocker';
  if (m.shot) {
    const pl = m.plan || {};
    if (pl.family === 'dunk') return pl.tech ? 'dunk' : null;
    if (pl.family === 'layup') return FINISH[pl.tech] || null;
    return pl.tech === 'turnaround' && pl.fadeAmt ? 'turnaround fade' : JUMPER[pl.tech] || null;
  }
  return DRIBBLE[m.name] || MOVE[m.name] || null;
}

// ---------------------------------------------------------------- the shot meter's look (2K26-style)
// A curved horn beside you (UI pixels): a point at the bottom, widening as it sweeps up and out to the top, a silver
// rim lit from the left round a dark track. It fills up from the point; the green window is a green block near the
// top with a tab sticking out to the right. M pixels of room all round for a green's halo.
const M = 3, CW = 36, CH = 54, TOP = M + 3, BOT = CH - M - 2;
const cxAt = (s) => M + 7 + 6.5 * (2 * s - 1) ** 2 + 5 * s;             // the centreline: bulging out to the left in the middle, the top further right
const hwAt = (s) => 0.6 + 5.2 * Math.pow(Math.max(0, s), 0.8);          // half width: a point at the bottom, wide at the top
// the fill: one steady speed (meter-02, the shooter's tempo: meterState), the ideal moment at `target` of the way up
export const METER = { target: 0.84 };
const COL = {
  out: [8, 7, 14, 245], track: [18, 16, 28, 235], rimHi: [244, 243, 250, 255], rim: [206, 204, 220, 255], rimLo: [140, 137, 160, 255],
  band: [58, 214, 112, 255], bandHi: [150, 255, 178, 255], bandLo: [22, 140, 66, 255],
  fill: [255, 255, 255, 250], fillLo: [196, 192, 224, 250], green: [104, 255, 146, 255], greenLo: [34, 180, 88, 255],
  gold: [255, 211, 107, 250], goldLo: [214, 140, 50, 250], red: [255, 95, 107, 250], redLo: [186, 52, 68, 250],
  tick: [255, 255, 255, 255], glow: [104, 255, 146],
};
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
// fill, rel: 0..1 of the height; band: [lo, hi] (the green window) or null; state: live | green | slight | very;
// glow 0..1 (a green's halo)
export function meterCanvas(fill, band, state, rel, glow, target = METER.target) {   // (exported: the anime game draws the same horn, play/view/meter.js)
  const c = canvas(CW, CH), x = c.getContext('2d'), img = x.createImageData(CW, CH), d = img.data;
  const put = (i, j, col, a = col[3]) => { if (i < 0 || j < 0 || i >= CW || j >= CH) return; const o = (j * CW + i) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = a; };
  const [hi, lo] = state === 'green' ? [COL.green, COL.greenLo] : state === 'slight' ? [COL.gold, COL.goldLo] : state === 'very' ? [COL.red, COL.redLo] : [COL.fill, COL.fillLo];
  const sOf = (j) => (BOT - j) / (BOT - TOP);
  const rowOf = (f) => Math.round(BOT - f * (BOT - TOP));
  const inBand = (s) => band && s >= band[0] && s <= band[1];
  for (let j = TOP - 3; j <= BOT + 1; j++) {
    const s0 = sOf(j), s = Math.min(1, Math.max(0, s0)), cx = cxAt(s), hw = hwAt(s), cap = s0 > 1, past = s0 < 0;
    for (let i = 0; i < CW; i++) {
      const dx = i + 0.5 - cx, ad = Math.abs(dx);
      if (cap) {                                                  // (the top end: the rim closes over it, outlined)
        if (ad > hw + 1) continue;
        put(i, j, j === TOP - 3 || ad > hw ? COL.out : j === TOP - 2 ? COL.rimHi : COL.rim); continue;
      }
      if (past) { if (ad <= 1.2) put(i, j, COL.out); continue; }   // (under the point)
      if (ad > hw + 1) continue;
      if (ad > hw) { put(i, j, COL.out); continue; }
      const inner = hw - 1.7;
      if (ad > inner || inner < 0.4) { put(i, j, dx < 0 ? (ad > hw - 0.8 ? COL.rimHi : COL.rim) : COL.rimLo); continue; }   // (the silver rim, lit from the left)
      // the track: the fill, the green window, or dark
      const rightCol = dx > inner - 1;
      if (s <= fill) put(i, j, rightCol ? lo : hi);
      else if (inBand(s)) put(i, j, s - band[0] < 1.2 / (BOT - TOP) || band[1] - s < 1.2 / (BOT - TOP) ? COL.bandHi : COL.band);
      else put(i, j, COL.track);
    }
  }
  // the green window's tab, sticking out to the right of the rim (at least three rows, so you can always see it)
  if (band) {
    const mid = (band[0] + band[1]) / 2, r0 = Math.min(rowOf(band[1]), rowOf(mid) - 1), r1 = Math.max(rowOf(band[0]), rowOf(mid) + 1);
    for (let j = r0 - 1; j <= r1 + 1; j++) {
      const s = Math.min(1, Math.max(0, sOf(j))), xr = Math.round(cxAt(s) + hwAt(s)) + 1;
      for (let i = xr; i <= xr + 4; i++) put(i, j, j === r0 - 1 || j === r1 + 1 || i === xr + 4 ? COL.out : j === r0 ? COL.bandHi : i === xr + 3 ? COL.bandLo : COL.band);
    }
  }
  // the line to let go at: a white tick on the left of the rim
  { const r = rowOf(Math.min(1, target)), s = sOf(r), xl = Math.round(cxAt(s) - hwAt(s)) - 2; put(xl, r, COL.tick); put(xl - 1, r, COL.tick); }
  // where it was let go: a white line across the track
  if (rel != null && state !== 'live') {
    const r = Math.max(TOP, Math.min(BOT, rowOf(Math.min(1, Math.max(0, rel))))), s = sOf(r), cx = cxAt(s), inner = hwAt(s) - 1.7;
    for (let i = Math.ceil(cx - inner); i <= Math.floor(cx + inner - 0.5); i++) put(i, r, COL.tick);
  }
  // a green's halo round it (dithered, fading out)
  if (glow > 0) {
    const solid = new Uint8Array(CW * CH);
    for (let n = 0; n < CW * CH; n++) solid[n] = d[n * 4 + 3] > 0 ? 1 : 0;
    for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
      if (solid[j * CW + i]) continue;
      let dist = 9;
      for (let v = -M; v <= M; v++) for (let u = -M; u <= M; u++) { const ii = i + u, jj = j + v; if (ii >= 0 && jj >= 0 && ii < CW && jj < CH && solid[jj * CW + ii]) dist = Math.min(dist, Math.max(Math.abs(u), Math.abs(v))); }
      if (dist > M) continue;
      const k = glow * (1 - (dist - 1) / M);
      if (k * 16 > BAYER[j & 3][i & 3] + 0.5) put(i, j, COL.glow, Math.round(110 + 120 * k));
    }
  }
  x.putImageData(img, 0, 0);
  return show(c);
}
const GRADE_STATE = { excellent: 'green', slightlyEarly: 'slight', slightlyLate: 'slight', veryEarly: 'very', veryLate: 'very' };
const GRADE_PAL = { green: 'green', slight: 'gold', very: 'red' };

export class PlayerFx {
  constructor({ layer }) {
    style();
    this.box = document.createElement('div'); this.box.id = 'pfx-layer'; layer.appendChild(this.box);
    this.tag = null; this.tagName = null; this.tagT = 0; this.lastKey = null; this.seq = 0;
    this.meter = null; this.mKey = ''; this.m = null; this.tPrefAvg = 0.18;     // (a jumper's rise to the release, learned shot by shot: the meter's tempo)
    this.on = { tags: true, cue: true };
  }
  update(p, sc, fx, view, dt) {
    if (!fx.rect || !p) return;
    this.updateTag(p, fx, view, dt);
    this.updateMeter(p, sc, fx, view, dt);
  }
  place(el, p, fx, view, up, dx = 0) {
    const h = fx.head(p, view, up), R = fx.rect;
    el.style.left = `${Math.round(h.x - R.left + dx)}px`; el.style.top = `${Math.round(h.y - R.top)}px`;
  }
  // ---- the move label
  updateTag(p, fx, view, dt) {
    const name = this.on.tags && !window.__testing ? moveLabel(p) : null;
    // (each move object once - two crossovers in a row are two labels)
    const m = p.move; if (m && m._tag == null) m._tag = ++this.seq;
    const key = name && `${name}|${m?._tag ?? ''}|${p.lastFake?.t ?? ''}`;
    if (name && key !== this.lastKey) {
      this.lastKey = key;
      if (this.tag) this.tag.remove();
      const el = document.createElement('div'); el.className = 'pfx-tag in';
      el.append(txt(name, TXT.dim));
      this.box.appendChild(el); this.tag = el; this.tagName = name; this.tagT = 0;
    }
    if (!name && !p.move) this.lastKey = null;
    if (!this.tag) return;
    this.tagT += dt;
    this.place(this.tag, p, fx, view, 0.9);
    if (this.tagT > 0.6) this.tag.style.opacity = '0';
    if (this.tagT > 0.9) { this.tag.remove(); this.tag = null; }
  }
  // ---- the shot meter
  // (this.m: the meter of one jumper - its plan, the fill at the takeoff, the live green window, and once it's
  // let go, the result it shows for a moment)
  // (meter-02: a tempo you can learn, like 2K's - the meter is up the moment K goes down, and fills at one steady
  // speed: the shooter's own time from the gather to the release for this kind of shot, locked when the shot
  // starts. Its clock runs with the motion: the gather counts only as long as a gather takes - waiting for the
  // ball to come up or for the body to square up holds it, the takeoff and the rise run it. The green block sits
  // where this release's ideal moment falls on that clock)
  meterState(p, sc, dt) {
    const pl = p.move?.shot ? p.move.plan : null;
    const on = this.on.cue && !window.__testing;
    const jumper = pl && !pl.family && on;
    // K down, the ball not in the hand yet: the meter is up already (empty) - not for a drive at the rim (a finish)
    const P = sc?.pending, rim = P && !P.dunk && sc.held && on && !pl ? Math.min(...(sc.hoops || []).map((h) => Math.hypot(h.x - p.pos.x, h.y - p.pos.y))) : 0;
    if (P && rim > 9 && (!this.m || this.m.res)) this.m = { pend: P, plan: null, T: null, tau: 0, fill: 0, win: 0, winAt: -1, res: null, t: 0, tap: false, popped: false };
    if (jumper && this.m && !this.m.plan && !this.m.res && this.m.pend) this.m.plan = pl;          // (the press became this shot)
    if (jumper && (!this.m || this.m.plan !== pl)) this.m = { plan: pl, T: null, tau: 0, fill: 0, win: 0, winAt: -1, res: null, t: 0, tap: false, popped: false };
    const m = this.m;
    if (!m) return null;
    if (m.res) {                                            // (let go: the result, for a moment)
      m.t += dt;
      if (m.t > m.res.hold) { this.m = null; return null; }
      return m;
    }
    if (!m.plan) { if (!(P && P === m.pend && sc.held)) { this.m = null; return null; } return m; }      // (waiting for the ball: up, empty)
    if (!jumper || m.plan !== pl || m.tap) { if (m.plan !== pl || !jumper) this.m = null; return null; }
    const ph = pl.phase;
    if (ph === 'gather' || ph === 'load' || ph === 'hop' || ph === 'air') {
      // (a tap - K up before the takeoff - is the shot's own release: no meter)
      if (ph !== 'air' ? !sc?.held : pl.metered === false || (pl.metered == null && !sc?.held)) { m.tap = true; return null; }
      // the tempo, locked at the start: this shot's gather, hop and load, and this shooter's usual rise to the release
      if (m.T == null) m.T = (pl.hop ? 0.3 : 0) + (pl.gatherT || 0.1) + (pl.loadT || 0.2) + this.tPrefAvg;
      const dts = m.lastT == null ? 0 : Math.max(0, p.time - m.lastT); m.lastT = p.time;            // (the body's own clock: a slow-motion moment slows the meter too)
      m.tau += ph === 'gather' ? (pl.pt <= (pl.gatherT || 0.1) + dts ? dts : 0) : dts;
      if (ph === 'air' && m.tauTake == null) { m.tauTake = m.tau - (p.time - pl.tTake); this.tPrefAvg += (pl.tPref - this.tPrefAvg) * 0.6; }
      m.ideal = m.tauTake != null ? m.tauTake + pl.tPref : m.T;     // (where the ideal moment is on the meter's clock)
      m.fill = Math.min(1, (METER.target * m.tau) / m.T);
    } else if (pl.rec && pl.metered) {
      // let go: where, the window it had, and the word
      const T = pl.rec.timing; if (!T) { this.m = null; return null; }
      const ideal = m.ideal ?? m.T, at = ideal + T.ms / 1000;
      const rel = (METER.target * at) / m.T, c = (METER.target * ideal) / m.T, hw = (METER.target * T.win) / 1000 / m.T;
      const state = GRADE_STATE[T.grade] || 'very';
      m.res = { rel, band: hw > 0 ? [c - hw, c + hw] : null, target: c, state, text: GRADE_TEXT[T.grade], hold: state === 'green' ? 1.15 : 0.8, green: state === 'green' };
      m.fill = Math.min(1, rel); m.t = 0;
      return m;
    } else return ph === 'release' && pl.metered ? m : null;     // (the arm going up through it: the fill held)
    // the live green window (a few times a second: it shrinks as a defender closes out)
    if (p.time - m.winAt > 0.05 && sc?.greenNow) { m.win = sc.greenNow(pl); m.winAt = p.time; }
    return m;
  }
  updateMeter(p, sc, fx, view, dt) {
    const m = this.meterState(p, sc, dt);
    if (!m) { if (this.meter) { this.meter.remove(); this.meter = null; this.mCanvas = null; this.mKey = ''; } return; }
    const pl = m.plan, R = m.res;
    let fill = m.fill, band = null, state = 'live', rel = null, glow = 0, target = METER.target;
    if (R) { state = R.state; rel = R.rel; band = R.band; target = R.target ?? target; glow = R.green ? Math.max(0, 1 - m.t / 0.7) * (0.75 + 0.25 * Math.cos(m.t * 22)) : 0; }
    else if (m.T) {
      const c = (METER.target * (m.ideal ?? m.T)) / m.T, hw = (METER.target * m.win) / m.T;
      target = c; if (hw > 0) band = [c - hw, c + hw];
    }
    if (!this.meter) {
      const el = document.createElement('div'); el.className = 'pfx-meter';
      el.innerHTML = '<div class="pfx-mtext"></div>';
      this.box.appendChild(el); this.meter = el; this.mCanvas = null; this.mKey = '';
    }
    const q = (v) => (v == null ? '-' : Math.round(v * (BOT - TOP) * 2));
    const key = `${q(fill)}|${band ? q(band[0]) + ',' + q(band[1]) : '-'}|${state}|${q(rel)}|${Math.round(glow * 8)}|${q(target)}`;
    if (key !== this.mKey) {
      this.mKey = key;
      const cv = meterCanvas(fill, band, state, rel, glow, target);
      if (this.mCanvas) this.mCanvas.replaceWith(cv); else this.meter.appendChild(cv);
      this.mCanvas = cv;
    }
    const tx = this.meter.firstChild;
    if (R && !m.popped) {
      m.popped = true;
      tx.replaceChildren(txt(R.text, TXT[GRADE_PAL[R.state]] || TXT.white, U, { lower: false }));
      tx.classList.remove('pop'); void tx.offsetWidth; tx.classList.add('pop');
      if (R.green) { const h = fx.project(p.pos.x, p.pos.y, (p.z || 0) + (p.d?.H || 6.5) * 0.9, view); fx.burst?.('green', h.x - fx.rect.left + fx.px(1) * 24, h.y - fx.rect.top, 0.7); }
    } else if (!R && tx.firstChild) tx.replaceChildren();
    this.meter.style.opacity = R && m.t > R.hold - 0.22 ? '0' : '1';
    // beside you, its foot at your knees (clear of your arms, to the right)
    const at = fx.project(p.pos.x, p.pos.y, (p.z || 0) + 1.0, view), Rr = fx.rect;
    this.meter.style.left = `${Math.round(at.x - Rr.left + fx.px(1) * 24)}px`; this.meter.style.top = `${Math.round(at.y - Rr.top)}px`;
  }
}
