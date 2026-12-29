import {songKey, type Song} from './domain.ts';

type Track = Pick<Song, 'title' | 'artist'>;

export function encodeSetlist(songs: readonly Track[]) {
  return JSON.stringify(songs.map(({title, artist}) => ({title, artist})), null, 2);
}

export function parseSetlist(json: string): Track[] {
  const rows: unknown = JSON.parse(json.replace(/^\uFEFF/, ''));
  if (!Array.isArray(rows) || !rows.length) throw new Error('Setlist vazio');
  return rows.map(row => {
    if (typeof row?.title !== 'string' || !row.title.trim() ||
        typeof row.artist !== 'string' || !row.artist.trim()) throw new Error('Faixa inválida');
    return {title: row.title, artist: row.artist};
  });
}

export function previewSetlist(tracks: readonly Track[], candidates: readonly Song[]) {
  const byKey = new Map(candidates.map(song => [songKey(song.title, song.artist), song.id]));
  const ids: string[] = [];
  const missing: Track[] = [];
  for (const track of tracks) {
    const id = byKey.get(songKey(track.title, track.artist));
    if (id) ids.push(id);
    else missing.push(track);
  }
  return {ids, missing};
}
