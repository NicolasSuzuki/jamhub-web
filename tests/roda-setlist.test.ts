import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSong} from '../src/domain.ts';
import {orderRoda} from '../src/roda-queue.ts';
import {editSetlist, resolveSetlist} from '../src/roda-setlist.ts';

const library = ['a', 'b', 'c'].map(id => ({...newSong(id, 'Banda', ''), id}));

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
