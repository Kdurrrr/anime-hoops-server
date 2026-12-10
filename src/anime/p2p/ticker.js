// Timers for a page that hosts a game (p2p/host.js, p2p/lobby.js) and may be in the background: browsers slow a hidden
// tab's own timers to once a second (and less), which would run the room at a crawl for everyone. A timer in a small
// worker is not slowed, so each timeout is set twice - in the worker and on the page - and runs once, at the first of
// the two. Where the page may not start a worker (a strict content policy), the page's own timer still runs it: nothing
// is lost but the background speed. Presentation-free; never touches the simulation's numbers.
//
//   const T = hostTimers();  T.setTimeout(fn, ms) -> handle   T.clearTimeout(handle)   T.dispose()

export function hostTimers() {
  let w = null, seq = 0;
  const live = new Map();                        // id -> { fn, t }
  try {
    const src = 'const t=new Map();onmessage=(e)=>{const d=e.data;if(d.c){clearTimeout(t.get(d.c));t.delete(d.c);return;}'
      + 't.set(d.id,setTimeout(()=>{t.delete(d.id);postMessage(d.id);},d.ms));};';
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    w = new Worker(url);
    URL.revokeObjectURL(url);
    w.onmessage = (e) => fire(e.data);
    w.onerror = () => { try { w.terminate(); } catch { /* (gone) */ } w = null; };
  } catch { w = null; }
  function fire(id) {
    const r = live.get(id);
    if (!r) return;
    live.delete(id);
    clearTimeout(r.t);
    if (w) { try { w.postMessage({ c: id }); } catch { /* (gone) */ } }
    r.fn();
  }
  return {
    get worker() { return !!w; },
    setTimeout(fn, ms) {
      const id = ++seq;
      live.set(id, { fn, t: setTimeout(() => fire(id), ms) });
      if (w) { try { w.postMessage({ id, ms }); } catch { /* (the page's timer runs it) */ } }
      return id;
    },
    clearTimeout(id) {
      const r = live.get(id);
      if (!r) return;
      live.delete(id); clearTimeout(r.t);
      if (w) { try { w.postMessage({ c: id }); } catch { /* (gone) */ } }
    },
    dispose() { for (const r of live.values()) clearTimeout(r.t); live.clear(); try { w?.terminate(); } catch { /* (gone) */ } w = null; },
  };
}
