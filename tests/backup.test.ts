import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBackup, serializeBackup} from '../src/backup.ts';
import {newSong, type Song} from '../src/domain.ts';

const practiced: Song = {
  ...newSong('Coração', 'João', 'Favoritas'),
  playlists: ['Favoritas', 'Violão'],
  groups: ['Clássicos e MPB', 'Emo e Rock'],
  status: 'Dominada',
  lastPlayed: '2026-11-30T12:00:00.000Z',
  favoriteUrl: 'https://www.cifraclub.com.br/joao/coracao/',
};

test('backup v1 preserva a biblioteca inteira e aceita uma biblioteca vazia', () => {
  const songs = [practiced, newSong('Sem progresso', 'Artista', 'Demo')];
  const exported = serializeBackup(songs);
  assert.equal(JSON.parse(exported).version, 1);
  assert.deepEqual(parseBackup('\uFEFF' + exported), songs.map(song => ({...song, favoriteUrl: song.favoriteUrl})));
  assert.deepEqual(parseBackup(serializeBackup([])), []);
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
