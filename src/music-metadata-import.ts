import {songKey, type Song} from './domain.ts';
import {musicReleaseDate, type RecordingIdentification, type StoredMusicMetadata} from './music-metadata.ts';

type Entry = {songId: string; metadata: StoredMusicMetadata};
const format = 'jamhub-music-metadata';
const mbid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const isrc = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/;
export const maxMetadataImportBytes = 1024 * 1024;

function objectWithKeys(value: unknown, keys: string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 1000;
}

function timestamp(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}

function dateAndYear(date: unknown, year: unknown) {
  return date === null ? year === null :
    typeof date === 'string' && musicReleaseDate(date) === date && year === Number(date.slice(0, 4));
}

export function isStoredMusicMetadata(value: unknown, songId: string): value is StoredMusicMetadata {
  if (!objectWithKeys(value, [
    'identifiers', 'title', 'artist', 'version', 'durationMs', 'firstReleaseDate', 'firstReleaseYear',
    'album', 'provenance', 'confirmation', 'updatedAt',
  ])) return false;
  const {identifiers, title, artist, version, durationMs, firstReleaseDate, firstReleaseYear,
    album, provenance, confirmation, updatedAt} = value;
  if (!text(title) || !text(artist) || songKey(title, artist) !== songId || (version !== null && !text(version))) return false;
  if (durationMs !== null && (typeof durationMs !== 'number' || !Number.isSafeInteger(durationMs) || durationMs < 0)) return false;
  if (!dateAndYear(firstReleaseDate, firstReleaseYear)) return false;
  if (!objectWithKeys(identifiers, ['recordingMbid', 'isrcs']) ||
    typeof identifiers.recordingMbid !== 'string' || !mbid.test(identifiers.recordingMbid) ||
    !Array.isArray(identifiers.isrcs) || !identifiers.isrcs.every(code => typeof code === 'string' && isrc.test(code)) ||
    new Set(identifiers.isrcs).size !== identifiers.isrcs.length) return false;
  if (album !== null && (!objectWithKeys(album, ['title', 'editionTitle', 'editionMbid', 'editionYear', 'editionDate']) ||
    !text(album.title) || !text(album.editionTitle) || typeof album.editionMbid !== 'string' ||
    !mbid.test(album.editionMbid) || !dateAndYear(album.editionDate, album.editionYear))) return false;
  if (!objectWithKeys(provenance, ['source', 'license', 'queriedAt']) || provenance.source !== 'musicbrainz' ||
    provenance.license !== 'CC0-1.0' || !timestamp(provenance.queriedAt) ||
    !timestamp(updatedAt) || updatedAt < provenance.queriedAt) return false;
  if (objectWithKeys(confirmation, ['by', 'confirmedAt'])) {
    return confirmation.by === 'user' && timestamp(confirmation.confirmedAt) && confirmation.confirmedAt <= updatedAt;
  }
  return objectWithKeys(confirmation, ['by']) &&
    (confirmation.by === 'mbid' || confirmation.by === 'isrc' || confirmation.by === 'title-artist');
}

export function validRecordingList(value: unknown): value is Extract<RecordingIdentification, {status: 'ambiguous'}> {
  if (!objectWithKeys(value, ['status', 'candidates', 'incomplete']) || value.status !== 'ambiguous' ||
      typeof value.incomplete !== 'boolean' || !Array.isArray(value.candidates)) return false;
  return value.candidates.every(item =>
    objectWithKeys(item, ['mbid', 'title', 'artist', 'version', 'durationMs']) &&
    typeof item.mbid === 'string' && mbid.test(item.mbid) && text(item.title) &&
    (item.artist === null || text(item.artist)) && (item.version === null || text(item.version)) &&
    (item.durationMs === null || (typeof item.durationMs === 'number' &&
      Number.isSafeInteger(item.durationMs) && item.durationMs >= 0)));
}

export function reviewRecording(song: Song, result: RecordingIdentification, selectedMbid?: string) {
  if (result.status !== 'confirmed') throw new Error('Selecione uma gravação.');
  const {metadata} = metadataEntry(song, result, result.confirmation.recording.provenance.queriedAt);
  if ((selectedMbid && metadata.identifiers.recordingMbid !== selectedMbid) ||
      (song.musicMetadata && metadata.identifiers.recordingMbid !== song.musicMetadata.identifiers.recordingMbid)) {
    throw new Error('A gravação diverge da selecionada ou da que já está salva.');
  }
  return metadata;
}

export function metadataEntry(target: {title: string; artist: string}, result: RecordingIdentification,
  updatedAt = new Date().toISOString()): Entry {
  if (result.status !== 'confirmed') throw new Error('A gravação precisa estar confirmada.');
  const confirmation = result.confirmation;
  const {identifiers, title, artist, version, durationMs, firstReleaseYear, firstReleaseDate, album, provenance}
    = confirmation.recording;
  if (!artist) throw new Error('A gravação não tem artista creditado.');
  const songId = songKey(target.title, target.artist);
  const metadata: StoredMusicMetadata = {
    identifiers, title, artist, version, durationMs, firstReleaseYear, firstReleaseDate, album, provenance,
    confirmation: confirmation.by === 'user'
      ? {by: 'user', confirmedAt: confirmation.confirmedAt} : {by: confirmation.by},
    updatedAt,
  };
  if (!isStoredMusicMetadata(metadata, songId)) throw new Error('Os metadados não correspondem à faixa selecionada ou são inválidos.');
  return {songId, metadata};
}

function checkedEntries(entries: unknown): Entry[] {
  if (!Array.isArray(entries)) throw new Error('Lista de metadados inválida.');
  const ids = new Set<string>();
  return entries.map(entry => {
    const valid = checkedEntry(entry);
    if (!valid) throw new Error('Entrada de metadados inválida ou incompatível com a faixa.');
    if (ids.has(valid.songId)) throw new Error('O arquivo contém metadados duplicados para a mesma faixa.');
    ids.add(valid.songId);
    return valid;
  });
}

function checkedEntry(entry: unknown): Entry | null {
  if (!objectWithKeys(entry, ['songId', 'metadata']) || typeof entry.songId !== 'string' ||
    !isStoredMusicMetadata(entry.metadata, entry.songId)) return null;
  return {songId: entry.songId, metadata: entry.metadata};
}

export function serializeMetadataImport(entries: readonly Entry[]) {
  const json = JSON.stringify({format, version: 1, entries: checkedEntries(entries)}, null, 2);
  checkImportSize(json);
  return json;
}

function checkImportSize(json: string) {
  if (new TextEncoder().encode(json).length > maxMetadataImportBytes) throw new Error('O arquivo de metadados excede 1 MiB.');
}

function parseMetadataImport(json: string) {
  checkImportSize(json);
  let data: unknown;
  try {
    data = JSON.parse(json.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('JSON de metadados inválido.');
  }
  if (!objectWithKeys(data, ['format', 'version', 'entries']) || data.format !== format || data.version !== 1) {
    throw new Error('Formato de metadados incompatível.');
  }
  if (!Array.isArray(data.entries)) throw new Error('Lista de metadados inválida.');
  return data.entries as unknown[];
}

export function mergeMusicMetadata(current?: StoredMusicMetadata, incoming?: StoredMusicMetadata) {
  if (!current || !incoming) return current ?? incoming;
  if (current.confirmation.by === 'user' || current.identifiers.recordingMbid !== incoming.identifiers.recordingMbid) return current;
  if (incoming.confirmation.by === 'user' || incoming.provenance.queriedAt > current.provenance.queriedAt) return incoming;
  return current;
}

export function prepareMetadataImport(songs: readonly Song[], json: string) {
  return planMetadataImport(songs, checkedEntries(parseMetadataImport(json)));
}

function planMetadataImport(songs: readonly Song[], entries: readonly Entry[]) {
  const pending = new Map(entries.map(entry => [entry.songId, entry.metadata]));
  const conflicts: string[] = [];
  const repeated = new Set<string>();
  const seen = new Set<string>();
  for (const song of songs) {
    if (seen.has(song.id)) repeated.add(song.id);
    seen.add(song.id);
  }
  let updated = 0;
  const next = songs.map(song => {
    const incoming = pending.get(song.id);
    if (!incoming) return song;
    pending.delete(song.id);
    if (repeated.has(song.id) ||
      (song.musicMetadata && song.musicMetadata.identifiers.recordingMbid !== incoming.identifiers.recordingMbid)) {
      conflicts.push(song.id);
      return song;
    }
    const musicMetadata = mergeMusicMetadata(song.musicMetadata, incoming);
    if (musicMetadata === song.musicMetadata) return song;
    updated++;
    return {...song, musicMetadata};
  });
  return {songs: next, updated, conflicts, unmatched: [...pending.keys()]};
}

export function reviewMetadataImport(songs: readonly Song[], json: string) {
  const rows = parseMetadataImport(json);
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row && typeof row === 'object' && 'songId' in row && typeof row.songId === 'string') {
      counts.set(row.songId, (counts.get(row.songId) ?? 0) + 1);
    }
  }
  const invalid: {row: number; reason: string}[] = [];
  const entries = rows.flatMap((row, index) => {
    const entry = checkedEntry(row);
    const duplicate = entry && (counts.get(entry.songId) ?? 0) > 1;
    if (entry && !duplicate) return [entry];
    invalid.push({row: index + 1, reason: duplicate ? 'Faixa duplicada no arquivo' : 'Metadados inválidos'});
    return [];
  });
  const plan = planMetadataImport(songs, entries);
  const conflicts = new Set(plan.conflicts);
  const unmatched = new Set(plan.unmatched);
  const label = (entry: Entry) => `${entry.metadata.title} — ${entry.metadata.artist}`;
  return {
    songs: plan.songs, updated: plan.updated, invalid,
    compatible: entries.filter(entry => !conflicts.has(entry.songId) && !unmatched.has(entry.songId)).map(label),
    conflicts: entries.filter(entry => conflicts.has(entry.songId)).map(label),
    unmatched: entries.filter(entry => unmatched.has(entry.songId)).map(label),
  };
}
