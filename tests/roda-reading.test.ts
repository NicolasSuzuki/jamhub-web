import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readingSize, readingSizes} from '../src/roda-reading.ts';

test('leitura permite ampliar até 200% e voltar ao tamanho original', () => {
  assert.deepEqual(readingSizes, [100, 125, 150, 175, 200]);
  for (const size of readingSizes) assert.equal(readingSize(String(size)), size);
});

test('valores fora das opções restauram 100%', () => {
  for (const value of ['', '90', '201', '150px']) assert.equal(readingSize(value), 100);
});
