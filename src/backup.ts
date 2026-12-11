import {STATUSES, type Song} from './domain.ts';
import {isStoredSong, type Library} from './storage.ts';
import {validateEvents, type PracticeEvent} from './practice.ts';
import {mergeMusicMetadata} from './music-metadata-import.ts';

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
      song.musicMetadata === undefined;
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
      ...(musicMetadata ? {musicMetadata} : {}),
    });
  }
  return {songs: [...merged.values()], conflicts, added: merged.size - current.length};
}

function backupSong({id, title, artist, playlists, groups, status, lastPlayed, favoriteUrl, musicMetadata}: Song): Song {
  return {id, title, artist, playlists, groups, status, lastPlayed, favoriteUrl, ...(musicMetadata ? {musicMetadata} : {})};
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

export function serializeBackup(songs: readonly Song[], events?: readonly PracticeEvent[]): string {
  const library = validateLibrary(songs);
  return JSON.stringify(events === undefined
    ? {format, version, songs: library}
    : {format, version: 2, songs: library, events: validateEvents(events, library)});
}

export function parseBackup(text: string): Song[] {
  return parseLibraryBackup(text).songs;
}

export function parseLibraryBackup(text: string): Library {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Arquivo inválido. Selecione um backup JSON do JamHub.');
  }
  if (!data || typeof data !== 'object' || !('format' in data) || data.format !== format) {
    throw new Error('Este arquivo não é um backup do JamHub.');
  }
  if (!('version' in data) || (data.version !== version && (data.version !== 2 || !('events' in data)))) {
    throw new Error('Esta versão de backup não é compatível com o JamHub.');
  }
  const songs = validateLibrary('songs' in data ? data.songs : undefined);
  const events = data.version === 2 && 'events' in data ? validateEvents(data.events, songs) : [];
  return {songs, events};
}
