import assert from 'node:assert/strict';
import {test} from 'node:test';
import {screenLock, type LockState} from '../src/wake-lock.ts';

class Lock extends EventTarget {
  released = false;
  async release() {
    this.released = true;
    this.dispatchEvent(new Event('release'));
  }
}

function setup() {
  const requests: ReturnType<typeof Promise.withResolvers<Lock>>[] = [];
  const states: LockState[] = [];
  const control = screenLock(() => {
    const next = Promise.withResolvers<Lock>();
    requests.push(next);
    return next.promise;
  }, state => states.push(state));
  return {control, requests, states};
}

test('libera ao ocultar, retoma ao voltar e encerra sem reativar', async () => {
  const {control, requests, states} = setup();
  control.visibility(true);
  assert.equal(requests.length, 0);
  control.toggle();
  const first = new Lock();
  requests[0].resolve(first);
  await requests[0].promise;
  control.visibility(false);
  assert.ok(first.released);
  control.visibility(true);
  const second = new Lock();
  requests[1].resolve(second);
  await requests[1].promise;
  control.stop();
  control.visibility(true);
  assert.ok(second.released);
  assert.deepEqual(states, ['pending', 'active', 'paused', 'pending', 'active', 'off']);
});

test('descarta concessões tardias após cancelar ou fechar', async () => {
  const {control, requests, states} = setup();
  control.toggle();
  control.toggle();
  control.toggle();
  const stale = new Lock();
  requests[0].resolve(stale);
  await requests[0].promise;
  assert.ok(stale.released);
  assert.equal(states.at(-1), 'pending');
  control.stop();
  const late = new Lock();
  requests[1].resolve(late);
  await requests[1].promise;
  assert.ok(late.released);
  assert.equal(states.at(-1), 'off');
});

test('ignora recusa antiga, permite nova tentativa e detecta liberação pelo sistema', async () => {
  const {control, requests, states} = setup();
  control.toggle();
  control.visibility(false);
  control.visibility(true);
  requests[0].reject(new Error());
  await Promise.resolve();
  assert.equal(states.at(-1), 'pending');
  requests[1].reject(new Error());
  await Promise.resolve();
  assert.equal(states.at(-1), 'failed');
  control.toggle();
  const lock = new Lock();
  requests[2].resolve(lock);
  await requests[2].promise;
  assert.equal(states.at(-1), 'active');
  await lock.release();
  assert.equal(states.at(-1), 'paused');
});
