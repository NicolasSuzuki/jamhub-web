import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filterChartCandidates} from '../src/chart-candidates.ts';
import {sourceLinks} from '../src/domain.ts';

test('catálogo resolve links diretos do demo e do repertório brasileiro', () => {
  const cases = [
    ['Página de Amigos', 'Chitãozinho & Xororó', 'chitaozinho-e-xororo/pagina-de-amigos'],
    ['Wonderwall', 'Oasis', 'oasis/wonderwall'],
    ['Dandelions', 'Ruth B.', 'ruth-b/dandelions'],
    ['Endlessly', 'The Cab', 'the-cab/endlessly'],
    ['Turning Page', 'Sleeping At Last', 'sleeping-at-last/turning-page'],
    ['Vou Deixar', 'Skank', 'skank/vou-deixar'],
    ['Me Adora', 'Pitty', 'pitty/me-adora'],
    ['Pais e Filhos', 'Legião Urbana', 'legiao-urbana/pais-filhos'],
    ['Só os Loucos Sabem', 'Charlie Brown Jr.', 'charlie-brown-jr/so-os-loucos-sabem'],
    ['O Sol', 'Vitor Kley', 'vitor-kley/o-sol'],
    ['Trem-Bala', 'Ana Vilela', 'ana-vilela/trem-bala'],
    ['Evidências', 'Chitãozinho & Xororó', 'chitaozinho-e-xororo/evidencias'],
  ];
  for (const [title, artist, path] of cases) {
    assert.deepEqual(sourceLinks(title, artist).cifra, {
      href: `https://www.cifraclub.com.br/${path}/`, direct: true,
    }, title);
  }
  assert.equal(sourceLinks('Wonderwall', 'Outro artista').cifra.direct, false);
});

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
