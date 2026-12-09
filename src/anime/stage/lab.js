// (dev) the stages in the single-player page, without editing it: anime.html?lab=stage&stage=beach|forest|court
// (src/anime/main.js loads ./<lab>/lab.js and calls install(anime)). In the console:
//   anime.stageLab.set('forest')      switch now (court -> beach -> forest -> court leaves nothing behind)
//   anime.stageLab.stats()            stageStats() + the live install's own counts
//   anime.stageLab.cycle(n)           switch through the three n times, then report the canvases created meanwhile
import { installStage, installedStage, stageStats, getStage } from './index.js';

export function install(anime) {
  const q = new URLSearchParams(location.search);
  let id = q.get('stage') || 'beach';
  const set = async (next) => { id = next; return installStage(anime, next); };
  const stats = () => { const h = installedStage(anime); return { ...stageStats(), install: h?.handle?.stats?.() || null }; };
  async function cycle(n = 1) {
    const make = document.createElement.bind(document);
    let made = 0;
    document.createElement = (tag, ...r) => { if (String(tag).toLowerCase() === 'canvas') made++; return make(tag, ...r); };
    const per = [];
    try {
      for (let i = 0; i < n; i++) for (const s of ['court', 'beach', 'forest', 'court']) {
        const before = made; await set(s); anime.tick?.(2);
        per.push({ s, canvases: made - before });
      }
    } finally { document.createElement = make; }
    return { made, per, stats: stats() };
  }
  anime.stageLab = { set, stats, cycle, get id() { return id; }, stage: () => getStage(id) };
  return set(id);
}
