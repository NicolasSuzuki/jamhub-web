import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSong} from '../src/domain.ts';
import {orderRoda} from '../src/roda-queue.ts';
import {dailySetlist, editSetlist, resolveSetlist} from '../src/roda-setlist.ts';

const library = ['a', 'b', 'c'].map(id => ({...newSong(id, 'Banda', ''), id}));

test('treino intercala revisão antiga e aprendizado, sem repetir o dia', () => {
  const pool = library.map((song, i) => ({...song, status: 'Dominada' as const, lastPlayed: '2026-02-0' + (3-i)}));
  const learning = {...newSong('Estudo', 'Banda', ''), status: 'Aprendendo' as const};
  const songs = [...pool, learning, ...Array.from({length: 8}, (_, i) => newSong(String(i), 'Banda', ''))];
  const ids = dailySetlist(songs, new Set(['b']), '2026-12-31');
  assert.deepEqual(ids.slice(0, 3), ['c', learning.id, 'a']);
  assert.equal(new Set(ids).size, 6);
  assert.ok(!ids.includes('b'));
  assert.deepEqual(dailySetlist(pool, new Set(['a','b','c']), '2026-12-31'), []);
});

test('edita a prévia embaralhada e restaura sem novo sorteio ou mudança na biblioteca', () => {
  const pool = orderRoda(library, 'varied', () => 0);
  const moved = resolveSetlist(pool, editSetlist(pool, 1, 'up'));
  assert.deepEqual(moved.map(song => song.id), ['c', 'b', 'a']);
  assert.deepEqual(editSetlist(moved, 0, 'down'), ['b', 'c', 'a']);
  const ids = editSetlist(moved, 1, 'remove');
  assert.deepEqual(resolveSetlist(library, ids), [library[2], library[0]]);
  assert.deepEqual(resolveSetlist(pool, undefined).map(song => song.id), ['b', 'c', 'a']);
  assert.deepEqual(library.map(song => song.id), ['a', 'b', 'c']);
});

test('respeita os limites, ignora IDs ausentes e mantém a fila vazia após a última remoção', () => {
  const single = resolveSetlist(library, ['ausente', 'a']);
  assert.deepEqual(editSetlist(single, 0, 'up'), ['a']);
  assert.deepEqual(editSetlist(single, 0, 'down'), ['a']);
  assert.deepEqual(resolveSetlist(library, editSetlist(single, 0, 'remove')), []);
});
