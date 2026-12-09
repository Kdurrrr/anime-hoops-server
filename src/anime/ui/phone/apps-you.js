// The world phone's "you" apps: Character (the street game's Closet, reused whole), Styles, Zones, Loadout and Settings.
//
// The Closet (src/ui/closet.js closetPage) is built for the street phone: it takes the phone's widgets (el, tap, T,
// confirm) and a `ui` with ui.sound(name, vol) and ui.closet = { you(), get(), set(o), reset(), face(k), mannequin() }.
// makeYou() below is that adapter for the anime game, on W4's profile (src/anime/profile): you() is your body (bodyLook of
// your name's seed), get() your outfit (the profile's 'court.fit', else the one the street game gives you), set() saves
// it through profile saveOutfit (validated, 'court.fit') and sends it to the room with client.setProfile({ outfit }). The zoom on you (createClosetView)
// needs the game's canvas: pass { gameCanvas, closetAnchor } to createPhone and call phone.update(dt) every frame.
//
// Styles and Zones are picked independently: picking a Style keeps your Zone, picking a Zone keeps your Style.
// client.setLoadout({ style, zone }); the phone says when it applies (applyWhen: now / next dead ball / next match).
import { TXT, txt, para, canvas, show, U } from '../../../ui/pixkit.js';
import { closetPage, createClosetView } from '../../../ui/closet.js';
import { applyOutfit } from '../../../wardrobe/dress.js';
import * as PROFILE from '../../profile/index.js';
import { bodyLook, usualOutfit } from '../../profile/look.js';
import { Player } from '../../../rig.js';
import { PPF } from '../../../config.js';
import { drawPlayers } from '../../../draw-player.js';
import { BASE_LOOK } from '../../../stats.js';
import * as styleCore from '../../core/style.js';
import { Q, setFx, QUALITIES } from '../../fx/quality.js';
import { patch } from './kit.js';
import { dyn } from './apps-rooms.js';
import { applyWhen, WHEN_TEXT, NAME_MAX, has } from './model.js';


// ---------------------------------------------------------------- you: body, outfit, Styles, Zones, loadout
// The default backend is W4's profile (src/anime/profile: name 'anime.name', outfit 'court.fit', loadout 'anime.kit' /
// 'anime.zone'; the body from the name through profile/look.js bodyLook). opts.profile may override any of
// { name, sex, body(), outfit, saveOutfit(o), saveName(n), loadout }. Saving also tells the room: client.setProfile.
export function makeYou({ client, profile, styles, zones, zoneComponents }) {
  const P = profile || null;
  const nameOf = () => String(P?.name || PROFILE.loadProfile().name || client?.world?.profile?.name || 'You').slice(0, NAME_MAX);
  let bodyKey = null, body = null;
  const you = () => {
    if (P?.body) return { ...BASE_LOOK, ...P.body() };
    const k = PROFILE.bodySeedOf(nameOf());
    if (k !== bodyKey) { bodyKey = k; try { body = bodyLook(k); } catch { body = { ...BASE_LOOK, mannequin: false }; } }
    return body;
  };
  // the outfit: the profile's ('court.fit', the street game's Closet), else the one the street game gives you
  let cached = null;
  const outfit = () => {
    if (P && P.outfit) return P.outfit;
    if (!cached) { cached = PROFILE.loadProfile().outfit; if (!cached) { try { cached = usualOutfit(you()); } catch { cached = { wear: {}, socks: '#f5f3ee', number: null }; } } }
    return cached;
  };
  const saveOutfit = (o) => {
    const c = P?.saveOutfit ? P.saveOutfit(o) : PROFILE.saveOutfit(o);
    cached = o ? c || o : null;
    if (has(client, 'setProfile')) client.setProfile({ outfit: o ? cached : null });
  };
  const saveName = (n) => {
    const c = P?.saveName ? P.saveName(n) : PROFILE.saveName(n);
    if (c && has(client, 'setProfile')) client.setProfile({ name: c });
    return c;
  };
  const saveLoadout = (l) => { try { PROFILE.saveLoadout({ style: l.style, zone: l.zone || null }); } catch { /* (fine) */ } };
  const lookIn = (o) => { const b = you(); return { ...BASE_LOOK, ...applyOutfit({ ...BASE_LOOK, skin: b.skin, hair: b.hair, hairStyle: b.hairStyle, eyes: b.eyes, chibi: b.chibi, mannequin: false, blinkOff: 1 }, { fit: 'yours', wear: o.wear, socks: o.socks, number: o.number }) }; };

  // Styles and Zones (arrays or functions; the hud's card shape: { id, name, title, rarity, palette, blurb, moves, awakening, zones })
  const listStyles = () => ((typeof styles === 'function' ? styles() : styles) || []).map((s) => ({
    id: s.id, name: s.name || s.id, title: s.title || '', rarity: s.rarity || '', col: s.palette?.main || s.col || '#9aa0c8', blurb: s.blurb || '',
    moves: s.moves || [], awakening: typeof s.awakening === 'string' ? s.awakening : s.awakening?.name || '', zones: (s.zones || []).map((z) => (typeof z === 'string' ? { id: z } : z)),
  }));
  const listZones = () => {
    let given = typeof zones === 'function' ? zones() : zones;
    if (!given && typeof styleCore.zonesFor === 'function') { try { given = styleCore.zonesFor(null); } catch { given = null; } }
    if (given && given.length) return given.filter((z) => !z.hidden).map((z) => ({ id: z.id, name: z.name || z.id, blurb: z.blurb || '', style: z.style || null, components: z.components || null }));
    const out = [], seen = new Set();
    for (const s of listStyles()) for (const z of s.zones) if (z.id && !seen.has(z.id)) { seen.add(z.id); out.push({ id: z.id, name: z.name || z.id, blurb: z.blurb || '', style: s.id, components: z.components || null }); }
    return out;
  };
  const styleById = (id) => listStyles().find((s) => s.id === id) || null;
  const zoneById = (id) => listZones().find((z) => z.id === id) || null;
  const loadout = (w) => {
    const l = w?.me?.loadout || P?.loadout || PROFILE.loadProfile().loadout;
    const S = listStyles(), style = l?.style && S.some((s) => s.id === l.style) ? l.style : S[0]?.id || null;
    return { style, zone: l?.zone || null };
  };
  const zoneOf = (l) => (l.zone && zoneById(l.zone) ? l.zone : styleById(l.style)?.zones?.[0]?.id || null);          // (no Zone picked: the Style's first)
  // a Zone's components for a Style: W4's zoneComponents if it's there, else the zone's own fields
  const components = (zoneId, styleId) => {
    const f = zoneComponents || styleCore.zoneComponents;
    const z = zoneById(zoneId);
    if (typeof f === 'function') { try { const r = f(zoneId, styleId) || []; if (r.length || !z?.components) return r.map((c) => ({ id: c.id, text: c.text || c.id, active: c.active !== false, why: c.why || '' })); } catch { /* (fall through) */ } }
    // (a Zone W4's registry doesn't know - the lab's, a test's: its own fields, the same rule)
    if (z?.components) return z.components.map((c) => { const need = c.needs?.style || c.style || null; const active = !need || need === styleId; return { id: c.id, text: c.text || c.id, active, why: active ? '' : `needs ${styleById(need)?.name || need}` }; });
    return [];
  };
  // a Zone is recommended for a Style when the Style lists it (a hint, never a rule)
  const recommended = (zoneId, styleId) => !!styleById(styleId)?.zones?.some((z) => z.id === zoneId);
  return { name: nameOf, body: you, outfit, saveOutfit, saveName, saveLoadout, recommended, lookIn, styles: listStyles, zones: listZones, styleById, zoneById, loadout, zoneOf, components, profile: P };
}

// ---------------------------------------------------------------- a small picture of you (the Closet's thumbnail way)
const BODY = { heightIn: 70, weightLb: 168, wingspanIn: 72, legRatio: 0.52, shoulderWidthIn: 18, hipWidthIn: 11, handSpanIn: 8.6, dominantHand: 'R', speed: 50, accel: 50, agility: 55, balance: 55, coordination: 50, strength: 45, reactionMs: 240, ballHandle: 20, vertical: 30 };
let poser = null;
export function drawYou(dst, look) {
  const x = dst.getContext('2d');
  x.clearRect(0, 0, dst.width, dst.height);
  try {
    if (!poser) { poser = new Player({ x: 50, y: 50, facing: Math.PI / 2 + 0.45, look: {}, stats: BODY }); poser.time = 1; for (let k = 0; k < 20; k++) poser.update(1 / 60, { dir: { x: 0, y: 0 }, speed: 0, sprint: false, moves: [] }); }
    poser.look = look;
    drawPlayers(x, [poser], { x: poser.pos.x * PPF - (dst.width >> 1), y: poser.pos.y * PPF - 41 - ((dst.height - 50) >> 1) });
    return true;
  } catch { return false; }
}

// ================================================================ Character (the Closet)
let view = null;
export function characterApp(ctx) {
  const { K, you, opts } = ctx;
  // the zoom on you: only with the game's canvas (the lab and the tests have none)
  if (opts.gameCanvas && !view) {
    view = createClosetView(opts.gameCanvas);
    ctx.closet = { out: () => view.close(), update: (dt) => { const a = opts.closetAnchor?.(); if (a) view.update(dt, a); }, view };
  }
  const ui = {
    sound: (n, v) => ctx.sound(n, v),
    closet: {
      you: () => { const b = you.body(); return { sex: you.profile?.sex === 'f' ? 'f' : 'm', skin: b.skin, hair: b.hair, hairStyle: b.hairStyle, eyes: b.eyes, chibi: b.chibi }; },
      get: () => you.outfit(),
      set: (o) => { you.saveOutfit(o); ctx.refresh(); },
      reset: () => { you.saveOutfit(null); ctx.refresh(); },
      face: (k) => view?.faceTo(k),
      mannequin: () => false,
      open: () => view?.open(), close: () => view?.close(), on: () => !!view?.on,
    },
  };
  view?.open();
  let page;
  try { page = closetPage({ ui, el: K.el, tap: K.tap, T: K.T, confirm: K.confirm }); }
  catch (e) { (globalThis.window?.__reportError || console.error)(e, 'phone closet'); page = [K.note('the closet could not open here.', TXT.red)]; }
  return page;
}

// ================================================================ Styles
const open = { style: null, zone: null };              // (the card that's unfolded)
const pal = (col) => [col, col];
function whenNote(ctx) {
  const { K, world } = ctx, e = K.el('div');
  K.reg(e, () => { const w = world(), wh = applyWhen(w), pend = w.me.nextLoadout; const s = pend ? `waiting: ${ctx.you.styleById(pend.style)?.name || pend.style} / ${ctx.you.zoneById(pend.zone)?.name || 'default zone'} - ${WHEN_TEXT[wh]}` : `a change ${WHEN_TEXT[wh]}`; patch(e, s, [para(s, pend ? TXT.gold : TXT.faint, 132)]); });
  return e;
}
function setLoadout(ctx, l) {
  const w = ctx.world(), wh = applyWhen(w);
  if (wh !== 'now' && w.room?.rules.loadoutPolicy === 'never') { ctx.toast('loadouts are locked until the next match', TXT.red); return; }
  ctx.call('setLoadout', { style: l.style, zone: l.zone || '' });          // (W1: both strings; '' = the Style's first Zone)
  ctx.you.saveLoadout(l);
  ctx.toast(WHEN_TEXT[wh], wh === 'now' ? TXT.green : TXT.gold);
}
export function stylesApp(ctx) {
  const { K, you, world } = ctx, { el, T, sec, group, info, btn, tap, chip } = K;
  const cur = () => you.loadout(world());
  const head = group(info('style', () => you.styleById(cur().style)?.name || '-', TXT.gold), info('zone', () => you.zoneById(you.zoneOf(cur()))?.name || '-'));
  const cards = you.styles().map((s) => {
    const card = el('div', 'pp-card'), bar = el('div', 'bar'); bar.style.background = s.col;
    const hd = el('div', 'head'), badge = el('div');
    hd.append(txt(s.name, pal(s.col), U, { bold: true }), badge);
    const sub = para(`${s.title}${s.rarity ? '  ' + s.rarity : ''}`, TXT.dim, 126);
    const more = el('div', 'pp-list');
    if (s.blurb) more.append(para(s.blurb, TXT.faint, 126));
    for (const [k, n] of s.moves) more.append(el('div', 'pk-keys', el('div', 'pk-caps', el('div', 'pk-key', T(String(k)))), para(String(n).toLowerCase(), TXT.dim, 104)));
    if (s.awakening) more.append(el('div', 'pk-keys', el('div', 'pk-caps', el('div', 'pk-key', T('G'))), para(`awakening: ${String(s.awakening).toLowerCase()}`, pal(s.col), 104)));
    if (s.zones.length) more.append(para(`its zones: ${s.zones.map((z) => z.name || z.id).join(', ')}`, TXT.faint, 126));
    const use = btn('use this style', () => setLoadout(ctx, { style: s.id, zone: you.zoneOf(cur()) }), { dis: () => cur().style === s.id, on: () => cur().style !== s.id });
    more.append(use);
    card.append(bar, hd, sub, more);
    tap(hd, () => { open.style = open.style === s.id ? null : s.id; ctx.refresh(); });
    K.reg(card, () => {
      const on = cur().style === s.id, nx = world().me.nextLoadout?.style === s.id && !on;
      card.classList.toggle('on', on);
      patch(badge, `${on}|${nx}|${open.style === s.id}`, [...(on ? [chip('equipped', true)] : nx ? [chip('next', 'blue')] : []), T(open.style === s.id ? '^' : 'v', TXT.faint)]);
      more.style.display = open.style === s.id ? '' : 'none';
    });
    return card;
  });
  if (!open.style) open.style = cur().style;
  return [head, whenNote(ctx), sec(`styles (${cards.length})`), ...cards];
}

// ================================================================ Zones
export function zonesApp(ctx) {
  const { K, you, world } = ctx, { el, T, sec, group, info, btn, tap, chip } = K;
  const cur = () => you.loadout(world());
  const head = group(info('style', () => you.styleById(cur().style)?.name || '-'), info('zone', () => you.zoneById(you.zoneOf(cur()))?.name || '-', TXT.gold));
  return [head, whenNote(ctx), dyn(ctx, () => cur().style || '', () => {
    const st = cur().style;
    // (made for your Style first: a recommendation, not a rule - every Zone can be picked)
    const rec = (z) => you.recommended(z.id, st) || z.style === st;
    const Z = you.zones().slice().sort((a, b) => rec(b) - rec(a));
    const cards = Z.map((z) => {
      const card = el('div', 'pp-card'), hd = el('div', 'head'), badge = el('div');
      hd.append(txt(z.name, TXT.white, U, { bold: true }), badge);
      const owner = you.styleById(z.style);
      const tags = el('div', 'pp-line');
      const tagKids = (on) => [...(on ? [chip('equipped', true)] : []), ...(rec(z) ? [chip('for your style', 'green')] : owner ? [T(`from ${owner.name}`, TXT.faint)] : [])];
      const more = el('div', 'pp-list');
      if (z.blurb) more.append(para(z.blurb, TXT.dim, 126));
      const comps = you.components(z.id, st);
      if (comps.length) {
        more.append(T('parts', TXT.faint));
        for (const c of comps) more.append(el('div', 'pk-keys', el('div', 'pk-caps', chip(c.active ? 'on' : 'off', c.active ? 'green' : '')), para(c.active ? c.text : `${c.text}${c.why ? ' - ' + c.why : ''}`, c.active ? TXT.white : TXT.faint, 98)));
      }
      more.append(btn('use this zone', () => setLoadout(ctx, { style: cur().style, zone: z.id }), { dis: () => you.zoneOf(cur()) === z.id, on: () => you.zoneOf(cur()) !== z.id }));
      card.append(hd, tags, more);
      tap(hd, () => { open.zone = open.zone === z.id ? null : z.id; ctx.refresh(); });
      K.reg(card, () => {
        const on = you.zoneOf(cur()) === z.id;
        card.classList.toggle('on', on);
        patch(badge, String(open.zone === z.id), [T(open.zone === z.id ? '^' : 'v', TXT.faint)]);
        patch(tags, String(on), tagKids(on));
        more.style.display = open.zone === z.id ? '' : 'none';
      });
      return card;
    });
    if (!open.zone) open.zone = you.zoneOf(cur());
    return [sec(`zones (${cards.length})`), ...cards];
  })];
}

// ================================================================ Loadout
export function loadoutApp(ctx) {
  const { K, you, world } = ctx, { el, T, sec, group, info, btn } = K;
  const cur = () => you.loadout(world());
  const cv = canvas(40, 54), prev = el('div', 'pp-prev', show(cv, U * 2));
  K.reg(prev, () => { const o = you.outfit(), b = you.body(), k = JSON.stringify([o, b.skin, b.hair, b.hairStyle]); if (prev.dataset.k !== k) { prev.dataset.k = k; drawYou(cv, you.lookIn(o)); } });
  const pend = el('div');
  K.reg(pend, () => { const p = world().me.nextLoadout; const s = p ? `${you.styleById(p.style)?.name || p.style} / ${you.zoneById(p.zone)?.name || 'its first zone'}` : ''; patch(pend, s, p ? [group(info('waiting', () => s, TXT.gold))] : []); });
  return [
    prev,
    group(
      info('name', () => you.name(), TXT.gold),
      info('style', () => you.styleById(cur().style)?.name || '-'),
      info('zone', () => you.zoneById(you.zoneOf(cur()))?.name || '-'),
    ),
    whenNote(ctx), pend,
    el('div', 'pk-sec'),
    el('div', 'pp-quick', btn('style', () => ctx.go('styles')), btn('zone', () => ctx.go('zones'))),
    el('div', 'pk-sec'), btn('clothes', () => ctx.go('character')),
  ];
}

// ================================================================ Settings
export function settingsApp(ctx) {
  const { K, world, you } = ctx, { el, T, sec, group, seg, sw, stepper, info, field, note } = K;
  let nameDraft = you.name();
  const saveName = () => {
    const n = nameDraft.trim().slice(0, NAME_MAX); if (!n) return;
    const c = you.saveName(n);
    ctx.toast(c ? 'name saved' : 'that name is not allowed', c ? TXT.green : TXT.red);
  };
  const st = () => ctx.client?.state || {};
  // a 0..100% volume stepper for one quality key (request 14 s.32: effects and music apart from the master volume)
  const vol10 = (label, key) => {
    const get = () => Math.round((+(Q[key] ?? 1)) * 10);
    return stepper(label, get, () => setFx({ [key]: Math.max(0, get() - 1) / 10 }), () => setFx({ [key]: Math.min(10, get() + 1) / 10 }), (v) => `${v * 10}%`);
  };
  return [
    sec('your name'), field('your name', () => nameDraft, (v) => { nameDraft = v; }, { max: NAME_MAX, allow: /^[A-Za-z0-9 _'.-]$/, onEnter: saveName }),
    note('enter to save', TXT.faint),
    sec('picture'),
    seg(QUALITIES.map((q) => [q, q[0].toUpperCase() + q.slice(1)]), () => Q.quality, (v) => setFx({ quality: v })),
    el('div', 'pk-sec'),
    group(
      sw('reduced motion', () => Q.reducedMotion, (v) => setFx({ reducedMotion: v }), 'no camera punches or whips'),
      sw('fewer flashes', () => Q.reducedFlash, (v) => setFx({ reducedFlash: v })),
      sw('calmer cinematics', () => Q.reducedCine, (v) => setFx({ reducedCine: v })),
      sw('less distortion', () => !!Q.reducedDistort, (v) => setFx({ reducedDistort: v }), 'no warps, ripples or colour splits'),
      sw('afterimages', () => Q.afterimages, (v) => setFx({ afterimages: v })),
      sw('trails', () => Q.trails, (v) => setFx({ trails: v })),
    ),
    sec('screen shake'),
    seg([[0, 'Off'], [0.5, 'Some'], [1, 'Full']], () => (Q.shake === true ? 1 : Q.shake === false ? 0 : +Q.shake >= 0.75 ? 1 : +Q.shake > 0 ? 0.5 : 0), (v) => setFx({ shake: v })),
    sec('cinematic camera'),
    seg([[0, 'Off'], [0.5, 'Some'], [1, 'Full']], () => (+(Q.cineCam ?? 1) >= 0.75 ? 1 : +(Q.cineCam ?? 1) > 0 ? 0.5 : 0), (v) => setFx({ cineCam: v })),
    sec('particles'),
    seg([[0.4, 'Few'], [0.7, 'Some'], [1, 'Full']], () => (+(Q.particleDensity ?? 1) >= 0.85 ? 1 : +(Q.particleDensity ?? 1) >= 0.55 ? 0.7 : 0.4), (v) => setFx({ particleDensity: v })),
    sec('dunk effects'),
    seg([[0, 'Off'], [0.5, 'Some'], [1, 'Full']], () => (+Q.dunkFx >= 0.75 ? 1 : +Q.dunkFx > 0 ? 0.5 : 0), (v) => setFx({ dunkFx: v })),
    sec('sound'),
    group(
      sw('sound', () => !Q.mute, (v) => setFx({ mute: !v })),
      stepper('volume', () => Math.round((+Q.volume || 0) * 10), () => setFx({ volume: Math.max(0, Math.round((+Q.volume || 0) * 10 - 1) / 10) }), () => setFx({ volume: Math.min(1, Math.round((+Q.volume || 0) * 10 + 1) / 10) }), (v) => `${v * 10}%`),
      vol10('effects', 'fxVolume'),
      vol10('music', 'musicVolume'),
    ),
    sec('network'),
    group(
      info('server', () => st().server?.name || '-'),
      info('connection', () => world().conn),
      info('ping', () => (world().connected ? `${Math.round(world().rtt)} ms` : '-')),
      info('jitter', () => (world().connected ? `${Math.round(world().jitter)} ms` : '-')),
      info('where', () => (world().where === 'room' ? world().room.id : world().where === 'plaza' ? world().plaza.name : world().where)),
      info('build', () => String(st().server?.build || '-').slice(0, 10)),
    ),
  ];
}
