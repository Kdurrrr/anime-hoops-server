// The team modes lab (anime-02, Agent 12): anime.html?lab=modes. Pick a style as usual, then
//   2 / 3     a 2v2 / 3v3 (the page's 1v1 is stopped first; you on the red home team)
//   E         pass: to the teammate the stick points at (a cone), else the nearest open one
//   Enter     (game over) run it back, same size
//   1         back to the page's 1v1
// It plugs into the page from outside (window.anime) without editing main.js: S.match points at the team game while
// one runs (so sim.js steps it), the HUD shows its score, the camera leans to the ball, a ring in the team colour sits
// under every player and a small arrow over the teammate E would pass to. The real integration is in modes.md.
import { startTeamGame, TEAM_COLS } from './team.js';
import { PROFILES } from '../../athlete/profiles.js';
import { arenaSurface } from '../arena.js';
import { footstep } from '../../particles.js';
import { KIT, applyKit } from '../kits.js';

const HELP = 'lab: 2 = 2v2   3 = 3v3   E = pass';

export function install(anime) {
  const { world, hoops, balls, hooks, S, hud } = anime;
  let game = null, size = 2, seq = 0, ePresses = 0, eDown = false, pageMatch = null;
  const matchDesc = Object.getOwnPropertyDescriptor(S, 'match');
  // (the page's own effects for the new athletes: main.js hookFx isn't exported - borrow the callbacks that take the
  // athlete as an argument from the page's player, and footsteps of our own)
  const FX = ['onImpact', 'onFall', 'onHitGround', 'onDunk', 'onGather', 'onBounce', 'onTakeoff', 'onLand'];
  const hookFx = (a) => {
    const src = anime.player;
    for (const k of FX) if (src?.[k] && !a[k]) a[k] = src[k];
    a.onStep = (ft, spd, kind) => { footstep(ft.x, ft.y, 'court', spd); anime.sfx('step', ft.x, ft.y, kind === 'sprint' ? 1.4 : 1, 'court'); };
  };
  const passSource = () => { const n = ePresses; ePresses = 0; return { presses: n, down: eDown }; };

  function start(n) {
    size = n;
    pageMatch = anime.match;
    if (pageMatch && !pageMatch.tg) pageMatch.stop();
    if (game) { game.stop(); game = null; }
    const you = anime.player; if (!you) return;
    const ctx = {
      world, balls, hoops, env: you.sc?.env, hooks, humanController: you.ctrl, surfaceAt: arenaSurface, hookFx, profiles: PROFILES,
      applyStyle: (p, id) => (KIT[id] ? applyKit(p, id) : null),
    };
    game = startTeamGame(ctx, { size: n, to: 21, seed: 500 + seq++, you, youStyle: you.kit?.id, passSource });
    Object.defineProperty(S, 'match', { get: () => game, configurable: true, enumerable: true });
    window.teamGame = game;
  }
  function stop() {
    if (game) { game.stop(); game = null; }
    if (matchDesc) Object.defineProperty(S, 'match', matchDesc);
    window.teamGame = null;
  }

  addEventListener('keydown', (e) => {
    if (e.repeat || hud.picking) return;
    if (e.code === 'Digit2' || e.code === 'Digit3') start(e.code === 'Digit2' ? 2 : 3);
    else if (e.code === 'Digit1' && game) { stop(); anime.startGame(); }
    else if (e.code === 'KeyE') { ePresses++; eDown = true; }
    else if (e.code === 'Enter' && game?.isOver) start(size);
  });
  addEventListener('keyup', (e) => { if (e.code === 'KeyE') eDown = false; });
  addEventListener('blur', () => { eDown = false; });

  // the HUD: the team game's score while one runs; the lab's keys otherwise
  const upd0 = hud.update;
  hud.update = function (s) { return upd0.call(this, game ? game.hudState() : (s?.you ? { ...s, phase: s.phase ? `${s.phase}   ${HELP}` : HELP } : s)); };
  // the page started a 1v1 under us (the style pick, Enter): the team game goes
  hooks.frame.push(() => { if (game && anime.match && anime.match !== pageMatch && !anime.match.tg && world.matches.includes(anime.match)) stop(); });
  // the camera: on you, leaning toward the ball
  hooks.camera.push((f) => {
    if (!game) return f;
    const h = game.holder, b = h ? h.pos : balls.find((q) => game.ownsBall(q));
    if (b) { f.x += (b.x - f.x) * 0.25; f.y += (b.y - f.y) * 0.2; }
    return f;
  });
  // team rings under everyone, the pass arrow over your receiver (whole pixels)
  hooks.draw.ground.push((ctx) => {
    if (!game) return;
    const PPF = anime.engine.PPF;
    game.teams.forEach((T, t) => {
      ctx.fillStyle = TEAM_COLS[t];
      for (const a of T) {
        const x = Math.round(a.pos.x * PPF), y = Math.round(a.pos.y * PPF);
        ctx.fillRect(x - 4, y + 1, 9, 1); ctx.fillRect(x - 5, y, 1, 1); ctx.fillRect(x + 5, y, 1, 1); ctx.fillRect(x - 4, y - 1, 9, 1);
      }
    });
  });
  hooks.draw.air.push((ctx) => {
    const q = game?.human?.info?.receiver; if (!q || !game.you?.ball) return;
    const P = anime.engine.ballScreen({ x: q.pos.x, y: q.pos.y, z: 8.6 }), x = Math.round(P.x), y = Math.round(P.y);
    ctx.fillStyle = '#fff4c8';
    ctx.fillRect(x - 2, y - 3, 5, 1); ctx.fillRect(x - 1, y - 2, 3, 1); ctx.fillRect(x, y - 1, 1, 1);
  });
  anime.modesLab = { start, stop, get game() { return game; } };
}
