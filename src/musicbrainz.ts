import type {
  MusicLookup, RecordingCandidate, RecordingConfirmation, RecordingIdentification, RecordingMetadata,
} from './music-metadata.ts';
import {musicReleaseDate} from './music-metadata.ts';

type Credit = {name?: string; joinphrase?: string; artist?: {name?: string}};
type Release = {id: string; title: string; date?: string; status?: string; 'release-group'?: {
  title?: string; 'primary-type'?: string; 'secondary-types'?: string[];
}};
type Recording = {
  id: string; title: string; disambiguation?: string; length?: number | null; video?: boolean;
  'artist-credit'?: Credit[]; 'first-release-date'?: string; isrcs?: string[];
  releases?: Release[]; genres?: {name?: string}[];
};

type Failure = 'blocked-client' | 'unauthorized-source' | 'invalid-input' | 'invalid-response'
  | 'timeout' | 'cancelled' | 'network' | 'http';

export class MusicBrainzError extends Error {
  readonly code: Failure;
  readonly status?: number;
  readonly retryAfterSeconds?: number;

  constructor(code: Failure, status?: number, retryAfterSeconds?: number) {
    super(status === undefined ? code : `${code} (${status})`);
    this.name = 'MusicBrainzError';
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const userAgent = 'JamHub/0.1 (https://github.com/NicolasSuzuki/jamhub-web)';
const mbidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isrcPattern = /^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$/;
const normalizeIsrc = (value: string) => value.replace(/[\s-]/g, '').toUpperCase();
const includes = 'artist-credits+isrcs+releases+release-groups+genres';
const pageSize = 50;
let queue: Promise<unknown> = Promise.resolve();
export const musicBrainzIntervalMs = 1100;
let nextStart = 0;

export const normalizeMusicText = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '')
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const feature = /(?:\s*[(\[]\s*|\s+(?:[-–—]\s*)?)(?:feat(?:uring)?|ft|part(?:icipa[cç][aã]o)?)[.:]?\s+(.+?)[)\]]?\s*$/iu;
const splitArtists = (value: string) => value.split(/\s*[;,]\s*|\s+(?:\/|&|and|e|with|com|x|feat(?:uring)?\.?|ft\.?)\s+/iu)
  .map(normalizeMusicText).filter(Boolean);
const versionPattern = /\b(ao vivo|live|acustic[oa]|acoustic|remaster(?:ed|izad[oa])?|remix|demo|radio edit|karaoke|instrumental|mono|stereo|cover|edit|version|versao|mix)\b/g;

function exactMatch(record: Recording, title: string, artist: string) {
  const titleGuest = title.match(feature);
  const recordGuest = record.title.match(feature);
  const base = normalizeMusicText(title.replace(feature, ''));
  if (base !== normalizeMusicText(record.title.replace(feature, ''))) return false;
  // MusicBrainz can put the version in the disambiguation rather than in the title.
  const titleVersions: readonly string[] = base.match(versionPattern) ?? [];
  const extraVersions = normalizeMusicText(record.disambiguation ?? '').match(versionPattern) ?? [];
  if (extraVersions.some(version => !titleVersions.includes(version))) return false;

  const credits = record['artist-credit'] ?? [];
  const direct = credits.length === 1 && !titleGuest && !recordGuest &&
    [credits[0].name, credits[0].artist?.name].some(name => name && normalizeMusicText(name) === normalizeMusicText(artist));
  if (direct) return true;

  const positions = credits.map(credit => [credit.name, credit.artist?.name]
    .filter((name): name is string => !!name).map(normalizeMusicText).filter(Boolean));
  const main = normalizeMusicText(artist);
  const primary = positions[0]?.includes(main) ? [main] : splitArtists(artist);
  const expected = [...new Set([...primary, ...splitArtists(titleGuest?.[1] ?? '')])];
  for (const guest of splitArtists(recordGuest?.[1] ?? '')) {
    if (!positions.some(names => names.includes(guest))) positions.push([guest]);
  }
  return expected.length > 0 && expected.length === positions.length &&
    expected.every((name, index) => positions[index].includes(name));
}

const creditText = (record: Recording) => record['artist-credit']?.map((credit, index, all) =>
  (credit.name ?? credit.artist?.name ?? '') + (index < all.length - 1 ? credit.joinphrase || ' / ' : '')).join('') || null;
const duration = (record: Recording) => typeof record.length === 'number' && record.length >= 0 ? record.length : null;
const year = (date: string | null) => date ? Number(date.slice(0, 4)) : null;

const phrase = (value: string) => `"${value.replace(/[\\"]/g, '\\$&')}"`;

// Only discard an alternative when there is positive evidence of a different version.
function alternate(record: Recording) {
  if (record.video || /\b(video|videoclipe|visualizer)\b/.test(normalizeMusicText(record.disambiguation ?? ''))) return true;
  return !!record.releases?.length && record.releases.every(release =>
    release['release-group']?.['secondary-types']?.some(type =>
      ['Live', 'Remix', 'Demo', 'DJ-mix'].includes(type)));
}

function officialAudio(record: Recording) {
  return !record.disambiguation && !alternate(record) && record.releases?.some(release =>
    release.status === 'Official' && ['Album', 'Single', 'EP'].includes(release['release-group']?.['primary-type'] ?? '') &&
    !release['release-group']?.['secondary-types']?.length);
}

function originalAlbum(rows: Recording[]) {
  const albums = rows.filter(row => officialAudio(row) && row.releases?.some(release =>
    release.status === 'Official' && release['release-group']?.['primary-type'] === 'Album' &&
    !release['release-group']['secondary-types']?.length &&
    release.date === row['first-release-date']));
  if (albums.length !== 1) return;
  const first = albums[0];
  const date = musicReleaseDate(first['first-release-date']);
  if (!date || date.length !== 10 || !first.isrcs?.length) return;
  return rows.every(row => row === first || (row.isrcs?.length && row.releases?.length &&
    !row.releases.some(release => release['release-group']?.['primary-type'] === 'Album' &&
      !release['release-group']['secondary-types']?.length) &&
    Number(musicReleaseDate(row['first-release-date'])?.slice(0, 4)) > Number(date.slice(0, 4)))) ? first : undefined;
}

function candidate(record: Recording): RecordingCandidate {
  return {mbid: record.id, title: record.title, artist: creditText(record),
    version: record.disambiguation || null, durationMs: duration(record)};
}

function metadata(record: Recording, summary: Recording, knownIsrc?: string): RecordingMetadata {
  const queriedAt = new Date().toISOString();
  const album = (record.releases ?? []).filter(release => release.status === 'Official' &&
    release['release-group']?.['primary-type'] === 'Album' && !release['release-group']['secondary-types']?.length)
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.id.localeCompare(b.id))[0];
  const genres = [...new Set((record.genres ?? []).flatMap(genre => genre.name ? [genre.name] : []))];
  const isrcs = [...(record.isrcs ?? []), ...(summary.isrcs ?? []), ...(knownIsrc ? [knownIsrc] : [])];
  const firstReleaseDate = musicReleaseDate(record['first-release-date']) ?? musicReleaseDate(summary['first-release-date']);
  const editionDate = musicReleaseDate(album?.date);
  return {
    identifiers: {recordingMbid: record.id, isrcs: [...new Set(isrcs.map(normalizeIsrc).filter(code => isrcPattern.test(code)))]},
    title: record.title, artist: creditText(record) ?? creditText(summary),
    version: record.disambiguation || summary.disambiguation || null, durationMs: duration(record) ?? duration(summary),
    firstReleaseYear: year(firstReleaseDate), firstReleaseDate,
    album: album ? {title: album['release-group']?.title || album.title,
      editionTitle: album.title, editionMbid: album.id, editionYear: year(editionDate), editionDate} : null,
    provenance: {source: 'musicbrainz', queriedAt, license: 'CC0-1.0'},
    communityGenres: genres.length ? {names: genres,
      provenance: {source: 'musicbrainz', queriedAt, license: 'CC-BY-NC-SA-3.0'}} : null,
  };
}

function isRecording(value: unknown): value is Recording {
  return typeof value === 'object' && value !== null && 'id' in value && 'title' in value &&
    typeof value.id === 'string' && mbidPattern.test(value.id) && typeof value.title === 'string' &&
    ['artist-credit', 'releases', 'genres', 'isrcs'].every(key => {
      const field = (value as Record<string, unknown>)[key];
      return field == null || (Array.isArray(field) && field.every(entry =>
        key === 'isrcs' ? typeof entry === 'string' : typeof entry === 'object' && entry !== null));
    });
}

function withAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, {once: true});
    if (signal.aborted) abort();
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

function delay(ms: number, signal: AbortSignal) {
  return new Promise<void>(resolve => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
    signal.addEventListener('abort', done, {once: true});
    if (signal.aborted) done();
  });
}

async function readResponse(response: Response): Promise<unknown> {
  const limit = 1024 * 1024;
  const reader = response.body?.getReader();
  if (!reader) throw new MusicBrainzError('invalid-response');
  try {
    const decoder = new TextDecoder('utf-8', {fatal: true});
    let remaining = limit;
    let text = '';
    if (Number(response.headers.get('Content-Length')) <= limit) {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) return JSON.parse(text + decoder.decode());
        remaining -= chunk.value.byteLength;
        if (remaining < 0) break;
        text += decoder.decode(chunk.value, {stream: true});
      }
    }
    void reader.cancel().catch(() => {});
    throw new MusicBrainzError('invalid-response');
  } finally {
    reader.releaseLock();
  }
}

async function request(path: string, params: Record<string, string>, client: typeof fetch,
  timeoutMs: number, parent?: AbortSignal): Promise<unknown> {
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = parent ? AbortSignal.any([parent, timeout]) : timeout;
  const url = new URL(path, 'https://musicbrainz.org/ws/2/');
  url.search = new URLSearchParams({...params, fmt: 'json'}).toString();
  const pending = queue.then(async () => {
    signal.throwIfAborted();
    while (performance.now() < nextStart) {
      await delay(Math.ceil(nextStart - performance.now()), signal);
      signal.throwIfAborted();
    }
    let response: Response;
    try {
      response = await client(url, {
        headers: {Accept: 'application/json', 'User-Agent': userAgent}, signal, redirect: 'manual', cache: 'no-store',
      });
    } finally {
      // Storage and network dispatch can delay the actual send.
      nextStart = performance.now() + musicBrainzIntervalMs;
    }
    let retryAfterSeconds: number | undefined;
    if (response.status === 429 || response.status === 503) {
      const retryAfter = response.headers.get('Retry-After');
      const wait = retryAfter && !/^\d+$/.test(retryAfter)
        ? Date.parse(retryAfter) - Date.now() : Number(retryAfter) * 1000;
      retryAfterSeconds = Math.max(3, Number.isFinite(wait) ? Math.ceil(wait / 1000) : 0);
      nextStart = performance.now() + retryAfterSeconds * 1000;
    }
    if (!response.ok) {
      void response.body?.cancel().catch(() => {});
      if (response.status === 404) return null;
      throw new MusicBrainzError('http', response.status, retryAfterSeconds);
    }
    try {
      const data = await readResponse(response);
      if (data === null) throw new MusicBrainzError('invalid-response');
      return data;
    } catch (error) {
      signal.throwIfAborted();
      throw new MusicBrainzError('invalid-response');
    }
  });
  queue = pending.catch(() => {});
  try {
    return await withAbort(pending, signal);
  } catch (error) {
    if (signal.aborted) throw new MusicBrainzError(parent?.aborted ? 'cancelled' : 'timeout');
    if (error instanceof MusicBrainzError) throw error;
    throw new MusicBrainzError('network');
  }
}

type IdentifyOptions = {
  signal?: AbortSignal;
  existing?: RecordingConfirmation;
  fetch?: typeof fetch;
  timeoutMs?: number;
};

export function identifyMusicBrainz(lookup: MusicLookup, options: IdentifyOptions = {}): Promise<RecordingIdentification> {
  // Browser fetch may strip the application User-Agent.
  if (typeof process === 'undefined' || !process.versions?.node) {
    return Promise.reject(new MusicBrainzError('blocked-client'));
  }
  return identifyMusicBrainzOnServer(lookup, options);
}

export async function identifyMusicBrainzOnServer(lookup: MusicLookup, options: IdentifyOptions = {}): Promise<RecordingIdentification> {
  if (options.existing?.by === 'user') return {status: 'confirmed', confirmation: options.existing};
  if (lookup.origin === 'spotify' && lookup.authorization !== 'verified') {
    throw new MusicBrainzError('unauthorized-source');
  }
  if (options.signal?.aborted) throw new MusicBrainzError('cancelled');
  const get = (path: string, params: Record<string, string>) =>
    request(path, params, options.fetch ?? fetch, options.timeoutMs ?? 12000, options.signal);

  let summary: Recording | undefined;
  let alternatives: Recording[] | undefined;
  let mbid: string;
  let isrc: string | undefined;
  if (lookup.by === 'mbid') {
    mbid = lookup.mbid.trim().toLowerCase();
    if (!mbidPattern.test(mbid)) throw new MusicBrainzError('invalid-input');
  } else {
    let data: unknown;
    let textLookup: {title: string; artist: string} | undefined;
    if (lookup.by === 'isrc') {
      isrc = normalizeIsrc(lookup.isrc);
      if (!isrcPattern.test(isrc)) throw new MusicBrainzError('invalid-input');
      data = await get('isrc/' + isrc, {inc: 'artist-credits'});
      if (data === null) return {status: 'not-found'};
    } else {
      textLookup = {title: lookup.title.trim(), artist: lookup.artist.trim()};
      const title = textLookup.title.replace(feature, '');
      const artist = textLookup.artist.replace(feature, '');
      if (!normalizeMusicText(title) || !normalizeMusicText(artist)) throw new MusicBrainzError('invalid-input');
      const primary = splitArtists(artist)[0];
      const artistQuery = primary && primary !== normalizeMusicText(artist)
        ? `(artist:${phrase(artist)} OR artist:${phrase(primary)})` : `artist:${phrase(artist)}`;
      data = await get('recording', {query: `recording:${phrase(title)} AND ${artistQuery}`, limit: String(pageSize)});
    }
    if (!data || typeof data !== 'object' || !('recordings' in data) ||
      !Array.isArray(data.recordings) || !data.recordings.every(isRecording)) throw new MusicBrainzError('invalid-response');
    const count = 'count' in data && typeof data.count === 'number' ? data.count : undefined;
    const incomplete = textLookup ? count === undefined || count > data.recordings.length : false;
    const exact = textLookup ? data.recordings.filter(row => exactMatch(row, textLookup.title, textLookup.artist)) : data.recordings;
    const candidates = [...new Map(exact.map(row => [row.id, row])).values()];
    const plain = textLookup && !normalizeMusicText(textLookup.title).match(versionPattern) &&
      !/\b(video|videoclipe)\b/.test(normalizeMusicText(textLookup.title));
    const audio = plain ? candidates.filter(row => !alternate(row)) : candidates;
    if (!incomplete && candidates.length > 1 && audio.length === 1 && officialAudio(audio[0])) {
      alternatives = candidates;
    } else if (!incomplete && lookup.by === 'title-artist' && plain && audio.length === 2 &&
        audio.every(row => row['first-release-date'] || row.releases?.length) &&
        (!audio.every(row => row['first-release-date']) ||
          audio[0]['first-release-date']!.slice(0, 4) !== audio[1]['first-release-date']!.slice(0, 4))) {
      const details: Recording[] = [];
      for (const row of audio) {
        const detail = await get('recording/' + row.id, {inc: includes});
        if (!isRecording(detail) || detail.id !== row.id || !exactMatch(detail, lookup.title, lookup.artist)) break;
        details.push({...detail, 'first-release-date': detail['first-release-date'] ?? row['first-release-date']});
      }
      const original = details.length === 2 && originalAlbum(details);
      if (original) return {status: 'confirmed', confirmation: {by: lookup.by, recording: metadata(original, original)}};
      return {status: 'ambiguous', candidates: candidates.map(candidate), incomplete: false};
    } else if (incomplete || candidates.length > 1 || (candidates.length && !audio.length)) {
      return {status: 'ambiguous', candidates: candidates.map(candidate), incomplete};
    }
    if (!candidates.length) return {status: 'not-found'};
    [summary] = audio;
    mbid = summary.id;
  }

  const detail = await get('recording/' + mbid, {inc: includes});
  if (detail === null) return {status: 'not-found'};
  if (!isRecording(detail) || detail.id !== mbid) throw new MusicBrainzError('invalid-response');
  if (alternatives && lookup.by === 'title-artist' &&
      (!exactMatch(detail, lookup.title, lookup.artist) || !officialAudio(detail))) {
    return {status: 'ambiguous', candidates: alternatives.map(candidate), incomplete: false};
  }
  return {status: 'confirmed', confirmation: {by: lookup.by, recording: metadata(detail, summary ?? detail, isrc)}};
}
