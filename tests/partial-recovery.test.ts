import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newSong} from '../src/domain.ts';
import {legacyGroups} from '../src/groups.ts';
import {previewRecovery} from '../src/partial-recovery.ts';
import {loadLibrary, recoverLibrary} from '../src/storage.ts';

const group = legacyGroups()[0];
const song = {...newSong('A', 'B', 'P'), groups: [group.id], status: 'Dominada' as const,
  lastPlayed: '2026-12-10T12:00:00.000Z', favoriteUrl: 'https://www.cifraclub.com.br/b/a/'};
const event = {kind: 'practice', songId: song.id, recordedAt: song.lastPlayed, localDate: '2026-12-10', reviewDays: 3};

test('preserva progresso, elimina referências inválidas e contabiliza perdas', () => {
  const raw = JSON.stringify({version: 3, groups: [group, null, {...group, id: 'dup'}],
    songs: [{...song, groups: [group.id, group.id, 'dup']}, song, {...song, id: 'x'}, null],
    events: [event, event, {...event, songId: 'x'}, {...event, recordedAt: 'x'}]});
  assert.deepEqual(previewRecovery(raw), {library: {songs: [song], groups: [group], events: [event]},
    lostSongs: 3, lostGroups: 2, lostLinks: 2, lostEvents: 3});
});

test('aceita formatos legados e distingue seções ilegíveis de listas vazias', () => {
  for (const data of [[song, null], {version: 2, songs: [song], events: null}]) {
    const preview = previewRecovery(JSON.stringify(data));
    assert.deepEqual(preview?.library.songs, [song]);
    assert.equal(preview?.lostEvents, Array.isArray(data) ? 0 : null);
  }
  for (const raw of ['{', '{}', '[null]', JSON.stringify({version: 4, songs: [song]})]) {
    assert.equal(previewRecovery(raw), undefined);
  }
});

test('prévia não grava e confirmação protege a versão revisada e a cópia original', t => {
  const key = 'jamhub:v1:songs';
  const original = JSON.stringify([song, song]);
  const data = new Map([[key, original]]);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  let fail = true;
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {
    get length() { return data.size; },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem(k: string, value: string) {
      if (k === key && fail) throw new Error('quota');
      data.set(k, value);
    },
  }});
  const reviewed = loadLibrary();
  assert.equal(reviewed.status, 'corrupt');
  const preview = previewRecovery(reviewed.original);
  assert.ok(preview);
  assert.deepEqual([...data], [[key, original]]);
  const confirm = () => recoverLibrary(reviewed, preview.library);
  data.set(key, '[]');
  assert.throws(confirm, /mudaram/);
  assert.equal(data.get(key), '[]');
  data.set(key, original);
  assert.throws(confirm, /cópia/);
  assert.equal(data.get(key), original);
  fail = false;
  confirm();
  assert.deepEqual(loadLibrary().songs, [song]);
  assert.equal(data.size, 2);
  assert.ok([...data.values()].includes(original));
});
