import {normalize, type Song} from './domain.ts';

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const api = 'https://api.listenbrainz.org/1/';
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const name = (value: unknown) => typeof value === 'string' && value.length <= 300 ? value.trim() : '';

export function discoverySeeds(songs: readonly Song[]) {
  const score = (song: Song) => Number(!!song.favoriteUrl) + Number(!!song.lastPlayed) + Number(song.status === 'Dominada');
  const artists = new Set<string>();
  return songs.filter(s => s.musicMetadata).sort((a,b) => score(b) - score(a)).filter(song => {
    const artist = normalize(song.musicMetadata!.artist);
    if (artists.has(artist)) return false;
    artists.add(artist);
    return true;
  });
}

export type PickTrack = {id: string; title: string; artist: string; reasons: string[]};

export function outsideLibrary(tracks: PickTrack[], songs: readonly Song[]) {
  const artists = new Set<string>(), titles = new Set<string>(), ids = new Set<string>();
  for (const song of songs) {
    artists.add(normalize(song.artist));
    titles.add(normalize(song.title));
    if (song.musicMetadata) {
      ids.add(song.musicMetadata.identifiers.recordingMbid);
      artists.add(normalize(song.musicMetadata.artist));
      titles.add(normalize(song.musicMetadata.title));
    }
  }
  return tracks.filter(track => {
    const artist = normalize(track.artist), title = normalize(track.title);
    if (artists.has(artist) || titles.has(title) || ids.has(track.id)) return false;
    artists.add(artist);
    titles.add(title);
    ids.add(track.id);
    return true;
  }).slice(0, 8);
}

export async function discover(seeds: readonly Song[], signal: AbortSignal, request = fetch) {
  async function get(path: string) {
    const response = await request(api + path, {signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'});
    if (response.status === 429) throw new Error('Limite do ListenBrainz atingido. Tente mais tarde.');
    if (!response.ok) throw new Error('ListenBrainz indisponível. Tente novamente mais tarde.');
    return object(await response.json());
  }
  const ids = seeds.slice(0, 3).map(s => s.musicMetadata?.identifiers.recordingMbid ?? '').filter(id => uuid.test(id));
  if (!ids.length) return [];
  const metadata = await get('metadata/recording/?recording_mbids=' + ids.join(',') + '&inc=artist');
  const related = new Map<string, {reasons: Set<string>; recordings: Set<string>; position: number}>();
  const sources = new Map<string, string>();
  for (const id of ids) {
    const artists = object(object(metadata[id]).artist).artists;
    if (!Array.isArray(artists)) continue;
    const first = object(artists[0]);
    const mbid = name(first.artist_mbid);
    if (uuid.test(mbid) && name(first.name)) sources.set(mbid, name(first.name));
  }
  for (const [source, reason] of sources) {
    const radio = await get('lb-radio/artist/' + source + '?mode=easy&max_similar_artists=10&max_recordings_per_artist=5&pop_begin=0&pop_end=100');
    let position = 0;
    for (const [artist, rows] of Object.entries(radio)) {
      if (!uuid.test(artist) || sources.has(artist) || !Array.isArray(rows)) continue;
      const entry = related.get(artist) ?? {reasons: new Set<string>(), recordings: new Set<string>(), position};
      let matched = false;
      for (const row of rows) {
        const id = name(object(row).recording_mbid);
        if (!uuid.test(id)) continue;
        matched = true;
        if (entry.recordings.size < 2) entry.recordings.add(id);
      }
      if (matched) {
        entry.reasons.add(reason);
        entry.position = Math.min(position++, entry.position);
        related.set(artist, entry);
      }
    }
  }
  const ranked = [...related].sort(([, a], [, b]) => b.reasons.size - a.reasons.size || a.position - b.position).slice(0, 20);
  if (!ranked.length) return [];
  const recordings = ranked.flatMap(([, entry]) => [...entry.recordings]);
  const details = await get('metadata/recording/?recording_mbids=' + recordings.join(',') + '&inc=artist+recording');
  const tracks: PickTrack[] = [];
  for (const [mbid, entry] of ranked) {
    for (const id of entry.recordings) {
      const row = object(details[id]);
      const credits = object(row.artist).artists;
      if (!Array.isArray(credits) || object(credits[0]).artist_mbid !== mbid) continue;
      const title = name(object(row.recording).name), artist = name(object(credits[0]).name);
      if (title && artist) tracks.push({id, title, artist, reasons: [...entry.reasons]});
    }
  }
  return tracks;
}
