// The dev panel (= - the equals key): down the left side, like the menu the game keeps running underneath.
// Live readouts, the old dev keys (rig debug, slow motion, freeze + step, hoop tests, the inspector),
// population tools (bring somebody in particular, start a visitor game, clear the court), a fixed
// opponent, and the test harness. Everything goes through window.game.ui.dev (main.js).
import { PAL } from '../render/pixelfont.js';
import { h, ptext, pemoji, chips, toggle, btn, section, note, row, clicky, injectStyle, CSS as WCSS } from './widgets.js';

const CSS = `
#devp{position:fixed;left:10px;top:10px;bottom:10px;width:min(300px,calc(100vw - 20px));visibility:hidden;z-index:21;display:flex;flex-direction:column;background:#101814;border:3px solid #07100b;box-shadow:0 0 0 2px #7fd36c,7px 9px 0 #0009;transform:translateX(calc(-100% - 60px)) rotate(5deg);transform-origin:0 0;transition:transform .42s cubic-bezier(.2,1.4,.4,1),visibility 0s .42s;font:11px/1.35 ui-monospace,Consolas,monospace;color:#cfe8d4;user-select:none}
#devp.open{transform:none;visibility:visible;transition:transform .42s cubic-bezier(.2,1.4,.4,1)}
#devp .dv-head{display:flex;align-items:center;gap:8px;padding:8px 10px 7px;background:repeating-linear-gradient(135deg,#17241c 0 7px,#132019 7px 14px);border-bottom:3px solid #07100b}
#devp .dv-brain{animation:dvPulse 1.2s steps(2) infinite}
@keyframes dvPulse{50%{transform:scale(1.12) rotate(-6deg)}}
#devp .dv-x{margin-left:auto;cursor:pointer;padding:3px 5px;background:#24382b;border:2px solid #07100b;transition:transform .15s steps(3)}
#devp .dv-x:hover{transform:rotate(90deg);background:#7fd36c}
#devp .dv-body{flex:1;overflow-y:auto;padding:6px 10px 12px}
#devp .dv-body::-webkit-scrollbar{width:8px}
#devp .dv-body::-webkit-scrollbar-thumb{background:#24382b;border:2px solid #101814}
#devp .dv-read{max-height:300px;overflow:auto;white-space:pre;background:#07100b;border:2px solid #24382b;padding:6px 7px;color:#9dff9a;font:11px/1.4 ui-monospace,Consolas,monospace;margin:4px 0}
#devp .ui-chip{background:#1c2b21;box-shadow:inset -2px -2px 0 #111c15,inset 2px 2px 0 #2b4233}
#devp .ui-chip.on{background:#7fd36c;box-shadow:inset -2px -2px 0 #4e9a3f,inset 2px 2px 0 #c4ffb5}
#devp .ui-btn{background:#2b4233;box-shadow:inset -3px -3px 0 #1a2a20,inset 3px 3px 0 #406650;padding:5px 6px}
#devp .ui-btn.go{background:#7fd36c;box-shadow:inset -3px -3px 0 #4e9a3f,inset 3px 3px 0 #c4ffb5}
#devp .ui-btn.warn{background:#ff9a4d;box-shadow:inset -3px -3px 0 #c4602a,inset 3px 3px 0 #ffd0a8}
#devp .dv-msg{min-height:16px;color:#ffc65a}
body.dev-open #hud{opacity:0;pointer-events:none}
`;

export function createDevPanel(ui) {
  injectStyle('ui-widgets', WCSS);
  injectStyle('ui-dev', CSS);
  const D = ui.dev, S = { open: false, live: [], t: null, built: false };
  const tick = () => ui.sound('tick', 0.4), lock = () => ui.sound('lock', 0.3);
  const root = h('div', null); root.id = 'devp';
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  root.addEventListener('mousedown', (e) => e.stopPropagation());
  const body = h('div', 'dv-body');
  root.append(h('div', 'dv-head', h('div', 'dv-brain', pemoji('🧠', 3)), ptext('DEV PANEL', PAL.green, 3, { bold: true }),
    clicky(h('div', 'dv-x', ptext('X', PAL.white, 2)), () => close(), { sound: () => ui.sound('thud', 0.35) })), body);
  document.body.append(root);

  const msg = h('div', 'ui-note dv-msg');
  const say = (t) => { msg.textContent = t || ''; };
  const reg = (w) => { if (w.refresh) S.live.push(w.refresh); return w; };
  const small = (label, fn, opts = {}) => btn(label, () => say(fn() || ''), { px: 1.5, sound: tick, ...opts });

  function build() {
    S.built = true;
    const read = h('div', 'dv-read');
    S.live.push(() => { const v = D.readout(); if (read.textContent !== v) read.textContent = v; });
    const p = [read, msg];
    p.push(section('LOOK', PAL.green));
    p.push(reg(toggle('RIG + SHOT DEBUG', D.debug.get, D.debug.set, { sound: lock })));
    p.push(reg(toggle('SLOW MOTION', D.slow.get, D.slow.set, { sound: lock })));
    p.push(reg(toggle('FREEZE', D.frozen.get, D.frozen.set, { sound: lock })));
    p.push(reg(toggle('MANNEQUINS', D.mannequins.get, D.mannequins.set, { sound: lock })));     // (you and the athletes undressed: animation work)
    p.push(row(small('STEP FRAME', () => D.step(), { icon: '⏰' }), small('INSPECTOR', () => D.inspector(), { icon: '🤓' })));
    p.push(section('HOOP TESTS', PAL.green));
    p.push(row(small('SWISH', () => D.hoopTest('swish')), small('RATTLE', () => D.hoopTest('rattle')), small('DUNK', () => D.hoopTest('dunk'))));
    p.push(section('BRING SOMEBODY IN', PAL.green));
    p.push(note('they walk up a few steps from you - whoever they came with comes too'));
    p.push(row(small('CHALLENGER', () => D.bring('challenger'), { icon: '😤' }), small('NBA PLAYER', () => D.bring('nba'), { icon: '👑' })));
    p.push(row(small('CREATOR', () => D.bring('creator'), { icon: '📸' }), small('STREETBALL', () => D.bring('legend'), { icon: '🔥' })));
    p.push(row(small('#1 PROSPECT', () => D.bring('prospect'), { icon: '🎯' }), small('OLD HEAD', () => D.bring('oldhead'), { icon: '👴' })));
    p.push(row(small('VISITOR GAME', () => D.visitorGame(), { icon: '🏀', kind: 'go' }), small('CLEAR COURT', () => D.clearCourt(), { icon: '🧹', kind: 'warn' })));
    p.push(small('QUICK OPPONENT (WALKS ON)', () => D.quickOpponent(), { icon: '🫵' }));
    p.push(section('OPPONENT', PAL.green));
    p.push(note('Enter plays this profile instead of whoever is at the court'));
    p.push(reg(chips([{ value: '', label: 'WHOEVER' }, ...D.profiles().map((x) => ({ value: x.id, label: x.id.toUpperCase().replace(/-/g, ' '), hint: x.name }))], D.opp.get, D.opp.set, { px: 1, sound: tick })));
    p.push(section('TESTS', PAL.green));
    p.push(small('LOAD TEST HARNESS', () => { D.loadTests().then((r) => say(r)).catch((e) => say('failed: ' + e.message)); return 'loading...'; }, { icon: '🤯' }));
    p.push(note('window.T in the console - T.regress(part) is the gate. Loading it switches you to the all-60 test athlete (reload to undo)'));
    body.replaceChildren(...p);
  }
  function refresh() { try { for (const f of S.live) f(); } catch (e) { window.__reportError?.(e, 'dev panel'); } }
  function open() {
    if (S.open) return;
    S.open = true; if (!S.built) build();
    root.classList.add('open'); document.body.classList.add('dev-open'); ui.sound('zip', 0.4);
    refresh(); S.t = setInterval(refresh, 250);
  }
  function close() {
    if (!S.open) return;
    S.open = false; root.classList.remove('open'); document.body.classList.remove('dev-open');
    clearInterval(S.t); S.t = null;
  }
  return { open, close, toggle: () => (S.open ? close() : open()), get isOpen() { return S.open; }, el: root, say };
}
