// Route planning over the walking network in world.js (Dijkstra; the graph is tiny).
import { NODES, nearestNode } from './world.js';

export function route(fromX, fromY, toNode, opts = {}) {
  const avoid = opts.avoid || new Set();
  const start = nearestNode(fromX, fromY, (n) => !opts.startTags || opts.startTags.includes(n.tag));
  const dist = new Float64Array(NODES.length).fill(Infinity), prev = new Int32Array(NODES.length).fill(-1), done = new Uint8Array(NODES.length);
  dist[start] = 0;
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < NODES.length; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
    if (u < 0 || u === toNode) break;
    done[u] = 1;
    for (const { to, tag } of NODES[u].nb) {
      if (avoid.has(tag)) continue;
      const a = NODES[u], b = NODES[to];
      const w = Math.hypot(a.x - b.x, a.y - b.y) * (tag === 'court' ? 1.3 : tag === 'cross' ? 1.2 : 1) * (opts.prefer && !opts.prefer.includes(b.tag) ? 1.6 : 1);
      if (dist[u] + w < dist[to]) { dist[to] = dist[u] + w; prev[to] = u; }
    }
  }
  if (!Number.isFinite(dist[toNode])) return null;
  const ids = [];
  for (let v = toNode; v >= 0; v = prev[v]) ids.unshift(v);
  return ids.map((id, i) => ({ x: NODES[id].x, y: NODES[id].y, tag: i > 0 ? edgeTag(ids[i - 1], id) : '', id }));
}

function edgeTag(a, b) { return NODES[a].nb.find((n) => n.to === b)?.tag || ''; }

export function randomNode(tags) {
  let list = NODES.filter((n) => tags.includes(n.tag));
  if (!list.length) list = NODES.filter((n) => n.tag === 'trail');     // (the forest has no promenade or street: walk the trails)
  return list[Math.floor(Math.random() * list.length)].id;
}
