import assert from 'node:assert/strict';
import {test} from 'node:test';
import {finishGuide, guideFinished, isDemoSuggestion} from '../src/first-practice.ts';

test('identifica a faixa da demo mesmo após mesclar playlists', () => {
  const demo = [{id: 'a', playlists: ['Demonstração']}];
  assert.equal(isDemoSuggestion({id: 'a', playlists: ['Minha', 'Demonstração']}, demo), true);
  assert.equal(isDemoSuggestion({id: 'a', playlists: ['Minha']}, demo), false);
  assert.equal(isDemoSuggestion({id: 'b', playlists: ['Demonstração']}, demo), false);
});

test('consultar não grava nada e a conclusão persiste após nova leitura', () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  };
  assert.equal(guideFinished(storage), false);
  assert.equal(data.size, 0);
  finishGuide(storage);
  assert.equal(guideFinished({...storage}), true);
  assert.equal(data.size, 1);
});

test('armazenamento bloqueado não interrompe a prática', () => {
  const blocked = () => { throw new Error('blocked'); };
  assert.equal(guideFinished({getItem: blocked}), false);
  assert.doesNotThrow(() => finishGuide({setItem: blocked}));
});
