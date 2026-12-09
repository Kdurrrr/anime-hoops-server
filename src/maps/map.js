// Which map this page is: the URL decides (?map=forest), nothing else, so the test gate (plain URL)
// always runs on the beach. Switching maps reloads the page with the other URL (the world's geometry,
// ground and colliders are built once at load).
export const MAPS = ['beach', 'forest'];
// what a menu shows for each map
export const MAP_INFO = {
  beach: { label: 'South Beach', note: 'the park by the ocean: hotels on Ocean Drive, the promenade, the beach - and whoever comes to the court (the setting decides who)' },
  forest: { label: 'The Forgotten Court', note: 'an old stone court on a mountain ridge, mostly taken back by the forest; a cliff overlook above a valley; hikers pass, hardly anyone comes to play' },
};

function pick() {
  try { const q = new URLSearchParams(location.search).get('map'); if (q && MAPS.includes(q)) return q; } catch { /* (no location: Node) */ }
  return 'beach';
}
export const MAP_ID = typeof location === 'undefined' ? 'beach' : pick();

export function switchMap(id) {
  const u = new URL(location.href);
  if (id === 'beach') u.searchParams.delete('map'); else u.searchParams.set('map', id);
  location.href = u.toString();
}
