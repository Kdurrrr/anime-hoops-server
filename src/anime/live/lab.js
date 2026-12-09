// live/lab.js - anime.html?lab=live (dev only: the labs load on the single-player page, never in a public room).
// The live cinematic preview: pick a Style, play its Awakening on the real player, pause, scrub, slow down, switch
// layers off one at a time, change the quality, and read the cost.
//
//   anime.html?lab=live&style=giant[&at=1.2][&speed=0.5][&q=low|medium|high][&rm=1][&rf=1][&foes=1][&ball=0]
//   at: hold that moment (paused), for screenshots.   Console: liveLab.play(style, at), liveLab.seek(t), liveLab.shot()
// Keys: Enter replay, P pause, , . step a frame, [ ] slower / faster, 1-9 0 - = the Styles.
import { setFx } from '../fx/quality.js';

const Q = new URLSearchParams(globalThis.location?.search || '');
const LAYERS = ['aura', 'energy', 'lightning', 'sparks', 'debris', 'dust', 'waves', 'ground', 'crater', 'light', 'mist', 'props'];

export function install(anime) {
  let style = Q.get('style') || 'giant';
  const at0 = Q.has('at') ? parseFloat(Q.get('at')) : null;
  // the switches apply to THIS page (the settings module has already read its storage by now)
  try { const patch = { reducedMotion: Q.get('rm') === '1', reducedFlash: Q.get('rf') === '1' }; if (Q.get('q')) patch.quality = Q.get('q'); setFx(patch); } catch { /* (no storage) */ }
  // (the stored setting is read at load, before this runs: apply ?q= to this page too)
  const qk = { low: 0.45, medium: 0.7, med: 0.7, high: 1 }[Q.get('q')];
  if (qk && anime.live) anime.live.opt.quality = qk;
  let frozen = true;
  anime.hooks.freeze.push(() => (frozen ? 0 : 1));
  const lab = { anime, style };
  window.liveLab = lab;
  const wait = (n) => new Promise((r) => setTimeout(r, n * 17));
  const ready = () => anime.player && anime.layer && anime.anim && anime.hud && anime.live;
  // (headless screenshots: requestAnimationFrame may not fire; the page's own tick keeps the frames coming)
  let rafSeen = 0;
  const probe = () => { rafSeen = performance.now(); requestAnimationFrame(probe); };
  requestAnimationFrame(probe);
  setInterval(() => { if (performance.now() - rafSeen > 120 && anime.player && !anime.hud?.picking) { try { anime.tick(1, 1 / 60); } catch { /* (fine) */ } } }, 16);

  async function wear(id) {
    style = lab.style = id;
    try { anime.hud.closePick(); } catch { /* (fine) */ }
    try { anime.setKit(id); } catch (e) { window.__reportError?.(e, 'live lab'); }
    frozen = false; await wait(24);
    const E = anime.layer.engine, me = anime.player, h = E.attackHoop?.(me);
    if (h && E.blink) {
      const sx = h.x + h.dir * 20, sy = h.y + 1;
      E.blink(me, sx, sy, { face: h.dir > 0 ? Math.PI : 0, stop: true });
      const opp = anime.world.athletes.filter((a) => a !== me);
      opp.forEach((p, i) => E.blink(p, sx - h.dir * (7 + i * 3), sy + (i % 2 ? 4 : -3), { face: h.dir > 0 ? 0 : Math.PI, stop: true }));
    }
    await wait(20); frozen = true; await wait(3);
  }
  lab.play = async (id = style, at = null) => {
    // (a script not in the table yet: load it by name, so one can be written and looked at before it is wired in)
    // (q14) a Style that brings its own script (styles/<id>/live.js, loaded lazily with the Style) registers it first
    if (!anime.live.scripts[id]) { try { const m = await import('../styles/' + id + '/live.js'); if (typeof m.registerLive === 'function') m.registerLive(anime); } catch { /* (no such module: try the table's folder) */ } }
    if (!anime.live.scripts[id]) { try { const m = await import('./scripts/' + id + '.js'); anime.live.addScript(m.default); } catch (e) { window.__reportError?.(e, 'live lab'); return false; } }
    if (id !== style || !lab.worn) { await wear(id); lab.worn = true; }
    // (q14) the match start opens the Style picker, possibly after the first wear closed it: never over a preview
    try { if (anime.hud.picking) anime.hud.closePick(); } catch { /* (fine) */ }
    const r = anime.live.play(id, anime.player, { kind: 'lab', at: at ?? 0 });
    if (r && at != null) { r.paused = true; }
    if (r && Q.get('speed')) r.speed = parseFloat(Q.get('speed')) || 1;
    sync();
    return !!r;
  };
  lab.seek = (t) => { try { if (anime.hud.picking) anime.hud.closePick(); } catch { /* (fine) */ } anime.live.seek(t); anime.live.pause(true); sync(); };
  lab.shot = async (id, t) => { await lab.play(id, t); await wait(6); return anime.live.state(); };

  // ---------------------------------------------------------------- the panel
  const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; };
  const box = el('div', 'position:fixed;right:8px;top:8px;z-index:50;background:#0c0a14e8;border:1px solid #3a3350;border-radius:4px;padding:8px 10px;font:11px/1.5 ui-monospace,Consolas,monospace;color:#e8e2f4;width:236px;user-select:none');
  if (Q.get('ui') === '0') box.style.display = 'none';
  const row = (...kids) => { const r = el('div', 'display:flex;gap:4px;align-items:center;margin:3px 0;flex-wrap:wrap'); kids.forEach((k) => r.appendChild(k)); box.appendChild(r); return r; };
  const btn = (label, fn) => { const b = el('button', 'font:inherit;background:#241d38;color:#fff;border:1px solid #4a4068;border-radius:3px;padding:1px 6px;cursor:pointer', label); b.onclick = () => { fn(); b.blur(); }; return b; };
  const sel = el('select', 'font:inherit;background:#17122a;color:#fff;border:1px solid #4a4068;flex:1');
  for (const id of Object.keys(anime.live?.scripts || { giant: 1 })) { const o = el('option', '', id); o.value = id; sel.appendChild(o); }
  sel.value = style; sel.onchange = () => { lab.play(sel.value); sel.blur(); };
  row(el('b', '', 'LIVE'), sel, btn('play', () => lab.play(sel.value)));
  const bPause = btn('pause', () => { const s = anime.live.state(); if (s) anime.live.pause(!s.paused); sync(); });
  row(bPause, btn('<', () => step(-1)), btn('>', () => step(1)), btn('0.25x', () => anime.live.speed(0.25)), btn('0.5x', () => anime.live.speed(0.5)), btn('1x', () => anime.live.speed(1)));
  const scrub = el('input', 'width:100%'); scrub.type = 'range'; scrub.min = '0'; scrub.max = '1000'; scrub.value = '0';
  scrub.oninput = () => { const s = anime.live.state(); if (s) { anime.live.seek((scrub.value / 1000) * s.end); anime.live.pause(true); } };
  box.appendChild(scrub);
  const tOut = el('div', 'color:#b9b0d0'); box.appendChild(tOut);
  const chk = (label, get, set) => { const l = el('label', 'display:inline-flex;gap:3px;align-items:center;margin-right:6px;cursor:pointer'), c = el('input'); c.type = 'checkbox'; c.checked = get(); c.onchange = () => { set(c.checked); c.blur(); }; l.appendChild(c); l.appendChild(el('span', '', label)); return l; };
  box.appendChild(el('div', 'margin-top:4px;color:#8f86a8', 'systems'));
  const sysRow = el('div'); box.appendChild(sysRow);
  for (const k of ['camera', 'light', 'sound', 'craters', 'titles', 'particles', 'hero', 'secondary']) sysRow.appendChild(chk(k, () => anime.live.opt[k], (v) => { anime.live.opt[k] = v; }));
  box.appendChild(el('div', 'margin-top:4px;color:#8f86a8', 'effect layers'));
  const layRow = el('div'); box.appendChild(layRow);
  for (const k of LAYERS) layRow.appendChild(chk(k, () => anime.live.layers[k] !== false, (v) => { anime.live.layers[k] = v; }));
  row(el('span', 'color:#8f86a8', 'quality'), btn('low', () => { anime.live.opt.quality = 0.45; }), btn('med', () => { anime.live.opt.quality = 0.7; }), btn('high', () => { anime.live.opt.quality = 1; }));
  const stat = el('div', 'color:#9fe8b0;white-space:pre'); box.appendChild(stat);
  document.body.appendChild(box);

  function step(d) { const s = anime.live.state(); if (!s) return; anime.live.pause(true); anime.live.seek(Math.max(0, s.T + d / 30)); sync(); }
  let fpsN = 0, fpsT = performance.now(), fps = 0;
  function sync() {
    const s = anime.live.state();
    bPause.textContent = s?.paused ? 'resume' : 'pause';
    if (s) { if (document.activeElement !== scrub) scrub.value = String(Math.round((s.T / s.end) * 1000)); tOut.textContent = `t ${s.T.toFixed(2)} / ${s.dur.toFixed(1)} (+${(s.end - s.dur).toFixed(1)} tail)  zoom ${s.lens.z.toFixed(2)}`; }
    else tOut.textContent = 'idle';
    const st = anime.live.stats;
    stat.textContent = `particles ${st.parts}  calls ${st.calls}${String.fromCharCode(10)}draw ${st.ms.toFixed(2)} ms  max ${st.maxMs.toFixed(2)} ms  ${fps} fps`;
  }
  const loop = () => { fpsN++; const n = performance.now(); if (n - fpsT > 500) { fps = Math.round((fpsN * 1000) / (n - fpsT)); fpsN = 0; fpsT = n; } sync(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    const ids = Object.keys(anime.live.scripts), i = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'].indexOf(e.code);
    if (i >= 0 && ids[i]) { sel.value = ids[i]; lab.play(ids[i]); }
    else if (e.code === 'Enter') lab.play(sel.value);
    else if (e.code === 'KeyP') bPause.click();
    else if (e.code === 'Comma') step(-1);
    else if (e.code === 'Period') step(1);
    else if (e.code === 'BracketLeft') { const s = anime.live.state(); if (s) anime.live.speed(Math.max(0.1, s.speed / 2)); }
    else if (e.code === 'BracketRight') { const s = anime.live.state(); if (s) anime.live.speed(Math.min(2, s.speed * 2)); }
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  (async () => {
    while (!ready()) await wait(2);
    await wait(6);
    await lab.play(style, at0);
  })().catch((e) => window.__reportError?.(e, 'live lab'));
  return lab;
}
