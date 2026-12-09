// anim/lab.js - anime.html?lab=anim (Agent 09): try every pose, reaction and four demo Awakening timelines on the
// running game, built only from the anim module's primitives (no fx/, no core/). Dev only.
//
// Keys (shown on screen; / hides the list):
//   1-9 0 - [   poses on YOU (anticipationCrouch, handsUpWide, reachSteal, shootHold, calmShot, glassesAdjust,
//               lowBounce, plantCut, lean, gatherPower, victory, point); with Shift: on the RIVAL
//   ]           toggle gameplay mode for the next poses (the real joints move; hands up really block)
//   Y U I O P L H   reactions on the RIVAL (Shift: on you): stumble, ankle break (visual), ankle break (GAMEPLAY:
//               a real fall), stunned 2.5 s, flinch, resist, get up
//   Z M , .     awakenings: gambler (JACKPOT), celestial (SNIPER), defender (LOCK), lightning (FLASH)
//   `           everything off (poses, cinematic)
// Console: animLab.cine('gambler'), animLab.at('defender', 2.6) (play, seek, pause: for screenshots), animLab.resume(),
//          animLab.pose(name, who, opts), animLab.react(fn, who, opts), animLab.check() (gameplay-pose restore test).
import { attachAnim } from './index.js';
import { pixelText } from '../../render/pixelfont.js';
import { pxLine, mix } from './util.js';
import { ring } from '../../pixel.js';

const POSES = ['anticipationCrouch', 'handsUpWide', 'reachSteal', 'shootHold', 'calmShot', 'glassesAdjust', 'lowBounce', 'plantCut', 'lean', 'gatherPower', 'victory', 'point'];
const POSE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'BracketLeft'];
const REACT_KEYS = { KeyY: 'stumble', KeyU: 'ankleBreak', KeyI: 'ankleBreakGame', KeyO: 'stunned', KeyP: 'flinch', KeyL: 'resist', KeyH: 'getUp' };
const CINE_KEYS = { KeyZ: 'gambler', KeyM: 'celestial', Comma: 'defender', Period: 'lightning' };

export function install(anime) {
  const anim = attachAnim(anime);
  let gameplay = false, help = true, last = '';
  const me = () => anime.player, them = () => anime.match?.opponent || anime.world.athletes.find((a) => a !== anime.player);
  const say = (s) => { last = s; };

  function doPose(name, who, opts = {}) {
    if (!who) return null;
    const o = { gameplay, ...opts };
    if (['reachSteal', 'point', 'plantCut', 'lean'].includes(name) && !o.at && o.dir == null) {
      const other = who === me() ? them() : me();
      if (name === 'plantCut' || name === 'lean') o.dir = (who.bodyFacing ?? 0) + (Math.random() < 0.5 ? 1.3 : -1.3);
      else if (other) o.at = { x: other.pos.x, y: other.pos.y, z: name === 'reachSteal' ? 3.2 : 5 };
    }
    say(`${name}${o.gameplay ? ' (gameplay)' : ''} on ${who === me() ? 'you' : 'rival'}`);
    return anim.pose(who, name, opts.dur ?? (name === 'handsUpWide' || name === 'gatherPower' ? 2.2 : 1.2), o);
  }
  function doReact(fn, who, opts = {}) {
    if (!who) return null;
    const src = who === me() ? them() : me(), R = anim.react;
    const away = src ? Math.atan2(who.pos.y - src.pos.y, who.pos.x - src.pos.x) : 0;
    say(`${fn} on ${who === me() ? 'you' : 'rival'}`);
    switch (fn) {
      case 'stumble': return R.stumble(who, 0.8, { dir: away, ...opts });
      case 'ankleBreak': return R.ankleBreak(who, { dir: away + 1.2, ...opts });
      case 'ankleBreakGame': return R.ankleBreak(who, { gameplay: true, dir: away + 1.2, dur: 2.0, ...opts });
      case 'stunned': return R.stunned(who, 2.5, opts);
      case 'flinch': return R.flinch(who, { dir: away, ...opts });
      case 'resist': return R.resist(who, { dir: src || away, dur: 1.4, ...opts });
      case 'getUp': return who.down ? R.getUp(who, { gameplay: true }) : R.getUp(who, opts);
      default: return null;
    }
  }
  function cine(name) {
    const who = me(), other = them();
    if (!who) return null;
    const def = DEMOS[name]?.(anim, who, other, anime);
    if (!def) return null;
    say(`awakening: ${name} (any ability key / Space / Enter skips)`);
    return anim.playCine({ ...def, onEnd: (i) => say(`${name} ${i.skipped ? `skipped (${i.why})` : 'done'}`) });
  }

  addEventListener('keydown', (e) => {
    if (anime.hud?.picking || e.repeat || anim.cinePlaying()) return;
    const i = POSE_KEYS.indexOf(e.code);
    if (i >= 0) { doPose(POSES[i], e.shiftKey ? them() : me()); return; }
    if (e.code === 'BracketRight') { gameplay = !gameplay; say(`next poses: ${gameplay ? 'GAMEPLAY (real joints)' : 'visual'}`); return; }
    if (REACT_KEYS[e.code]) { doReact(REACT_KEYS[e.code], e.shiftKey ? me() : them()); return; }
    if (CINE_KEYS[e.code]) { e.preventDefault(); cine(CINE_KEYS[e.code]); return; }
    if (e.code === 'Backquote') { anim.stopCine('lab'); anim.clearAll(); say('all off'); return; }
    if (e.code === 'Slash') { help = !help; e.preventDefault(); }
  });

  // the key list (screen layer, small)
  const LINES = ['ANIM LAB  / hides', '1-9 0 - [ poses (shift: rival)', '] gameplay poses', 'Y U I O P L H reactions (shift: you)', 'Z M , . awakenings', '` all off'];
  anime.hooks.draw.screen.push((ctx, W, H) => {
    if (anim.cinePlaying()) return;
    let y = 4;
    if (help) for (const s of LINES) { const c = pixelText(s, ['#ffffff', '#c9c4d6'], { lower: true }); ctx.drawImage(c, 4, y); y += 10; }
    const st = `${gameplay ? 'GAMEPLAY' : 'visual'}${last ? '  ' + last : ''}`;
    const c = pixelText(st, ['#fff1a8', '#ffb627'], { lower: true });
    ctx.drawImage(c, 4, H - 14);
  });

  // console API (screenshots, tests)
  let held = null;
  window.animLab = {
    anim, pose: (name, who = 'you', opts) => doPose(name, who === 'rival' ? them() : who === 'you' ? me() : who, opts),
    react: (fn, who = 'rival', opts) => doReact(fn, who === 'rival' ? them() : who === 'you' ? me() : who, opts),
    cine, setGameplay: (v) => { gameplay = !!v; },
    at(name, t) { held = cine(name); if (held) { held.seek(t); held.paused = true; } return held; },
    resume() { if (held) held.paused = false; },
    // a gameplay pose must leave nothing behind: wrappers gone, joints back
    check() {
      const p = me(); if (!p) return { ok: false, why: 'no player' };
      const own = () => Object.prototype.hasOwnProperty.call(p, 'locomote') || Object.prototype.hasOwnProperty.call(p, 'updateFeet');
      const before = own();
      const h = anim.pose(p, 'handsUpWide', 0.3, { gameplay: true });
      const during = own();
      anim.clearPose(p, { immediate: true });
      return { ok: !before && during && !own() && h.done, before, during, after: own() };
    },
  };
  say('anim lab ready');
  return window.animLab;
}

// ---------------------------------------------------------------- the four demo awakenings (grammar sketches)
const PPF = 8, HZ = 0.42;
const scr = (p, cam) => ({ x: Math.round(p.pos.x * PPF - (cam ? 0 : 0)), y: Math.round((p.pos.y - (p.z || 0) * HZ) * PPF) });

// JACKPOT: extravagant, a slow build, cards and dice, the grin, ALL IN
function gambler(anim, me, other) {
  const cards = (ctx, cam, t) => {
    const c = scr(me), n = 6, R0 = 10 + Math.min(1, t / 0.6) * 16;
    for (let i = 0; i < n; i++) {
      const a = t * 2.6 + (i / n) * Math.PI * 2, x = Math.round(c.x + Math.cos(a) * R0), y = Math.round(c.y - 26 + Math.sin(a) * R0 * 0.45);
      const flip = Math.abs(Math.cos(t * 7 + i)), w = Math.max(1, Math.round(5 * flip));
      ctx.fillStyle = '#120c18'; ctx.fillRect(x - ((w + 2) >> 1), y - 4, w + 2, 9);
      ctx.fillStyle = flip > 0.3 ? '#fff6e8' : '#8a3cff'; ctx.fillRect(x - (w >> 1), y - 3, w, 7);
      if (flip > 0.5) { ctx.fillStyle = i % 2 ? '#d01818' : '#120c18'; ctx.fillRect(x, y, 1, 1); }
    }
    for (let i = 0; i < 2; i++) {
      const u = (t * 0.9 + i * 0.5) % 1, x = Math.round(c.x - 30 + i * 52 + Math.sin(u * 6) * 6), y = Math.round(c.y - 50 + u * 46 - Math.sin(u * Math.PI) * 18);
      ctx.fillStyle = '#120c18'; ctx.fillRect(x - 1, y - 1, 6, 6); ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 4, 4);
      ctx.fillStyle = '#120c18'; ctx.fillRect(x + ((t * 9 | 0) % 2 ? 1 : 2), y + 1, 1, 1); ctx.fillRect(x + 2, y + 2, 1, 1);
    }
  };
  return {
    name: 'gambler', who: me, dur: 3.8, freeze: 0,
    shots: [
      { type: 'letterbox', at: 0, dur: 3.8, size: 0.12, ease: 0.3 },
      { type: 'focus', at: 0, dur: 3.8, on: me, ease: 0.7 },
      { type: 'dim', at: 0, dur: 1.05, around: me, alpha: 0.65, r: 52, ease: 0.3 },
      { type: 'pose', at: 0, name: 'gatherPower', dur: 1.0 },
      { type: 'draw', layer: 'air', at: 0.15, dur: 0.9, draw: cards },
      { type: 'panel', kind: 'hands', at: 1.05, dur: 0.5, bg: '#3a0a4a', lines: '#b040ff', col: '#2fe0a8', slide: 'right' },
      { type: 'panel', kind: 'face', at: 1.55, dur: 0.5, bg: '#b040ff', lines: '#6a1890', shadow: 1, glint: '#2fe0a8', mouth: 'grin' },
      { type: 'black', at: 2.05, dur: 0.25 },
      { type: 'panel', kind: 'eye', at: 2.3, dur: 0.65, tint: [0, 1], tintT: [0.12, 0.45], col: '#2fe0a8', sparkle: true },
      { type: 'subtitle', at: 2.3, dur: 0.65, text: 'Everything on the table.' },
      { type: 'flash', at: 2.95, dur: 0.05, col: '#ffe9a0' },
      { type: 'impulse', at: 3.0, dy: 6 },
      { type: 'panel', kind: 'silhouette', at: 3.0, dur: 0.45, bg: '#19c98a', grin: true },
      { type: 'title', at: 3.05, dur: 0.4, text: 'ALL IN', pal: ['#fff6c8', '#ffc830'], scale: 4, y: 0.8 },
      { type: 'punch', at: 3.45, dur: 0.35, on: me },
      { type: 'pose', at: 3.45, name: 'lowBounce', dur: 0.35 },
    ],
  };
}
// SNIPER: calm, precise, restrained camera; stars connect; the eye goes green
function celestial(anim, me) {
  const STARS = [[-34, -46], [-18, -60], [4, -52], [22, -66], [36, -44], [16, -30], [-10, -36]];
  const sky = (ctx, cam, t) => {
    const c = scr(me), n = Math.min(STARS.length, Math.floor(t / 0.16) + 1);
    for (let i = 1; i < n; i++) { const [ax, ay] = STARS[i - 1], [bx, by] = STARS[i]; pxLine(ctx, c.x + ax, c.y + ay, c.x + bx, c.y + by, '#b89030'); }
    if (n === STARS.length && t > 1.25) pxLine(ctx, c.x + STARS[6][0], c.y + STARS[6][1], c.x + STARS[0][0], c.y + STARS[0][1], '#b89030');
    for (let i = 0; i < n; i++) {
      const [sx, sy] = STARS[i], x = c.x + sx, y = c.y + sy, tw = ((t * 6 + i) | 0) % 3 === 0 ? 2 : 1;
      ctx.fillStyle = '#f2c24a'; ctx.fillRect(x - tw, y, tw * 2 + 1, 1); ctx.fillRect(x, y - tw, 1, tw * 2 + 1); ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 1, 1);
    }
    const rr = Math.min(1, t / 1.0);
    for (let k = 0; k < 3; k++) ring(ctx, c.x, c.y - 2, Math.round((10 + k * 7) * rr), k === 1 ? '#3cff5a' : '#f2c24a');
  };
  return {
    name: 'celestial', who: me, dur: 3.6, freeze: 0,
    shots: [
      { type: 'letterbox', at: 0, dur: 3.6, ease: 0.4 },
      { type: 'focus', at: 0, dur: 3.6, on: me, ease: 1.0 },
      { type: 'dim', at: 0, dur: 1.55, around: me, alpha: 0.45, r: 64, ease: 0.5 },
      { type: 'pose', at: 0.1, name: 'glassesAdjust', dur: 1.15 },
      { type: 'draw', layer: 'air', at: 0.3, dur: 1.25, draw: sky },
      { type: 'punch', at: 0.55, dur: 1.0, on: me },
      { type: 'panel', kind: 'face', at: 1.55, dur: 0.55, bg: '#05040a', shadow: 0.55, glint: '#f2c24a', mouth: 'set' },
      { type: 'panel', kind: 'eye', at: 2.1, dur: 0.75, tint: [0, 1], tintT: [0.15, 0.6], col: '#3cff5a', sparkle: true },
      { type: 'subtitle', at: 2.1, dur: 0.75, text: 'The stars already agree.', pal: ['#fff6d8', '#f2c24a'] },
      { type: 'flash', at: 2.85, dur: 0.05, col: '#fff6d8' },
      { type: 'title', at: 2.9, dur: 0.45, text: 'STAR ALIGNMENT', pal: ['#ffffff', '#f2c24a'], scale: 3, slam: false },
      { type: 'pose', at: 3.2, name: 'calmShot', dur: 0.4 },
    ],
  };
}
// LOCK: heavy and deliberate: grey first, the slow arms, violet flood, everyone a silhouette
function defender(anim, me, other) {
  const bars = (ctx, W, H, t) => {
    for (let i = 0; i < 9; i++) {
      const x = Math.round(((i * 53 + t * 30 * (i % 2 ? 1 : -1)) % W + W) % W), w = 2 + (i % 3) * 2;
      ctx.globalAlpha = 0.35 + (i % 3) * 0.15; ctx.fillStyle = i % 2 ? '#e070ff' : '#f4e8ff'; ctx.fillRect(x, 0, w, H);
    }
    ctx.globalAlpha = 1;
  };
  return {
    name: 'defender', who: me, dur: 4.2, freeze: 0,
    shots: [
      { type: 'letterbox', at: 0, dur: 4.2, ease: 0.5 },
      { type: 'focus', at: 0, dur: 4.2, on: me, ease: 1.1 },
      { type: 'mono', at: 0, dur: 2.1, manga: true, ease: 0.4 },
      { type: 'dim', at: 0, dur: 2.1, around: me, alpha: 0.5, r: 46, ease: 0.5 },
      { type: 'pose', at: 0.2, name: 'handsUpWide', dur: 3.6, opts: { in: 0.5, out: 0.3 } },
      { type: 'impulse', at: 0.75, dy: 3 },
      { type: 'panel', kind: 'silhouette', at: 1.3, dur: 0.8, bg: '#9a9a9a', eyes: '#e070ff', lines: '#5e5e5e', slide: 'up', slideT: 0.2 },
      { type: 'black', at: 2.1, dur: 0.35 },
      { type: 'flash', at: 2.45, dur: 0.05, col: '#9a50ff' },
      { type: 'impulse', at: 2.5, dy: 8 },
      { type: 'react', at: 2.5, who: other, fn: 'resist', dur: 1.2, opts: { dir: me } },
      { type: 'silhouettes', at: 2.5, dur: 0.9, bg: '#3a1a9a', eyes: '#e070ff' },
      { type: 'draw', at: 2.5, dur: 0.9, draw: bars },
      { type: 'title', at: 2.65, dur: 0.75, text: 'ONLY DEFENDER', pal: ['#f4e8ff', '#9a50ff'], scale: 3 },
      { type: 'punch', at: 2.5, dur: 1.7, on: me },
    ],
  };
}
// FLASH: accelerating cuts, whips, plants, bolts; the eye with a streak; I AM SPEED
function lightning(anim, me) {
  const bolts = (ctx, cam, t) => {
    const c = scr(me), n = 2 + Math.floor(t * 8);
    for (let i = 0; i < n; i++) {
      const seed = ((t * 24) | 0) * 31 + i * 17;
      let x = c.x, y = c.y - 4, a = (seed % 628) / 100;
      const col = i % 3 === 0 ? '#40c8f0' : '#ffd23a';
      for (let j = 0; j < 4; j++) {
        const L = 5 + ((seed + j * 7) % 7), nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L * 0.6;
        pxLine(ctx, x, y, nx, ny, col); x = nx; y = ny; a += (j % 2 ? 0.9 : -0.9);
      }
    }
    ctx.fillStyle = mix('#ffd23a', '#ffffff', 0.5); ctx.fillRect(c.x - 1, c.y - 2, 3, 2);
  };
  const L = (me.bodyFacing ?? 0) + Math.PI / 2, Rr = (me.bodyFacing ?? 0) - Math.PI / 2;
  const cuts = [[0, 0.28, L, 'lean'], [0.28, 0.2, Rr, 'plantCut'], [0.48, 0.14, L, 'plantCut'], [0.62, 0.1, Rr, 'plantCut'], [0.72, 0.08, L, 'plantCut'], [0.8, 0.07, Rr, 'plantCut'], [0.87, 0.06, L, 'plantCut'], [0.93, 0.05, Rr, 'plantCut']];
  const shots = [
    { type: 'letterbox', at: 0, dur: 2.7, ease: 0.12 },
    { type: 'focus', at: 0, dur: 2.7, on: me, ease: 0.25 },
    { type: 'draw', layer: 'air', at: 0, dur: 1.45, draw: bolts },
    { type: 'black', at: 0.98, dur: 0.1, flicker: 2 },
    { type: 'flash', at: 1.45, dur: 0.05, col: '#fff2a0' },
    { type: 'panel', kind: 'eye', at: 1.5, dur: 0.5, tint: [0.5, 1], col: '#ffd23a', bolt: true },
    { type: 'subtitle', at: 1.5, dur: 0.5, text: 'Keep up, if you can.', pal: ['#fff6c8', '#ffd23a'], cps: 60 },
    { type: 'black', at: 2.0, dur: 0.07 },
    { type: 'silhouettes', at: 2.07, dur: 0.55, bg: '#ffd23a', eyes: '#ffffff' },
    { type: 'title', at: 2.1, dur: 0.52, text: 'I AM SPEED', pal: ['#ffffff', '#40c8f0'], scale: 4 },
    { type: 'pose', at: 2.62, name: 'lean', dur: 0.12, opts: { dir: me.bodyFacing ?? 0 } },
  ];
  cuts.forEach(([at, dur, dir, name], i) => {
    shots.push({ type: 'pose', at, name, dur, opts: { dir, in: 0.03, out: 0.05 } });
    if (i > 0) shots.push({ type: 'whip', at, dir: i % 2 ? 1 : -1, px: 10 + i * 4 });
    if (i % 2 === 1) shots.push({ type: 'punch', at, dur, on: me });
  });
  return { name: 'lightning', who: me, dur: 2.75, freeze: 0, shots };
}
const DEMOS = { gambler, celestial, defender, lightning };
