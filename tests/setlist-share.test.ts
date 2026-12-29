import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSong} from '../src/domain.ts';
import {rodaCandidates} from '../src/roda-queue.ts';
import {resolveSetlist} from '../src/roda-setlist.ts';
import {encodeSetlist, parseSetlist, previewSetlist} from '../src/setlist-share.ts';

const a = {...newSong('Céu', 'Banda', 'Privada'), id: 'a', status: 'Dominada' as const};
const b = {...newSong('Lua', 'Solo', ''), id: 'b'};

test('exporta somente títulos e artistas na ordem editada, inclusive repetições', () => {
  const json = encodeSetlist([b, a, b]);
  assert.deepEqual(JSON.parse(json), [
    {title: 'Lua', artist: 'Solo'}, {title: 'Céu', artist: 'Banda'}, {title: 'Lua', artist: 'Solo'},
  ]);
  assert.deepEqual(parseSetlist('\uFEFF' + json), JSON.parse(json));
});

test('reimportar preserva progresso, ordem e a versão escolhida pela roda, ignorando faltantes', () => {
  const library = [a, b, {...a, id: 'outra'}];
  const before = structuredClone(library);
  const pool = rodaCandidates(library, {query: '', groupIds: [], includeUngrouped: false,
    status: 'Todos', playlist: '', onlySavedCharts: false});
  const absent = {title: 'Lua', artist: 'Outro'};
  const tracks = parseSetlist(encodeSetlist([b, absent, {title: ' ceu ', artist: 'BANDA'}, b]));
  for (let i = 0; i < 2; i++) {
    const result = previewSetlist(tracks, pool);
    assert.deepEqual(result, {ids: ['b', 'a', 'b'], missing: [absent]});
    assert.deepEqual(resolveSetlist(pool, result.ids), [b, a, b]);
  }
  assert.deepEqual(previewSetlist([absent], pool), {ids: [], missing: [absent]});
  assert.deepEqual(library, before);
});

test('rejeita arquivo inválido, vazio ou parcialmente incompleto', () => {
  for (const json of ['{', '{}', '[]', '[null]', '[{"title":42,"artist":"A"}]',
    JSON.stringify([a, {title: 'Lua', artist: ' '}]), JSON.stringify([b, {}])]) {
    assert.throws(() => parseSetlist(json));
  }
});
