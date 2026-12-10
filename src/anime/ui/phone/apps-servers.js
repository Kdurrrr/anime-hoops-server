// The phone's Servers app (docs/anime/SERVERS.md): every game server this page knows, who is on each one and the
// rooms open there. The servers can't share a room, so "go" moves you: the page reloads onto that server (and into the
// room, when one was picked). A sleeping free server shows ASLEEP; opening the app wakes it.
//
// opts.servers = { snapshot(): [{ name, url, ms, up, here, wake, players, plazas, rooms }] | null, refresh(): Promise,
//                  go(url, roomId|null), players() (leave for the PLAYER SERVERS list) }  (net-main.js; null = only one
//                  server here, the app says so)
import { TXT } from '../../../ui/pixkit.js';

const nameList = (names, max = 10) => {
  const n = names.slice(0, max).join(', ');
  return names.length > max ? `${n} +${names.length - max}` : n;
};

export function serversApp(ctx) {
  const { K } = ctx, { el, T, sec, group, info, note, btn } = K;
  const S = ctx.opts.servers;
  if (!S) return [note('this page plays on one server', TXT.dim)];
  const box = el('div', '');
  const paint = () => {
    const list = S.snapshot();
    if (!list) { box.replaceChildren(note('looking for servers...', TXT.faint)); return; }
    const up = list.filter((s) => s.up), on = up.reduce((n, s) => n + (s.players || 0), 0);
    const sum = note(`${up.length} of ${list.length} servers up - ${on} playing`, TXT.white); sum.dataset.summary = `${up.length}/${list.length}/${on}`;
    const parts = [sum];
    for (const s of list) {
      const state = s.up ? `${s.players} on - ${Math.round(s.ms)} ms` : s.wake ? 'asleep - waking' : 'down';
      const head = sec(s.here ? `${s.name} (you)` : s.name);
      head.dataset.server = s.name; head.dataset.state = s.up ? 'up' : s.wake ? 'asleep' : 'down';   // (for tests: the text is pixels)
      parts.push(head);
      const rows = [info('players', () => state, s.up ? TXT.green : TXT.faint)];
      if (!s.up && s.wake && S.wake) {                    // asleep: a button wakes it, and you join it when it is up
        const w = S.waking?.();
        if (w && w.url === s.url) {
          rows.push(info('waking', () => { const x = S.waking?.(); return x ? `${x.secs} s - you join when it is up` : 'up - joining'; }, TXT.gold));
          rows.push(btn('stop waking', () => { S.stopWake(); paint(); }));
        } else if (!w) rows.push(btn(`wake ${s.name.toLowerCase()} and join`, () => { S.wake(s); paint(); }, { pal: TXT.gold }));
      }
      if (s.up) {
        const people = s.plazas.flatMap((p) => p.members || []);
        if (people.length) { const n = note(nameList(people), TXT.white); n.dataset.people = people.join(','); rows.push(n); }
        for (const r of s.rooms.slice(0, 6)) {
          const label = `${String(r.name || r.room || 'room').slice(0, 14)} ${r.members ?? r.players ?? 0}/${r.capacity ?? r.max ?? '?'}`;
          rows.push(s.here ? info(label, () => String(r.phase || ''), TXT.dim) : btn(`go: ${label}`, () => S.go(s.url, r.room || r.id || null), { pal: TXT.gold }));
        }
        if (!s.here) rows.push(btn(`switch to ${s.name.toLowerCase()}`, () => S.go(s.url, null), { pal: TXT.gold }));
      }
      parts.push(group(...rows));
    }
    const wn = S.wakeNote?.(); if (wn) parts.push(note(wn.toLowerCase(), TXT.red));
    // player servers (docs/anime/SERVERS.md): games hosted in players' own browsers - the page leaves this server for the list
    if (S.players) { parts.push(sec('player servers')); parts.push(group(note('games players host on their own computers - or host yours', TXT.dim), btn('player servers: host or join', () => S.players(), { pal: TXT.gold }))); }
    parts.push(note('rooms are per server: going reloads the page onto that server', TXT.faint));
    box.replaceChildren(...parts);
  };
  paint();
  S.refresh().then(paint, paint);
  return [box];
}
