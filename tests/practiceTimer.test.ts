import assert from 'node:assert/strict';
import {test} from 'node:test';
import {changeTimer, clockText, remaining} from '../src/practiceClock.ts';

test('calcula os três prazos mesmo sem atualizações intermediárias', () => {
  for (const minutes of [10, 20, 30] as const) {
    const timer = changeTimer(null, minutes, 100);
    assert.equal(clockText(remaining(timer, 100)), minutes + ':00');
    assert.equal(clockText(remaining(timer, minutes * 60000 + 99)), '00:01');
    assert.equal(clockText(remaining(timer, minutes * 60000 + 100)), '00:00');
  }
});

test('pausa e retoma preservando frações de segundo', () => {
  const paused = changeTimer(changeTimer(null, 10, 0), 'toggle', 1234);
  assert.equal(remaining(paused, 900000), 598766);
  const resumed = changeTimer(paused, 'toggle', 900000);
  assert.equal(remaining(resumed, 901000), 597766);
});

test('após o prazo permite mais cinco minutos a partir do clique ou encerramento', () => {
  const timer = changeTimer(null, 10, 0);
  assert.equal(remaining(timer, 750000), 0);
  assert.equal(changeTimer(timer, 'toggle', 750000), timer);
  const extended = changeTimer(timer, 'extend', 750000);
  assert.equal(remaining(extended, 750000), 300000);
  assert.equal(changeTimer(extended, 'stop', 751000), null);
});
