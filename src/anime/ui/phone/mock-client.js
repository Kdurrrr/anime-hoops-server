// The phone's stand-in client: the API and state shape of src/anime/net/client.js as W1 documented it for directive 11
// ("THE CLIENT API" at the top of client.js: client.world, the world methods, the events), backed by a tiny pretend
// server in memory, so the phone runs alone in lab.html and in the tests. Every call is recorded in `calls`
// ({ fn, args }); with { server: true } (the default) the calls also do what the server would: you arrive in a plaza,
// create / join / leave rooms, the host edits the room (a map change in a match is queued as nextStage), matches start
// and end, plan slots are claimed, AI comes and goes at a "dead ball" (at once with delay 0, else ~1 s later).
// delay: ms before the pretend server answers (0 = at once, for tests). churn(): rooms in a match tick their score.
// Nothing here touches a network.
const NAMES = ['KAI', 'MIRA', 'JUNO', 'DEX', 'RIO', 'SOL', 'NOVA', 'ZEKE', 'LUZ', 'TAJ', 'BO', 'IKE'];
const POS = { 1: ['G'], 2: ['G', 'F'], 3: ['G', 'F', 'C'], 5: ['PG', 'SG', 'SF', 'PF', 'C'] };
const SEATS = { '1v1': 2, '2v2': 4, '3v3': 6, '5v5': 10 };

// room list entries as the server sends them (server/world.mjs summary())
export function cannedRooms() {
  const r = (o) => ({ kind: 'world', public: true, spectators: 0, aiSlots: 0, openSlots: 0, score: null, jerseys: true, ...o, members: o.players, mode: o.phase === 'match' ? o.format : 'lobby' });
  return [
    r({ id: 'r-sun', name: 'SUNSET RUN', host: 'KAI', players: 5, max: 8, stage: 'beach', phase: 'match', format: '3v3', score: [14, 11], openSlots: 1, aiSlots: 1, spectators: 2 }),
    r({ id: 'r-wood', name: 'WOODS 1V1', host: 'MIRA', players: 1, max: 4, stage: 'forest', phase: 'lobby', format: '1v1', openSlots: 1, jerseys: false }),
    r({ id: 'r-hard', name: 'HARDWOOD', host: 'DEX', players: 12, max: 12, stage: 'court', phase: 'match', format: '3v3', score: [3, 7], spectators: 6 }),
    r({ id: 'r-twos', name: 'TWOS BY THE PIER', host: 'RIO', players: 3, max: 6, stage: 'beach', phase: 'lobby', format: '2v2', openSlots: 1, jerseys: false }),
    r({ id: 'r-camp', name: 'CAMPFIRE', host: 'SOL', players: 7, max: 10, stage: 'forest', phase: 'match', format: '2v2', score: [9, 9], aiSlots: 2, spectators: 3 }),
    r({ id: 'r-gym', name: 'OPEN GYM', host: 'NOVA', players: 2, max: 12, stage: 'court', phase: 'lobby', format: '3v3', openSlots: 4 }),
  ];
}
const freshWorld = (w = {}) => ({ entered: !!w.entered, kind: null, room: null, name: '', phase: null, stage: null, nextStage: null, host: null, isHost: false, config: null, plan: [], members: [], list: w.list || [], inMs: 0, score: null, profile: w.profile || { name: '', outfit: null, loadout: null } });

export function createWorldMock({ server = true, delay = 0, rooms = cannedRooms(), name = 'YOU', session = 's-you', inWorld = true } = {}) {
  const handlers = new Map(), calls = [];
  const later = (f) => { if (!server) return; if (delay > 0) setTimeout(f, delay); else f(); };
  const dead = (f) => { if (delay > 0) setTimeout(f, 1000); else f(); };     // (a "dead ball": the safe point)
  const m = {
    calls, name,
    state: { phase: 'lobby', session, server: { name: 'LOCAL SERVER 01', url: 'ws://localhost', build: 'lab' }, rtt: 18, jitter: 2, room: null, roomName: '', role: 'none', seat: -1, roster: [], members: [], rooms: rooms.map((r) => ({ ...r })), lastReject: null, mode: null },
    world: freshWorld({ list: rooms.map((r) => ({ ...r })), profile: { name, outfit: null, loadout: { style: 'flash', zone: 'zFlash' } } }),
    stats: { bytesIn: 0, bytesOut: 0 }, debug: {},
    get isHost() { return m.world.isHost; },
    on(ev, fn) { if (!handlers.has(ev)) handlers.set(ev, new Set()); handlers.get(ev).add(fn); return () => handlers.get(ev)?.delete(fn); },
    emit(ev, ...a) { for (const fn of [...(handlers.get(ev) || [])]) fn(...a); },
    set(patch) { Object.assign(m.state, patch); m.emit('state', m.state); return m; },
    reject(reason, ref = 0, detail = '') { m.state.lastReject = { reason, ref, detail }; m.emit('reject', m.state.lastReject); m.emit('state', m.state); return m; },
    last(fn) { for (let i = calls.length - 1; i >= 0; i--) if (calls[i].fn === fn) return calls[i]; return null; },
    count(fn) { return calls.filter((c) => c.fn === fn).length; },
    /** A room in the list changed (a live update): patch it and push the list, as the server does. */
    patchRoom(id, patch) { pushList(m.world.list.map((r) => (r.id === id ? { ...r, ...patch } : r))); return m; },
    addRoom(r) { pushList([...m.world.list, { kind: 'world', public: true, ...r }]); return m; },
    removeRoom(id) { pushList(m.world.list.filter((x) => x.id !== id)); return m; },
    churn() { pushList(m.world.list.map((r) => (r.phase === 'match' && r.score && Math.random() < 0.25 ? { ...r, score: [r.score[0] + (Math.random() < 0.5 ? 2 : 0), r.score[1] + (Math.random() < 0.5 ? 2 : 0)] } : r))); },
    setInput() {}, update() { return 0; }, connect() { rec('connect'); return Promise.resolve(m.state); }, close() { rec('close'); },
  };
  const rec = (fn, ...args) => { calls.push({ fn, args }); };
  const st = m.state, W = () => m.world;
  function pushList(list) { m.world.list = list; st.rooms = list; m.emit('rooms', list); m.emit('list', list); m.emit('world', m.world); }
  const changed = (...evs) => { for (const e of evs) { if (e === 'members') m.emit('members', W().members, { full: true }); else if (e === 'phase') m.emit('phase', { phase: W().phase }); else if (e === 'host') m.emit('host', { host: W().host, isHost: W().isHost }); else m.emit(e, e === 'roster' ? st.roster : W()); } m.emit('world', W()); m.emit('state', st); };
  const me = () => W().members.find((x) => x.id === session);

  // ---- the pretend rooms
  const memberOut = (id, nm, host, seat, loadout) => ({ id, session: id, name: nm, outfit: null, loadout, seat, joinedAt: 0, host, spectator: seat == null, watching: false, connected: true });
  const planFor = (format, ctl = 'open') => { const n = SEATS[format] / 2, out = []; for (let t = 0; t < 2; t++) for (let i = 0; i < n; i++) out.push({ slot: t * n + i, team: t, pos: POS[n][i], ctl, claim: null, name: '' }); return out; };
  function enter(info) {
    const w = W(); const keep = { entered: true, list: w.list, profile: w.profile };
    m.world = { ...freshWorld(keep), ...info, isHost: info.host === session };
    st.room = info.room; st.roomName = info.name; st.role = 'player'; st.seat = -1; st.roster = []; st.mode = 'lobby'; st.phase = 'live';
    changed('room', 'members', 'phase', 'host');
  }
  function toPlaza() {
    enter({ room: 'plaza-1', kind: 'plaza', name: 'plaza 1', phase: 'lobby', stage: 'court', host: null, config: null, plan: [],
      members: [memberOut(session, name, false, 0, W().profile.loadout), ...NAMES.slice(5, 11).map((n, i) => memberOut(`s-${n.toLowerCase()}`, n, false, i + 1, null))] });
  }
  const host = () => W().kind === 'world' && W().host === session;
  const notHost = (ref) => { m.reject('not-host', ref); return false; };
  function startRoster() {
    st.roster = W().plan.map((p) => {
      const mem = p.claim ? W().members.find((x) => x.id === p.claim) : null;
      return { slot: p.slot, team: p.team, pos: p.pos, styleId: mem?.loadout?.style || 'neutral', controller: p.ctl === 'ai' ? 'ai' : mem ? 'human' : 'vacant', session: mem?.id || null, name: mem?.name || '' };
    });
    const mine = W().plan.find((p) => p.claim === session); st.seat = mine ? mine.slot : -1;
    for (const x of W().members) { const p = W().plan.find((q) => q.claim === x.id); x.seat = p ? p.slot : null; x.spectator = !p; }
    st.mode = W().config.format;
  }
  function backToLobby() {
    const w = W(); w.phase = 'lobby'; w.score = null; if (w.nextStage) { w.stage = w.nextStage; w.config.stage = w.stage; w.nextStage = null; }
    st.roster = []; st.mode = 'lobby'; st.seat = -1; w.members.forEach((x, i) => { x.seat = x.watching ? null : i; x.spectator = x.watching; });
    if (st.nextLoadout) { w.profile.loadout = st.nextLoadout; me().loadout = st.nextLoadout; st.nextLoadout = null; }
  }

  Object.assign(m, {
    list() { rec('list'); later(() => pushList(W().list)); return true; },
    enterWorld() { rec('enterWorld'); later(toPlaza); return true; },
    createRoom(o = {}) {
      rec('createRoom', o);
      later(() => {
        const id = `r-${(calls.length + 100).toString(36)}`, format = o.format || '3v3';
        const config = { format, jerseys: o.jerseys !== false, aiReplace: o.aiReplace !== false, midJoin: o.midJoin !== false, loadoutPolicy: o.loadoutPolicy || 'deadBall', maxPlayers: o.maxPlayers || 12, public: o.public !== false, name: (o.name || `${name}'s room`).toUpperCase(), stage: o.stage || 'court' };
        const plan = Array.isArray(o.plan) && o.plan.length ? o.plan.map((p, i) => ({ slot: i, team: p.team, pos: p.pos || '', ctl: p.ctl, claim: null, name: '' })) : planFor(format);
        enter({ room: id, kind: 'world', name: config.name, phase: 'lobby', stage: config.stage, nextStage: null, host: session, config, plan, members: [memberOut(session, name, true, 0, W().profile.loadout)] });
        m.addRoom({ id, name: config.name, host: name, players: 1, members: 1, max: config.maxPlayers, stage: config.stage, phase: 'lobby', format, openSlots: plan.filter((p) => p.ctl === 'open').length, aiSlots: plan.filter((p) => p.ctl === 'ai').length, spectators: 0, jerseys: config.jerseys, public: config.public });
      });
      return true;
    },
    joinRoom(id, o = {}) {
      rec('joinRoom', id, o);
      later(() => {
        const r = W().list.find((x) => x.id === id);
        if (!r) return m.reject('no-such-room', 4);
        if (!o.spectate && r.players >= r.max) return m.reject('room-full', 4);
        const hostId = `s-${String(r.host).toLowerCase()}`;
        const config = { format: r.format, jerseys: !!r.jerseys, aiReplace: true, midJoin: true, loadoutPolicy: 'deadBall', maxPlayers: r.max, public: r.public !== false, name: r.name, stage: r.stage };
        const others = [r.host, ...NAMES.filter((n) => n !== r.host)].slice(0, Math.max(1, Math.min(r.players, 5)));
        const members = [memberOut(session, name, false, 0, W().profile.loadout), ...others.map((n, i) => memberOut(`s-${n.toLowerCase()}`, n, `s-${n.toLowerCase()}` === hostId, i + 1, { style: ['sniper', 'giant', 'lock', 'emperor', 'thief'][i % 5], zone: null }))];
        const plan = planFor(r.format);
        plan.forEach((p, i) => { const mem = members[1 + (i >> 1)]; if (i % 2 === 0 && mem) { p.claim = mem.id; p.name = mem.name; } });
        enter({ room: id, kind: 'world', name: r.name, phase: r.phase, stage: r.stage, nextStage: null, host: hostId, config, plan, members, score: r.score || null });
        if (o.spectate) { me().watching = true; me().spectator = true; me().seat = null; }
        if (r.phase === 'match') startRoster();
        changed('room', 'members', 'roster');
      });
      return true;
    },
    leaveRoom() { rec('leaveRoom'); later(() => (W().kind === 'plaza' ? (m.world = freshWorld(W()), st.room = null, st.phase = 'lobby', changed('room')) : toPlaza())); return true; },
    setConfig(patch = {}) {
      rec('setConfig', patch);
      later(() => {
        if (!host()) return notHost(20);
        const w = W(), C = w.config;
        if (patch.stage && w.phase !== 'lobby') { w.nextStage = patch.stage; changed('room'); return m.reject('stage-queued', 20); }
        for (const k of ['name', 'format', 'maxPlayers', 'public', 'jerseys', 'aiReplace', 'midJoin', 'loadoutPolicy']) if (patch[k] !== undefined) C[k] = patch[k];
        if (patch.stage) { w.stage = C.stage = patch.stage; }
        if (patch.name) { w.name = st.roomName = C.name; }
        if (patch.format && w.phase === 'lobby') w.plan = planFor(patch.format);
        changed('room', 'phase');
      });
      return true;
    },
    setSlots(plan) {
      rec('setSlots', plan);
      later(() => {
        if (!host()) return notHost(21);
        if (W().phase !== 'lobby') return m.reject('wrong-phase', 21);
        const old = W().plan;
        W().plan = plan.map((p, i) => ({ slot: i, team: p.team, pos: p.pos || '', ctl: p.ctl, claim: p.ctl === 'open' ? old[i]?.claim || null : null, name: p.ctl === 'open' ? old[i]?.name || '' : '' }));
        changed('room');
      });
      return true;
    },
    startMatch() {
      rec('startMatch');
      later(() => {
        if (!host()) return notHost(22);
        if (W().phase !== 'lobby') return m.reject('wrong-phase', 22);
        W().phase = 'match'; W().score = [0, 0]; startRoster(); changed('room', 'phase', 'roster', 'members');
      });
      return true;
    },
    endMatch() {
      rec('endMatch');
      later(() => { if (!host()) return notHost(23); if (W().phase === 'lobby') return m.reject('wrong-phase', 23); backToLobby(); changed('room', 'phase', 'roster', 'members'); });
      return true;
    },
    assign(to, team = null) {
      rec('assign', to, team);
      later(() => {
        if (!host()) return notHost(24);
        for (const p of W().plan || []) if (p.claim === to) p.claim = null;
        if (team === 0 || team === 1) { const p = (W().plan || []).find((x) => x.team === team && !x.claim); if (p) p.claim = to; }
        changed('room', 'plan');
      });
      return true;
    },
    chat(text) { rec('chat', text); return true; },
    transferHost(to) {
      rec('transferHost', to);
      later(() => {
        if (!host()) return notHost(24);
        if (!W().members.some((x) => x.id === to)) return m.reject('no-such-member', 24);
        W().host = to; W().isHost = to === session; for (const x of W().members) x.host = x.id === to; changed('room', 'members', 'host');
      });
      return true;
    },
    requestSlot(slot = 'auto', team) {
      rec('requestSlot', slot, team);
      later(() => {
        const w = W(); if (w.kind !== 'world') return m.reject('not-world-room', 7);
        if (w.phase === 'match') {
          if (!w.config.midJoin) return m.reject('mid-join-off', 7);
          const r = st.roster.find((x) => x.slot === slot); if (!r) return m.reject('bad-seat', 7);
          if (r.session && r.session !== session) return m.reject('seat-taken', 7);
          r.session = session; r.name = name; r.pending = 'human'; st.seat = slot; changed('roster');
          dead(() => { r.controller = 'human'; delete r.pending; const x = me(); x.seat = slot; x.spectator = false; changed('roster', 'members'); });
          return;
        }
        const p = slot === 'auto' ? w.plan.find((q) => q.ctl === 'open' && !q.claim) : w.plan[slot];
        if (!p || p.ctl !== 'open') return m.reject(p ? 'bad-seat' : 'no-free-seat', 7);
        if (p.claim && p.claim !== session) return m.reject('seat-taken', 7);
        for (const q of w.plan) if (q.claim === session) { q.claim = null; q.name = ''; }
        p.claim = session; p.name = name;
        changed('room');
      });
      return true;
    },
    releaseSlot() {
      rec('releaseSlot');
      later(() => {
        const w = W();
        if (w.phase === 'match') {
          const r = st.roster.find((x) => x.session === session); if (!r) return m.reject('not-seated', 8);
          r.session = null; r.name = ''; r.pending = w.config.aiReplace ? 'ai' : 'vacant'; st.seat = -1; const x = me(); x.seat = null; x.spectator = true; changed('roster', 'members');
          dead(() => { r.controller = r.pending; delete r.pending; changed('roster'); });
          return;
        }
        let any = false; for (const q of w.plan) if (q.claim === session) { q.claim = null; q.name = ''; any = true; }
        if (!any) return m.reject('not-seated', 8);
        changed('room');
      });
      return true;
    },
    spectate(on = true, o) {
      if (typeof on === 'string') return m.joinRoom(on, { spectate: true, ...(o || {}) });
      rec('spectate', on);
      later(() => {
        const w = W(), x = me(); if (!x) return;
        if (on) { for (const q of w.plan) if (q.claim === session) { q.claim = null; q.name = ''; } if (w.phase === 'match') { const r = st.roster.find((y) => y.session === session); if (r) { r.session = null; r.name = ''; r.controller = w.config.aiReplace ? 'ai' : 'vacant'; } st.seat = -1; } }
        x.watching = !!on; x.spectator = !!on || w.phase === 'match'; x.seat = on ? null : w.phase === 'match' ? null : 0;
        changed('room', 'members', 'roster');
      });
      return true;
    },
    setProfile(p = {}) {
      rec('setProfile', p);
      later(() => { const w = W(); if (p.name !== undefined) w.profile.name = p.name; if (p.outfit !== undefined) w.profile.outfit = p.outfit; const x = me(); if (x) { if (p.name) x.name = p.name; if (p.outfit !== undefined) x.outfit = p.outfit; } changed('members'); });
      return true;
    },
    setLoadout(l = {}) {
      rec('setLoadout', l);
      if (typeof l.style !== 'string' || typeof l.zone !== 'string') return false;
      later(() => {
        const w = W(), lo = { style: l.style, zone: l.zone || null };
        if (w.phase === 'match' && st.seat >= 0) {
          if (w.config.loadoutPolicy === 'never') return m.reject('loadout-locked', 30);
          st.nextLoadout = lo; changed('members');
          return;
        }
        w.profile.loadout = lo; const x = me(); if (x) x.loadout = lo;
        changed('members');
      });
      return true;
    },
    setSeatAI(slot, on) {
      rec('setSeatAI', slot, on);
      later(() => {
        if (!host()) return notHost(25);
        const r = st.roster.find((x) => x.slot === slot); if (!r) return m.reject('bad-seat', 25);
        if (r.session) return m.reject('seat-taken', 25);
        r.pending = on ? 'ai' : 'vacant'; changed('roster');
        dead(() => { r.controller = r.pending; delete r.pending; changed('roster'); });
      });
      return true;
    },
    // today's names (legacy pages), recorded only
    join(id, o) { rec('join', id, o); return true; }, leave() { rec('leave'); return true; }, create(o) { rec('create', o); return true; },
    pickStyle(id) { rec('pickStyle', id); return true; },
  });
  if (inWorld && server) toPlaza();
  return m;
}
