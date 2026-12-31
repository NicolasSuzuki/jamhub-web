import {normalize, STATUSES, type Song} from './domain.ts';
import {validateSetlists, type SavedSetlist} from './roda-setlist.ts';
import {isStoredSong, type Library} from './storage.ts';
import {mergeEvents, validateEvents, type PracticeEvent} from './practice.ts';
import {mergeMusicMetadata} from './music-metadata-import.ts';

import {isGroupCatalog, legacyGroups, migrateLegacySongs, validAssociations, type CustomGroup} from './groups.ts';

const format = 'jamhub-backup';
const version = 1;
export const maxBackupBytes = 20 * 1024 * 1024;

export function removableDemoSongs(current: readonly Song[], demo: readonly Song[]) {
  const examples = new Map(demo.map(song => [song.id, song]));
  return new Set(current.filter(song => {
    const example = examples.get(song.id);
    return example && song.playlists.length === 1 && song.playlists[0] === example.playlists[0] &&
      song.title === example.title && song.artist === example.artist && song.status === example.status &&
      song.groups.length === 0 && song.lastPlayed === example.lastPlayed && song.favoriteUrl === example.favoriteUrl &&
      song.musicMetadata === undefined && !song.preparation;
  }).map(song => song.id));
}

export function prepareBackupMerge(current: readonly Song[], incoming: readonly Song[]) {
  const merged = new Map(current.map(song => [song.id, song]));
  const conflicts: {id: string; title: string; artist: string; local: string; incoming: string}[] = [];
  for (const song of incoming) {
    const local = merged.get(song.id);
    if (!local) {
      merged.set(song.id, song);
      continue;
    }
    if (local.favoriteUrl && song.favoriteUrl && local.favoriteUrl !== song.favoriteUrl) {
      conflicts.push({id: song.id, title: local.title, artist: local.artist, local: local.favoriteUrl, incoming: song.favoriteUrl});
    }
    const localPractice = Date.parse(local.lastPlayed ?? '');
    const backupPractice = Date.parse(song.lastPlayed ?? '');
    const musicMetadata = mergeMusicMetadata(local.musicMetadata, song.musicMetadata);
    merged.set(song.id, {
      ...local,
      playlists: [...new Set([...local.playlists, ...song.playlists])],
      groups: [...new Set([...local.groups, ...song.groups])],
      status: STATUSES[Math.max(STATUSES.indexOf(local.status), STATUSES.indexOf(song.status))],
      lastPlayed: Number.isFinite(backupPractice) && (!Number.isFinite(localPractice) || backupPractice > localPractice)
        ? song.lastPlayed : local.lastPlayed,
      favoriteUrl: local.favoriteUrl ?? song.favoriteUrl,
      ...(!local.preparation && song.preparation ? {preparation: song.preparation} : {}),
      ...(musicMetadata ? {musicMetadata} : {}),
    });
  }
  return {songs: [...merged.values()], conflicts, added: merged.size - current.length};
}

type MergeLibrary = Pick<Library, 'songs' | 'groups'> & {events?: readonly PracticeEvent[]};

export function prepareLibraryBackupMerge(current: MergeLibrary, incoming: MergeLibrary) {
  const groups = [...current.groups];
  const byId = new Map(current.groups.map(group => [group.id, group]));
  const byName = new Map(current.groups.map(group => [normalize(group.name), group]));
  const remap = new Map<string, string>();

  for (const group of incoming.groups) {
    const name = normalize(group.name);
    const localWithId = byId.get(group.id);
    if (localWithId && normalize(localWithId.name) !== name) {
      throw new Error(`Conflito de identidade de grupo: "${localWithId.name}" e "${group.name}" possuem o mesmo identificador. A mesclagem precisa de uma decisão do responsável pelo produto.`);
    }
    const local = byName.get(name);
    if (local) {
      remap.set(group.id, local.id);
      continue;
    }
    groups.push(group);
    remap.set(group.id, group.id);
  }

  const songs = incoming.songs.map(song => ({
    ...song,
    groups: [...new Set(song.groups.map(id => {
      const mapped = remap.get(id);
      if (mapped === undefined) throw new Error('O backup contém associações de grupo inválidas.');
      return mapped;
    }))],
  }));
  const events = mergeEvents(current.events ?? [], incoming.events ?? []);
  return {...prepareBackupMerge(current.songs, songs), events, groups, remap};
}
function backupSong({id, title, artist, playlists, groups, status, lastPlayed, favoriteUrl, musicMetadata, preparation}: Song): Song {
  return {id, title, artist, playlists, groups, status, lastPlayed, favoriteUrl,
    ...(musicMetadata ? {musicMetadata} : {}), ...(preparation ? {preparation} : {})};
}

function validateLibrary(value: unknown): Song[] {
  if (!Array.isArray(value) || !value.every(isStoredSong)) {
    throw new Error('O backup contém dados de repertório inválidos.');
  }
  if (new Set(value.map(song => song.id)).size !== value.length) {
    throw new Error('O backup contém músicas duplicadas.');
  }
  return value.map(backupSong);
}

export function serializeBackup(songs: readonly Song[], events?: readonly PracticeEvent[], groups?: readonly CustomGroup[], setlists?: SavedSetlist[]): string {
  const library = validateLibrary(songs);
  if (groups !== undefined) {
    if (!isGroupCatalog(groups) || !validAssociations(library, groups)) throw new Error('O backup contém grupos inválidos.');
    const catalog = groups.map(({id, name, color}) => ({id, name, color}));
    return JSON.stringify({format, version: 3, groups: catalog, songs: library, events: validateEvents(events ?? [], library),
      setlists: setlists && validateSetlists(setlists)});
  }
  if (!validAssociations(library, legacyGroups())) throw new Error('O backup contém dados de repertório inválidos.');
  return JSON.stringify(events === undefined
    ? {format, version, songs: library}
    : {format, version: 2, songs: library, events: validateEvents(events, library)});
}

export function parseBackup(text: string): Song[] {
  return parseLibraryBackup(text).songs;
}

export function parseLibraryBackup(text: string): Library & {setlists?: SavedSetlist[]} {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Arquivo inválido. Selecione um backup JSON do JamHub.');
  }
  if (!data || typeof data !== 'object' || !('format' in data) || data.format !== format) {
    throw new Error('Este arquivo não é um backup do JamHub.');
  }
  if (!('version' in data) || (data.version !== version && ((data.version !== 2 && data.version !== 3) || !('events' in data)))) {
    throw new Error('Esta versão de backup não é compatível com o JamHub.');
  }
  const validated = validateLibrary('songs' in data ? data.songs : undefined);
  const songs = data.version === 3 ? validated : migrateLegacySongs(validated);
  const groups = data.version === 3 ? ('groups' in data ? data.groups : undefined) : legacyGroups();
  if (!isGroupCatalog(groups) || !validAssociations(songs, groups)) throw new Error('O backup contém dados de repertório inválidos.');
  const events = data.version !== 1 && 'events' in data ? validateEvents(data.events, songs) : [];
  if (data.version === 3 && 'setlists' in data) return {songs, events, groups, setlists: validateSetlists(data.setlists)};
  return {songs, events, groups};
}
