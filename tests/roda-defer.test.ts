import assert from 'node:assert/strict';
import {test} from 'node:test';
import {deferRodaSong, loadRoda, saveRoda, type Roda} from '../src/roda.ts';

const roda: Roda = {
  ids: ['a', 'b', 'c', 'd'], positions: [0, 2, 3, 5], index: 1,
  label: 'Repertório', sessionId: 'a'.repeat(32),
};

test('adiar mantém anteriores e retoma na próxima música após recarregar', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage: Record<string, string> = {};
  Object.setPrototypeOf(storage, {
    getItem: (key: string) => storage[key] ?? null,
    setItem: (key: string, value: string) => {storage[key] = value;},
    removeItem: (key: string) => {delete storage[key];},
  });
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: storage});
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const saved = saveRoda(roda, 'test', undefined, 'start');
  assert.equal(saved.status, 'saved');
  const next = deferRodaSong(roda);
  assert.notEqual(next.sessionId, roda.sessionId);
  assert.deepEqual(roda.ids, ['a', 'b', 'c', 'd']);
  assert.equal(saveRoda(next, 'test', saved.revision, 'start').status, 'saved');
  const songs = roda.ids.map(id => ({id}));
  assert.deepEqual(loadRoda(songs, 'test').roda, {...roda, sessionId: next.sessionId, ids: ['a', 'c', 'd', 'b']});
});

test('adiar duas vezes preserva a ordem dos adiamentos e na última não altera a roda', () => {
  const next = deferRodaSong(deferRodaSong({...roda, index: 0}));
  assert.deepEqual(next.ids, ['c', 'd', 'a', 'b']);
  const last = {...next, index: 3};
  assert.equal(deferRodaSong(last), last);
});
