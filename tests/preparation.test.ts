import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeSongs, newSong} from '../src/domain.ts';
import {isStoredSong} from '../src/storage.ts';
import {parseBackup, serializeBackup} from '../src/backup.ts';
import {cleanPreparation, setupChanges} from '../src/preparation.ts';

const song = newSong('Teste', 'Artista', 'A');
const preparation = {instrument: 'Violão', tuning: 'Drop D', capo: '2ª casa', note: 'Respirar'};
const prepared = {...song, preparation};

test('preserva preparo local em reimportações repetidas', () => {
  const restored = JSON.parse(JSON.stringify([prepared]));
  const incoming = newSong('Teste', 'Artista', 'B');
  assert.deepEqual(mergeSongs(mergeSongs(restored, [incoming, incoming]), [incoming]),
    [{...prepared, playlists: ['A', 'B']}]);
  assert.deepEqual(cleanPreparation({note: '  oi ', capo: ' '}), {note: 'oi'});
  assert.equal(cleanPreparation({instrument: ' '}), undefined);
});

test('storage e backup aceitam ficha parcial ou ausente e rejeitam dados inválidos', () => {
  assert.ok(isStoredSong(song));
  assert.ok(isStoredSong({...song, preparation: {note: 'Pausa'}}));
  const backup = JSON.parse(serializeBackup([song]));
  for (const invalid of [null, [], {}, {instrument: 1}, {capo: false}, {tuning: ' '}, {note: 'a'.repeat(501)}, {other: 'x'}]) {
    assert.equal(isStoredSong({...song, preparation: invalid}), false);
    backup.songs[0].preparation = invalid;
    assert.throws(() => parseBackup(JSON.stringify(backup)), /repertório inválidos/);
  }
});

test('avisa somente diferenças de equipamento ou afinação informadas em ambas', () => {
  assert.deepEqual(setupChanges(undefined, preparation), []);
  assert.deepEqual(setupChanges(preparation), []);
  assert.deepEqual(setupChanges(preparation, {instrument: 'violão', note: 'Outra'}), []);
  assert.deepEqual(setupChanges(preparation, {tuning: 'Padrão', capo: 'Sem capo'}), ['tuning', 'capo']);
});
