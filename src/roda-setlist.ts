import type {Song} from './domain.ts';

export function dailySetlist(pool: readonly Song[], practiced: ReadonlySet<string>, day: string) {
  const remaining = pool.filter(song => !practiced.has(song.id));
  if (!remaining.length) return [];
  const offset = Math.floor(Date.parse(day) / 86400000) % remaining.length;
  const ranked = [...remaining.slice(offset), ...remaining.slice(0, offset)]
    .sort((a, b) => (a.lastPlayed ?? '').localeCompare(b.lastPlayed ?? ''));
  const learning = ranked.filter(s => s.status === 'Aprendendo');
  const review = ranked.filter(s => s.status === 'Dominada' || (s.lastPlayed && s.status !== 'Aprendendo'));
  const picks = [review[0], learning[0], review[1], learning[1], review[2], learning[2]];
  const ids = new Set<string>();
  for (const song of [...picks, ...review, ...learning, ...ranked]) {
    if (song) ids.add(song.id);
    if (ids.size === 6) break;
  }
  return [...ids];
}

export function resolveSetlist(pool: Song[], ids?: readonly string[]): Song[] {
  if (!ids) return pool;
  const byId = new Map(pool.map(song => [song.id, song]));
  return ids.flatMap(id => byId.get(id) ?? []);
}

export function editSetlist(songs: readonly Song[], index: number, action: 'up' | 'down' | 'remove') {
  const ids = songs.map(song => song.id);
  if (!songs[index]) return ids;
  if (action === 'remove') ids.splice(index, 1);
  else {
    const next = index + (action === 'up' ? -1 : 1);
    if (songs[next]) [ids[index], ids[next]] = [ids[next], ids[index]];
  }
  return ids;
}
