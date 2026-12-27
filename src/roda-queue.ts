import {filterSongs, songKey, type Song, type SongFilters} from './domain.ts';

export type RodaOrder = 'original' | 'varied' | 'least-recent';

export function rodaCandidates(songs: Song[], filters: SongFilters): Song[] {
  const bySong = new Map<string, Song>();
  for (const song of filterSongs(songs, filters)) {
    const key = songKey(song.title, song.artist);
    const existing = bySong.get(key);
    if (!existing || (!existing.favoriteUrl && song.favoriteUrl)) bySong.set(key, song);
  }
  return [...bySong.values()];
}

export function orderRoda(songs: readonly Song[], order: RodaOrder, random = Math.random): Song[] {
  const queue = [...songs];
  if (order === 'least-recent') {
    const practiced = (song: Song) => {
      const date = Date.parse(song.lastPlayed ?? '');
      return Number.isFinite(date) ? date : -Infinity;
    };
    queue.sort((a, b) => practiced(a) === practiced(b) ? 0 : practiced(a) < practiced(b) ? -1 : 1);
  } else if (order === 'varied') {
    for (let index = queue.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [queue[index], queue[other]] = [queue[other], queue[index]];
    }
  }
  return queue;
}
