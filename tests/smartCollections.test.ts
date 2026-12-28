import assert from 'node:assert/strict';
import {test} from 'node:test';
import {filterSongs, mergeSongs, newSong} from '../src/domain.ts';
import {loadCollections, updateCollections, type Collection} from '../src/smartCollections.ts';

const item: Collection = {name: 'Estudo', filters: {query: 'Lua', groupIds: ['g'], includeUngrouped: false,
  status: 'Quero tocar', playlist: 'Show', onlySavedCharts: true, decade: '1990'}};

function memory(raw: string | null = null) {
  return {getItem: () => raw, setItem: (_key: string, value: string) => { raw = value; }};
}

test('salva, rejeita nomes repetidos ou vazios, renomeia e exclui', () => {
  const db = memory();
  assert.deepEqual(updateCollections([], null, item, db), [item]);
  const list = loadCollections(db)!;
  assert.deepEqual(list, [item]);
  for (const name of [' estudo ', ' '])
    assert.equal(typeof updateCollections(list, null, {...item, name}, db), 'string');
  const renamed = {...item, name: 'Palco'};
  assert.deepEqual(updateCollections(list, list[0], renamed, db), [renamed]);
  assert.deepEqual(updateCollections([renamed], renamed, null, db), []);
  assert.deepEqual(loadCollections(db), []);
});

test('isola entradas inválidas e protege contra falhas e mudanças externas', () => {
  const db = memory(JSON.stringify([null, {}, {...item, filters: {...item.filters, groupIds: [1]}}, item, item]));
  assert.deepEqual(loadCollections(db), [item]);
  assert.equal(typeof updateCollections([], null, item, db), 'string');
  assert.equal(loadCollections(memory('{')), null);
  const fail = () => {throw Error('indisponível');};
  assert.equal(loadCollections({getItem: fail}), null);
  assert.equal(typeof updateCollections([], null, item, {...memory(), setItem: fail}), 'string');
});

test('critérios salvos acompanham importação repetida e mudança de domínio', () => {
  const db = memory();
  updateCollections([], null, {...item, filters: {...item.filters, decade: ''}}, db);
  const {filters} = loadCollections(db)![0];
  const song = {...newSong('Lua', 'Ana', 'Show'), groups: ['g'], favoriteUrl: 'https://www.cifraclub.com.br/'};
  const songs = mergeSongs([], [song, song]);
  assert.deepEqual(filterSongs(songs, filters), [song]);
  const practiced = mergeSongs([{...song, status: 'Dominada'}], [song]);
  assert.deepEqual(filterSongs(practiced, filters), []);
});
