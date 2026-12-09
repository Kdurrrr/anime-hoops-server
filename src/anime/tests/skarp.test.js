// SKARP (request 13 s.18; docs/anime/skarp.md): the registry (hidden, restricted, never dealt; the five frozen ability
// ids and their 60 s cooldowns; the follow-up; PapayaVision as a hidden Zone; NO Awakening), the config's evidence tags,
// the AI hints, the HUD icons, the modules' purity, the access policy (styles/skarp/access.js; the server's copy in
// server/world.mjs), the room's loadout rule (rules.special: a room without it never takes Skarp; one with it does,
// with his own Zone) and the Styles-only path (no play layer).
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone, validLoadout } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { STYLE_IDS } from '../styles/index.js';
import { createRoom, cleanLoadout, specialOf, loadRoomAssets } from '../net/room.js';
import { cleanSpecial, specialRefusal } from '../../../server/world.mjs';

await import('../styles/skarp/index.js');
const C = await import('../styles/skarp/config.js');
const { AI, COUNTER, PERSONALITY } = await import('../styles/skarp/ai.js');
const { ICONS } = await import('../styles/skarp/icons.js');
const A = await import('../styles/skarp/access.js');

const DIR = fileURLToPath(new URL('../styles/skarp/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const IDS = ['skarp.lightningSlap', 'skarp.thunderSwarm', 'skarp.rumbleAndFlash', 'skarp.dash', 'skarp.thunderClap'];

export const tests = {
  registry() {
    const S = getStyle('skarp'), bad = validateStyle('skarp');
    const cds = Object.fromEntries(IDS.map((id) => [id, getAbility(id)?.cooldown ?? null]));
    const Z = getZone('skarp.papayaVision');
    const ok = bad.length === 0 && IDS.every((id) => !!getAbility(id))
      && S.hidden === true && S.restricted === true && S.awakening == null && S.rarity === 'exclusive'
      && S.slots.a1.onBall === 'skarp.thunderSwarm' && S.slots.a1.offBall === 'skarp.lightningSlap'
      && S.slots.a2.onBall === 'skarp.dash' && S.slots.a2.offBall === 'skarp.thunderClap'
      && getAbility('skarp.rumbleAndFlash').kind === 'followup'
      && ['skarp.lightningSlap', 'skarp.thunderSwarm', 'skarp.dash', 'skarp.thunderClap'].every((id) => cds[id] === 60)
      && !!Z && Z.hidden === true && Z.style === 'skarp' && C.PAPAYA.uses === 3
      && !STYLE_IDS.includes('skarp');                                  // (never dealt, never listed)
    return { ok, bad, cds, hidden: S.hidden, inDeal: STYLE_IDS.includes('skarp'), zone: !!Z };
  },
  configTags() {
    const src = readFileSync(DIR + 'config.js', 'utf8').split('\n');
    const TAG = /\/\/.*\b(official|observed|community|estimate|unknown|adaptation)\b/;
    const untagged = [];
    let inTable = false;
    for (const [i, line] of src.entries()) {
      if (/^export const [A-Z]+ = \{/.test(line)) { inTable = true; continue; }
      if (/^\};?/.test(line)) { inTable = false; continue; }
      if (inTable && /^\s+[a-zA-Z]+:\s*(-?[\d.]+|true|false|'[^']*')\s*,/.test(line) && !TAG.test(line) && !TAG.test(src[i - 1] || '')) untagged.push(`${i + 1}: ${line.trim()}`);
    }
    return { ok: untagged.length === 0, untagged: untagged.slice(0, 12), n: untagged.length };
  },
  aiHints() {
    const need = [...IDS, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const noAwaken = AI.awaken.want({}) === 0;
    return { ok: missing.length === 0 && noAwaken && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('skarp').ai === AI, missing, noAwaken };
  },
  icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const noIcon = IDS.filter((id) => !getAbility(id).icon);
    return { ok: !bad.length && !noIcon.length, bad, noIcon };
  },
  purity() {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.js'));
    const hits = [], crlf = [];
    for (const f of files) {
      const s = readFileSync(DIR + f, 'utf8');
      if (s.includes('\r\n')) crlf.push(f);
      const sim = !['fx.js', 'sfx.js'].includes(f);
      for (const re of [/Math\.random/, /Date\.now|new Date\(/, /performance\.now/]) if (re.test(s.replace(/\/\/.*$/gm, '')) && (sim || re.source.startsWith('Math'))) hits.push(`${f}: ${re.source}`);
    }
    return { ok: !hits.length && !crlf.length && files.length >= 10, files, hits, crlf };
  },
  // who may turn Skarp on: the policy (access.js) and the server's copy agree, case by case
  accessPolicy() {
    const cfg = (policy) => ({ rooms: { special: ['skarp'], specialPolicy: policy } });
    const cases = [
      ['host', { kind: 'world', isPublic: false }, { host: true }, null],
      ['host', { kind: 'world', isPublic: true }, { host: true }, 'public'],
      ['host', { kind: 'world', isPublic: false }, { host: false }, 'host'],
      ['host', { kind: 'plaza', isPublic: false }, { host: true }, 'world'],
      ['admin', { kind: 'world', isPublic: false }, { host: true }, 'admin'],
      ['admin', { kind: 'world', isPublic: false }, { host: true, admin: true }, null],
      ['off', { kind: 'world', isPublic: false }, { host: true, admin: true }, 'off'],
    ];
    const out = cases.map(([pol, room, who, want]) => {
      const a = A.refusal(pol, room, who), b = specialRefusal(cfg(pol), room, who);
      return { pol, want, a, b, ok: want == null ? a == null && b == null : a != null && b != null };
    });
    const list = cleanSpecial(['skarp', 'skarp', 'ace', 7], cfg('host')), off = cleanSpecial(['skarp'], cfg('off'));
    const rules = [A.allowedBy({ special: ['skarp'] }, 'skarp'), A.allowedBy({}, 'skarp'), A.allowedBy(null, 'skarp')];
    const ok = out.every((x) => x.ok) && list.join() === 'skarp' && off.length === 0 && rules.join() === 'true,false,false';
    return { ok, bad: out.filter((x) => !x.ok), list, off, rules };
  },
  // the sim's own check: Skarp only where rules.special allows him (and his hidden Zone with him)
  async roomLoadout() {
    await loadRoomAssets();
    const plain = cleanLoadout({ style: 'skarp', zone: 'skarp.papayaVision' });
    const allowed = cleanLoadout({ style: 'skarp', zone: 'skarp.papayaVision' }, ['skarp']);
    const stray = cleanLoadout({ style: 'ace', zone: 'skarp.papayaVision' }, ['skarp']);
    const notListed = validLoadout?.({ style: 'skarp' });
    const sp = [specialOf({ special: ['skarp', 'ace', 'nope'] }).join(), specialOf({}).length];
    const seatOf = (rules) => {
      const room = createRoom({ mode: 'lobby', seed: 31, authority: true, rules, seats: [{ member: 'm0', loadout: { style: 'skarp' } }, { member: 'm1', loadout: { style: 'ace' } }] });
      try {
        const a = room.seats[0].athlete, L = room.sim.layer;
        const r = room.event({ type: 'loadout', seat: 1, loadout: { style: 'skarp' } });
        return { s0: L.styleOf(a)?.id, z0: a.anime?.zoneId ?? null, set1: !!r?.ok, special: room.rules.special.join() };
      } finally { room.dispose?.(); }
    };
    const off = seatOf({}), on = seatOf({ special: ['skarp'] });
    const ok = plain === null && allowed?.style === 'skarp' && allowed?.zone === 'skarp.papayaVision' && stray?.style === 'ace' && !stray.zone
      && sp[0] === 'skarp' && sp[1] === 0 && off.s0 !== 'skarp' && !off.set1 && on.s0 === 'skarp' && on.z0 === 'skarp.papayaVision' && on.set1 && on.special === 'skarp';
    return { ok, plain, allowed, stray, notListed, sp, off, on };
  },
  async stylesOnlyPath() {
    const sim = await makeSim({ seed: 3, mode: 'practice', you: { style: 'skarp', ball: true, brain: 'idle' } });
    try {
      const p = sim.you, L = sim.layer;
      sim.run(0.2, null, NO_STOP);
      if (L.styleOf(p)?.id !== 'skarp') L.equip(p, 'skarp');
      const r1 = L.activate(p, 'a1'), r2 = L.activate(p, 'a2');
      const cd = [L.state(p).slots.a1.cd, L.state(p).slots.a2.cd];
      const ok = !r1.ok && /play layer/.test(r1.reason) && !r2.ok && /play layer/.test(r2.reason) && cd[0] === 0 && cd[1] === 0;
      return { ok, r1: r1.reason, r2: r2.reason, cd };
    } finally { sim.dispose(); }
  },
};
