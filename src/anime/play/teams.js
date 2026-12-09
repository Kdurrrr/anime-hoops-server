// Teams, spawning and team identity for 1v1 .. 5v5 (A7; directive §5.1; docs/anime/play-match.md).
// Everyone is the same reference athlete (the profile 'baseline': same base stats for everybody; Styles make the
// difference); you keep yours. Uniforms in the team colour (parity match.team.colors), unique seeds, names from a
// list by seed. The match owns the athletes it spawns and takes them away at stop; the one it adopts ('you') goes back
// to how it was.
//
// install(play) -> play.teams
//   spawn(mode, { you, size, seed, profiles, styles, brainFor, surfaceAt, env, hoops }) -> { ok, reason, athletes, teams }
//        mode: a play/modes.js rules object or a mode name. teams: [[home...], [away...]] (slot order; you = home[0])
//        brainFor(a, { team, slot, pos, you }) -> a controller (default: the legacy AIBrain bridge until A9's brain)
//   despawn(spawned)                       the spawned ones leave the world; the adopted one is restored
//   spawnOne(spawned, team, { k, pos, number, styleId, zone, name, x, y, facing, ctrl }) -> athlete   one more athlete
//                                          made the way spawn() makes them (play/roster.js: a live join); it joins
//                                          spawned.spawned (so despawn takes it away) but no team array: the caller
//                                          puts it in (AnimeMatch.join)
//   posFor(size, used) -> pos             the first position of POS_BY_SIZE[size] (then of PG..C) not in `used`
//   teamOf(p) -> 0 | 1 | -1 (not in a team); mates(p); foes(p)
//   identity(p) -> { team, slot, pos, col, marker, number } | null       (A8 draws from this)
//   colors() / markers()                    parity match.team.*
// directive 11 (W2; the lobby):
//   spawnFree({ name, seed, x, y, facing, styleId, zone, profiles, hoops, env, surfaceAt, fx, ctrl, look }) -> athlete
//        an athlete on nobody's team (no animeTeam / playTeam: the engine makes him his own side - pickup), the same
//        reference profile as everybody, a unique seed (the seed asked for, then the next free one), the Style equipped
//   despawnFree(a)                         his Style off, out of the world
import { REASON } from './contracts.js';
import { P } from '../parity/index.js';
import { makeAthlete } from '../../game/match.js';
import { AIBrain } from '../../ai/brain.js';
import { PROFILES, profileClone } from '../../athlete/profiles.js';
import { fatigueReset } from '../../athlete/fatigue.js';
import { POSITIONS } from '../../team/roster.js';
import { teamUniform } from '../modes/team.js';

// (the lobby's kit: no team colour - your own clothes come from the profile, directive 11 W4)
export const LOBBY_COL = '#8a8f9c';
const NAMES = ['Riku', 'Kaito', 'Sora', 'Ren', 'Jin', 'Haru', 'Nao', 'Yuki', 'Taro', 'Kenji', 'Shun', 'Daichi', 'Akira', 'Hiro', 'Takumi', 'Sho'];
// positions by team size (5v5: PG..C, team/roster.js; smaller teams keep the guard first)
export const POS_BY_SIZE = Object.freeze({ 5: POSITIONS, 3: ['PG', 'SG', 'PF'], 2: ['PG', 'SF'], 1: ['PG'] });
const NO = (reason) => ({ ok: false, reason, athletes: [], teams: [[], []] });

export const teamOf = (p) => (p && (p.animeTeam === 0 || p.animeTeam === 1) && p.playTeam ? p.animeTeam : -1);

export function install(play) {
  const world = play.world;
  const I = {
    colors: () => [...P('match.team.colors')],
    markers: () => ({ ...P('match.team.markers') }),
    teamOf,
    mates(p) { const t = teamOf(p); return t < 0 ? [] : world.athletes.filter((q) => q !== p && teamOf(q) === t); },
    foes(p) { const t = teamOf(p); return t < 0 ? [] : world.athletes.filter((q) => teamOf(q) === 1 - t); },
    identity(p) {
      const t = teamOf(p); if (t < 0) return null;
      const r = p.playTeam, M = I.markers();
      return { team: t, side: t ? 'away' : 'home', slot: r.slot, pos: r.pos, number: r.number, col: I.colors()[t], marker: p.isPlayer ? M.you : M.mate, foeMarker: M.foe };
    },
    spawn(modeOrRules, o = {}) {
      const R = typeof modeOrRules === 'string' ? play.modes?.rules?.(modeOrRules) : modeOrRules;
      if (!R) return NO(REASON.UNKNOWN);
      const size = o.size ?? R.size, seed = (o.seed ?? 2026) >>> 0;
      const hoops = o.hoops || world.hoops, you = o.you || null;
      const surfaceAt = o.surfaceAt || you?.surfaceAt;
      const profOf = (id) => { const pr = (o.profiles || PROFILES).byId?.[id]; return pr ? profileClone(pr) : undefined; };
      const base = profOf((o.profiles || PROFILES).defaultId || 'baseline');
      const used = new Set(world.athletes.filter((a) => a !== you).map((a) => a.seed));
      const uniqueSeed = (s) => { while (used.has(s)) s++; used.add(s); return s; };
      const pool = [...NAMES]; let r = seed || 1;
      const nextName = () => { r = (Math.imul(r, 1103515245) + 12345) >>> 0; return pool.splice(r % pool.length, 1)[0]; };
      const cols = I.colors(), pos = POS_BY_SIZE[size] || POSITIONS.slice(0, size);
      const teams = [[], []], spawned = [];
      // (what spawnOne needs to make one more the same way, later in the match: play/roster.js)
      const ctx = { seed, hoops, surfaceAt, env: o.env, fx: o.fx, base, profOf, uniqueSeed, used, nextName, pool, cols };
      let adopted = null;
      const teamCount = (o.solo ?? R.name === 'practice') ? 1 : 2;
      for (let team = 0; team < teamCount; team++) {
        for (let k = 0; k < size; k++) {
          const isYou = !!you && team === 0 && k === 0, number = isYou ? 1 : 2 + team * 10 + k;
          let a;
          if (isYou) {
            a = you;
            adopted = { a, saved: { look: a.look, animeTeam: a.animeTeam, scene: a.scene, inWorld: world.athletes.includes(a), ctrl: a.ctrl } };
            if (!world.athletes.includes(a)) world.add(a, a.ctrl ?? null);
          } else {
            const name = o.names?.[team ? 'away' : 'home']?.[k] || nextName();
            a = makeAthlete(world, { name, x: 0, y: 0, facing: 0, look: teamUniform(cols[team], name, number), seed: uniqueSeed(5000 + team * 100 + k * 7 + (seed % 89) * 3), profile: base, hoops, env: o.env, surfaceAt, fx: o.fx, ctrl: null });
            spawned.push(a);
          }
          a.animeTeam = team;
          a.playTeam = { team, slot: k, pos: pos[k] || 'F', number };
          if (isYou && o.uniform !== false) a.look = { ...(a.look || {}), ...teamUniform(cols[0], a.name || 'You', number) };
          if (!isYou) {
            const ctrl = o.brainFor ? o.brainFor(a, { team, slot: k, pos: pos[k], you: false }) : new AIBrain({ seed: (seed * 31 + team * 101 + k * 13 + 7) >>> 0 });
            world.add(a, ctrl ?? null);
          }
          fatigueReset(a);
          const st = isYou ? null : o.styles?.[team ? 'away' : 'home']?.[k];
          if (st && play.layer?.equip) play.layer.equip(a, typeof st === 'object' ? st.style : st, typeof st === 'object' ? st : {});
          teams[team].push(a);
        }
      }
      return { ok: true, reason: null, athletes: [...teams[0], ...teams[1]], teams, spawned, adopted, ctx };
    },
    posFor(size, used = []) {
      for (const q of [...(POS_BY_SIZE[size] || []), ...POSITIONS]) if (!used.includes(q)) return q;
      return 'F';
    },
    spawnOne(S, team, o = {}) {
      const c = S?.ctx; if (!c || (team !== 0 && team !== 1)) return null;
      const k = o.k ?? 0, number = o.number ?? 2 + team * 10 + k;
      // a name nobody on the floor has (the spawn's own list order first; the RNG key of the Styles layer is name@index)
      const taken = new Set(world.athletes.map((a) => a.name));
      let name = o.name || null;
      while (!name && c.pool.length) { const n = c.nextName(); if (!taken.has(n)) name = n; }
      for (let i = 0; !name; i++) { const n = `${NAMES[i % NAMES.length]} ${2 + Math.floor(i / NAMES.length)}`; if (!taken.has(n)) name = n; }
      const a = makeAthlete(world, { name, x: o.x ?? 0, y: o.y ?? 0, facing: o.facing ?? 0, look: teamUniform(c.cols[team], name, number), seed: c.uniqueSeed(5000 + team * 100 + k * 7 + (c.seed % 89) * 3), profile: c.base, hoops: c.hoops, env: c.env, surfaceAt: c.surfaceAt, fx: c.fx, ctrl: o.ctrl ?? null });
      a.animeTeam = team;
      a.playTeam = { team, slot: k, pos: o.pos || 'F', number };
      fatigueReset(a);
      if (o.styleId && play.layer?.equip) play.layer.equip(a, o.styleId, o.zone ? { zone: o.zone } : {});
      (S.spawned || (S.spawned = [])).push(a);
      return a;
    },
    spawnFree(o = {}) {
      const profiles = o.profiles || PROFILES, pr = profiles.byId?.[profiles.defaultId || 'baseline'];
      const used = new Set(world.athletes.map((q) => q.seed));
      let seed = (o.seed ?? 7000) >>> 0; while (used.has(seed)) seed++;
      const name = o.name || 'Player';
      const a = makeAthlete(world, { name, x: o.x ?? 0, y: o.y ?? 0, facing: o.facing ?? 0, look: o.look || teamUniform(LOBBY_COL, name, o.number ?? 0), seed, profile: pr ? profileClone(pr) : undefined, hoops: o.hoops || world.hoops, env: o.env, surfaceAt: o.surfaceAt, fx: o.fx, ctrl: o.ctrl ?? null });
      delete a.animeTeam; delete a.playTeam;
      fatigueReset(a);
      if (o.styleId && play.layer?.equip) play.layer.equip(a, o.styleId, o.zone ? { zone: o.zone } : {});
      return a;
    },
    despawnFree(a) {
      if (!a) return;
      if (a.anime && play.layer?.unequip) { try { play.layer.unequip(a); } catch (e) { play.report(e, 'teams unequip'); } }
      world.remove(a); world.frameInputs?.delete?.(a);
    },
    despawn(S) {
      if (!S) return;
      for (const a of S.spawned || []) {
        if (a.ball) a.ball = null;
        if (a.anime && play.layer?.unequip) { try { play.layer.unequip(a); } catch (e) { play.report(e, 'teams unequip'); } }
        world.remove(a);
        delete a.animeTeam; delete a.playTeam;
      }
      if (S.adopted) {
        const { a, saved } = S.adopted;
        a.look = saved.look;
        if (saved.animeTeam == null) delete a.animeTeam; else a.animeTeam = saved.animeTeam;
        delete a.playTeam;
      }
    },
    reset() {}, dispose() {},
  };
  return I;
}
