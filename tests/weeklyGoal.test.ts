import assert from 'node:assert/strict';
import {test} from 'node:test';
import {practiceSummary, type PracticeEvent} from '../src/practice.ts';
import {loadGoal, parseGoal, saveGoal} from '../src/weeklyGoal.ts';

test('meta conta cada música uma vez de segunda a domingo pela data local', () => {
  const practice = (localDate: string, songId: string): PracticeEvent =>
    ({kind: 'practice', localDate, songId, recordedAt: '2026-01-05T01:00:00.000Z'});
  const events: PracticeEvent[] = [
    practice('2025-12-28', 'anterior'), practice('2025-12-29', 'a'),
    practice('2026-01-01', 'a'), practice('2026-01-01', 'a'),
    practice('2026-01-04', 'b'), practice('2026-01-06', 'futura'),
    {kind: 'status', id: '1', songId: 'c', localDate: '2026-01-02',
      recordedAt: '2026-01-02T12:00:00.000Z', from: 'Dominada', to: 'Dominada'},
  ];
  assert.deepEqual([...practiceSummary(events, '2026-01-04', 'week').ranking.keys()], ['a', 'b']);
  assert.equal(practiceSummary(events, '2026-01-05', 'week').ranking.size, 0);
});

test('persiste, altera e desativa a meta sem tocar na biblioteca', () => {
  const data = new Map([['jamhub:v1:songs', 'original']]);
  const storage = () => ({
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  for (const goal of [3, 5, null]) {
    assert.equal(saveGoal(goal, storage), true);
    assert.deepEqual(loadGoal(storage), {goal, error: ''});
  }
  assert.deepEqual([...data], [['jamhub:v1:songs', 'original']]);
});

test('ignora valores inválidos e sinaliza armazenamento indisponível', () => {
  for (const raw of [null, '', '0', '-1', '1.5', '1e2', '{}', '9007199254740992']) {
    assert.equal(parseGoal(raw), null);
  }
  const blocked = () => { throw new Error('bloqueado'); };
  assert.ok(loadGoal(blocked).error);
  assert.equal(saveGoal(3, blocked), false);
  assert.equal(saveGoal(null, blocked), false);
});
