// ui/net/index.js - the multiplayer screens of the anime game, behind one small object (docs/anime/net-ui.md):
//   const ui = installNetUI(anime, { client, hooks })
//   ui.draw(ctx, W, H)            after the game's HUD, every frame
//   ui.key(code, down, repeat)    -> true = the game must not see this key
//   ui.mouse(x, y, kind, dy)      game pixels; kind 'move' | 'down' | 'up' | 'wheel' -> true = handled
//   ui.update(dt)                 once a frame
//   ui.open(name) / ui.close() / ui.screen ('none' | 'browser' | 'roster' | 'dev') / ui.blocksGame()
//   ui.nameTags(athletes, toScreen)   call before ui.draw: the tags over human players
//   ui.spectate                   { mode: 'ball' | 'player' | 'free', slot }: what the camera follows while spectating
//   ui.notify(text, kind)         a line in the feed ('info' | 'join' | 'leave' | 'warn' | 'bad' | 'you')
//   ui.setTags(list)              (the world page) the plates to draw this frame, made by world/nameplates.js
// The world (directive 11): with hooks.world() true the page is in the multiplayer world and the phone is the hub - F2
// (the server browser) and Tab (the roster) open nothing, the spectator prompt points at the phone, and the legacy
// roster's tags and "waiting for a player" banner stay off. The feed, the net widget, the dev panel (F8), catching up,
// reconnecting and RELOAD NEEDED are the same as ever.
// Presentation only: it reads client.state and calls client methods (list, create, join, requestSlot, ...); it never
// touches the sim. Keys: no gameplay key is taken while the match is live and no screen is open (Tab, F2 and F8 are not
// gameplay keys). Pixel art only: fillRect and the pixel font on the game's canvas.
import { clean, plainReject, NEEDS_RELOAD } from './gfx.js';
import { createBrowser } from './browser.js';
import { createRoster, seatView } from './roster.js';
import { createNetHud, FEED_KEEP, FEED_LIFE } from './nethud.js';
import { createSpectator } from './spectator.js';
import { createDev } from './dev.js';

export const SCREENS = ['none', 'browser', 'roster', 'dev'];
const FALLBACK_STYLES = ['neutral', 'jackpot', 'sniper', 'lock', 'flash', 'emperor', 'copycat', 'giant', 'phantom', 'ace', 'star', 'gold', 'thief'];
const FALLBACK_COL = { neutral: '#9aa0c8', jackpot: '#3fe07a', sniper: '#2fbf8a', lock: '#8a5cff', flash: '#ffd23f', emperor: '#d94f4f', copycat: '#c9c9d8', giant: '#c98a4a', phantom: '#6f6fb8', ace: '#387FFF', star: '#f23839', gold: '#e4aa24', thief: '#7530A8' };
const LIVE = ['joining', 'catchup', 'live'];

export function installNetUI(anime, { client, hooks = {} } = {}) {
  if (!client) throw new Error('installNetUI needs a client');
  const env = {
    client, hooks, anime, t: 0, world: () => !!hooks.world?.(), settings: { tags: 'humans', widget: 'on', feed: true }, feed: [], tagList: [], pendingStyle: null,
    _status: null, _take: null, _attempts: 0,
    styles() {
      if (env._styles) return env._styles;
      let L = hooks.styles?.();
      if (!Array.isArray(L) || !L.length) L = Object.values(anime?.KITS || {}).map((k) => ({ id: k.id, name: k.name, palette: k.palette }));
      if (!L.length) L = FALLBACK_STYLES.map((id) => ({ id, name: id }));
      env._styles = L.slice(0, 64).map((s) => ({ id: String(s.id), name: clean(s.name || s.id, 16, 'STYLE'), col: /^#[0-9a-f]{6}$/i.test(s.col || s.palette?.main || '') ? (s.col || s.palette.main) : FALLBACK_COL[s.id] || '#9aa0c8' }));
      return env._styles;
    },
    busy(text) { env._status = { text, kind: 'dim', until: env.t + 6 }; },
    status(text, kind = 'dim') { env._status = { text: clean(text, 60, ''), kind, until: env.t + 4 }; },
    statusLine() { return env._status && env._status.until > env.t ? env._status : null; },
    close() { ui.close(); },
    cycleTags() { const o = ['humans', 'all', 'off']; env.settings.tags = o[(o.indexOf(env.settings.tags) + 1) % o.length]; env.status(`NAME TAGS: ${env.settings.tags.toUpperCase()}`, 'dim'); },
    takeWait(slot) { env._take = { slot, until: env.t + 4 }; },
    takeWaiting() { return !!env._take && env._take.until > env.t; },
    roomLabel() { const r = client.state.room; return clean(typeof r === 'string' ? (client.state.roomName || r) : r?.name || client.state.roomName, 14, ''); },
    attempt() { const s = client.state; return Math.max(1, Math.floor(s.attempt ?? s.reconnect?.attempt ?? env._attempts) || 1); },
    notify(text, kind = 'info') { ui.notify(text, kind); },
  };

  const browser = createBrowser(env), roster = createRoster(env), nh = createNetHud(env), spec = createSpectator(env), dev = createDev(env);
  const screens = { browser, roster, dev };
  const consumed = new Set();
  let reloadUp = false, wasLive = false, prev = null, recent = new Map(), roomSince = -1e9;

  const networked = () => LIVE.includes(client.state.phase) || (!!client.state.room && client.state.phase !== 'offline');

  // ---------------------------------------------------------------- notifications
  function notify(text, kind = 'info') {
    const s = clean(text, 56, ''); if (!s) return;
    const last = env.feed[env.feed.length - 1];
    if (last && last.text === s && env.t - last.t0 < 1.5) { last.t0 = env.t; return; }
    env.feed.push({ text: s, kind, t0: env.t, life: kind === 'warn' || kind === 'bad' ? FEED_LIFE + 1.5 : FEED_LIFE });
    while (env.feed.length > FEED_KEEP) env.feed.shift();
  }
  // seat and member changes, from diffs of the roster (robust to how the client words its events)
  function watch() {
    const st = client.state, rid = typeof st.room === 'string' ? st.room : st.room?.id ?? st.room ?? null;
    const now = { rid, role: st.role, roster: new Map(), members: Array.isArray(st.members) ? new Map(st.members.map((m) => [String(m.session ?? m.name), clean(m.name, 12, 'PLAYER')])) : null };
    for (const e of st.roster || []) now.roster.set(e.slot, seatView(e, st));
    // (the world: lobby seats come and go with every segment - the phone and the page's own phase lines say what
    // matters; only who joined and who left stay here)
    const seatLines = !env.world();
    // (a new room: its member list lands a moment after the room id - those already there are no news; WORLD-QA bug 5)
    if (!prev || prev.rid !== rid) roomSince = env.t;
    if (prev && prev.rid === rid && rid != null) {
      if (seatLines && now.role !== prev.role) {
        if (now.role === 'spectator') notify('YOU ARE SPECTATING', 'info');
        else if (now.role === 'player') { const me = [...now.roster.values()].find((s) => s.mine); notify(`YOU ARE PLAYING${me ? ' AS ' + me.pos : ''}`, 'you'); }
      }
      for (const [slot, s] of seatLines ? now.roster : []) {
        const o = prev.roster.get(slot); if (!o) continue;
        const was = o.kind, is = s.kind, who = s.name || o.name || 'PLAYER';
        const say = (msg, kind) => { notify(msg, kind); recent.set(who, env.t); };
        if (is === 'human' && (was !== 'human' || o.name !== s.name)) { if (s.mine) { env._take = null; env.pendingStyle = null; if (was !== 'human') notify(`YOU TOOK THE ${s.pos} SEAT`, 'you'); } else say(was === 'recovery' && o.name === s.name ? `${who} RECONNECTED` : `${who} TOOK ${s.pos}`, 'join'); }
        else if (was === 'human' && is === 'recovery' && !s.mine) say(`${who} DISCONNECTED - SEAT HELD`, 'warn');
        else if ((was === 'human' || was === 'recovery') && (is === 'ai' || is === 'vacant') && !o.mine) say(is === 'vacant' ? `${o.name || who} LEFT - THE SEAT IS OPEN` : `${o.name || who} LEFT - AI TOOK OVER`, 'leave');
        else if (was === 'vacant' && is === 'ai') notify(`AI ADDED AT ${s.pos}`, 'join');
        else if (was === 'ai' && is === 'vacant') notify(`AI REMOVED AT ${s.pos}`, 'leave');
        if (is === 'human' && s.mine && prev.roster.get(slot)?.next !== s.next && s.next) notify('YOUR STYLE CHANGES NEXT GAME', 'info');
      }
      if (now.members && prev.members && env.t - roomSince > 1.5) {
        for (const [k, n] of now.members) if (!prev.members.has(k)) notify(`${n} JOINED`, 'join');
        for (const [k, n] of prev.members) if (!now.members.has(k) && !(recent.has(n) && env.t - recent.get(n) < 1.5)) notify(`${n} LEFT`, 'leave');
      }
    }
    prev = now;
  }
  client.on?.('reject', (r) => {
    const reason = r?.reason ?? r;
    if (NEEDS_RELOAD.has(reason)) { reloadUp = true; return; }
    // (the world: input that crossed a segment switch - the seat was being renumbered - is no news for the player)
    if (env.world() && r?.ref === 4 && reason === 'not-seated') return;
    const msg = plainReject(r);
    env.status(msg, 'bad');
    if (ui.screen === 'none') notify(msg, 'warn');
  });
  client.on?.('desync', () => notify('OUT OF SYNC - RESYNCING', 'warn'));
  client.on?.('roster', (_r, d) => { if (d?.kind === 'game.starting') notify('BOTH SIDES ARE IN - NEW GAME STARTING', 'you'); });

  // ---------------------------------------------------------------- the object
  const ui = {
    settings: env.settings,
    get screen() { return screen; },
    get spectate() { return { mode: spec.follow.mode, slot: spec.follow.slot }; },
    set spectate(v) { spec.follow.mode = v?.mode || 'ball'; spec.follow.slot = v?.slot ?? null; },
    get reloadNeeded() { return reloadUp; },
    needReload() { reloadUp = true; },          // (the client's 'reload' event: the server runs another build)
    blocksGame() { return reloadUp || screen === 'browser'; },
    open(name) {
      if (!SCREENS.includes(name)) return;
      if (name === 'none') return ui.close();
      screen = name; env._status = null; screens[name].open?.();
      openedIn = roomId();                      // (the browser opened from inside a room stays open until the room changes)
      if (name === 'dev') env.client.debug = env.client.debug || {};
    },
    close() { screen = 'none'; env._status = null; },
    notify,
    update(dt) {
      env.t += Math.min(dt, 0.25);
      const st = client.state, ph = st.phase;
      if (LIVE.includes(ph)) { wasLive = true; env._attempts = 0; }
      else if (ph === 'lobby') wasLive = false;
      else if (wasLive && ph !== prevPhase) env._attempts += ph === 'connecting' || ph === 'offline' ? 1 : 0;
      prevPhase = ph;
      if (screen === 'browser' && LIVE.includes(ph) && st.room && roomId() !== openedIn) ui.close();       // joined: the match is up
      if (env._take && env._take.until <= env.t) env._take = null;
      while (env.feed.length && env.t - env.feed[0].t0 > env.feed[0].life + 1) env.feed.shift();
      dev.sample(dt); nh.track(st);
      watch();
      if (screen === 'browser' && (Math.floor(env.t / 3) !== lastListTick)) { lastListTick = Math.floor(env.t / 3); client.list(); }
    },
    key(code, down = true, repeat = false) {
      if (!down) return consumed.delete(code);
      let h = false;
      if (reloadUp) { if (code === 'Enter' || code === 'KeyR') (hooks.reload || (() => { try { location.reload(); } catch { /* headless */ } }))(); h = true; }
      else if (code === 'F8') { if (!repeat) { if (screen === 'dev') ui.close(); else ui.open('dev'); } h = true; }
      else if (code === 'F2' && !env.world()) { if (!repeat) { if (screen === 'browser') ui.close(); else ui.open('browser'); } h = true; }
      else if (screen !== 'none') h = screens[screen].key(code, repeat) === true;
      else if (code === 'Tab' && networked() && !env.world()) { if (!repeat) ui.open('roster'); h = true; }
      else if (!repeat || code === 'Comma' || code === 'Period') h = spec.key(code);
      if (h) consumed.add(code);
      return h;
    },
    mouse(x, y, kind, dy = 0) {
      if (reloadUp) return true;
      if (screen === 'none') return false;
      return screens[screen].mouse(x, y, kind, dy) === true;
    },
    // the tags over human-controlled players: athletes with a seat, toScreen(athlete) -> { x, y } (above the head) or null
    setTags(list) { env.tagList.length = 0; for (const g of list || []) env.tagList.push(g); return env.tagList; },
    nameTags(athletes, toScreen) {
      env.tagList.length = 0;
      const mode = env.settings.tags; if (mode === 'off' || !networked()) return env.tagList;
      const st = client.state, by = new Map((st.roster || []).map((e) => [e.slot, e]));
      for (const a of athletes || []) {
        const slot = hooks.seatOf ? hooks.seatOf(a) : a?.slot ?? a?.seat ?? a?.play?.slot;
        const e = by.get(slot); if (!e) continue;
        const s = seatView(e, st), p = toScreen(a); if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        if (s.kind === 'human') env.tagList.push({ x: p.x, y: p.y, text: s.name, kind: 'human', team: s.team, self: s.mine });
        else if (s.kind === 'recovery') env.tagList.push({ x: p.x, y: p.y, text: s.name || 'PLAYER', kind: 'recovery', team: s.team });
        else if (s.kind === 'pending') env.tagList.push({ x: p.x, y: p.y, text: 'JOINING', kind: 'pending', team: s.team });
        else if (mode === 'all' && s.kind === 'ai') env.tagList.push({ x: p.x, y: p.y, text: 'AI', kind: 'ai', team: s.team });
      }
      return env.tagList;
    },
    draw(ctx, W, H) {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
      const st = client.state;
      if (screen === 'browser') { screens.browser.draw(ctx, W, H); nh.feed(ctx, W, H, 6); }
      else {
        const online = networked() || ['connecting', 'offline'].includes(st.phase) && wasLive;
        if (online) nh.widget(ctx, W);
        const below = screen === 'roster' ? 6 : spec.draw(ctx, W, H);
        nh.feed(ctx, W, H, below);
        nh.tags(ctx, W, H);
        if (st.phase === 'catchup') nh.catchup(ctx, W, H);
        else if (st.phase === 'live' && screen === 'none' && !env.world() && roomWaits(st)) nh.waiting(ctx, W, H);
        if (screen === 'roster' || screen === 'dev') screens[screen].draw(ctx, W, H);
        if (wasLive && (st.phase === 'connecting' || st.phase === 'offline')) nh.reconnecting(ctx, W, H);
      }
      if (reloadUp) nh.reload(ctx, W, H);
      ctx.restore();
    },
    // for the lab and the tests
    env, browser, roster, dev, spec,
  };
  let screen = 'none', prevPhase = null, lastListTick = -1, openedIn = null;
  // a side whose every seat is open and free: the room is waiting for a player (the server restarts the game when it fills)
  function roomWaits(st) {
    const R = st.roster || [];
    for (const t of [0, 1]) { const team = R.filter((e) => (e.team === 1 ? 1 : 0) === t); if (team.length && team.every((e) => !e.session && e.controller === 'vacant')) return true; }
    return false;
  }
  function roomId() { const r = client.state.room; return r == null ? null : typeof r === 'string' ? r : r.id ?? null; }
  return ui;
}
