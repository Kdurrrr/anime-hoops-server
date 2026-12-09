// ui/net/roster.js - the roster and position panel (directive 09 s.6-8): both teams, every seat with its position,
// its Style and who controls it; take a seat, leave yours, swap team, pick your Style for the next game. It opens over
// the running match (the room never pauses) on a dithered translucent panel, the match visible behind.
//   Up/Down (W/S) a seat   Left/Right (A/D) the other team   Enter take the seat   X leave your seat (go spectate)
//   T swap team   Q/E your Style for the next game   N name tags (humans / all / off)   Tab or Esc close
//   F  the AI of the selected free seat on / off (off = an open seat that waits for a player)   L  leave the room
import { C, TXT, text, tw, fit, rect, frame, dither, bitmap, GLYPH, button, Zones, clean, posCode, POS_LONG } from './gfx.js';

export const TEAM_NAME = ['HOME', 'AWAY'];
const mix = (a, b, k) => { const A = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), B = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export const stylePal = (col) => [mix(col, '#ffffff', 0.55), col];

// one roster entry as the screens read it
export function seatView(e, st) {
  const mine = (st.seat != null && e.slot === st.seat) || (!!e.session && e.session === st.session);
  const c = String(e.controller || 'ai');
  const pending = !!e.pending || (c === 'ai' && !!e.session);                  // a human is assigned, the tick that hands over has not run
  const name = clean(e.name, 12, '');
  let kind = c === 'human' ? 'human' : c === 'recovery' ? 'recovery' : c === 'cinematic' ? 'busy' : c === 'vacant' || c === 'none' ? 'vacant' : 'ai';
  if (pending && kind === 'ai') kind = 'pending';
  return {
    slot: e.slot, team: e.team === 1 ? 1 : 0, pos: posCode(e.pos), style: e.styleId, next: e.nextStyleId && e.nextStyleId !== e.styleId ? e.nextStyleId : null,
    kind, mine, name: name || (kind === 'human' ? 'PLAYER' : ''), takeable: !mine && (kind === 'ai' || kind === 'vacant'),
  };
}

export function createRoster(env) {
  const zones = new Zones();
  const S = { team: 0, row: 0, hot: null, lastClick: { slot: -1, t: -9 } };

  const seats = () => (env.client.state.roster || []).slice(0, 12).map((e) => seatView(e, env.client.state));
  const byTeam = (all, t) => all.filter((s) => s.team === t).sort((a, b) => a.slot - b.slot);
  const me = (all) => all.find((s) => s.mine) || null;
  function cur(all = seats()) { const col = byTeam(all, S.team); return col[Math.min(S.row, col.length - 1)] || null; }
  function clamp(all = seats()) {
    if (!byTeam(all, S.team).length && byTeam(all, 1 - S.team).length) S.team = 1 - S.team;
    S.row = Math.max(0, Math.min(Math.max(0, byTeam(all, S.team).length - 1), S.row));
  }
  function open() {
    const all = seats(), m = me(all);
    if (m) { S.team = m.team; S.row = Math.max(0, byTeam(all, m.team).findIndex((s) => s.slot === m.slot)); } else S.row = 0;
    clamp(all);
  }

  // ---------------------------------------------------------------- actions
  const st = () => env.client.state;
  const act = {
    take() {
      const all = seats(), s = cur(all); if (!s) return;
      if (s.mine) return env.status('THAT IS YOUR SEAT', 'dim');
      if (!s.takeable) return env.status(s.kind === 'human' ? 'THAT SEAT HAS A PLAYER - ASK THEM' : s.kind === 'recovery' ? 'RESERVED - THEY ARE RECONNECTING' : s.kind === 'pending' ? 'SOMEONE IS ALREADY TAKING IT' : 'YOU CANNOT TAKE THAT SEAT', 'warn');
      env.client.requestSlot(s.slot, s.team); env.takeWait(s.slot);
      env.status(`TAKING ${s.pos} ...`, 'dim');
    },
    leave() {
      const m = me(seats());
      if (!m) return env.status('YOU DO NOT HAVE A SEAT', 'dim');
      env.client.releaseSlot(); env.status('LEAVING YOUR SEAT - THE AI TAKES OVER', 'dim');
    },
    swap() {
      const m = me(seats());
      if (!m) return env.status('TAKE A SEAT FIRST', 'dim');
      env.client.requestSlot('auto', 1 - m.team); env.status('ASKING TO SWAP TEAM...', 'dim');
    },
    style(d) {
      const m = me(seats());
      if (!m) return env.status('TAKE A SEAT TO PICK A STYLE', 'dim');
      const L = env.styles(); if (!L.length) return;
      const now = env.pendingStyle ?? m.next ?? m.style, i = Math.max(0, L.findIndex((x) => x.id === now));
      const id = L[(i + d + L.length) % L.length].id;
      env.pendingStyle = id; env.client.pickStyle(id); env.status('STYLE CHANGES AT THE NEXT GAME', 'dim');
    },
    // the AI of a free seat: add one to an open seat, or take it off (the seat then stands open and waits for a player)
    ai() {
      const s = cur(seats()); if (!s) return;
      if (s.kind === 'vacant') { env.client.setSeatAI?.(s.slot, true); return env.status(`ADDING AN AI AT ${s.pos}`, 'dim'); }
      if (s.kind === 'ai') { env.client.setSeatAI?.(s.slot, false); return env.status(`REMOVING THE AI AT ${s.pos} - THE SEAT STAYS OPEN`, 'dim'); }
      env.status(s.kind === 'human' || s.mine ? 'THAT SEAT HAS A PLAYER' : 'PICK AN AI SEAT OR AN OPEN SEAT', 'dim');
    },
    leaveRoom() { env.client.leave?.(); env.close(); },
    tags() { env.cycleTags(); },
    close() { env.close(); },
  };

  function key(code) {
    const all = seats();
    switch (code) {
      case 'ArrowUp': case 'KeyW': S.row--; break;
      case 'ArrowDown': case 'KeyS': S.row++; break;
      case 'ArrowLeft': case 'KeyA': if (byTeam(all, 0).length) S.team = 0; break;
      case 'ArrowRight': case 'KeyD': if (byTeam(all, 1).length) S.team = 1; break;
      case 'Enter': case 'NumpadEnter': act.take(); return true;
      case 'KeyX': case 'Backspace': case 'Delete': act.leave(); return true;
      case 'KeyT': act.swap(); return true;
      case 'KeyQ': act.style(-1); return true;
      case 'KeyE': act.style(1); return true;
      case 'KeyN': act.tags(); return true;
      case 'KeyF': act.ai(); return true;
      case 'KeyL': act.leaveRoom(); return true;
      case 'Tab': case 'Escape': act.close(); return true;
      default: return true;                       // while the panel is up it takes the keys (the match keeps running)
    }
    clamp(all); return true;
  }
  function mouse(x, y, kind) {
    const z = zones.at(x, y);
    if (kind === 'move') { S.hot = z ? z.id + (z.data ?? '') : null; return !!z || inPanel(x, y); }
    if (kind === 'wheel') return inPanel(x, y);
    if (kind !== 'down' && kind !== 'up') return false;
    if (kind === 'up') return inPanel(x, y);
    if (!z) return inPanel(x, y);
    if (z.id === 'seat') {
      S.team = z.data.team; S.row = z.data.row;
      const dbl = S.lastClick.slot === z.data.slot && env.t - S.lastClick.t < 0.45; S.lastClick = { slot: z.data.slot, t: env.t };
      if (dbl) act.take();
      return true;
    }
    ({ take: act.take, leave: act.leave, swap: act.swap, ai: act.ai, room: act.leaveRoom, prev: () => act.style(-1), next: () => act.style(1), tags: act.tags, close: act.close }[z.id] || (() => {}))();
    return true;
  }
  let box = null;
  const inPanel = (x, y) => !!box && x >= box.x && y >= box.y && x < box.x + box.w && y < box.y + box.h;

  // ---------------------------------------------------------------- drawing
  function draw(ctx, W, H) {
    zones.clear();
    const s0 = st(), all = seats(); clamp(all);
    const A = byTeam(all, 0), B = byTeam(all, 1), n = Math.max(A.length, B.length, 1);
    const w = Math.min(W - 10, 336), x = Math.floor((W - w) / 2);
    const headH = 26, footH = 58, avail = H - 10 - headH - footH - 11, rh = Math.max(18, Math.min(24, Math.floor(avail / n)));
    const h = headH + 11 + n * rh + 1 + 46 + 6, y = Math.max(5, Math.floor((H - h) / 2));
    box = { x, y, w, h };
    frame(ctx, x, y, w, h, null, C.edgeHi); dither(ctx, C.panel, 0.8, x + 1, y + 1, w - 2, h - 2);       // the match shows through

    // header
    const role = s0.role === 'spectator' ? 'SPECTATING' : s0.role === 'player' ? 'PLAYING' : 'NO ROOM';
    const m = s0.role === 'spectator' ? null : me(all);
    text(ctx, 'ROSTER', x + 8, y + 7, TXT.gold);
    const sub = `${env.roomLabel()}  ${A.length}V${B.length}`.trim();
    if (sub) text(ctx, fit(sub, 140), x + 8 + tw('ROSTER') + 10, y + 7, TXT.faint);
    text(ctx, m ? `${role} AS ${m.pos}` : role, x + w - 8, y + 7, s0.role === 'spectator' ? TXT.blue : TXT.green, 'right');
    rect(ctx, C.edge, x + 6, y + 18, w - 12, 1);
    if (!all.length) {
      text(ctx, 'YOU ARE NOT IN A ROOM', x + Math.floor(w / 2), y + Math.floor(h / 2) - 10, TXT.white, 'center');
      text(ctx, 'OPEN THE SERVER LIST WITH F2', x + Math.floor(w / 2), y + Math.floor(h / 2) + 2, TXT.faint, 'center');
      return;
    }

    // the two teams
    const gap = 8, cw = Math.floor((w - 16 - gap) / 2);
    [[A, 0], [B, 1]].forEach(([col, t]) => {
      const cx = x + 8 + t * (cw + gap), top = y + headH;
      rect(ctx, C.team[t], cx, top, 3, 7);
      const hum = col.filter((s) => s.kind === 'human' || s.kind === 'recovery').length;
      text(ctx, TEAM_NAME[t], cx + 7, top, TXT.white);
      text(ctx, `${hum} ${hum === 1 ? 'PLAYER' : 'PLAYERS'}`, cx + cw, top, TXT.faint, 'right');
      col.forEach((s, i) => drawSeat(ctx, s, cx, top + 11 + i * rh, cw, rh - 2, t === S.team && i === S.row));
    });

    // footer: the selected seat, the Style picker, the buttons
    const fy = y + headH + 11 + n * rh + 1;
    rect(ctx, C.edge, x + 6, fy, w - 12, 1);
    const sel = cur(all), L = env.styles();
    const say = env.statusLine();
    const info = say ? say.text : transferring(all) ? 'CONTROL TRANSFERRING' + '.'.repeat(1 + Math.floor(env.t * 3) % 3) : sel ? describe(sel) : '';
    rect(ctx, C.panel, x + 6, fy + 3, w - 12, 11); text(ctx, fit(info, w - 28), x + 10, fy + 5, say?.kind === 'bad' ? TXT.red : say?.kind === 'warn' || transferring(all) ? TXT.warn : TXT.dim);
    // style row
    const sy = fy + 16, mine = m, cur0 = env.pendingStyle ?? mine?.next ?? mine?.style, info0 = L.find((q) => q.id === cur0);
    rect(ctx, C.panel, x + 6, sy - 1, w - 12, 15); text(ctx, 'STYLE', x + 10, sy + 3, TXT.faint);
    const sx0 = x + 10 + tw('STYLE') + 8, sw = 118;
    frame(ctx, sx0, sy, sw, 13, C.panel2, C.edge);
    bitmap(ctx, GLYPH.left, sx0 + 4, sy + 4, mine ? C.gold : C.edge); bitmap(ctx, GLYPH.right, sx0 + sw - 7, sy + 4, mine ? C.gold : C.edge);
    zones.add(sx0, sy, 14, 13, 'prev'); zones.add(sx0 + sw - 14, sy, 14, 13, 'next');
    text(ctx, mine ? fit(clean(info0?.name || cur0, 12, '--'), sw - 28) : '--', sx0 + Math.floor(sw / 2), sy + 3, mine && info0 ? stylePal(info0.col) : TXT.faint, 'center');
    text(ctx, 'Q E  NEXT GAME', sx0 + sw + 8, sy + 3, TXT.faint);
    // buttons
    const by = fy + 33; let bx = x + 8;
    const btn = (id, label, dis, on) => { const bw = button(ctx, bx, by, label, { dis, on: on || S.hot === id }); zones.add(bx, by, bw, 13, id); bx += bw + 4; };
    const wide = [100, 82, 76, 70, 82, 88].reduce((a, b) => a + b + 4, -4) <= w - 16, compact = !wide;
    btn('take', compact ? 'ENTER TAKE' : 'ENTER TAKE SEAT', !sel?.takeable);
    btn('leave', compact ? 'X LEAVE' : 'X LEAVE SEAT', !m);
    btn('swap', compact ? 'T SWAP' : 'T SWAP TEAM', !m);
    btn('ai', sel?.kind === 'ai' ? 'F REMOVE AI' : 'F ADD AI', !(sel && (sel.kind === 'ai' || sel.kind === 'vacant')));
    btn('room', compact ? 'L EXIT' : 'L LEAVE ROOM', false);
    if (bx + tw(`N TAGS ${env.settings.tags.toUpperCase()}`) + 10 <= x + w - 6) btn('tags', `N TAGS ${env.settings.tags.toUpperCase()}`, false);
  }
  const transferring = (all) => all.some((s) => s.kind === 'pending') || env.takeWaiting();
  function describe(s) {
    const lng = POS_LONG[s.pos] || s.pos;
    if (s.mine) return `${lng}  YOUR SEAT`;
    if (s.kind === 'human') return `${lng}  ${s.name} IS PLAYING`;
    if (s.kind === 'recovery') return `${lng}  ${s.name} IS RECONNECTING - HELD FOR THEM`;
    if (s.kind === 'pending') return `${lng}  SOMEONE IS TAKING IT`;
    if (s.kind === 'busy') return `${lng}  IN A CINEMATIC - TRY AGAIN IN A MOMENT`;
    return s.kind === 'vacant' ? `${lng}  OPEN - ENTER TAKE IT, F ADD AN AI` : `${lng}  AI - ENTER TAKE IT, F REMOVE THE AI`;
  }
  function drawSeat(ctx, s, x, y, w, h, sel) {
    const edge = sel ? C.gold : s.mine ? C.goldHi : C.edge;
    frame(ctx, x, y, w, h, s.mine ? C.sel : C.panel2, edge);
    rect(ctx, C.team[s.team], x + 1, y + 1, 3, h - 2);
    zones.add(x, y, w, h, 'seat', { team: s.team, row: byTeam(seats(), s.team).findIndex((q) => q.slot === s.slot), slot: s.slot });
    const tx = x + 8, ty = y + 4;
    text(ctx, s.pos, tx, ty, s.mine ? TXT.gold : TXT.faint);
    const lx = tx + tw('PG') + 8, room = x + w - lx - 6;
    let label, pal;
    if (s.kind === 'human') { label = s.name; pal = s.mine ? TXT.gold : TXT.white; }
    else if (s.kind === 'recovery') { label = `${s.name || 'PLAYER'}`; pal = TXT.warn; }
    else if (s.kind === 'vacant') { label = 'OPEN'; pal = TXT.green; }
    else if (s.kind === 'pending') { label = 'JOINING'; pal = TXT.warn; }
    else if (s.kind === 'busy') { label = 'BUSY'; pal = TXT.faint; }
    else { label = 'AI'; pal = TXT.dim; }
    text(ctx, fit(label, room - (s.mine ? 24 : 0)), lx, ty, pal);
    if (s.mine) text(ctx, 'YOU', x + w - 5, ty, TXT.gold, 'right');
    // line 2: the Style (and a pending change), the state
    const L = env.styles(), info = L.find((q) => q.id === s.style), line2 = ty + 9;
    const col = info?.col || '#9aa0c8';
    rect(ctx, col, tx, line2 + 1, 5, 5);
    const nm = fit(clean(info?.name || s.style, 10, 'STYLE'), Math.floor(room * 0.6));
    const nw = text(ctx, nm, tx + 8, line2, stylePal(col));
    if (s.next) { const ni = L.find((q) => q.id === s.next); text(ctx, fit('NEXT ' + clean(ni?.name || s.next, 8, ''), room - nw - 8), tx + 8 + nw + 6, line2, TXT.faint); }
    const tag = s.kind === 'recovery' ? 'RECONNECTING' : s.kind === 'vacant' ? '' : '';
    if (tag && !s.next && w > 130) text(ctx, fit(tag, Math.max(0, x + w - 5 - (tx + 8 + nw + 6))), x + w - 5, line2, s.kind === 'recovery' || s.kind === 'pending' ? TXT.warn : TXT.faint, 'right');
  }

  return { draw, key, mouse, open, state: S, act, seats, inPanel, zones };
}
