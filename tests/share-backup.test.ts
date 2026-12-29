import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseLibraryBackup, prepareBackupMerge, serializeBackup} from '../src/backup.ts';
import {newSong} from '../src/domain.ts';
import {legacyGroups} from '../src/groups.ts';
import {shareBackup} from '../src/share-backup.ts';

const filename = 'jamhub-backup-2026-12-29.json';
const song = {...newSong('Faixa', 'Artista', 'Treinar'), preparation: {note: 'Revisar refrão'}};
const stored = {...song, token: 'privado'};
const groups = legacyGroups();
const blob = new Blob([serializeBackup([stored], [],
  groups.map(group => ({...group, password: 'privado'})))], {type: 'application/json'});

test('compartilha somente o JSON restaurável verificado pelo navegador', async () => {
  let checked: ShareData | undefined;
  let sent: ShareData | undefined;
  assert.equal(await shareBackup({
    canShare(data) {checked = data; return true;},
    async share(data) {sent = data;},
  }, blob, filename), 'shared');
  assert.ok(sent);
  assert.equal(sent, checked);
  assert.deepEqual(Object.keys(sent), ['files']);
  assert.equal(sent.files?.length, 1);
  const file = sent.files[0];
  assert.equal(file.name, filename);
  assert.equal(file.type, 'application/json');
  const json = await file.text();
  assert.doesNotMatch(json, /privado/);
  const restored = parseLibraryBackup(json);
  assert.deepEqual(restored.songs[0].preparation, song.preparation);
  assert.deepEqual(restored.groups, groups);
  const local = {...song, preparation: {note: 'Local'}};
  assert.deepEqual(prepareBackupMerge([local], restored.songs).songs[0].preparation, local.preparation);
});

test('sem suporte a arquivos JSON não abre o compartilhamento', async () => {
  assert.equal(await shareBackup({}, blob, filename), 'unsupported');
  assert.equal(await shareBackup({canShare: () => false, share: async () => assert.fail()}, blob, filename), 'unsupported');
});

test('distingue cancelamento de falha', async () => {
  for (const name of ['AbortError', 'NotAllowedError']) {
    const api = {canShare: () => true, async share() {throw new DOMException('', name);}};
    assert.equal(await shareBackup(api, blob, filename), name === 'AbortError' ? 'cancelled' : 'failed');
  }
});
