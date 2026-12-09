// core/lab.js - anime.html?lab=core: the Styles framework on the running page, with the hidden test Style on both
// players (dev only). It proves the framework in the real game: the same layer, the same API for you and the AI.
//
//   C  a1   test.steal (on the ball carrier); a success turns C into TEST DASH for 4 s (using it resets the steal)
//   V  a2   test.shot (a guaranteed jumper; hands still block it)
//   B  a3   test.finale (awakened, one use: knocks the nearest opponent down)
//   T  zone (blue / yellow / gold, rolled once)     G  awaken (needs the ball; a1 knock, a2 stun, a3 finale)
//   9  fill your meters + reset your cooldowns     0  fill the rival's meters     8  force your next zone roll (cycles)
// The rival uses the same abilities through layer.activate on a timer (rolls from the layer's own rng).
// If main.js already made a layer (anime.layer), the lab uses it and leaves the keys and the HUD to main.
import { createStylesLayer } from './layer.js';
import { TEST_STYLE } from './test-style.js';
import { DEV } from '../balance.js';
import { createBar } from '../ui/bar.js';
import { pixelText } from '../../render/pixelfont.js';

const SLOTS = ['a1', 'a2', 'a3', 'zone', 'awaken'];
const ZONES = ['blue', 'yellow', 'gold'];

export function install(anime) {
  DEV.on = true;
  const own = !anime.layer;
  const layer = anime.layer || createStylesLayer({ world: anime.world, balls: anime.balls, hooks: anime.hooks, getMatch: () => anime.match, seed: 1 });
  if (own) anime.layer = layer;
  const bar = own ? createBar() : null, log = [];
  let lastPlayer = null, games = 0, aiT = 0, zi = 0;
  const say = (s) => { log.push({ s, t: anime.t }); if (log.length > 6) log.shift(); };

  // whoever plays gets the test Style (a new game makes new athletes: the layer is reset first)
  const ensure = () => {
    const P = anime.player;
    if (P && P !== lastPlayer) { if (lastPlayer) layer.reset({ seed: 1 + ++games }); lastPlayer = P; }
    const m = anime.match, who = [P, ...(m?.players || [])].filter((p, i, a) => p && a.indexOf(p) === i);
    for (const p of who) if (layer.styleOf(p)?.id !== TEST_STYLE) layer.equip(p, TEST_STYLE);
  };
  anime.hooks.inputs.push((world, sdt) => {
    ensure();
    const P = anime.player;
    if (own && P) for (const slot of anime.takePresses()) {
      const r = layer.activate(P, slot, { dir: world.frameInputs.get(P)?.dir });
      say(`YOU ${slot.toUpperCase()} ${r.ok ? (r.ab?.name || slot.toUpperCase()) : 'X ' + String(r.reason).toUpperCase()}`);
    }
    // the rival: the same calls the human key makes
    aiT += sdt;
    if (aiT >= 0.5) {
      aiT = 0;
      for (const p of (anime.match?.players || []).filter((q) => q !== P)) {
        const rng = layer.rng.for(p, 'lab.ai');
        for (const slot of SLOTS) if (layer.check(p, slot).ok && rng.chance(0.45)) { const r = layer.activate(p, slot, {}); if (r.ok) say(`${p.name.toUpperCase()} ${r.ab?.name || slot.toUpperCase()}`); break; }
      }
    }
  });

  const bus = layer.bus;
  bus.on('ability:resolve', (e) => { if (e.who !== anime.player) return; say(`${e.ab.name} ${e.ok ? 'OK' : 'MISS'}`); });
  bus.on('possession', (e) => say(`BALL: ${(e.to?.name || 'LOOSE').toUpperCase()} (${String(e.how).toUpperCase()})`));
  bus.on('awaken:start', (e) => say(`${e.who.name.toUpperCase()} AWAKENS`));
  bus.on('zone:on', (e) => say(`${e.who.name.toUpperCase()} ZONE ${String(e.outcome).toUpperCase()}`));
  bus.on('ankle', (e) => say(`${e.victim.name.toUpperCase()} DOWN`));

  addEventListener('keydown', (e) => {
    const P = anime.player; if (!P) return;
    if (e.code === 'Digit9') { layer.dev.refill(P, 'both'); layer.dev.resetCooldowns(P); say('YOU: FULL'); }
    if (e.code === 'Digit0') for (const p of (anime.match?.players || []).filter((q) => q !== P)) { layer.dev.refill(p, 'both'); say('RIVAL: FULL'); }
    if (e.code === 'Digit8') { const o = ZONES[zi++ % 3]; layer.dev.force(P, 'test.zone', o); say(`NEXT ZONE: ${o.toUpperCase()}`); }
  });

  // what is on: the HUD bar (if main doesn't draw one), a log, and a marker over anyone without control
  anime.hooks.draw.over.push((ctx, rigs, cam) => {
    for (const p of rigs) {
      const f = layer.status.flags(p); if (!f.stunned && !f.fallen && !f.frozen && !layer.engine.driving(p)) continue;
      const s = anime.engine.ballScreen({ x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 7.2 });
      const x = Math.round(s.x - cam.x), y = Math.round(s.y - cam.y), k = Math.floor(anime.t * 8) % 4;
      ctx.fillStyle = layer.engine.driving(p) ? '#7fd6ff' : f.fallen ? '#ff6a6a' : '#ffd34d';
      for (let i = 0; i < 4; i++) { const a = (i + k / 4) * (Math.PI / 2); ctx.fillRect(x + Math.round(Math.cos(a) * 4), y + Math.round(Math.sin(a) * 2), 2, 2); }
    }
  });
  anime.hooks.draw.screen.push((ctx, W, H) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (bar && anime.player) bar.draw(ctx, W, H, layer.state(anime.player), anime.t);
    let y = 22;
    for (const { s, t } of log) {
      const c = pixelText(s, ['#ffffff', '#b8b4d8']);
      ctx.globalAlpha = Math.max(0.25, 1 - (anime.t - t) / 6); ctx.drawImage(c, 6, y); y += c.height + 2;
    }
    ctx.globalAlpha = 1;
    const tag = pixelText('CORE LAB  9 FILL  0 RIVAL  8 ZONE', ['#ffd34d', '#c89a20']);
    ctx.drawImage(tag, 6, 8);
  });
  window.coreLab = { layer, state: () => layer.state(anime.player), log };
  return window.coreLab;
}
