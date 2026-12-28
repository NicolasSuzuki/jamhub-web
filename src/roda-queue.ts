import {filterSongs, normalize, songKey, type Song, type SongFilters} from './domain.ts';

export type RodaOrder = 'original' | 'varied' | 'least-recent' | 'smart';

function readiness(song: Song) {
  return (song.favoriteUrl ? 2 : 0) + (song.status === 'Dominada' ? 2 : song.status === 'Aprendendo' ? 1 : 0);
}

export function recommendSongs(active: Song, pool: readonly Song[]) {
  const artist = normalize(active.artist);
  const groups = new Set(active.groups);
  const playlists = new Set(active.playlists.filter(Boolean));
  const ranked = pool.flatMap(song => {
    if (song.id === active.id) return [];
    const sameArtist = normalize(song.artist) === artist;
    const group = song.groups.some(id => groups.has(id));
    const playlist = song.playlists.some(name => playlists.has(name));
    if (!sameArtist && !group && !playlist) return [];
    const score = (sameArtist ? 5 : 0) + (group ? 4 : 0) + (playlist ? 2 : 0) + readiness(song);
    const reason = sameArtist ? 'Mesmo artista' : group ? 'Grupo em comum' : 'Mesma playlist';
    return [{song, score, reason}];
  }).sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  return ranked.filter(({song}) => {
    const name = normalize(song.artist);
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  }).slice(0, 3);
}

export function rodaDuration(pool: readonly Song[]) {
  let ms = 0, known = 0;
  for (const song of pool) {
    const duration = song.musicMetadata?.durationMs;
    if (duration && duration > 0) {ms += duration; known++;}
  }
  if (!known) return '';
  const seconds = Math.round(ms / 1000);
  return Math.floor(seconds / 60) + ' min ' + seconds % 60 + ' s de gravação' +
    (known < pool.length ? ' (' + known + ' de ' + pool.length + ' com duração)' : '');
}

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
  if (order === 'smart') {
    const ranked = orderRoda(queue, 'least-recent').sort((a, b) => readiness(b) - readiness(a));
    const result: Song[] = [];
    const artists = ranked.map(song => normalize(song.artist));
    let previous = '';
    while (ranked.length) {
      const index = Math.max(0, artists.findIndex(name => name !== previous));
      previous = artists.splice(index, 1)[0];
      result.push(ranked.splice(index, 1)[0]);
    }
    return result;
  }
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
