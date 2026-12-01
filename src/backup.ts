import {STATUSES, type Song} from './domain.ts';
import {isStoredSong} from './storage.ts';

const format = 'jamhub-backup';
const version = 1;
export const maxBackupBytes = 20 * 1024 * 1024;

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
    merged.set(song.id, {
      ...local,
      playlists: [...new Set([...local.playlists, ...song.playlists])],
      groups: [...new Set([...local.groups, ...song.groups])],
      status: STATUSES[Math.max(STATUSES.indexOf(local.status), STATUSES.indexOf(song.status))],
      lastPlayed: Number.isFinite(backupPractice) && (!Number.isFinite(localPractice) || backupPractice > localPractice)
        ? song.lastPlayed : local.lastPlayed,
      favoriteUrl: local.favoriteUrl ?? song.favoriteUrl,
    });
  }
  return {songs: [...merged.values()], conflicts, added: merged.size - current.length};
}

function backupSong({id, title, artist, playlists, groups, status, lastPlayed, favoriteUrl}: Song): Song {
  return {id, title, artist, playlists, groups, status, lastPlayed, favoriteUrl};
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

export function serializeBackup(songs: readonly Song[]): string {
  return JSON.stringify({format, version, songs: validateLibrary(songs)});
}

export function parseBackup(text: string): Song[] {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Arquivo inválido. Selecione um backup JSON do JamHub.');
  }
  if (!data || typeof data !== 'object' || !('format' in data) || data.format !== format) {
    throw new Error('Este arquivo não é um backup do JamHub.');
  }
  if (!('version' in data) || data.version !== version) {
    throw new Error('Esta versão de backup não é compatível com o JamHub.');
  }
  return validateLibrary('songs' in data ? data.songs : undefined);
}
