import { GROUPS, STATUSES, safeFavorite, songKey, type Song } from './domain.ts';
import {validateEvents, type PracticeEvent} from './practice.ts';
const KEY='jamhub:v1:songs';
export function isStoredSong(x:unknown):x is Song {if(!x||typeof x!=='object')return false;const s=x as Song;return typeof s.title==='string'&&typeof s.artist==='string'&&s.id===songKey(s.title,s.artist)&&Array.isArray(s.playlists)&&s.playlists.every(v=>typeof v==='string')&&Array.isArray(s.groups)&&s.groups.every(g=>GROUPS.includes(g))&&STATUSES.includes(s.status)&&(s.lastPlayed===null||typeof s.lastPlayed==='string')&&(s.favoriteUrl===undefined||!!safeFavorite(s.favoriteUrl));}
export type Library = {songs: Song[]; events: PracticeEvent[]};

export function loadLibrary(): Library & {error: string} {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {songs: [], events: [], error: ''};
    const data: unknown = JSON.parse(raw);
    if (Array.isArray(data) && data.every(isStoredSong)) return {songs: data, events: [], error: ''};
    if (data && typeof data === 'object' && 'version' in data && data.version === 2 &&
      'songs' in data && Array.isArray(data.songs) && data.songs.every(isStoredSong) && 'events' in data) {
      return {songs: data.songs, events: validateEvents(data.events, data.songs), error: ''};
    }
    throw new Error('Formato de armazenamento inválido.');
  } catch {
    return {songs: [], events: [], error: 'Não foi possível ler a biblioteca local. Faça um backup dos dados do navegador antes de alterar a biblioteca.'};
  }
}

export function saveLibrary({songs, events}: Library) {
  localStorage.setItem(KEY, JSON.stringify({version: 2, songs, events: validateEvents(events, songs)}));
}
