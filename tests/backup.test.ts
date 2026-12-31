import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBackup, parseLibraryBackup, prepareBackupMerge, prepareLibraryBackupMerge, removableDemoSongs, serializeBackup} from '../src/backup.ts';
import {legacyGroups, type CustomGroup} from '../src/groups.ts';
import type {PracticeEvent} from '../src/practice.ts';
import {newSong, type Song} from '../src/domain.ts';
import {mergeSetlists, restoreWithSetlists} from '../src/roda-setlist.ts';

test('backup preserva setlists e mescla conflitos sem duplicar na reimportação', () => {
  const songs = ['A','B'].map(title => newSong(title, 'Banda', ''));
  const ids = songs.map(s => s.id);
  const local = [{name: 'Show', ids}];
  const incoming = [{name: 'Show', ids: [...ids].reverse()}];
  const json = serializeBackup(songs, [], [], incoming);
  assert.deepEqual(parseLibraryBackup(json).setlists, incoming);
  assert.equal(parseLibraryBackup(serializeBackup(songs, [], [])).setlists, undefined);
  assert.deepEqual(parseLibraryBackup(serializeBackup(songs, [], [], [])).setlists, []);
  const merged = mergeSetlists(local, incoming);
  assert.deepEqual(merged, [...local, {...incoming[0], name: 'Show (2)'}]);
  assert.deepEqual(mergeSetlists(merged, incoming), merged);
  for (const setlists of [[...local, ...incoming], [{name:'X', ids:[1]}], null]) {
    assert.throws(() => parseLibraryBackup(JSON.stringify({...JSON.parse(json), setlists})), /Setlists/);
  }
  let raw = JSON.stringify(local);
  const storage = {getItem: () => raw, setItem: (_key: string, value: string) => {raw = value;}};
  assert.equal(restoreWithSetlists(local, merged, () => 'falha', storage), 'falha');
  assert.deepEqual(JSON.parse(raw), local);
  assert.equal(restoreWithSetlists(local, incoming, () => undefined, storage), undefined);
  assert.deepEqual(JSON.parse(raw), incoming);
  assert.match(restoreWithSetlists(local, [], () => assert.fail(), storage)!, /mudaram/);
});

test('preparo sobrevive ao backup e protege a demo sem substituir anotações locais', () => {
  const song = newSong('Teste', 'Artista', 'Demo');
  const annotated = {...song, preparation: {note: 'Revisar entrada', capo: '2'}};
  const restored = parseLibraryBackup(serializeBackup([annotated], [], [])).songs;
  assert.deepEqual(restored[0].preparation, annotated.preparation);
  assert.deepEqual(prepareBackupMerge([song], restored).songs[0].preparation, annotated.preparation);
  const local = {...song, preparation: {note: 'Local'}};
  assert.deepEqual(prepareBackupMerge([local], restored).songs[0].preparation, local.preparation);
  assert.equal(removableDemoSongs(restored, [song]).size, 0);
});

const practiced: Song = {
  ...newSong('Coração', 'João', 'Favoritas'),
  playlists: ['Favoritas', 'Violão'],
  groups: ['Clássicos e MPB', 'Emo e Rock'],
  status: 'Dominada',
  lastPlayed: '2026-11-30T12:00:00.000Z',
  favoriteUrl: 'https://www.cifraclub.com.br/joao/coracao/',
};

test('remoção da demonstração preserva músicas editadas e de outras origens', () => {
  const demo = newSong('Exemplo', 'Artista', 'Demonstração');
  assert.deepEqual(removableDemoSongs([demo], [demo]), new Set([demo.id]));
  for (const edited of [
    {...demo, playlists: ['Demonstração', 'Pessoal']}, {...demo, status: 'Aprendendo' as const},
    {...demo, lastPlayed: practiced.lastPlayed}, {...demo, favoriteUrl: practiced.favoriteUrl},
    {...demo, groups: practiced.groups}, newSong('Faixa pessoal', 'Artista', 'Demonstração'),
  ]) assert.equal(removableDemoSongs([edited], [demo]).size, 0);
});

test('backup v1 preserva a biblioteca inteira e aceita uma biblioteca vazia', () => {
  const songs = [practiced, newSong('Sem progresso', 'Artista', 'Demo')];
  const exported = serializeBackup(songs);
  assert.equal(JSON.parse(exported).version, 1);
  assert.deepEqual(parseBackup('\uFEFF' + exported), songs.map(song => ({...song, favoriteUrl: song.favoriteUrl})));
  assert.deepEqual(parseBackup(serializeBackup([])), []);
});

test('backups v1 e v2 ainda restauram e mesclam favoritas antigas com link da raiz', () => {
  const legacy = {...practiced, favoriteUrl: 'https://www.cifraclub.com.br/?antigo=1#cifra'};
  const events: PracticeEvent[] = [{kind: 'practice', songId: legacy.id,
    localDate: '2026-11-30', recordedAt: '2026-11-30T12:00:00.000Z'}];
  for (const [version, history] of [[1, []], [2, events]] as const) {
    const file = JSON.stringify({format: 'jamhub-backup', version, songs: [legacy], events: history});
    const restored = parseLibraryBackup(file);
    assert.deepEqual(restored, {songs: [legacy], events: history, groups: legacyGroups()});
    assert.deepEqual(prepareBackupMerge([{...practiced, favoriteUrl: undefined}], restored.songs).songs, [legacy]);
    const exported = serializeBackup(restored.songs, version === 2 ? restored.events : undefined);
    assert.deepEqual(parseLibraryBackup(exported), restored);
  }
});

test('mesclar v1 e v2 repetidamente conserva histórico local e progresso mais recente', () => {
  const today = {kind: 'practice', songId: practiced.id, localDate: '2026-11-30', recordedAt: practiced.lastPlayed!} as const;
  const yesterday = {...today, localDate: '2026-11-29', recordedAt: '2026-11-29T12:00:00.000Z'};
  const local = {songs: [practiced], groups: legacyGroups(), events: [today]};
  const older = {...practiced, status: 'Aprendendo' as const, lastPlayed: yesterday.recordedAt};
  for (const history of [undefined, [yesterday]]) {
    const restored = parseLibraryBackup(serializeBackup([older], history));
    const merged = prepareLibraryBackupMerge(local, restored);
    assert.deepEqual(merged.songs, local.songs);
    assert.deepEqual(merged.events, [today, ...history ?? []]);
    assert.deepEqual(prepareLibraryBackupMerge(merged, restored).events, merged.events);
  }
});

test('distingue JSON inválido, formato externo e versão desconhecida', () => {
  assert.throws(() => parseBackup('{'), /Arquivo inválido/);
  assert.throws(() => parseBackup(JSON.stringify([practiced])), /não é um backup/);
  assert.throws(() => parseBackup('{"format":"jamhub-backup","version":2,"songs":[]}'), /versão de backup/);
});

test('rejeita o arquivo inteiro quando uma faixa é inválida ou duplicada', () => {
  const file = (songs: unknown) => JSON.stringify({format: 'jamhub-backup', version: 1, songs});
  for (const invalid of [
    {...practiced, id: 'outro-id'},
    {...newSong('Segunda', 'João', 'Demo'), favoriteUrl: 'https://cifraclub.com.br.exemplo.test/cifra/'},
    {...newSong('Segunda', 'João', 'Demo'), groups: ['Grupo desconhecido']},
  ]) {
    assert.throws(() => parseBackup(file([practiced, invalid])), /repertório inválidos/);
  }
  assert.throws(() => parseBackup(file(undefined)), /repertório inválidos/);
  assert.throws(() => parseBackup(file([practiced, practiced])), /duplicadas/);
});

test('o backup carrega apenas os campos do repertório', () => {
  const song = {...practiced, extra: 'campo fora do formato'};
  const raw = JSON.stringify({format: 'jamhub-backup', version: 1, songs: [song]});
  assert.deepEqual(parseBackup(raw), [practiced]);
  assert.deepEqual(JSON.parse(serializeBackup([song])).songs, [practiced]);
});

test('mesclar backup combina origens e progresso sem duplicar por acento ou caixa', () => {
  const currentOnly = newSong('Só no aparelho', 'João', 'Local');
  const backupOnly = newSong('Só no backup', 'João', 'Celular');
  const newer = {...newSong('CORACAO', 'Joao', 'Celular'), groups: ['Internacional'] as Song['groups'], lastPlayed: '2026-12-01T11:00:00.000Z'};
  const merged = prepareBackupMerge([practiced, currentOnly], [newer, backupOnly]);
  assert.equal(merged.added, 1);
  assert.deepEqual(merged.songs, [{...practiced, playlists: ['Favoritas', 'Violão', 'Celular'],
    groups: [...practiced.groups, 'Internacional'], lastPlayed: newer.lastPlayed}, currentOnly, backupOnly]);
  const repeated = prepareBackupMerge(merged.songs, [newer, backupOnly]);
  assert.equal(repeated.added, 0);
  assert.deepEqual(repeated.conflicts, []);
  assert.equal(serializeBackup(repeated.songs), serializeBackup(merged.songs));
});

test('mesclar backup sinaliza favoritas diferentes e preserva prática válida ao receber data inválida', () => {
  const alternative = 'https://tabs.ultimate-guitar.com/tab/artista/faixa-chords-123';
  const incoming = {...practiced, favoriteUrl: alternative, lastPlayed: 'inválida'};
  const merged = prepareBackupMerge([practiced], [incoming]);
  assert.deepEqual(merged.conflicts, [{id: practiced.id, title: practiced.title, artist: practiced.artist, local: practiced.favoriteUrl, incoming: alternative}]);
  assert.equal(merged.songs[0].lastPlayed, practiced.lastPlayed);
  assert.deepEqual(prepareBackupMerge([{...practiced, favoriteUrl: undefined}], [incoming]).conflicts, []);
  assert.equal(prepareBackupMerge([{...practiced, favoriteUrl: undefined}], [incoming]).songs[0].favoriteUrl, alternative);
});

test('backup v3 preserva catálogo vazio e personalizado, vínculos e grupos vazios', () => {
  const groups: CustomGroup[] = [{id: 'custom-1', name: 'Acústico', color: 'azul'}, {id: 'custom-2', name: 'Vazio', color: 'verde'}];
  const songs = [{...practiced, groups: ['custom-1']}];
  const exported = serializeBackup(songs, [], groups);
  assert.equal(JSON.parse(exported).version, 3);
  assert.deepEqual(parseLibraryBackup(exported), {songs, groups, events: []});
  assert.deepEqual(parseLibraryBackup(serializeBackup([], [], [])), {songs: [], groups: [], events: []});
  assert.throws(() => serializeBackup(songs, [], []), /grupos inválidos/);
});

test('mesclagem v3 unifica grupos equivalentes, mantém metadados locais, remapeia vínculos e conserva grupos vazios', () => {
  const current = {
    groups: [{id: 'local', name: 'Acústico', color: 'azul'}, {id: 'local-empty', name: 'Local vazio', color: 'cinza'}] as CustomGroup[],
    songs: [{...practiced, groups: ['local']}],
  };
  const incoming = {
    groups: [{id: 'remote', name: 'ACUSTICO', color: 'verde'}, {id: 'remote-empty', name: 'Backup vazio', color: 'rosa'}] as CustomGroup[],
    songs: [{...practiced, groups: ['remote'], favoriteUrl: 'https://tabs.ultimate-guitar.com/tab/artista/faixa-chords-123'},
      {...newSong('Faixa nova', 'Artista', 'Backup'), groups: ['remote']}],
  };
  const before = JSON.stringify([current, incoming]);
  const merged = prepareLibraryBackupMerge(current, incoming);
  assert.deepEqual(merged.groups, [...current.groups, incoming.groups[1]]);
  assert.deepEqual(merged.songs.map(song => song.groups), [['local'], ['local']]);
  assert.equal(merged.songs[0].favoriteUrl, practiced.favoriteUrl);
  assert.equal(merged.conflicts.length, 1);
  assert.equal(merged.remap.get('remote'), 'local');
  assert.equal(merged.added, 1);
  const repeated = prepareLibraryBackupMerge(merged, incoming);
  assert.deepEqual(repeated.groups, merged.groups);
  assert.equal(serializeBackup(repeated.songs, [], repeated.groups), serializeBackup(merged.songs, [], merged.groups));
  assert.equal(repeated.added, 0);
  assert.equal(JSON.stringify([current, incoming]), before);
});

test('mesclagem v3 bloqueia conflito ambíguo de identidade sem modificar os dados', () => {
  const current = {groups: [{id: 'same', name: 'Local', color: 'azul'}] as CustomGroup[], songs: [{...practiced, groups: ['same']}]};
  const incoming = {groups: [{id: 'same', name: 'Backup', color: 'verde'}] as CustomGroup[], songs: [{...practiced, groups: ['same']}]};
  const before = JSON.stringify([current, incoming]);
  assert.throws(() => prepareLibraryBackupMerge(current, incoming), /Conflito de identidade.*responsável pelo produto/);
  assert.equal(JSON.stringify([current, incoming]), before);

  const equivalent = {...incoming, groups: [{id: 'same', name: 'LOCAL', color: 'verde'}] as CustomGroup[]};
  assert.deepEqual(prepareLibraryBackupMerge(current, equivalent).groups, current.groups);
});
