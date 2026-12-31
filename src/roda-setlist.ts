import type {Song} from './domain.ts';

export type SavedSetlist = {name: string; ids: string[]};
const storageKey = 'jamhub:v1:setlists';
export const setlistKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');

export function readSetlists(storage: Pick<Storage, 'getItem'> = localStorage): SavedSetlist[] {
  return validateSetlists(JSON.parse(storage.getItem(storageKey) ?? '[]'));
}

export function validateSetlists(lists: unknown): SavedSetlist[] {
  if (!Array.isArray(lists) || !lists.every(list =>
    typeof list?.name === 'string' && list.name.trim() && list.name.length <= 60 && Array.isArray(list.ids) &&
    list.ids.length && list.ids.every((id: unknown) => typeof id === 'string' && id) &&
    new Set(list.ids).size === list.ids.length) ||
    new Set(lists.map(list => setlistKey(list.name))).size !== lists.length) throw new Error('Setlists inválidas');
  return lists.map(({name, ids}) => ({name, ids}));
}

export function mergeSetlists(local: SavedSetlist[], incoming: SavedSetlist[]) {
  const result = new Map(local.map(list => [setlistKey(list.name), list]));
  for (const list of incoming) {
    let name = list.name;
    for (let n = 2; ; n++) {
      const key = setlistKey(name);
      const current = result.get(key);
      if (!current) {
        result.set(key, {...list, name});
        break;
      }
      if (JSON.stringify(current.ids) === JSON.stringify(list.ids)) break;
      const suffix = ` (${n})`;
      name = list.name.slice(0, 60 - suffix.length) + suffix;
    }
  }
  return [...result.values()];
}

export function restoreWithSetlists(previous: SavedSetlist[], next: SavedSetlist[],
  restore: () => string | undefined, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const before = JSON.stringify(previous);
  if (JSON.stringify(readSetlists(storage)) !== before) return 'As setlists mudaram. Selecione o backup novamente.';
  const after = JSON.stringify(next);
  if (before === after) return restore();
  storage.setItem(storageKey, after);
  let saved = false;
  try {
    const error = restore();
    saved = !error;
    return error;
  } finally {
    if (!saved && storage.getItem(storageKey) === after) storage.setItem(storageKey, before);
  }
}

export function writeSetlist(previous: SavedSetlist | undefined, next: SavedSetlist | undefined,
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const lists = readSetlists(storage);
  const key = setlistKey(previous?.name ?? next?.name ?? '');
  const index = lists.findIndex(list => setlistKey(list.name) === key);
  if (JSON.stringify(lists[index]) !== JSON.stringify(previous)) throw new Error('Setlist alterada');
  if (next) lists[index < 0 ? lists.length : index] = next;
  else if (index >= 0) lists.splice(index, 1);
  storage.setItem(storageKey, JSON.stringify(lists));
  return lists;
}

export function dailySetlist(pool: readonly Song[], practiced: ReadonlySet<string>, day: string) {
  const remaining = pool.filter(song => !practiced.has(song.id));
  if (!remaining.length) return [];
  const offset = Math.floor(Date.parse(day) / 86400000) % remaining.length;
  const ranked = [...remaining.slice(offset), ...remaining.slice(0, offset)]
    .sort((a, b) => (a.lastPlayed ?? '').localeCompare(b.lastPlayed ?? ''));
  const learning = ranked.filter(s => s.status === 'Aprendendo');
  const review = ranked.filter(s => s.status === 'Dominada' || (s.lastPlayed && s.status !== 'Aprendendo'));
  const picks = [review[0], learning[0], review[1], learning[1], review[2], learning[2]];
  const ids = new Set<string>();
  for (const song of [...picks, ...review, ...learning, ...ranked]) {
    if (song) ids.add(song.id);
    if (ids.size === 6) break;
  }
  return [...ids];
}

export function resolveSetlist(pool: Song[], ids?: readonly string[]): Song[] {
  if (!ids) return pool;
  const byId = new Map(pool.map(song => [song.id, song]));
  return ids.flatMap(id => byId.get(id) ?? []);
}

export function editSetlist(songs: readonly Song[], index: number, action: 'up' | 'down' | 'remove') {
  const ids = songs.map(song => song.id);
  if (!songs[index]) return ids;
  if (action === 'remove') ids.splice(index, 1);
  else {
    const next = index + (action === 'up' ? -1 : 1);
    if (songs[next]) [ids[index], ids[next]] = [ids[next], ids[index]];
  }
  return ids;
}
