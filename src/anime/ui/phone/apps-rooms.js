// The world phone's room apps: Rooms (the live list, search, filters, details, join / watch, create, leave), Room (you,
// the members and the roster by team and position) and Host (the host's controls; read-only for everyone else).
// Live updates never rebuild a list: rows are keyed (kit.js keyed) and patch their own text, so the scroll and the row
// you picked stay put while scores tick and players come and go.
import { TXT } from '../../../ui/pixkit.js';
import { keyed, patch, px } from './kit.js';
import { crownGlyph, dotGlyph, courtPicture } from './icons.js';
import { MAPS, FORMATS, POLICIES, AI_PLANS, MAX_PLAYERS, NAME_MAX, PHASE_LABEL, mapName, filterRooms, validateCreate, has } from './model.js';

const memo = {
  q: '', f: { space: false, map: 'any', format: 'any', phase: 'any', positions: false }, sel: null, filters: false,
  form: { name: '', map: 'court', maxPlayers: 6, pub: true, format: '3v3', jerseys: true, aiPlan: 'fill' }, tried: false,
};
export const roomsMemo = memo;                       // (tests reset it)
export function resetRoomsMemo() {
  Object.assign(memo, { q: '', f: { space: false, map: 'any', format: 'any', phase: 'any', positions: false }, sel: null, filters: false, tried: false,
    form: { name: '', map: 'court', maxPlayers: 6, pub: true, format: '3v3', jerseys: true, aiPlan: 'fill' } });
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const teamName = (t) => (t ? 'team B' : 'team A');
// the name a room gets when you leave the field empty (what the field shows greyed out): only the letters the name rule allows
const defaultRoomName = (me) => `${String(me || 'MY').replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, NAME_MAX - 5) || 'MY'} ROOM`;
const mapsOf = (ctx) => { const st = ctx.stages(); return st && st.length ? st.map((s) => ({ id: s.id, name: s.name || mapName(s.id) })) : MAPS; };

// a part of a page that is rebuilt only when its shape (keyFn) changes; its own widgets repaint every refresh
export function dyn(ctx, keyFn, build) {
  const box = ctx.K.el('div'); let key = null, local = [];
  ctx.K.reg(box, () => {
    const k = keyFn();
    if (k !== key) {
      key = k; const saved = ctx.S.live; ctx.S.live = local = [];
      try { box.replaceChildren(...build().filter(Boolean)); } finally { ctx.S.live = saved; }
    }
    for (const f of local) f();
  });
  return box;
}

// a map picture card (the street phone's Maps app look): the picture, a tag, its name; tap twice to pick
function mapCard(ctx, m, { tags, here, armLabel, pick, ro }) {
  const { el, tap, T, chip } = ctx.K;
  const pic = el('div', 'pic'); pic.style.height = px(52);
  if (m.id === 'court') { const c = courtPicture(); c.className = 'court'; pic.append(c); }
  else pic.style.backgroundImage = `url(/assets/maps/${m.id}.png)`;
  const tag = el('div', 'tag'); pic.append(tag, el('div', 'go', chip(armLabel)));
  const card = el('div', 'pk-map', pic, el('div', 'nm', T(m.name)));
  card.dataset.map = m.id;
  let t = -1e9, timer = null;
  tap(card, () => {
    if (ro()) { ctx.toast('only the host can change the map', TXT.red); return; }
    if (here()) return;
    if (performance.now() - t < 3000) { clearTimeout(timer); t = -1e9; card.classList.remove('armed'); ctx.sound('splash', 0.4); pick(); return; }
    t = performance.now(); card.classList.add('armed'); clearTimeout(timer); timer = setTimeout(() => { t = -1e9; card.classList.remove('armed'); }, 3000);
  });
  ctx.K.reg(card, () => {
    const tg = tags(); card.classList.toggle('here', here());
    patch(tag, tg.join('|'), tg.map(([s, gold]) => chip(s, gold)));
    patch(card.lastChild, `${m.name}|${tg.length}`, [T(m.name, tg.length ? TXT.gold : TXT.white)]);
  });
  return card;
}

// ================================================================ Rooms
export function roomsApp(ctx, sub, arg) {
  if (sub === 'create') return createPage(ctx);
  if (sub === 'details') return detailsPage(ctx, arg);
  return listPage(ctx);
}

function listPage(ctx) {
  const { K, world } = ctx, { el, tap, T, sec, group, seg, sw, btn, field, confirm, note } = K;
  if (has(ctx.client, 'list')) ctx.call('list');
  // you're in a room: its name, and leaving it (back to the plaza)
  const here = el('div');
  const hereName = el('div', 'pp-line');
  const leave = confirm('Leave room', 'Sure? Tap again', () => { ctx.call('leaveRoom'); ctx.toast('back to the plaza', TXT.dim); });
  here.append(group(el('div', 'pk-row', T('you are in', TXT.dim), hereName)), el('div', 'pk-sec'), leave);
  K.reg(here, () => { const w = world(); here.style.display = w.where === 'room' ? '' : 'none'; if (w.room) patch(hereName, w.room.name, [T(w.room.name, TXT.gold)]); });

  const search = field('search name, host or id', () => memo.q, (v) => { memo.q = v; paint(); }, { max: 20 });
  // the filters fold away under one row (a count of the ones that are on)
  const fRow = el('div', 'pk-row click'), fCount = el('div');
  fRow.append(T('filters', TXT.white), fCount);
  const fBox = el('div');
  fBox.append(
    group(sw('has space', () => memo.f.space, (v) => { memo.f.space = v; paint(); }), sw('open slots', () => memo.f.positions, (v) => { memo.f.positions = v; paint(); })),
    el('div', 'pk-sec', T('map', TXT.faint)), seg([['any', 'Any'], ...mapsOf(ctx).map((m) => [m.id, m.name])], () => memo.f.map, (v) => { memo.f.map = v; paint(); }),
    el('div', 'pk-sec', T('format', TXT.faint)), seg([['any', 'Any'], ...FORMATS.map((f) => [f, f])], () => memo.f.format, (v) => { memo.f.format = v; paint(); }),
    el('div', 'pk-sec', T('game', TXT.faint)), seg([['any', 'Any'], ['lobby', 'Lobby'], ['match', 'In match']], () => memo.f.phase, (v) => { memo.f.phase = v; paint(); }),
  );
  tap(fRow, () => { memo.filters = !memo.filters; paint(); });
  const acts = el('div', 'pp-quick', btn('refresh', () => { ctx.call('list'); ctx.toast('refreshing...', TXT.dim); }), btn('create', () => ctx.go('rooms', 'create'), { on: () => true }));

  const box = el('div', 'pp-list'), empty = el('div');
  const list = keyed(box, (r0) => {
    const row = el('div', 'pp-room'), top = el('div', 'top'), nm = el('div'), ph = el('div'), l2 = el('div', 'pp-line'), l3 = el('div', 'pp-line'), l4 = el('div', 'pp-line');
    top.append(nm, ph); row.append(top, l2, l3, l4); row.dataset.id = r0.id;
    tap(row, () => { memo.sel = row.dataset.id; ctx.go('rooms', 'details', row.dataset.id); });
    return {
      el: row,
      paint(r) {
        patch(nm, r.name, [T(r.name, TXT.white)]);
        const pk = `${r.phase}|${r.full}`;
        patch(ph, pk, [K.chip(r.full ? 'full' : PHASE_LABEL[r.phase] || r.phase, r.full ? 'red' : r.phase === 'match' ? 'blue' : 'green')]);
        const s2 = `${r.host || '?'}  ${mapName(r.map).toLowerCase()}  ${r.format}${r.pub ? '' : '  private'}`;
        patch(l2, s2, [T(s2, TXT.dim)]);
        const s3 = `${r.players}/${r.max} in  ${r.open} open  ${r.ai} ai`;
        patch(l3, s3, [T(s3, TXT.faint)]);
        const bits = [];
        if (r.phase === 'match' && r.score) bits.push(`${r.score[0]}-${r.score[1]}`);
        if (r.phase === 'match' && r.clock != null) bits.push(mmss(r.clock));
        if (r.spectators) bits.push(`${r.spectators} watch`);
        if (r.jerseys) bits.push('jerseys');
        const s4 = bits.join('  ');
        patch(l4, s4, s4 ? [T(s4, r.phase === 'match' ? TXT.gold : TXT.faint)] : []);
        row.classList.toggle('on', memo.sel === r.id);
      },
    };
  });
  function paint() {
    const w = world();
    const n = (memo.f.space ? 1 : 0) + (memo.f.positions ? 1 : 0) + ['map', 'format', 'phase'].filter((k) => memo.f[k] !== 'any').length;
    patch(fCount, `${n}|${memo.filters}`, [T(n ? `${n} on ${memo.filters ? '^' : 'v'}` : memo.filters ? '^' : 'v', n ? TXT.gold : TXT.faint)]);
    fBox.style.display = memo.filters ? '' : 'none';
    const rooms = filterRooms(w.rooms, memo.q, memo.f).filter((r) => r.id !== w.room?.id || true);
    list.update(rooms, (r) => r.id);
    const msg = !w.connected ? 'not connected' : w.rooms.length ? (rooms.length ? '' : 'no rooms match') : 'no rooms yet - create one';
    patch(empty, msg, msg ? [note(msg, TXT.faint)] : []);
  }
  K.reg(box, paint);
  return [here, search, el('div', 'pk-sec'), group(fRow), fBox, el('div', 'pk-sec'), acts, el('div', 'pk-sec', T('rooms', TXT.faint)), box, empty];
}

function detailsPage(ctx, id) {
  const { K, world } = ctx, { el, T, sec, group, info, btn, note } = K;
  const cur = () => world().rooms.find((r) => r.id === id) || null;
  const gone = el('div');
  const mine = () => world().room?.id === id;
  const pic = el('div', 'pk-map here'); const picIn = el('div', 'pic'); pic.append(picIn);
  K.reg(pic, () => {
    const r = cur(); if (!r) return;
    if (picIn.dataset.k === r.map) return; picIn.dataset.k = r.map;
    picIn.replaceChildren(); picIn.style.backgroundImage = '';
    if (r.map === 'court') { const c = courtPicture(); c.className = 'court'; picIn.append(c); } else picIn.style.backgroundImage = `url(/assets/maps/${r.map}.png)`;
  });
  const val = (f) => () => { const r = cur(); return r ? f(r) : '-'; };
  const rows = group(
    info('name', val((r) => r.name), TXT.gold), info('host', val((r) => r.host || '-')), info('map', val((r) => mapName(r.map))),
    info('game', val((r) => `${r.format}  ${PHASE_LABEL[r.phase] || r.phase}`)), info('players', val((r) => `${r.players} of ${r.max}`)),
    info('open slots', val((r) => r.open)), info('ai slots', val((r) => r.ai)), info('watching', val((r) => r.spectators)),
    info('jerseys', val((r) => (r.jerseys ? 'on' : 'off'))), info('score', val((r) => (r.phase === 'match' && r.score ? `${r.score[0]} - ${r.score[1]}${r.clock != null ? '  ' + mmss(r.clock) : ''}` : '-'))),
  );
  const go = (spectate) => {
    const r = cur(); if (!r) return;
    ctx.waitFor((w) => w.room?.id === id, () => ctx.go('room'));
    ctx.call('joinRoom', id, spectate ? { spectate: true } : {});
    ctx.toast(spectate ? `watching ${r.name}...` : `joining ${r.name}...`, TXT.dim);
  };
  const acts = el('div', 'pp-quick',
    btn('join', () => go(false), { dis: () => !cur() || cur().full || mine(), on: () => !!cur() && !cur().full && !mine() }),
    btn('watch', () => go(true), { dis: () => !cur() || mine() }));
  const youHere = el('div');
  K.reg(youHere, () => patch(youHere, String(mine()), mine() ? [note('you are in this room', TXT.green), btn('open the room', () => ctx.go('room'))] : []));
  K.reg(gone, () => { const r = cur(); patch(gone, String(!r), r ? [] : [note('that room is gone', TXT.red)]); });
  return [gone, pic, rows, el('div', 'pk-sec'), acts, youHere];
}

function createPage(ctx) {
  const { K } = ctx, { el, T, sec, group, seg, sw, stepper, btn, field, note } = K;
  const F = memo.form;
  const err = (k) => { const e = el('div', 'pp-err'); K.reg(e, () => { const v = validateCreate(F); const s = (memo.tried || k === 'name') ? v.errors[k] || '' : ''; patch(e, s, s ? [T(s, TXT.red)] : []); }); return e; };
  const submit = () => {
    memo.tried = true;
    const v = validateCreate(F);
    if (!v.ok) { ctx.toast(Object.values(v.errors)[0], TXT.red); ctx.refresh(); return; }
    ctx.waitFor((w) => w.where === 'room' && w.room?.isHost, () => ctx.go('host'));
    // (an empty name: the placeholder the field shows, not the server's own "LOCAL SERVER 01")
    if (!v.opts.name) v.opts.name = defaultRoomName(ctx.world().me.name);
    ctx.call('createRoom', v.opts);
    ctx.toast('making your room...', TXT.dim);
  };
  return [
    sec('name'), field(defaultRoomName(ctx.world().me.name), () => F.name, (v) => { F.name = v; }, { max: NAME_MAX + 4, onEnter: () => {} }), err('name'),
    sec('map'), seg(mapsOf(ctx).map((m) => [m.id, m.name]), () => F.map, (v) => { F.map = v; }),
    sec('format'), seg(FORMATS.map((f) => [f, f]), () => F.format, (v) => { F.format = v; if (v === '1v1' && F.aiPlan === 'fill') F.aiPlan = 'open'; ctx.refresh(); }),
    el('div', 'pk-sec'),
    group(
      stepper('max players', () => F.maxPlayers, () => { F.maxPlayers = Math.max(2, F.maxPlayers - 1); ctx.refresh(); }, () => { F.maxPlayers = Math.min(MAX_PLAYERS, F.maxPlayers + 1); ctx.refresh(); }, (v) => String(v)),
      sw('public', () => F.pub, (v) => { F.pub = v; }, 'listed for everyone (private: join by id)'),
      sw('jerseys', () => F.jerseys, (v) => { F.jerseys = v; }, 'team kits in a match'),
    ),
    err('maxPlayers'),
    sec('free slots'), seg(AI_PLANS.map(([v, l, h]) => [v, l, h]), () => F.aiPlan, (v) => { F.aiPlan = v; ctx.refresh(); }), err('aiPlan'),
    el('div', 'pk-sec'), btn('create room', submit, { on: () => true }),
  ];
}

// ================================================================ Room
const KIND = { vacant: ['vacant', ''], open: ['open', 'green'], ai: ['AI', 'blue'], human: [null, true], reserved: [null, ''], pending: ['pending', 'red'] };
function slotRow(ctx, mode) {
  const { el, T, chip, tap } = ctx.K;
  return (s0) => {
    const row = el('div', 'pp-slot'), pos = el('div', 'pos'), who = el('div', 'who'), act = el('div', 'act');
    row.append(pos, who, act); row.dataset.slot = String(s0.slot);
    const actBtn = (label, fn, gold) => { const b = el('div', 'pk-btn' + (gold ? ' on' : ''), T(label)); tap(b, fn); return b; };
    return {
      el: row,
      paint(s) {
        const w = ctx.world(), room = w.room;
        patch(pos, s.pos || String(s.slot + 1), [T(s.pos || String(s.slot + 1), TXT.gold)]);
        const [lab, kind] = KIND[s.kind] || ['?', ''];
        const nm = s.kind === 'human' || s.kind === 'reserved' || (s.kind === 'pending' && s.name) ? s.name : '';
        const wk = `${s.kind}|${nm}|${s.mine}|${s.to}`;
        patch(who, wk, [
          ...(lab ? [chip(lab, kind)] : []),
          ...(nm ? [T(nm, s.mine ? TXT.gold : TXT.white)] : []),
          ...(s.kind === 'reserved' ? [T('reserved', TXT.faint)] : []),
          ...(s.kind === 'pending' && s.to ? [T(`> ${s.to === 'human' ? 'player' : s.to}`, TXT.faint)] : []),
          ...(s.mine ? [T('you', TXT.green)] : []),
        ]);
        let ak = '', kids = [];
        if (mode === 'room') {
          const midOk = room?.phase !== 'match' || room.rules.midJoin;
          const claimable = !s.mine && ['open', 'vacant', 'ai'].includes(s.kind) && midOk;
          if (s.mine) { ak = 'mine'; kids = [actBtn('release', () => { ctx.call('releaseSlot'); ctx.toast('slot released', TXT.dim); })]; }
          else if (claimable) { ak = 'claim'; kids = [actBtn('claim', () => { ctx.call('requestSlot', s.slot); ctx.toast(`asking for ${s.pos || 'the slot'}...`, TXT.dim); }, true)]; }
          row.classList.toggle('click', false);
        } else if (mode === 'live') {
          const ro = !room?.isHost;
          if (s.kind === 'vacant' && !ro) { ak = 'add'; kids = [actBtn('add AI', () => { ctx.call('setSeatAI', s.slot, true); ctx.toast('AI coming in', TXT.dim); }, true)]; }
          else if (s.kind === 'ai' && !ro) { ak = 'rm'; kids = [actBtn('remove AI', () => { ctx.call('setSeatAI', s.slot, false); ctx.toast('AI going out', TXT.dim); })]; }
        }
        patch(act, ak, kids);
      },
    };
  };
}

export function roomApp(ctx) {
  const { K, world } = ctx, { el, T, sec, group, info, btn, confirm, note } = K;
  return [dyn(ctx, () => { const w = world(); return w.where === 'room' ? `room|${w.room.id}` : w.where; }, () => {
    const w = world();
    if (w.where !== 'room') {
      return [
        note(w.where === 'plaza' ? `you are in ${w.plaza.name}: walk around, or find a room to play in.` : w.where === 'offline' ? 'not connected to the server.' : 'you are not in a room.', TXT.dim),
        el('div', 'pk-sec'), el('div', 'pp-quick', btn('find a room', () => ctx.go('rooms')), btn('create', () => ctx.go('rooms', 'create'), { on: () => true })),
      ];
    }
    const R = () => world().room || {};
    const mySlot = () => world().slots.find((s) => s.mine) || null;
    const head = group(
      info('room', () => R().name, TXT.gold),
      info('map', () => `${mapName(R().map)}${R().nextMap ? '  next ' + mapName(R().nextMap).toLowerCase() : ''}`),
      info('game', () => `${R().format}  ${PHASE_LABEL[R().phase] || R().phase}`),
      info('score', () => (R().phase === 'match' && R().score ? `${R().score[0]} - ${R().score[1]}${R().clock != null ? '  ' + mmss(R().clock) : ''}` : '-')),
      info('you', () => { const s = mySlot(), lobby = R().phase === 'lobby'; return s ? `${teamName(s.team)} ${s.pos || s.slot + 1}${s.kind === 'pending' ? ' (pending)' : lobby ? ' next match' : ''}` : world().me.watching || world().me.spectator ? 'watching' : 'in the lobby'; }),
    );
    const acts = el('div', 'pp-quick',
      btn('release slot', () => { ctx.call('releaseSlot'); ctx.toast('slot released', TXT.dim); }, { dis: () => !mySlot() }),
      btn('watch', () => { const on = !world().me.watching; ctx.call('spectate', on); ctx.toast(on ? 'watching' : 'back in the lobby', TXT.dim); }, { on: () => world().me.watching }));
    const hint = el('div');
    K.reg(hint, () => { const s = mySlot(), r = R(); const t = r.phase === 'match' && !r.rules?.midJoin && !s ? 'the host turned off joining mid-match' : s ? '' : r.phase === 'lobby' ? 'claim an open slot for the next match' : 'claim a free slot to play'; patch(hint, t, t ? [note(t, TXT.faint)] : []); });
    const teams = [0, 1].map((t) => {
      const box = el('div', 'pp-list'), L = keyed(box, slotRow(ctx, 'room'));
      K.reg(box, () => L.update(world().slots.filter((s) => s.team === t), (s) => s.slot));
      return [sec(teamName(t)), group(box)];
    });
    const mbox = el('div', 'pp-list'), mhead = el('div', 'pk-sec');
    const ML = keyed(mbox, () => {
      const row = el('div', 'pp-slot'), d = el('div'), nm = el('div', 'who'), role = el('div', 'act'); row.append(d, nm, role);
      return { el: row, paint(m) {
        patch(d, String(m.connected), [dotGlyph(m.connected ? '#5fe08a' : '#8f89b8')]);
        patch(nm, `${m.name}|${m.host}|${m.you}`, [T(m.name, m.you ? TXT.gold : TXT.white), ...(m.host ? [crownGlyph()] : []), ...(m.you ? [T('you', TXT.green)] : [])]);
        const inM = ctx.world().room?.phase === 'match', r = m.watching ? 'watching' : inM ? (m.seat >= 0 ? 'player' : 'watching') : 'lobby';
        patch(role, r, [T(r, m.seat >= 0 ? TXT.dim : TXT.faint)]);
      } };
    });
    K.reg(mbox, () => { const L = world().members; ML.update(L, (m) => m.id); patch(mhead, String(L.length), [T(`members (${L.length})`, TXT.faint)]); });
    return [head, el('div', 'pk-sec'), acts, hint, ...teams.flat(), mhead, group(mbox), el('div', 'pk-sec'),
      confirm('Leave room', 'Sure? Tap again', () => { ctx.call('leaveRoom'); ctx.toast('back to the plaza', TXT.dim); })];
  })];
}

// ================================================================ Host
const CTL_NEXT = { ai: 'open', open: 'vacant', vacant: 'ai' };
const CTL_LABEL = { ai: 'AI', open: 'open', vacant: 'vacant' };
export function planOf(slots) {
  return slots.map((s) => ({ slot: s.slot, team: s.team, pos: s.pos, ctl: s.kind === 'ai' ? 'ai' : s.kind === 'vacant' ? 'vacant' : 'open' }));      // (a claimed slot stays open: the server keeps the claim)
}
export function hostApp(ctx) {
  const { K, world } = ctx, { el, T, sec, group, seg, sw, stepper, btn, confirm, note, field, chip, tap } = K;
  return [dyn(ctx, () => { const w = world(); return w.where === 'room' ? `host|${w.room.id}|${w.room.phase === 'match' || w.room.phase === 'starting' ? 'match' : 'lobby'}|${w.room.isHost}` : w.where; }, () => {
    const w = world();
    if (w.where !== 'room') return [note('host your own room: create one and you are its host.', TXT.dim), el('div', 'pk-sec'), btn('create a room', () => ctx.go('rooms', 'create'), { on: () => true })];
    const R = () => world().room || {}, ro = () => !R().isHost, inMatch = R().phase === 'match' || R().phase === 'starting';
    const set = (patchObj, msg) => { if (ro()) { ctx.toast('only the host can change that', TXT.red); return; } ctx.call('setConfig', patchObj); if (msg) ctx.toast(msg, TXT.dim); };
    const out = [];
    if (ro()) {
      const hostName = w.members.find((m) => m.host)?.name || 'the host';
      out.push(note(`only the host can change these. ${hostName} is the host.`, TXT.gold));
    }
    // the room
    let nameDraft = R().name;
    out.push(sec('room'), field('room name', () => nameDraft, (v) => { nameDraft = v; }, { max: NAME_MAX, ro, onEnter: () => { if (nameDraft.trim()) set({ name: nameDraft.trim() }, 'name saved'); } }),
      el('div', 'pk-sec'),
      group(
        stepper('max players', () => R().maxPlayers, () => set({ maxPlayers: Math.max(2, R().maxPlayers - 1) }), () => set({ maxPlayers: Math.min(MAX_PLAYERS, R().maxPlayers + 1) }), (v) => String(v), ro),
        sw('public', () => R().pub, (v) => set({ public: v }), 'listed in everyone\'s Rooms', ro),
      ));
    // the map
    out.push(sec(inMatch ? 'map (next match)' : 'map'));
    if (inMatch) out.push(note('the map can\'t change during a match. pick the next map: it loads when the match ends.', TXT.faint));
    for (const m of mapsOf(ctx)) {
      out.push(mapCard(ctx, m, {
        ro, armLabel: inMatch ? 'tap again: next map' : 'tap again to move here',
        here: () => (inMatch ? R().nextMap === m.id || (!R().nextMap && R().map === m.id) : R().map === m.id),
        tags: () => [...(R().map === m.id ? [['now', true]] : []), ...(R().nextMap === m.id ? [['next', false]] : [])],
        pick: () => set({ stage: m.id }, inMatch ? `next map: ${m.name}` : `moving to ${m.name}...`),          // (in a match the server queues it: nextStage)
      }));
    }
    // the format and the rules
    out.push(sec('format'), seg(FORMATS.map((f) => [f, f]), () => R().format, (v) => set({ format: v }, inMatch ? 'the game grows at a dead ball' : null), ro));
    if (inMatch) out.push(note('in a match a bigger format grows in at a safe point.', TXT.faint));
    out.push(sec('rules'), group(
      sw('jerseys', () => R().rules?.jerseys, (v) => set({ jerseys: v }), 'team kits over your clothes in a match', ro),
      sw('AI replaces leavers', () => R().rules?.aiReplace, (v) => set({ aiReplace: v }), 'off: a player who drops leaves the slot empty', ro),
      sw('join mid-match', () => R().rules?.midJoin, (v) => set({ midJoin: v }), 'players can claim free slots in a match', ro),
    ), sec('style changes in a match'), seg(POLICIES.map(([v, l, h]) => [v, l, h]), () => R().rules?.loadoutPolicy, (v) => set({ loadoutPolicy: v }), ro));
    // slots: the plan (lobby) or the live roster (match)
    if (!inMatch) {
      out.push(sec('slot plan'));
      for (const t of [0, 1]) {
        const box = el('div', 'pp-list');
        const L = keyed(box, (s0) => {
          const row = el('div', 'pp-slot click'), pos = el('div', 'pos'), who = el('div', 'who'), act = el('div', 'act'); row.append(pos, who, act);
          const b = el('div', 'pk-btn'); act.append(b);
          tap(b, () => {
            if (ro()) { ctx.toast('only the host can change that', TXT.red); return; }
            const slots = world().slots, me = slots.find((x) => x.slot === Number(row.dataset.slot));
            if (!me || me.kind === 'reserved' || me.kind === 'human') { ctx.toast('a player has that slot', TXT.red); return; }
            const plan = planOf(slots), p = plan.find((x) => x.slot === me.slot); p.ctl = CTL_NEXT[p.ctl] || 'ai';
            ctx.call('setSlots', plan);
          });
          return { el: row, paint(s) {
            row.dataset.slot = String(s.slot);
            patch(pos, s.pos || String(s.slot + 1), [T(s.pos || String(s.slot + 1), TXT.gold)]);
            const taken = s.kind === 'reserved' || s.kind === 'human';
            patch(who, `${s.kind}|${s.name}`, taken ? [T(s.name || 'player', TXT.white), T('player', TXT.faint)] : [T(s.kind === 'pending' ? 'pending' : 'free', TXT.faint)]);
            const lab = taken ? 'player' : CTL_LABEL[s.kind] || s.kind;
            patch(b, `${lab}|${taken}`, [T(lab, taken ? TXT.faint : TXT.white)]);
            b.classList.toggle('dis', taken || ro()); b.classList.toggle('on', s.kind === 'ai');
          } };
        });
        K.reg(box, () => L.update(world().slots.filter((s) => s.team === t), (s) => s.slot));
        out.push(T(teamName(t), TXT.faint), group(box));
      }
      out.push(note('tap a free slot: AI > open > vacant', TXT.faint));
      // teams (the user's request 2026-12-07: "for host, they can set teams or other players"): each player on a team
      // for the next match, or 'any' (he picks, or the match fills him in)
      out.push(sec('teams'), dyn(ctx, () => world().members.map((m) => m.id + ':' + m.name).join('|'), () => {
        const ms = world().members;
        if (!ms.length) return [note('no players yet.', TXT.faint)];
        const teamOf = (id) => { const s = world().slots.find((x) => x.session === id); return s ? String(s.team) : 'any'; };
        return ms.map((m) => group(T(m.name + (m.you ? ' (you)' : ''), m.you ? TXT.gold : TXT.white),
          seg([['0', teamName(0)], ['1', teamName(1)], ['any', 'any']], () => teamOf(m.id), (v) => {
            if (ro()) { ctx.toast('only the host can change that', TXT.red); return; }
            ctx.call('assign', m.id, v === 'any' ? null : Number(v));
          }, ro)));
      }));
    } else {
      out.push(sec('live roster'));
      for (const t of [0, 1]) {
        const box = el('div', 'pp-list'), L = keyed(box, slotRow(ctx, 'live'));
        K.reg(box, () => L.update(world().slots.filter((s) => s.team === t), (s) => s.slot));
        out.push(T(teamName(t), TXT.faint), group(box));
      }
      out.push(note('AI comes in and goes out at once; an AI with the ball hands it to a teammate.', TXT.faint));
    }
    // the match
    out.push(sec('match'));
    if (!inMatch) out.push(btn('start match', () => { if (ro()) { ctx.toast('only the host can start', TXT.red); return; } ctx.call('startMatch'); ctx.toast('starting the match...', TXT.gold); }, { on: () => !ro(), dis: ro }));
    else out.push(confirm('End match', 'Sure? Tap again', () => { ctx.call('endMatch'); ctx.toast('ending the match...', TXT.dim); }, ro));
    // handing over the host
    out.push(sec('hand over host'), dyn(ctx, () => world().members.filter((m) => !m.you).map((m) => `${m.id}:${m.name}`).join('|'), () => {
      const others = world().members.filter((m) => !m.you);
      if (!others.length) return [note('no one else is here yet.', TXT.faint)];
      return others.map((m) => confirm(`make ${m.name} host`, 'Sure? Tap again', () => { ctx.call('transferHost', m.id); ctx.toast(`${m.name} is the host now`, TXT.gold); }, ro));
    }));
    return out;
  })];
}
