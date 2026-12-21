import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filterSongs, newSong, type SongFilters} from '../src/domain.ts';
import {groupName, validateGroupName, groupUsage, orderGroups, removeGroup, legacyGroups, applyGroupAssociation, visibleSelection} from '../src/groups.ts';

test('normaliza espaços, rejeita nome reservado e duplicado sem diferenciar acentos e caixa', () => {
  const groups = legacyGroups();
  assert.equal(groupName('  Próximo   show  '), 'Próximo show');
  for (const name of ['', '   ', '\u0301', ' SÉM   Grupo ', 'EMÓ   e ROCK', 'a'.repeat(31)]) {
    assert.ok(validateGroupName(name, groups), name);
  }
  assert.equal(validateGroupName('a'.repeat(30), groups), undefined);
  assert.equal(validateGroupName('a'.repeat(29), groups), undefined);
  assert.equal(validateGroupName('Emo e Rock', groups, 'Emo e Rock'), undefined);
});

test('quantidade e ordenação contabilizam músicas distintas; exclusão preserva progresso', () => {
  const groups = legacyGroups();
  const song = {...newSong('A', 'B', 'P'), groups: ['Emo e Rock', 'Internacional'], status: 'Dominada' as const, lastPlayed: '2026-12-17'};
  const songs = [song, {...newSong('C', 'D', 'P'), groups: ['Emo e Rock']}];
  const counts = groupUsage(songs, groups);
  assert.deepEqual(orderGroups(groups, counts).map(group => group.id), ['Emo e Rock', 'Internacional', 'Clássicos e MPB']);
  assert.deepEqual(groupUsage([{...song, groups: ['Internacional', 'Internacional']}], groups).get('Internacional'), 1);
  assert.deepEqual(removeGroup(songs, 'Internacional'), [{...song, groups: ['Emo e Rock']}, songs[1]]);
  assert.deepEqual(removeGroup(songs, 'desconhecido'), songs);
});

test('filtros multigrupo combinam OR inclusive sem grupo, AND demais filtros e não confundem IDs com sentinelas', () => {
  const songs = [
    {...newSong('Um', 'A', 'P'), groups: ['A', 'B'], status: 'Dominada' as const},
    {...newSong('Dois', 'A', 'P'), groups: ['B']},
    {...newSong('Três', 'A', 'P'), groups: ['Todos']},
    newSong('Quatro', 'A', 'P'),
  ];
  const filters: SongFilters = {query: '', groupIds: [], includeUngrouped: false, status: 'Todos', playlist: '', onlySavedCharts: false};
  assert.deepEqual(filterSongs(songs, filters), songs);
  assert.deepEqual(filterSongs(songs, {...filters, groupIds: ['A', 'B']}), songs.slice(0, 2));
  assert.deepEqual(filterSongs(songs, {...filters, groupIds: ['Todos']}), [songs[2]]);
  assert.deepEqual(filterSongs(songs, {...filters, includeUngrouped: true}), [songs[3]]);
  assert.deepEqual(filterSongs(songs, {...filters, groupIds: ['A'], includeUngrouped: true}), [songs[0], songs[3]]);
  assert.deepEqual(filterSongs(songs, {...filters, groupIds: ['B'], status: 'Dominada'}), [songs[0]]);
  assert.deepEqual(filterSongs(songs, {...filters, groupIds: ['A'], playlist: 'Outro'}), []);
});

test('operações em massa respeitam seleção visível, união e remoção idempotentes e progresso', () => {
  const first = {...newSong('A', 'B', 'P'), groups: ['A'], status:'Dominada' as const, lastPlayed:'2026-12-17'};
  const second = {...newSong('B', 'B', 'P'), groups: ['B']};
  const hidden = {...newSong('C', 'B', 'P'), groups: ['B']};
  const songs = [first, second, hidden];
  const ids = new Set(visibleSelection(songs.slice(0, 2), new Set(songs.map(song => song.id))));
  const added = applyGroupAssociation(songs, ids, 'B', 'add');
  assert.deepEqual(added, [{...first, groups:['A', 'B']}, second, hidden]);
  assert.deepEqual(applyGroupAssociation(added, ids, 'B', 'add'), added);
  assert.deepEqual(applyGroupAssociation(added, ids, 'B', 'remove'), [first, {...second, groups:[]}, hidden]);
  assert.deepEqual(applyGroupAssociation(songs, ids, 'inexistente', 'remove'), songs);
});
