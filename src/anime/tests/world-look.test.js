// Directive 11 (W4): your appearance in the anime game (docs/anime/zones.md "Appearance"). Pure checks, no sim:
//   validOutfit        the server's and the client's check: good outfits come back cleaned, bad ones are refused (ids,
//                      slots, required slots, colours, prints, socks, number, size), the Closet's fitting rules applied
//   jerseyRoundTrip    dress -> jersey override -> off gives back the identical look; the outfit itself never changes;
//                      what the override keeps (body, shoes, hat, glasses ...) and replaces (top, outer, bottom, number)
//   aiUnaffected       the AI's kit uniform is exactly the old teamUniform; a team game's look for someone without an
//                      outfit is that uniform, with one it is the jersey over his clothes
//   profileStore       anime.name / anime.kit / anime.zone / court.fit: the Style and the Zone saved apart (a new Style
//                      never resets the Zone), the outfit in the Closet's own format and key
//   node tools/anime-test.mjs world-look
import { validOutfit, outfitBytes, MAX_OUTFIT_BYTES, SOCK_COLOURS } from '../profile/outfit.js';
import { dressAthlete, setJersey, lookFrom, bodyLook, kitLook, usualOutfit, teamAccent, jerseyOutfit } from '../profile/look.js';
import { loadProfile, saveLoadout, saveOutfit, saveName, cleanName, bodySeedOf, KEYS } from '../profile/index.js';
import { teamUniform, teamLook, TEAM_COLS } from '../modes/team.js';
import { loadMine } from '../../wardrobe/closet.js';

const J = (x) => JSON.stringify(x);
const clone = (x) => JSON.parse(J(x));
// a full outfit the way the Closet saves one
const GOOD = {
  wear: {
    top: { id: 'hoodie', c: ['#2F5FD0'], v: {} },
    outer: { id: 'trackJacket', c: ['#1f2030', '#f5f3ee'], v: {} },
    bottom: { id: 'cargoShorts', c: ['#6b6e3a'], v: { print: 'camo' } },
    shoes: { id: 'hiTops', c: ['#d8323c', '#f5f3ee'], v: {} },
    head: { id: 'capBack', c: ['#1f2030', '#9a9aa6'], v: {} },
    eyes: { id: 'sportShades', c: ['#3ff0ff', '#1f2030'], v: {} },
    neck: { id: 'chain', c: ['#ffc65a'], v: {} },
    legs: { id: 'kneeBrace', c: ['#1f2030'], v: {} },
  },
  socks: '#f5f3ee', number: 23,
};
GOOD.wear.bottom.c = ['#5a6a3a', '#3f4a2a', '#8a7a4a'];      // (a camo print carries its three colours)

export const tests = {
  validOutfit() {
    const ok1 = validOutfit(clone(GOOD));
    const mk = (f) => { const o = clone(GOOD); f(o); return o; };
    const refused = {
      notObject: validOutfit('hoodie'), noWear: validOutfit({ socks: null }), arrayWear: validOutfit({ wear: [] }),
      unknownId: validOutfit(mk((o) => { o.wear.top.id = 'cape'; })),
      wrongSlot: validOutfit(mk((o) => { o.wear.top.id = 'sneakers'; })),
      heldSlot: validOutfit(mk((o) => { o.wear.held = { id: 'phone', c: [], v: {} }; })),
      protoSlot: validOutfit(JSON.parse('{"wear":{"__proto__":{"id":"tee","c":["#ffffff"]},"top":{"id":"tee","c":["#ffffff"]},"bottom":{"id":"jorts","c":["#4f78b0"]},"shoes":{"id":"sneakers","c":["#ffffff","#000000"]}}}')),
      protoId: validOutfit(mk((o) => { o.wear.top.id = 'constructor'; })),
      noShoes: validOutfit(mk((o) => { delete o.wear.shoes; })),
      shortHex: validOutfit(mk((o) => { o.wear.top.c = ['#fff']; })),
      namedColour: validOutfit(mk((o) => { o.wear.top.c = ['red']; })),
      noColour: validOutfit(mk((o) => { o.wear.top.c = []; })),
      fiveColours: validOutfit(mk((o) => { o.wear.top.c = ['#111111', '#222222', '#333333', '#444444', '#555555']; })),
      unknownPrint: validOutfit(mk((o) => { o.wear.bottom.v.print = 'paisley'; })),
      printShort: validOutfit(mk((o) => { o.wear.bottom.c = ['#5a6a3a']; })),
      pinkSocks: validOutfit(mk((o) => { o.socks = '#ff6f9a'; })),
      number100: validOutfit(mk((o) => { o.number = 100; })),
      numberFrac: validOutfit(mk((o) => { o.number = 1.5; })),
      numberNeg: validOutfit(mk((o) => { o.number = -1; })),
      numberStr: validOutfit(mk((o) => { o.number = '7'; })),
      huge: validOutfit(mk((o) => { o.pad = 'x'.repeat(MAX_OUTFIT_BYTES * 2); })),
    };
    // cleaned: lower-case colours, unknown keys dropped, no socks = null, the Closet's rules (a hood with no hooded top
    // comes off; leg gear with long pants comes off; over-ear headphones under a helmet go round the neck)
    const c2 = validOutfit(mk((o) => { o.evil = 1; o.wear.top.v = { print: undefined, dir: 'x' }; delete o.socks; o.number = null; }));
    const hood = validOutfit({ wear: { top: { id: 'tee', c: ['#ffffff'] }, head: { id: 'hood', c: ['#ffffff'] }, bottom: { id: 'jeans', c: ['#4f78b0'] }, shoes: { id: 'sneakers', c: ['#ffffff', '#000000'] }, legs: { id: 'kneeBrace', c: ['#1f2030'] } }, socks: null });
    const phones = validOutfit({ wear: { top: { id: 'tee', c: ['#ffffff'] }, head: { id: 'helmet', c: ['#ffffff', '#000000'] }, ears: { id: 'headphones', c: ['#1f2030', '#ff6f9a'] }, bottom: { id: 'jorts', c: ['#4f78b0'] }, shoes: { id: 'sneakers', c: ['#ffffff', '#000000'] } } });
    const usual = usualOutfit(bodyLook('you'), {});
    const rt = validOutfit(JSON.parse(J(ok1)));
    const ok = !!ok1 && ok1.wear.top.c[0] === '#2f5fd0' && ok1.number === 23 && ok1.socks === '#f5f3ee' && Object.keys(ok1).join() === 'wear,socks,number'
      && Object.values(refused).every((v) => v === null)
      && !!c2 && !('evil' in c2) && J(c2.wear.top.v) === '{}' && c2.socks === null && c2.number === null
      && !!hood && !hood.wear.head && !hood.wear.legs && !!phones && phones.wear.ears.id === 'headphonesNeck'
      && !!validOutfit(usual) && J(rt) === J(ok1) && outfitBytes(ok1) <= MAX_OUTFIT_BYTES && SOCK_COLOURS.includes(null);
    return { ok, good: !!ok1, bytes: outfitBytes(ok1), refusedNotNull: Object.entries(refused).filter(([, v]) => v !== null).map(([k]) => k), c2: !!c2, hood: hood && Object.keys(hood.wear), phones: phones?.wear.ears.id, usual: !!validOutfit(usual) };
  },

  jerseyRoundTrip() {
    const p = { name: 'Kai' }, outfit = validOutfit(clone(GOOD)), saved = J(outfit);
    const look1 = clone(dressAthlete(p, { outfit, bodySeed: 'kai' }));
    const jersey = { col: '#e2483a', trim: '#ffffff', number: 7 };
    const look2 = clone(setJersey(p, jersey));
    const look3 = clone(setJersey(p, null));
    const W2 = look2.wear;
    const kept = ['skin', 'hair', 'hairStyle', 'eyes', 'chibi', 'shoes', 'shoeAccent', 'socks', 'hat', 'glasses', 'glassesTint'].filter((k) => J(look1[k]) !== J(look2[k]));
    const ok = J(look3) === J(look1) && J(p.dress.outfit) === saved && J(outfit) === saved
      && W2.top.id === 'jersey' && W2.top.c[0] === '#e2483a' && W2.bottom.id === 'meshShorts' && !W2.outer && look2.number === 7 && look2.jersey === '#e2483a'
      && W2.shoes.id === 'hiTops' && W2.head.id === 'capBack' && W2.eyes.id === 'sportShades' && W2.neck.id === 'chain' && W2.legs.id === 'kneeBrace' && kept.length === 0
      && look1.wear.top.id === 'hoodie' && look1.number === 23
      // the same pure composition from the layers, and a hood comes off under a jersey
      && J(lookFrom(p.dress)) === J(look1)
      && !jerseyOutfit({ wear: { ...outfit.wear, top: { id: 'hoodie', c: ['#000000'], v: {} }, head: { id: 'hood', c: ['#000000'], v: {} } } }, jersey).wear.head;
    return { ok, same: J(look3) === J(look1), changedByJersey: kept, top: W2.top.id, bottom: W2.bottom.id, outer: !!W2.outer, number: look2.number };
  },

  aiUnaffected() {
    const cases = [['#e2483a', 'Riku', 3], ['#3a7fe2', 'Sora', 12], ['#9aa0c8', 'you', 1]];
    const same = cases.every(([c, n, k]) => J(teamUniform(c, n, k)) === J(kitLook(bodyLook(n), { col: c, number: k })) && !('wear' in teamUniform(c, n, k)) && !('outfit' in teamUniform(c, n, k)));
    const ai = { name: 'Riku' };
    const aiLook = teamLook(ai, TEAM_COLS[1], 'Riku', 12);
    const you = { name: 'You' };
    dressAthlete(you, { outfit: validOutfit(clone(GOOD)), bodySeed: bodySeedOf('You') });
    const before = J(you.look), yourTeam = teamLook(you, TEAM_COLS[0], 'You', 1);
    const noOutfit = { name: 'Kenji' }; dressAthlete(noOutfit, { bodySeed: 'Kenji', jersey: { col: TEAM_COLS[1], number: 4 } });
    const acc = teamAccent({ playTeam: { team: 1 } }, TEAM_COLS), accJ = teamAccent(you, TEAM_COLS);
    const ok = same && J(aiLook) === J(teamUniform(TEAM_COLS[1], 'Riku', 12)) && yourTeam.wear.top.id === 'jersey' && yourTeam.jersey === TEAM_COLS[0]
      && J(you.look) === before && !you.dress.jersey
      && J(noOutfit.look) === J(teamUniform(TEAM_COLS[1], 'Kenji', 4)) && acc.col === TEAM_COLS[1] && acc.ring && accJ.col === null;
    return { ok, same, yourTop: yourTeam.wear.top.id, accent: acc, kitForNoOutfit: J(noOutfit.look) === J(teamUniform(TEAM_COLS[1], 'Kenji', 4)) };
  },

  profileStore() {
    const mem = new Map(), had = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage'), prev = globalThis.localStorage;
    globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
    try {
      const empty = loadProfile();
      saveLoadout({ style: 'star', zone: 'jackpot.777' });
      saveLoadout({ style: 'giant' });                       // (a new Style: the Zone stays)
      const a = loadProfile().loadout;
      saveLoadout({ zone: 'thief.devour' });                 // (a new Zone: the Style stays)
      const b = loadProfile().loadout;
      const saved = saveOutfit(clone(GOOD)), bad = saveOutfit({ wear: { top: { id: 'cape' } } });
      const raw = JSON.parse(mem.get(KEYS.outfit)), mine = loadMine(), P = loadProfile();
      const nm = saveName('  Kai\u0007  the  Great Shooter  '), P2 = loadProfile();
      const ok = empty.name === 'You' && empty.outfit === null && empty.loadout.style === null && empty.loadout.zone === null
        && a.style === 'giant' && a.zone === 'jackpot.777' && b.style === 'giant' && b.zone === 'thief.devour'
        && !!saved && bad === null && KEYS.outfit === 'court.fit' && Object.keys(raw).join() === 'wear,socks,number' && J(P.outfit) === J(saved) && !!mine
        && nm === 'Kai the Great Sh' && P2.name === nm && mem.get('anime.name') === nm && bodySeedOf('You') === 'you' && cleanName('   ') === null;
      return { ok, a, b, saved: !!saved, bad, keys: [...mem.keys()], name: P2.name };
    } finally { if (had) globalThis.localStorage = prev; else delete globalThis.localStorage; }
  },
};
