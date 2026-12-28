import {normalize, type Song} from './domain.ts';
import {isGroupCatalog, legacyGroups, type CustomGroup} from './groups.ts';
import {eventKey, validateEvents} from './practice.ts';
import {isStoredSong, type Library} from './storage.ts';

export function previewRecovery(original: string) {
  let raw: unknown;
  try { raw = JSON.parse(original); } catch { return; }
  const data = Array.isArray(raw) ? {version: 2, songs: raw, events: []} : raw;
  if (!data || typeof data !== 'object' || !('version' in data) ||
      (data.version !== 2 && data.version !== 3) || !('songs' in data) || !Array.isArray(data.songs)) return;

  const catalog = data.version === 2 ? legacyGroups() : 'groups' in data ? data.groups : undefined;
  const history = 'events' in data ? data.events : undefined;
  const groups: CustomGroup[] = [];
  const ids = new Set<string>();
  const names = new Set<string>();
  if (Array.isArray(catalog)) for (const item of catalog) {
    const candidate = [item];
    if (!isGroupCatalog(candidate)) continue;
    const [group] = candidate;
    const name = normalize(group.name);
    if (ids.has(group.id) || names.has(name)) continue;
    ids.add(group.id);
    names.add(name);
    groups.push(group);
  }

  const songs = new Map<string, Song>();
  let lostLinks = 0;
  for (const row of data.songs) {
    if (!isStoredSong(row) || songs.has(row.id)) continue;
    const links = [...new Set(row.groups.filter(id => ids.has(id)))];
    lostLinks += row.groups.length - links.length;
    songs.set(row.id, {...row, groups: links});
  }
  if (!songs.size) return;

  const library: Library = {groups, songs: [...songs.values()], events: []};
  const seen = new Set<string>();
  if (Array.isArray(history)) for (const row of history) {
    const song = songs.get(row?.songId);
    if (!song) continue;
    try {
      const [event] = validateEvents([row], [song]);
      const key = eventKey(event);
      if (seen.has(key)) continue;
      seen.add(key);
      library.events.push(event);
    } catch {
      // An invalid event must not invalidate the rest of the history.
    }
  }
  return {library, lostLinks, lostSongs: data.songs.length - songs.size,
    lostGroups: Array.isArray(catalog) ? catalog.length - groups.length : null,
    lostEvents: Array.isArray(history) ? history.length - library.events.length : null};
}
