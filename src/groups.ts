import {GROUPS, normalize, type Song} from './domain.ts';

export const GROUP_COLORS = ['verde', 'azul', 'roxo', 'laranja', 'rosa', 'cinza'] as const;
export type GroupColor = typeof GROUP_COLORS[number];
export type CustomGroup = {id: string; name: string; color: GroupColor};
export const DEFAULT_GROUP_COLOR: GroupColor = 'verde';

// Legacy names become opaque stable identifiers, even after a rename.
export function legacyGroups(): CustomGroup[] {
  return GROUPS.map(name => ({id: name, name, color: DEFAULT_GROUP_COLOR}));
}

export function groupName(name: string) {
  return name.trim().replace(/\s+/g, ' ');
}

export function isValidGroupName(name: string) {
  return name === groupName(name) && normalize(name).length > 0 && [...name].length <= 30 && normalize(name) !== 'sem grupo';
}

export function isGroupCatalog(value: unknown): value is CustomGroup[] {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const group of value) {
    if (!group || typeof group !== 'object' || typeof group.id !== 'string' || !group.id ||
      typeof group.name !== 'string' || !isValidGroupName(group.name) ||
      !GROUP_COLORS.includes(group.color) || ids.has(group.id) || names.has(normalize(group.name))) return false;
    ids.add(group.id);
    names.add(normalize(group.name));
  }
  return true;
}

export function validAssociations(songs: readonly Song[], groups: readonly CustomGroup[]) {
  const ids = new Set(groups.map(group => group.id));
  return songs.every(song => new Set(song.groups).size === song.groups.length && song.groups.every(id => ids.has(id)));
}

export function migrateLegacySongs(songs: readonly Song[]): Song[] {
  return songs.map(song => ({...song, groups: [...new Set(song.groups)]}));
}

export function validateGroupName(raw: string, groups: readonly CustomGroup[], exceptId?: string) {
  const name = groupName(raw);
  const comparison = normalize(name);
  if (!comparison) return 'Informe um nome para o grupo.';
  if ([...name].length > 30) return 'Use até 30 caracteres.';
  if (comparison === 'sem grupo') return 'Sem grupo é um nome reservado.';
  if (groups.some(group => group.id !== exceptId && normalize(group.name) === comparison)) {
    return 'Já existe um grupo com esse nome.';
  }
  return undefined;
}

export function groupUsage(songs: readonly Song[], groups: readonly CustomGroup[]) {
  const counts = new Map(groups.map(group => [group.id, 0]));
  for (const song of songs) {
    for (const id of new Set(song.groups)) if (counts.has(id)) counts.set(id, counts.get(id)! + 1);
  }
  return counts;
}

export function orderGroups(groups: readonly CustomGroup[], counts: ReadonlyMap<string, number>) {
  return [...groups].sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name, 'pt-BR'));
}

export function removeGroup(songs: readonly Song[], id: string) {
  return songs.map(song => song.groups.includes(id) ? {...song, groups: song.groups.filter(group => group !== id)} : song);
}

export function applyGroupAssociation(songs: readonly Song[], songIds: ReadonlySet<string>, groupId: string, operation: 'add' | 'remove') {
  return songs.map(song => {
    if (!songIds.has(song.id)) return song;
    const associated = song.groups.includes(groupId);
    if (operation === 'add' && !associated) return {...song, groups: [...song.groups, groupId]};
    if (operation === 'remove' && associated) return {...song, groups: song.groups.filter(id => id !== groupId)};
    return song;
  });
}

export function visibleSelection(songs: readonly Song[], selected: ReadonlySet<string>) {
  return songs.filter(song => selected.has(song.id)).map(song => song.id);
}
