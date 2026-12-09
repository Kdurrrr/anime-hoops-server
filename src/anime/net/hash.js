// The room's state hash (directive 09, A03; MP-AUDIT 3.1): FNV-1a 32 over the exact float64 bits of what every replica
// must agree on - the world time, every body (position, velocity, height, facing, ground, down, ball, move), the
// Styles layer's slots / meters / statuses / running abilities, the play records, the balls and the match - the same
// fields as A01's det.mjs (tools/mp/audit/common.mjs), plus the room's tick, hold and seat controllers.
//   hasher() -> { n(number|bool|null), s(string), v }        stateHash(sim) -> uint32        roomHash(room) -> uint32

export function hasher() {
  const f64 = new Float64Array(1), u8 = new Uint8Array(f64.buffer);
  let h = 0x811c9dc5 >>> 0;
  const byte = (b) => { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; };
  const H = {
    n(v) { if (v == null || typeof v === 'boolean') { byte(v == null ? 0xfe : v ? 1 : 0); return H; } f64[0] = +v; for (let i = 0; i < 8; i++) byte(u8[i]); return H; },
    s(v) { const s = String(v ?? '~'); for (let i = 0; i < s.length; i++) byte(s.charCodeAt(i) & 255); byte(0); return H; },
    get v() { return h >>> 0; },
  };
  return H;
}

// sim = { world, layer, play, match }
export function stateHash(sim, H = hasher()) {
  const w = sim.world, L = sim.layer, play = sim.play, m = sim.match;
  H.n(w.time).n(w.athletes.length);
  for (const p of w.athletes) {
    H.s(p.name).n(p.pos.x).n(p.pos.y).n(p.vel.x).n(p.vel.y).n(p.z).n(p.vz).n(p.facing).n(!!p.grounded).n(!!p.down).n(!!p.ball);
    H.s(p.move ? (p.move.kind || p.move.type || (p.move.shot ? 'shot' : p.move.dribble ? 'dribble' : 'move')) : '-');
    const st = L.state(p);
    if (st) {
      for (const k of ['a1', 'a2', 'a3']) { const s = st.slots[k]; if (s) H.s(s.id).n(s.cd).n(s.charges).n(s.uses).n(s.window); else H.s('-'); }
      if (st.awaken) H.n(st.awaken.value).n(st.awaken.active).n(st.awaken.left);
      if (st.zone) H.n(st.zone.value).n(st.zone.active).n(st.zone.left).s(st.zone.outcome);
      for (const s of st.statuses || []) H.s(s.id ?? s.kind ?? s.name).n(s.left ?? s.t);
      for (const r of st.running) H.s(r.id).s(r.phase).n(r.t);
    }
    const pr = p.play;
    if (pr) {
      for (const r of pr.runs || []) H.s(r.id).n(r.t ?? r.age);
      for (const [k, v] of Object.entries(pr.cds || {})) H.s(k).n(v);
      try { H.n(play.dribble.charges(p).n); } catch { H.s('x'); }
    }
  }
  H.n(w.balls.length);
  for (const b of w.balls) H.n(b.x).n(b.y).n(b.z).n(b.vx).n(b.vy).n(b.vz).s(b.heldBy?.name).n(!!b.shot).n(!!b.shot?.judged);
  if (m) H.s(m.state).n(m.score[0]).n(m.score[1]).n(m.clock).n(m.possTeam).n(m.time).n(m.games);
  return H.v;
}

export function roomHash(room) {
  const H = hasher();
  H.n(room.tick).n(room.sim.hold.left);
  for (const s of room.seats) H.s(s.base);
  return stateHash(room.sim, H);
}
