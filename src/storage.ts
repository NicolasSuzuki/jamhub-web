import { STATUSES, safeFavorite, songKey, type Song } from './domain.ts';
import {isPreparation} from './preparation.ts';
import {validateEvents, type PracticeEvent} from './practice.ts';
import {isStoredMusicMetadata, prepareMetadataImport} from './music-metadata-import.ts';
import {isGroupCatalog, legacyGroups, migrateLegacySongs, validAssociations, type CustomGroup} from './groups.ts';
const KEY='jamhub:v1:songs';
const recoveryPrefix = 'jamhub:recovery:';
const unavailableError = 'O armazenamento do JamHub está inacessível. Permita que o navegador salve dados deste site e recarregue.';
const changedError = 'Os dados locais mudaram desde a prévia. Recarregue o JamHub antes de tentar novamente.';
export function isStoredSong(x:unknown):x is Song {if(!x||typeof x!=='object')return false;const s=x as Song;return typeof s.title==='string'&&typeof s.artist==='string'&&s.id===songKey(s.title,s.artist)&&Array.isArray(s.playlists)&&s.playlists.every(v=>typeof v==='string')&&Array.isArray(s.groups)&&s.groups.every(g=>typeof g==='string' && !!g)&&STATUSES.includes(s.status)&&(s.lastPlayed===null||typeof s.lastPlayed==='string')&&(s.favoriteUrl===undefined||!!safeFavorite(s.favoriteUrl))&&
  (s.preparation === undefined || isPreparation(s.preparation)) &&
  (s.musicMetadata === undefined || isStoredMusicMetadata(s.musicMetadata, s.id));}
export type Library = {songs: Song[]; events: PracticeEvent[]; groups: CustomGroup[]};
type LocalLibrary = Omit<Library, 'groups'> & {groups?: CustomGroup[]; rodaScope?: string};
export type LibraryRead = Library & (
  {status: 'ready'; error: ''; rodaScope?: string}
  | {status: 'corrupt'; error: string; original: string}
  | {status: 'unavailable'; error: string}
);

function validSongs(value: unknown): value is Song[] {
  return Array.isArray(value) && value.every(isStoredSong) &&
    new Set(value.map(song => song.id)).size === value.length;
}

export function loadLibrary(): LibraryRead {
  let raw: string | null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return {status: 'unavailable', songs: [], events: [], groups: legacyGroups(), error: unavailableError};
  }
  if (raw === null) return {status: 'ready', songs: [], events: [], groups: legacyGroups(), error: ''};
  try {
    const data: unknown = JSON.parse(raw);
    if (validSongs(data)) {
      const songs = migrateLegacySongs(data);
      const groups = legacyGroups();
      if (validAssociations(songs, groups)) return {status: 'ready', songs, events: [], groups, error: ''};
    }
    if (data && typeof data === 'object' && 'version' in data && (data.version === 2 || data.version === 3) &&
      'songs' in data && validSongs(data.songs) && 'events' in data) {
      const groups = data.version === 2 ? legacyGroups() : 'groups' in data ? data.groups : undefined;
      const songs = data.version === 2 ? migrateLegacySongs(data.songs) : data.songs;
      if (!isGroupCatalog(groups) || !validAssociations(songs, groups)) throw new Error('Grupos inválidos');
      const saved: LibraryRead = {status: 'ready', songs, events: validateEvents(data.events, songs), groups, error: ''};
      if ('rodaScope' in data && typeof data.rodaScope === 'string' && /^[a-f0-9]{32}$/.test(data.rodaScope)) {
        saved.rodaScope = data.rodaScope;
      }
      return saved;
    }
  } catch {
    // Preserve the exact stored string even if parsing or validation failed.
  }
  return {status: 'corrupt', songs: [], events: [], groups: legacyGroups(), original: raw,
    error: 'A biblioteca local está corrompida. Confira as opções de recuperação. O JamHub guardará uma cópia do original antes de substituir o repertório.'};
}

function serializeLibrary({songs, events, groups = legacyGroups(), rodaScope}: LocalLibrary) {
  if (!isGroupCatalog(groups) || !validSongs(songs) || !validAssociations(songs, groups)) {
    throw new Error('A biblioteca contém grupos ou músicas inválidos.');
  }
  if (songs.some(song => song.musicMetadata !== undefined &&
      (song.id !== songKey(song.title, song.artist) || !isStoredMusicMetadata(song.musicMetadata, song.id)))) {
    throw new Error('A biblioteca contém metadados musicais inválidos.');
  }
  return JSON.stringify({version: 3, groups, songs, events: validateEvents(events, songs), rodaScope});
}

export function saveLibrary(library: LocalLibrary) {
  localStorage.setItem(KEY, serializeLibrary(library));
}

export function importMusicMetadata(json: string) {
  const before = localStorage.getItem(KEY);
  const library = loadLibrary();
  if (library.status !== 'ready') throw new Error(library.error);
  const result = prepareMetadataImport(library.songs, json);
  if (result.updated) {
    const next = serializeLibrary({...library, songs: result.songs});
    if (localStorage.getItem(KEY) !== before) {
      throw new Error('O repertório mudou durante a importação. Tente novamente.');
    }
    localStorage.setItem(KEY, next);
  }
  return result;
}

function recoveryKeys() {
  const keys: string[] = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (key?.startsWith(recoveryPrefix)) keys.push(key);
  }
  return keys;
}

export function listRecoveryCopies() {
  try {
    return recoveryKeys().map(key => key.slice(recoveryPrefix.length)).sort().reverse();
  } catch {
    return [];
  }
}

export function readRecoveryCopy(id: string) {
  return localStorage.getItem(recoveryPrefix + id);
}

export function recoverLibrary(reviewed: Extract<LibraryRead, {status: 'corrupt'}>, replacement: LocalLibrary) {
  const {original} = reviewed;
  const restored = serializeLibrary(replacement);
  function checkOriginal() {
    let current: string | null;
    try {
      current = localStorage.getItem(KEY);
    } catch {
      throw new Error(unavailableError);
    }
    if (current !== original) throw new Error(changedError);
  }

  checkOriginal();
  try {
    // Reuse a verified copy when retrying the same original after a failed replacement.
    if (!recoveryKeys().some(key => localStorage.getItem(key) === original)) {
      const id = `${Date.now()}-${crypto.getRandomValues(new Uint32Array(2)).join('-')}`;
      const key = recoveryPrefix + id;
      if (localStorage.getItem(key) !== null) throw new Error();
      localStorage.setItem(key, original);
      if (localStorage.getItem(key) !== original) throw new Error();
    }
  } catch {
    throw new Error('Não foi possível guardar e conferir uma cópia dos dados originais. Verifique o espaço e as permissões do navegador.');
  }

  checkOriginal();
  try {
    localStorage.setItem(KEY, restored);
  } catch {
    throw new Error('Não foi possível gravar a biblioteca. A cópia dos dados originais foi guardada. Verifique o armazenamento e tente novamente.');
  }
}
