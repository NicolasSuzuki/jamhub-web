import assert from 'node:assert/strict';
import {test} from 'node:test';
import {acceptsPedal} from '../src/roda-pedal.ts';

const key = {key: 'PageDown', repeat: false, defaultPrevented: false, isComposing: false,
  altKey: false, ctrlKey: false, metaKey: false, shiftKey: false};
const panel = {closest: () => null, getClientRects: () => [1], checkVisibility: () => true};
function accepts(event = key, element: object = panel, options = {}) {
  const doc = {querySelectorAll: () => [], ...options};
  return acceptsPedal(event, element as HTMLElement, doc as unknown as Document);
}

test('aceita apenas PageDown simples e ignora repetição e eventos consumidos', () => {
  assert.equal(accepts(), true);
  assert.equal(accepts({...key, key: 'PageUp'}), false);
  for (const flag of ['repeat', 'defaultPrevented', 'isComposing', 'altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
    assert.equal(accepts({...key, [flag]: true}), false, flag);
  }
});

test('ignora edição, página oculta e ficha invisível ou inerte', () => {
  assert.equal(accepts(key, panel, {activeElement: {closest: () => ({})}}), false);
  assert.equal(accepts(key, panel, {hidden: true}), false);
  assert.equal(accepts(key, {...panel, closest: () => ({})}), false);
  assert.equal(accepts(key, {...panel, getClientRects: () => []}), false);
  assert.equal(accepts(key, {...panel, checkVisibility: () => false}), false);
});

test('permite o diálogo da ficha móvel e bloqueia outro diálogo aberto', () => {
  const own = {contains: (node: unknown) => node === panel};
  const other = {contains: () => false, getClientRects: () => [1]};
  assert.equal(accepts(key, panel, {querySelectorAll: () => [own]}), true);
  assert.equal(accepts(key, panel, {querySelectorAll: () => [own, other]}), false);
});
