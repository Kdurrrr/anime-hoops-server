// local-input (P1 shared device, docs/portable/SHARED-DEVICE.md), headless: `node tools/anime-test.mjs local-input`.
// The bindings (defaults valid, rebinding never makes a conflict, storage is cleaned), the router (every key of the
// shared layout reaches exactly one player's encoder and nothing of the other's: the "no input conflicts" proof),
// held keys shared by two sources, pads (standard mapping, edges, a pad that goes away), and the local menu (draws in
// whole pixels on 3 sizes, navigates, rebinds by capture, cancels, never stores a conflict).
import { ACTIONS, ACTION_IDS, defaultBindings, validate, rebind, routes, loadBindings, saveBindings, keyLabel, unbindSlot, RESERVED, STORAGE_KEY } from '../input/bindings.js';
import { createLocalPlayers } from '../input/local-players.js';
import { padCodes, createPads, PAD_BUTTONS } from '../input/gamepad.js';
import { createInputEncoder, HELD_KEYS, PRESS_KEYS } from '../net/input.js';
import { createLocalMenu, cleanSettings } from '../ui/local/menu.js';
import { SoftCanvas, installSoftDocument } from '../ui/net/softcanvas.js';
import { resetPatterns } from '../ui/net/gfx.js';
import { pixelText } from '../../render/pixelfont.js';

const memStore = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const empty = (f) => f.held === 0 && f.pressed === 0 && f.released === 0;
const withSoft = (fn) => { const restore = installSoftDocument(); resetPatterns(); try { return fn(); } finally { restore(); resetPatterns(); } };

export const tests = {
  defaultsValid() {
    const b = defaultBindings(), v = validate(b);
    // solo = the game's own keys: every action's first key is its logical code
    const soloSame = ACTIONS.every((a) => b.solo[0][a.id][0] === a.code);
    // every logical key the encoder knows is reachable from every player in every layout
    const logical = new Set([...HELD_KEYS.map((k) => (k === 'Shift' ? 'ShiftLeft' : k)), ...PRESS_KEYS]);
    const covers = ['solo', 'shared'].every((L) => b[L].every((m) => [...logical].every((c) => ACTIONS.some((a) => a.code === c && m[a.id].length))));
    return { ok: v.ok && soloSame && covers && ACTION_IDS.length === 20, v, soloSame, covers };
  },
  sharedHalvesDisjoint() {
    const b = defaultBindings(), keys = b.shared.map((m) => new Set(Object.values(m).flat()));
    const both = [...keys[0]].filter((k) => keys[1].has(k));
    const reserved = [...keys[0], ...keys[1]].filter((k) => RESERVED.has(k));
    return { ok: both.length === 0 && reserved.length === 0 && keys[0].size >= 20 && keys[1].size >= 20, both, reserved, p1: keys[0].size, p2: keys[1].size };
  },
  rebindSwapsNeverConflicts() {
    let b = defaultBindings(); const out = [];
    // P1 takes P2's shoot key: P2's shoot gets P1's old one
    let r = rebind(b, 'shared', 0, 'shoot', 'KeyJ'); out.push(r.ok, r.swapped?.player === 1 && r.swapped?.action === 'shoot' && r.swapped?.code === 'KeyF');
    b = r.bindings; out.push(b.shared[0].shoot[0] === 'KeyJ', b.shared[1].shoot.includes('KeyF'), validate(b).ok);
    // a key of the same player's other action: swapped within the player
    r = rebind(b, 'solo', 0, 'jump', 'KeyK'); out.push(r.ok, r.bindings.solo[0].shoot[0] === 'Space', validate(r.bindings).ok);
    // reserved keys and junk are refused, nothing changes
    for (const code of ['Escape', 'Enter', 'F5', 'Tab', '', 'Key<script>']) { const x = rebind(b, 'solo', 0, 'jump', code); out.push(!x.ok); }
    // a second key, then removing it; the last key of an action can't be removed
    r = rebind(b, 'solo', 0, 'jump', 'KeyZ', 1); out.push(r.ok, r.bindings.solo[0].jump.join() === 'Space,KeyZ');
    const u = unbindSlot(r.bindings, 'solo', 0, 'jump', 1); out.push(u.ok && u.bindings.solo[0].jump.join() === 'Space');
    out.push(!unbindSlot(u.bindings, 'solo', 0, 'jump', 0).ok);
    // fuzz: 400 random rebinds, the layout stays valid every time
    let s = 12345; const rnd = (n) => { s = (s * 1103515245 + 12345) >>> 0; return s % n; };
    const pool = ['KeyA', 'KeyB', 'KeyC', 'KeyF', 'KeyJ', 'KeyK', 'Space', 'ArrowUp', 'ShiftLeft', 'ShiftRight', 'Digit1', 'Comma', 'KeyZ', 'KeyM', 'Numpad5', 'Escape'];
    let fuzzOk = true;
    for (let i = 0; i < 400; i++) {
      const L = rnd(2) ? 'shared' : 'solo', p = L === 'shared' ? rnd(2) : 0;
      const x = rebind(b, L, p, ACTION_IDS[rnd(20)], pool[rnd(pool.length)], rnd(2));
      if (x.ok) b = x.bindings;
      if (!validate(b).ok) { fuzzOk = false; break; }
    }
    out.push(fuzzOk);
    return { ok: out.every(Boolean), out };
  },
  storageCleaned() {
    const st = memStore(), b = rebind(defaultBindings(), 'shared', 1, 'jump', 'KeyZ').bindings, out = [];
    out.push(saveBindings(st, b), JSON.stringify(loadBindings(st)) === JSON.stringify(b));
    st.setItem(STORAGE_KEY, '{not json'); out.push(JSON.stringify(loadBindings(st)) === JSON.stringify(defaultBindings()));
    // a stored shared layout with a conflict: that layout falls back to its defaults, the solo one is kept
    const bad = defaultBindings(); bad.solo[0].jump = ['KeyZ']; bad.shared[1].shoot = ['KeyF'];
    st.setItem(STORAGE_KEY, JSON.stringify(bad));
    const l = loadBindings(st); out.push(l.solo[0].jump[0] === 'KeyZ', JSON.stringify(l.shared) === JSON.stringify(defaultBindings().shared), validate(l).ok);
    // no storage at all (a throwing one): defaults, and saving says no
    const boom = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
    out.push(validate(loadBindings(boom)).ok, saveBindings(boom, defaultBindings()) === false, validate(loadBindings(null)).ok);
    return { ok: out.every(Boolean), out };
  },
  // the acceptance proof for "no input conflicts": every physical key of the shared layout, alone, changes only its
  // own player's InputFrame, and only the bit of its own action
  sharedRoutingExclusive() {
    const b = defaultBindings(), e1 = createInputEncoder(), e2 = createInputEncoder(), encs = [e1, e2];
    const lp = createLocalPlayers({ encoders: encs, bindings: b, layout: 'shared' });
    const bad = [];
    let checked = 0;
    b.shared.forEach((m, p) => {
      for (const a of ACTIONS) for (const code of m[a.id]) {
        e1.take(); e2.take();
        const who = lp.down(code);
        const f = [e1.take(), e2.take()];
        lp.up(code); e1.take(); e2.take();
        checked++;
        const mine = f[p], other = f[1 - p];
        // the expected frame: the same logical key pressed on a fresh encoder
        const ref = createInputEncoder(); ref.keydown(a.code); const want = ref.take();
        if (who !== p || !empty(other) || mine.held !== want.held || mine.pressed !== want.pressed) bad.push({ code, p, action: a.id, who, mine, other });
      }
    });
    // keys of no one do nothing
    for (const code of ['Escape', 'Enter', 'KeyZ', 'Backquote']) { if (lp.down(code) !== -1) bad.push({ code, stray: true }); lp.up(code); }
    // both players at once, all their movement keys held: each frame holds its own four
    for (const c of ['KeyW', 'KeyD', 'ArrowUp', 'ArrowRight']) lp.down(c);
    const f1 = e1.take(), f2 = e2.take(); const both = f1.held === 0b1001 && f2.held === 0b1001;
    return { ok: !bad.length && checked >= 40 && both, checked, bad: bad.slice(0, 5), both };
  },
  heldBySeveralSources() {
    const e = createInputEncoder(), lp = createLocalPlayers({ encoders: [e], bindings: defaultBindings(), layout: 'solo' }), out = [];
    lp.down('ShiftLeft'); lp.down('ShiftRight'); lp.up('ShiftLeft');
    out.push((e.take().held & 16) !== 0);                       // still sprinting: the right Shift holds it
    lp.up('ShiftRight'); out.push((e.take().held & 16) === 0);
    // a pad and a key on one action: up only when both let go
    lp.down('KeyW'); lp.padInput(0, 'p0', ['KeyW']); lp.up('KeyW'); out.push((e.take().held & 1) === 1);
    lp.padInput(0, 'p0', []); out.push((e.take().held & 1) === 0);
    // auto-repeat doesn't press twice; blur lets everything go and releases K (the shot's hold)
    lp.down('KeyK'); e.take(); lp.down('KeyK', true); out.push(e.take().pressed === 0);
    lp.blur(); const fb = e.take(); out.push(fb.held === 0 && fb.released !== 0);
    // the layout switch drops what was held
    lp.down('KeyA'); lp.setLayout('shared'); out.push((e.take().held & 2) === 0, lp.players === 1);   // (one encoder: one player)
    return { ok: out.every(Boolean), out };
  },
  pads() {
    const btn = (on) => ({ pressed: on, value: on ? 1 : 0 });
    const mk = (index, press = [], axes = [0, 0, 0, 0], mapping = 'standard') => ({ index, id: 'Test pad ' + index, connected: true, mapping, axes, buttons: Array.from({ length: 17 }, (_, i) => btn(press.includes(i))) });
    const out = [];
    out.push(padCodes(mk(0, [0, 2])).codes.join() === 'KeyK,Space');
    out.push(padCodes(mk(0, [], [-0.9, -0.9, 0, 0])).codes.join() === 'KeyA,KeyW');
    out.push(padCodes(mk(0, [], [0.2, 0.1, 0, 0])).codes.length === 0);            // dead zone
    out.push(padCodes(mk(0, [], [0, 0, 0.1, 0.95])).codes.join() === 'ArrowDown'); // right stick flick
    out.push(padCodes(mk(0, [0], [0, 0, 0, 0], 'xinput-odd')).codes.length === 0);  // not standard: unused
    out.push(Object.values(PAD_BUTTONS).every((c) => HELD_KEYS.includes(c === 'ShiftLeft' ? 'Shift' : c) || PRESS_KEYS.includes(c)));
    let list = [mk(1, [9]), mk(0, [7])];
    const P = createPads({ getPads: () => list });
    const a = P.poll(); out.push(a.length === 2 && a[0].index === 0 && a[1].menu === true && a[0].codes.join() === 'ShiftLeft');
    const b = P.poll(); out.push(b[1].menu === false);                                // (an edge, once)
    list = [null, undefined]; out.push(P.poll().length === 0);
    const C = createPads({ getPads: () => { throw new Error('blocked by policy'); } }); out.push(C.poll().length === 0);
    return { ok: out.every(Boolean), out };
  },
  menu() {
    return withSoft(() => {
      let b = defaultBindings(), settings = cleanSettings({}), applied = null, stored = 0, t = 0, played = null;
      const menu = createLocalMenu({ settings: () => settings, bindings: () => b, pads: () => [{ index: 0, id: 'pad', standard: true }], apply: (s) => { applied = s; }, saveBindings: (nb) => { if (!validate(nb).ok) throw new Error('stored a conflict'); b = nb; stored++; }, replays: () => [{ id: 1, mode: '3v3', training: null, score: [7, 5], ts: t }], playReplay: (m) => { played = m; }, now: () => t });
      const out = [], audits = [];
      const draw = (W, H) => { const cv = new SoftCanvas(W, H).record(); menu.draw(cv, W, H); const frac = cv.log.filter((c) => ![c.x, c.y, c.w, c.h].every(Number.isInteger)).length; const outside = cv.log.filter((c) => c.x < 0 || c.y < 0 || c.x + c.w > W || c.y + c.h > H).length; audits.push({ W, H, n: cv.log.length, frac, outside, bad: cv.bad.length }); };
      out.push(menu.key('KeyW') === false);                         // closed: takes nothing
      menu.open();
      for (const [W, H] of [[480, 270], [640, 360], [320, 180]]) draw(W, H);
      // players -> 2 versus, match -> 2v2, then start
      menu.key('ArrowDown'); menu.key('ArrowRight');
      menu.key('ArrowDown'); menu.key('ArrowLeft'); menu.key('ArrowLeft');
      out.push(menu.draft.players === 2 && menu.draft.team === 'vs' && menu.draft.mode === '1v1');
      menu.key('ArrowDown'); menu.key('ArrowDown'); menu.key('ArrowDown'); menu.key('ArrowDown'); menu.key('ArrowDown'); menu.key('Enter');   // ai -> training -> replays -> controls -> START
      out.push(applied && applied.players === 2 && applied.mode === '1v1' && !applied.training && !menu.isOpen);
      // training: a drill is a launch carrying its id; it is never a saved setting (cleanSettings drops it)
      applied = null; menu.open();
      for (let i = 0; i < 4; i++) menu.key('ArrowDown'); menu.key('Enter');            // resume..ai -> TRAINING, open its screen
      out.push(menu.screen === 'training');
      for (const [W, H] of [[480, 270], [640, 360], [320, 180]]) draw(W, H);
      menu.key('ArrowDown'); menu.key('ArrowDown'); menu.key('Enter');                // OPEN, 1-ON-1, ABILITY -> launch ABILITY
      out.push(applied && applied.training === 'ability' && !menu.isOpen, JSON.stringify(cleanSettings(applied)).indexOf('training') < 0);
      menu.open(); for (let i = 0; i < 4; i++) menu.key('ArrowDown'); menu.key('Enter'); menu.key('Escape');   // into training, Esc back
      out.push(menu.screen === 'main');
      // replays: the REPLAYS screen lists saved matches; Enter on one plays it and closes the menu
      menu.open(); for (let i = 0; i < 5; i++) menu.key('ArrowDown'); menu.key('Enter');   // resume..ai..training -> REPLAYS
      out.push(menu.screen === 'replays');
      for (const [W, H] of [[480, 270], [640, 360], [320, 180]]) draw(W, H);
      menu.key('Enter'); out.push(played && played.id === 1 && !menu.isOpen);
      // controls: shared P1, shoot = J (P2's): swapped, stored valid
      menu.open(); for (let i = 0; i < 6; i++) menu.key('ArrowDown'); menu.key('Enter');
      out.push(menu.screen === 'controls');
      menu.key('ArrowRight');                                       // (tab row: 1 PLAYER -> SHARED: P1)
      for (let i = 0; i < 7; i++) menu.key('ArrowDown');            // row 7 = shoot
      menu.key('Enter'); out.push(menu.capturing);
      for (const [W, H] of [[480, 270], [640, 360], [320, 180]]) draw(W, H);
      menu.key('KeyJ'); out.push(!menu.capturing, b.shared[0].shoot[0] === 'KeyJ', b.shared[1].shoot.includes('KeyF'), stored === 1);
      // Esc while capturing cancels; Escape itself can't be bound
      menu.key('Enter'); menu.key('Escape'); out.push(!menu.capturing && menu.screen === 'controls' && stored === 1);
      menu.key('Escape'); out.push(menu.screen === 'main'); menu.key('Escape'); out.push(!menu.isOpen);
      t += 10000;
      const clean = audits.every((a) => a.n > 8 && a.frac === 0 && a.outside === 0 && a.bad === 0);
      return { ok: out.every(Boolean) && clean, out, audits };
    });
  },
  labelsDrawable() {
    // every default key's label is made only of characters the pixel font draws
    const ok = /^[A-Z0-9 .,:!?'"\-+&/()%]+$/;
    const labels = [...new Set(Object.values(defaultBindings()).filter(Array.isArray).flat().flatMap((m) => Object.values(m).flat()).map(keyLabel))];
    const bad = labels.filter((l) => !ok.test(l));
    return { ok: !bad.length && typeof pixelText === 'function', labels: labels.length, bad };
  },
};
