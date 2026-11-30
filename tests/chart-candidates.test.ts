import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filterChartCandidates} from '../src/chart-candidates.ts';

test('mantém a cifra correspondente e rejeita página de artista e partitura', () => {
  const urls = [
    'https://www.cifraclub.com.br/coldplay',
    'https://www.cifraclub.com.br/coldplay/yellow/partituras/x.html',
    'https://www.cifraclub.com.br/coldplay/yellow/?tracking=123#top',
  ];
  assert.deepEqual(filterChartCandidates(urls.map(url => ({url})), 'cifra', 'Yellow', 'Coldplay'), [
    'https://www.cifraclub.com.br/coldplay/yellow/',
  ]);
});

test('Ultimate Guitar só aceita URLs de acordes com título e artista reconhecíveis', () => {
  const urls = [
    'https://tabs.ultimate-guitar.com/tab/123',
    'https://tabs.ultimate-guitar.com.evil.test/tab/paramore/the-only-exception-chords-123',
    'https://tabs.ultimate-guitar.com/tab/paramore/the-only-exception-chords-1203741',
  ];
  assert.deepEqual(filterChartCandidates(urls.map(url => ({url})), 'ultimate', 'The Only Exception', 'Paramore'), [urls[2]]);
});
