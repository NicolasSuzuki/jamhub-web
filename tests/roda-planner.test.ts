import assert from 'node:assert/strict';
import {test} from 'node:test';
import {planRoda} from '../src/roda-planner.ts';

const track = (durationMs: number) => ({musicMetadata: {durationMs}});

test('soma antes de arredondar e conta apenas os intervalos entre músicas', () => {
  assert.deepEqual(planRoda([track(90500), track(90500)], 5, 15, 1),
    {totalSec: 256, balanceSec: 44, unknown: 0});
});

test('uma música pode atingir ou exceder a meta sem intervalo final', () => {
  assert.equal(planRoda([track(60000)], 1, 30, 0)?.balanceSec, 0);
  assert.equal(planRoda([track(61000)], 1, 30, 0)?.balanceSec, -1);
});

test('durações desconhecidas preservam os intervalos e o total parcial', () => {
  assert.deepEqual(planRoda([{}, track(0), track(NaN), track(60000)], 2, 10, 0),
    {totalSec: 90, balanceSec: 30, unknown: 3});
  assert.deepEqual(planRoda([], 1, 10, 0), {totalSec: 0, balanceSec: 60, unknown: 0});
});

test('rejeita meta nula, intervalo negativo e pausas fracionárias ou vazias', () => {
  assert.equal(planRoda([], 0, 0, 0), null);
  assert.equal(planRoda([], 1, -1, 0), null);
  assert.equal(planRoda([], 1, 0, 0.5), null);
  assert.equal(planRoda([], 1, 0, NaN), null);
});
