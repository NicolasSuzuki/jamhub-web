import type {Song} from './domain.ts';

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
