// cine2/lab.js - anime.html?lab=cine2 (Agent 12): the HD cinematic lab. Starts a match wearing a Style, plays one of
// the supers presentation-only, seeks to a time and holds the frame (for screenshots), or plays it live.
//
//   anime.html?lab=cine2&style=<id>&c=<cinematic>&at=<s>[&hd=0][&rm=1][&rf=1][&mode=3v3][&perf=1][&loop=1]
//   c: awaken (default) | ult (EMPEROR.) | chain (COPY CHAIN) | oop (PHANTOM OOP) | slot (JACKPOT) | bust (JACKPOT lose)
//      | contact (a contact dunk) | reaction
//   at: hold the frame at that many seconds into the cinematic (omit: play it live; loop=1 replays it)
//   hd=0: the old pixel renderer (cineHD false); rm / rf: reduced motion / flash; perf=1: a timing readout
// Console: cine2.play(c, at), cine2.stats(), cine2.bench(c, frames)
const Q = new URLSearchParams(globalThis.location?.search || '');

export function install(anime) {
  const style = Q.get('style') || 'emperor', which = Q.get('c') || 'awaken', at = Q.has('at') ? parseFloat(Q.get('at')) : null;
  // settings first (the HD layer reads them twice a second)
  // (q14) the lab's switches are for this page only: the player's own saved settings come back when it closes, so a lab
  // visit never leaves the old illustrated scenes (cineHD) on in the game or overwrites reduced motion / flash
  try {
    const before = localStorage.getItem('anime.fx');
    addEventListener('pagehide', () => { try { if (before == null) localStorage.removeItem('anime.fx'); else localStorage.setItem('anime.fx', before); } catch { /* (no storage) */ } });
  } catch { /* (no storage) */ }
  try {
    const s = JSON.parse(localStorage.getItem('anime.fx') || '{}');
    s.cineHD = Q.get('hd') !== '0'; s.reducedMotion = Q.get('rm') === '1'; s.reducedFlash = Q.get('rf') === '1';
    if (Q.get('q')) s.quality = Q.get('q');
    localStorage.setItem('anime.fx', JSON.stringify(s));
  } catch { /* (no storage) */ }
  if (Q.get('px') === '0') import('../anim/hd/render.js').then((m) => { m.PIXEL.on = false; });
  let frozen = false;
  anime.hooks.freeze.push(() => (frozen ? 0 : 1));
  const lab = { anime, last: null };
  window.cine2 = lab;

  const ready = () => anime.player && anime.layer && anime.anim && anime.hud;
  // frames: requestAnimationFrame, or (headless screenshots under --virtual-time-budget, where it may not fire) the
  // page's own anime.tick() driven by timers
  let rafSeen = 0;
  const rafProbe = () => { rafSeen = performance.now(); requestAnimationFrame(rafProbe); };
  requestAnimationFrame(rafProbe);
  setInterval(() => { if (performance.now() - rafSeen > 120 && anime.player && !anime.hud?.picking) { try { anime.tick(1, 1 / 60); } catch { /* (fine) */ } } }, 16);
  const wait = (n) => new Promise((r) => setTimeout(r, n * 17));
  (async () => {
    while (!ready() || !anime.anim.hd) await wait(2);
    await wait(4);
    try { anime.hud.closePick(); } catch { /* (fine) */ }
    const mode = Q.get('mode');
    if (mode === '3v3' || mode === '2v2') { anime.setStyle?.(style); anime.startTeam?.(mode === '3v3' ? 3 : 2); } else anime.setKit(style);
    await wait(30);
    // bring the cast together near the attacking hoop (a nicer frame), then play
    stage();
    await wait(10);
    await lab.play(which, at);
    if (Q.get('perf') === '1') readout();
  })().catch((e) => window.__reportError?.(e, 'cine2 lab'));

  function stage() {
    const E = anime.layer.engine, me = anime.player, h = E.attackHoop?.(me);
    if (!h || !E.blink) return;
    const sx = h.x + h.dir * 18, sy = h.y;
    E.blink(me, sx, sy, { face: h.dir > 0 ? Math.PI : 0, stop: true });
    const opp = anime.world.athletes.filter((a) => a !== me && !E.sameTeam?.(a, me));
    opp.forEach((q, i) => E.blink(q, sx - h.dir * (5 + i * 3.5), sy + (i % 2 ? 3 : -3) * (i ? 1 : 0.4), { face: h.dir > 0 ? 0 : Math.PI, stop: true }));
    const mates = anime.world.athletes.filter((a) => a !== me && E.sameTeam?.(a, me));
    mates.forEach((q, i) => E.blink(q, sx + h.dir * 4, sy + 8 + i * 4, { stop: true }));
  }

  lab.play = async (c = which, t = at) => {
    const anim = anime.anim, me = anime.player, E = anime.layer.engine, hoop = E.attackHoop?.(me);
    const opps = anime.world.athletes.filter((a) => a !== me && !E.sameTeam?.(a, me)).sort((a, b) => Math.hypot(a.pos.x - me.pos.x, a.pos.y - me.pos.y) - Math.hypot(b.pos.x - me.pos.x, b.pos.y - me.pos.y));
    const mate = anime.world.athletes.find((a) => a !== me && E.sameTeam?.(a, me)) || null;
    const T = anim.templates, mod = await import(`../styles/${style}/cine.js`);
    let def = null, kind = 'tl';
    const card = mod.STYLE_CARD || { id: style, title: style.toUpperCase(), col: '#ffd23a', dark: '#140c1c', eye: '#ffffff' };
    if (c === 'awaken') {
      if (mod.buildCine) { def = mod.buildCine(anime, me); kind = 'cine'; } else def = mod.buildAwakening(anime, me);
    } else if (c === 'ult') {
      def = T.multiDefenderUltimate({ by: me, defenders: opps.slice(0, 3), hoop, segments: T.EMPEROR_SEGMENTS, finish: { kind: 'scoop' }, style: { id: 'emperor', title: 'EMPEROR.', caption: null, col: '#dc153a', dark: '#140006', light: '#fff1f2', eye: '#ff3151' }, sim: {} });
    } else if (c === 'chain') {
      def = T.multiDefenderUltimate({ by: me, defenders: opps.slice(0, 3), hoop, segments: T.COPY_CHAIN_SEGMENTS, finish: { kind: 'dunk360', d: 6 }, style: { id: 'copycat', title: 'COPY CHAIN', col: '#ffd34e', dark: '#2a1c08', eye: '#fffbea', light: '#fff1a1' }, sim: {} });
    } else if (c === 'oop') {
      def = T.oop({ passer: me, receiver: mate, hoop, solo: mate ? undefined : 'self', style: { ...card, title: 'PHANTOM OOP' }, openHold: 0.4 });
    } else if (c === 'contact') {
      def = T.contactDunk({ by: me, victim: opps[0], hoop, style: { id: 'giant', title: 'CONTACT DUNK', col: '#ff2a6a', dark: '#1a0410' } });
    } else if (c === 'reaction' && mate) {
      def = T.reaction({ a: me, b: mate, styles: [card, { id: 'phantom', col: '#54d8f1', dark: '#0c1a2a', eye: '#e6faff' }], hoop, title: 'REACTION' });
    } else if (c === 'sheet') {
      sheet(anime, Q.get('sheet') || 'busts');
      def = { name: 'cine2.sheet', who: me, dur: 999, freeze: 0, skippable: false, shots: [] }; kind = 'cine';
    } else if (c === 'slot' || c === 'bust') {
      anime.layer.bus.emit('slot:roll', { who: me, key: 'jackpot.jackpot', value: c === 'slot' ? 'win' : 'lose' });
      kind = 'cine';
    }
    if (def?.ok === false) { console.warn('cine2: refused', def.why); return null; }
    let run = null;
    if (kind === 'cine') { run = def ? anim.playCine(def) : anim.cinePlaying(); }
    else if (def) {
      // presentation only: the sim callbacks stay empty; paths still move the bodies
      run = anim.play({ ...def, sim: {} });
    }
    lab.last = run;
    if (t == null || !run) return run;
    // seek and hold
    if (kind === 'cine') { run.seek(t); run.paused = true; frozen = true; return run; }
    const D = anim.director, step = D.__labStep || D.step;
    D.__labStep = step;
    let n = 0;
    while (!run.ended && run.T < t - 1e-6 && n++ < 2000) { const h = D.holding?.() === run; step(1 / 120, h ? 0 : 1 / 120); }
    D.step = () => {};
    frozen = true;
    return run;
  };
  lab.stats = () => anime.anim.hd.hdStats();
  // the HD layer's cost over n frames of a live cinematic, measured on this machine (real time, not virtual)
  lab.bench = async (c = which, frames = 240) => {
    frozen = false; const D = anime.anim.director; if (D.__labStep) D.step = D.__labStep;
    anime.anim.hd.resetStats();
    await lab.play(c, null);
    await wait(frames);
    return lab.stats();
  };
  function readout() {
    const d = document.createElement('div');
    Object.assign(d.style, { position: 'fixed', right: '8px', bottom: '8px', zIndex: 20, font: '12px monospace', color: '#fff', background: '#000a', padding: '4px 8px' });
    document.body.appendChild(d);
    setInterval(() => { const s = lab.stats(); d.textContent = `HD ${s.frames}f  last ${s.last} ms  avg ${s.avg}  max ${s.max}`; }, 250);
  }
  return lab;
}

// ---------------------------------------------------------------- the art sheet (c=sheet&sheet=busts|eyes|misc)
const STYLES = ['short', 'spiky', 'buzz', 'afro', 'long', 'ponytail', 'bun', 'cap'];
const SKINS = ['#f6d2b5', '#d39a72', '#8f5a3a', '#eab896', '#6a4028', '#ffdcc2', '#b77c55', '#d39a72'];
const HAIRS = ['#1d1714', '#e8c25a', '#2b2a4a', '#1d1714', '#7a2f2f', '#ff6f9a', '#f4efe6', '#36b5ad'];
function sheet(anime, which) {
  const H = anime.anim.hd;
  H.registerScene('cine2.sheet', { keep: [], draw(R) {
    const { g, W, H: Hh, t } = R;
    g.fillStyle = '#20202a'; g.fillRect(0, 0, W, Hh);
    const lk = (i) => ({ skin: SKINS[i % 8], hair: HAIRS[i % 8], hairStyle: STYLES[i % 8], eyes: ['#2a3f8f', '#3a2a1a', '#2f7a4a', '#5a3a8a'][i % 4], jersey: ['#22e978', '#dc153a', '#54d8f1', '#ffd34e'][i % 4], trim: '#ffffff', hat: '#2b2a4a' });
    if (which === 'busts') {
      for (let i = 0; i < 8; i++) {
        const cx = (i % 4 + 0.5) * W / 4, cy = (Math.floor(i / 4) + 0.42) * Hh / 2;
        g.save(); g.beginPath(); g.rect(cx - W / 8 + 4, cy - Hh * 0.21 - 0, W / 4 - 8, Hh / 2 - 8); g.clip();
        g.fillStyle = ['#0c3a26', '#2a0610', '#0c1a2a', '#2a1c08'][i % 4]; g.fillRect(0, 0, W, Hh);
        H.drawBust(g, lk(i), { x: cx, y: cy, k: Hh / 320, t, light: ['key', 'key', 'under', 'shadow', 'key', 'key', 'under', 'key'][i], mouth: ['set', 'grin', 'shout', 'smirk', 'set', 'set', 'grin', 'set'][i], rim: ['#22e978', '#ff3151', '#54d8f1', '#ffd34e'][i % 4], eye: { col: ['#22e978', '#ff3151', '#54d8f1', '#ffd34e'][i % 4], mode: ['normal', 'glow', 'bolt', 'star', 'flare', 'normal', 'glow', 'normal'][i], glint: i === 3 ? 'near' : null } });
        g.restore();
      }
    } else if (which === 'eyes') {
      const modes = ['normal', 'glow', 'star', 'bolt', 'slit', 'void'];
      for (let i = 0; i < 6; i++) {
        const cx = (i % 3 + 0.5) * W / 3, cy = (Math.floor(i / 3) + 0.5) * Hh / 2;
        g.save(); g.beginPath(); g.rect(cx - W / 6 + 4, cy - Hh / 4 + 4, W / 3 - 8, Hh / 2 - 8); g.clip();
        H.drawEyeCU(g, lk(i), { x: cx, y: cy, w: W / 3 * 0.7, t, mode: modes[i], col: ['#22e978', '#ff3151', '#f2c24a', '#ffd23a', '#ff3151', '#54d8f1'][i], open: i === 5 ? 0.6 : 1, ring: i === 1 ? '#ffc951' : null, rim: i % 2 ? '#ffd23a' : null });
        g.restore();
      }
    } else if (which === 'stage') {
      const S = H.S, cam = { x: 0, y: -50, z: 0.95 };
      S.arena(g, W, Hh, cam, {});
      const names = ['idle', 'hold', 'ready', 'stomp', 'point', 'armsWide', 'guard', 'shoot', 'kneel'];
      S.withCam(g, W, Hh, cam, () => {
        names.forEach((n, i) => S.fig(g, { ...lk(i), number: 10 + i, shorts: '#1a2a5a' }, i === 1 ? { ...S.pose(n), holdBall: 'R' } : S.pose(n, { view: i === 4 ? 'back' : 'front', mouth: i === 3 ? 'shout' : 'set' }), { x: -200 + i * 50, y: 0, s: 0.9 }));
      });
      S.withCam(g, W, Hh, { x: 0, y: -60, z: 1.6 }, () => {
        S.fig(g, { ...lk(3), number: 46 }, S.dribble(t, { cross: true }), { x: 110, y: 40, s: 1 });
      });
    } else if (which === 'hero' || which === 'hero2') {
      // A13: the cutscene character in its poses (front / three-quarter / back), on the player's own look
      const HR = H.HERO, me = anime.player?.look || lk(0);
      g.fillStyle = '#2a2438'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#3a3248'; g.fillRect(0, Hh * 0.5, W, Hh * 0.5);
      const list = which === 'hero' ? [['power', 'front'], ['crouch', '3q'], ['thrust', 'front'], ['cross', 'front'], ['point', '3q'], ['over', 'back'], ['dribble', '3q']]
        : [['land', '3q'], ['spread', 'front'], ['guard', 'front'], ['stomp', '3q'], ['hold', 'back3q'], ['loom', 'front'], ['kneel', '3q']];
      const z = 1.12, moods = ['angry', 'focus', 'smug', 'cold', 'grin', 'calm', 'roar'];
      list.forEach(([n, v], i) => {
        const x = (i + 0.5) * W / list.length;
        g.save(); g.translate(x, Hh * 0.93); g.scale(z, z);
        HR.hero(g, i % 2 ? { ...me, hairStyle: STYLES[(i + 1) % 8], hair: HAIRS[i % 8], skin: SKINS[i % 8] } : me, HR.heroPose(n, { view: v, expr: { mood: moods[i] } }), { t, rim: i % 3 === 0 ? '#22e978' : null });
        g.restore();
      });
    } else if (which === 'faces') {
      const HR = H.HERO, me = anime.player?.look || lk(0);
      g.fillStyle = '#2a2438'; g.fillRect(0, 0, W, Hh);
      const moods = ['calm', 'angry', 'shock', 'smug', 'focus', 'roar', 'grin', 'cold'];
      moods.forEach((md, i) => {
        const big = i >= 4, x = big ? ((i - 4) + 0.5) * W / 4 : (i + 0.5) * W / 4, z = big ? 5.2 : 2.8, y = (big ? Hh * 0.75 : Hh * 0.27) + 92 * z;
        g.save(); g.beginPath(); g.rect(x - W / 8 + 2, big ? Hh * 0.5 + 2 : 2, W / 4 - 4, Hh / 2 - 4); g.clip();
        g.fillStyle = ['#0c3a26', '#2a0610', '#0c1a2a', '#2a1c08'][i % 4]; g.fillRect(0, 0, W, Hh);
        g.translate(x, y); g.scale(z, z);
        const lkk = i % 2 ? { ...me, hairStyle: STYLES[i % 8], hair: HAIRS[i % 8], skin: SKINS[i % 8], headband: i === 5 ? '#ff5a7a' : null } : me;
        HR.hero(g, lkk, HR.heroPose('stand', { view: i % 3 === 1 ? '3q' : 'front', expr: { mood: md }, head: { yaw: i === 6 ? -0.5 : 0 } }), { t, rim: ['#22e978', '#ff3151', '#54d8f1', '#ffd34e'][i % 4], glow: '#ff3151', eyeMode: i === 3 ? 'glow' : undefined });
        g.restore();
      });
    } else if (which === 'eye') {
      const HR = H.HERO, me = anime.player?.look || lk(0);
      g.fillStyle = '#100810'; g.fillRect(0, 0, W, Hh);
      g.save(); g.beginPath(); g.rect(0, 0, W * 0.6, Hh); g.clip();
      HR.eyeCloseUp(g, me, { x: W * 0.3, y: Hh * 0.5, w: W * 0.5, t, col: '#ffd23a', sigil: 'star', glint: true });
      g.restore();
      HR.bigHand(g, me, { x: W * 0.8, y: Hh * 0.62, s: 9, kind: 'spread', ball: 5.2, rim: '#22e978' });
    } else {
      H.drawHandBall(g, lk(1), { x: W * 0.2, y: Hh * 0.55, r: Hh * 0.22, rim: '#22e978', t });
      const poses = H.BODY_POSES;
      poses.forEach((p, i) => H.drawBody(g, { x: W * (0.42 + (i % 7) * 0.08), y: Hh * (i < 7 ? 0.45 : 0.92), h: Hh * 0.36, pose: p, fill: '#0b0710', rim: '#ff3151', eyes: '#ffffff', hair: STYLES[i % 8] }));
    }
  } });
}
