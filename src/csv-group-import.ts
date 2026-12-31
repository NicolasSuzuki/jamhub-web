import {csvTrackRows, normalize, songKey, type Song} from './domain.ts';
import {DEFAULT_GROUP_COLOR, groupName, isValidGroupName, isGroupCatalog, type CustomGroup} from './groups.ts';

type CsvTrack = {song: Song; groupKeys: string[]};
export type GroupCsvAnalysis = {
  tracks: CsvTrack[];
  skipped: number;
  diagnostics: {line: number; reason: string}[];
  known: CustomGroup[];
  unknown: {key: string; name: string}[];
  invalid: string[];
};

// Pipe separates names; backslash escapes only a pipe or another backslash.
function splitGroups(value: string) {
  if (!value.trim()) return [];
  const names = [''];
  for (let index = 0; index < value.length; index++) {
    const char = value[index];
    if (char === '\\' && (value[index + 1] === '|' || value[index + 1] === '\\')) {
      names[names.length - 1] += value[++index];
    } else if (char === '|') {
      names.push('');
    } else {
      names[names.length - 1] += char;
    }
  }
  return names;
}

export function analyzeGroupCsv(text: string, playlist: string, groups: readonly CustomGroup[]): GroupCsvAnalysis {
  const {tracks, cols, skipped, diagnostics} = csvTrackRows(text, playlist);
  const column = cols.findIndex(name => name === 'groups' || name === 'grupos');
  const existing = new Map(groups.map(group => [normalize(group.name), group]));
  const known = new Map<string, CustomGroup>();
  const unknown = new Map<string, string>();
  const invalid = new Set<string>();
  const prepared = tracks.map(({song, row}) => {
    const keys = new Set<string>();
    for (const raw of splitGroups(row[column] ?? '')) {
      const name = groupName(raw);
      const key = normalize(name);
      if (!isValidGroupName(name)) {
        invalid.add(name);
        continue;
      }
      const group = existing.get(key);
      if (group) known.set(key, group);
      else if (!unknown.has(key)) unknown.set(key, name);
      keys.add(key);
    }
    return {song, groupKeys: [...keys]};
  });
  return {tracks: prepared, skipped, diagnostics, known: [...known.values()], unknown: [...unknown].map(([key, name]) => ({key, name})), invalid: [...invalid]};
}

export function csvIdentity(song: Song) {
  return songKey(song.title, song.artist.replace(/\s*[,;]\s*/g, ', '));
}

export function mergeImportedSongs(existing: readonly Song[], incoming: readonly Song[]): Song[] {
  const songs = new Map(existing.map(song => [song.id, song]));
  const aliases = new Map(existing.map(song => [csvIdentity(song), song.id]));
  for (const song of incoming) {
    const key = csvIdentity(song);
    const id = songs.has(song.id) ? song.id : aliases.get(key) ?? song.id;
    aliases.set(key, id);
    const local = songs.get(id);
    songs.set(id, local
      ? {...local, groups: [...new Set([...local.groups, ...song.groups])], playlists: [...new Set([...local.playlists, ...song.playlists])]}
      : {...song, groups: [...new Set(song.groups)]});
  }
  return [...songs.values()];
}

// Recheck names against the latest catalogue before computing one atomic transaction.
// An explicit approval set contains only keys presented to the user in the preview.
export function prepareGroupCsvImport(
  analysis: GroupCsvAnalysis, existing: readonly Song[], groups: readonly CustomGroup[],
  approvedKeys: ReadonlySet<string>, createId: () => string = () => crypto.randomUUID(),
) {
  const catalog = [...groups];
  const byName = new Map(groups.map(group => [normalize(group.name), group.id]));
  for (const {key, name} of analysis.unknown) {
    if (approvedKeys.has(key) && !byName.has(key)) {
      const id = createId();
      catalog.push({id, name, color: DEFAULT_GROUP_COLOR});
      byName.set(key, id);
    }
  }
  if (!isGroupCatalog(catalog)) throw new Error('Não foi possível preparar grupos válidos para importação.');
  const incoming = analysis.tracks.map(({song, groupKeys}) => ({
    ...song, groups: groupKeys.flatMap(key => {
      const id = byName.get(key);
      return id === undefined ? [] : [id];
    }),
  }));
  return {songs: mergeImportedSongs(existing, incoming), groups: catalog, skipped: analysis.skipped};
}
