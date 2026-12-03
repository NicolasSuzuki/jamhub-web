import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSong} from '../src/domain.ts';
import {startChromePreview, until} from './chrome-preview.mjs';

const search = '#repertoire-filter';
const title = '#manual-track-title';
const artist = '.add-track-form label:nth-child(2) input';
const form = '.add-track';
const emptyAction = '.empty-results button';
const charts = `${form} .chart-actions .provider-chart`;
const saved = [newSong('No repertório', 'Artista de exemplo', 'Teste')];

test('Busca sem resultados reaproveita a consulta no formulário de cifras', {timeout: 45_000}, async t => {
  const {origin, command, evaluate, click, text, setValue, focusIs, errors} = await startChromePreview(t);
  await command('Page.addScriptToEvaluateOnNewDocument', {source: `
    localStorage.setItem('jamhub:v1:songs', ${JSON.stringify(JSON.stringify(saved))});
    window.chartDestinations = [];
    document.addEventListener('click', event => {
      const link = event.target.closest('.add-track .chart-actions a[target="_blank"]');
      if (link) {
        event.preventDefault();
        window.chartDestinations.push(link.href);
      }
    });
  `});
  let run = 0;
  async function openSearch(width) {
    await command('Emulation.setDeviceMetricsOverride', {width, height: 780, deviceScaleFactor: 1, mobile: width <= 700});
    const url = `${origin}/?consulta=${++run}`;
    const {errorText} = await command('Page.navigate', {url});
    assert.equal(errorText, undefined);
    await until(() => evaluate(url => location.href === url && Boolean(document.querySelector('#play-now')), url), 'Início carregou');
    await click('nav button:nth-child(2)');
    assert.equal(await text('#page-title'), 'Buscar música');
  }
  const value = selector => evaluate(selector => document.querySelector(selector).value, selector);
  async function openForm() {
    await click(emptyAction);
    await until(() => focusIs(title), 'Música recebeu foco');
    assert.equal(await evaluate(selector => document.querySelector(selector).open, form), true);
  }

  await t.test('copia um título editável, conserva o filtro e usa os termos nas duas fontes', async () => {
    await openSearch(390);
    await click('.track-row .track');
    const query = '  Canção & Voz  ';
    await setValue(search, query);
    assert.equal(await text(emptyAction), 'Buscar cifra de outra música');
    await openForm();
    assert.equal(await value(title), 'Canção & Voz');
    assert.equal(await value(artist), '');
    assert.equal(await value(search), query);
    assert.equal(await evaluate(selector => document.querySelectorAll(selector).length, charts), 0);

    await setValue(title, 'CANÇÃO & Voz');
    await setValue(artist, 'João de Teste');
    await click(`${charts}:first-child`);
    await click(`${charts}:last-child`);
    const destinations = (await evaluate(() => window.chartDestinations)).map(href => new URL(href));
    assert.ok(destinations.every(destination => destination.origin === 'https://www.google.com'));
    assert.deepEqual(destinations.map(destination => destination.searchParams.get('q')), [
      'site:cifraclub.com.br CANÇÃO & Voz João de Teste',
      'site:ultimate-guitar.com CANÇÃO & Voz João de Teste',
    ]);
    assert.equal(await value(search), query);
  });

  await t.test('consulta vazia abre o formulário sem preencher o rótulo genérico', async () => {
    await openSearch(320);
    await click('.library-filters summary');
    await setValue('.library-filters .filters label:nth-child(3) select', 'Dominada');
    await openForm();
    assert.equal(await value(title), '');
    assert.equal(await value(artist), '');
    assert.equal(await value(search), '');
    assert.equal(await value('.library-filters .filters label:nth-child(3) select'), 'Dominada');
  });

  await t.test('uma nova consulta substitui só o preenchimento automático e preserva o rascunho manual', async () => {
    await openSearch(1440);
    await setValue(search, 'Primeira busca');
    await openForm();
    assert.equal(await value(title), 'Primeira busca');
    await setValue(search, 'Segunda busca');
    await openForm();
    assert.equal(await value(title), 'Segunda busca');
    await setValue(title, 'Faixa escolhida manualmente');
    await setValue(artist, 'Artista digitado');
    await setValue(search, 'Terceira busca');
    await openForm();
    assert.equal(await value(title), 'Faixa escolhida manualmente');
    assert.equal(await value(artist), 'Artista digitado');
    assert.equal(await value(search), 'Terceira busca');
    assert.deepEqual(await evaluate(() => JSON.parse(localStorage.getItem('jamhub:v1:songs'))), saved);
  });
  assert.deepEqual(errors, []);
});
