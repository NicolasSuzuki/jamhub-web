import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSong} from '../src/domain.ts';
import {startChromePreview, until} from './chrome-preview.mjs';

const songA = {...newSong('Canção ' + 'MuitoLonga'.repeat(9), 'Artista A', 'Exemplo'), status: 'Dominada'};
const songB = newSong('Faixa B', 'Artista B', 'Exemplo');
const songs = [songA, songB];
const date = day => `2026-08-${String(day).padStart(2, '0')}`;
const events = [
  ...[31, 30, 29, 28, 24, 19, 12, 4].map(day => ({songId: songA.id, day})),
  ...[31, 29, 20, 15, 3].map(day => ({songId: songB.id, day})),
].map(({songId, day}, index) => ({
  songId, kind: 'practice', localDate: date(day), recordedAt: `${date(day)}T12:${String(index).padStart(2, '0')}:00.000Z`,
}));
const status = {kind: 'status', id: 'a'.repeat(32), songId: songA.id, from: 'Aprendendo', to: 'Dominada',
  localDate: date(30), recordedAt: `${date(30)}T15:00:00.000Z`};
const populated = {version: 2, songs, events: [...events, status]};
const periodGroup = '[aria-label="Período do resumo"]';
const calendar = '[aria-labelledby="evolution-calendar"]';
const ranking = '[aria-labelledby="evolution-ranking"]';
const history = '[aria-labelledby="evolution-history"]';

test('Sua evolução na prévia do Chrome', {timeout: 45_000}, async t => {
  const {origin, command, evaluate, click, text, focusIs, errors} = await startChromePreview(t);
  await command('Emulation.setTimezoneOverride', {timezoneId: 'America/Sao_Paulo'});
  await command('Page.addScriptToEvaluateOnNewDocument', {source: `
    const fixed = Date.parse('2026-08-31T18:00:00.000Z');
    const NativeDate = Date;
    Date = class extends NativeDate {
      constructor(...args) { super(...(args.length ? args : [fixed])); }
      static now() { return fixed; }
    };
    const scenario = new URLSearchParams(location.search).get('evolution');
    if (scenario === 'empty') localStorage.removeItem('jamhub:v1:songs');
    if (scenario === 'populated') localStorage.setItem('jamhub:v1:songs', ${JSON.stringify(JSON.stringify(populated))});
  `});
  let run = 0;
  async function load(width, scenario) {
    await command('Emulation.setDeviceMetricsOverride', {width, height: 844, deviceScaleFactor: 1, mobile: width <= 700});
    const url = `${origin}/?evolution=${scenario}&case=${++run}`;
    await command('Page.navigate', {url});
    await until(() => evaluate(url => location.href === url && !!document.querySelector('nav button:nth-child(4)'), url), 'O JamHub abriu');
    await click('nav button:nth-child(4)');
    await until(() => focusIs('#page-title'), 'Sua evolução recebeu foco');
    assert.equal(await text('#page-title'), 'Sua evolução');
    await evaluate(() => document.fonts.ready.then(() => true));
  }
  const metrics = () => evaluate(() => Array.from(document.querySelectorAll('.evolution-metrics dd'), value => value.innerText));
  const day = () => text('.practice-day[aria-current="date"] .sr-only');
  const withoutOverflow = () => evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  async function press(key, code) {
    const event = {key, code: key, windowsVirtualKeyCode: code};
    await command('Input.dispatchKeyEvent', {type: 'keyDown', ...event, text: key === 'Enter' ? '\r' : undefined});
    await command('Input.dispatchKeyEvent', {type: 'keyUp', ...event});
  }

  for (const width of [320, 390]) {
    await t.test(`a ${width} px mantém o calendário de seis semanas inteiro acima da navegação`, async () => {
      await load(width, 'populated');
      assert.equal(await withoutOverflow(), true);
      assert.equal(await evaluate(selector => {
        const navigation = document.querySelector('aside').getBoundingClientRect();
        const calendar = document.querySelector(selector).getBoundingClientRect();
        return calendar.bottom <= navigation.top && calendar.top >= 0;
      }, calendar), true);
      assert.equal(await evaluate(() => document.querySelectorAll('.practice-day').length), 31);
      assert.equal(await day(), '31 de agosto de 2026, 2 práticas');
      assert.equal(await evaluate(() => {
        const today = document.querySelector('.practice-day[aria-current="date"]');
        const once = document.querySelector('.practice-day.active:not(.intense)');
        return getComputedStyle(today).outlineStyle === 'solid' &&
          getComputedStyle(today).backgroundColor !== getComputedStyle(once).backgroundColor;
      }), true);
      assert.equal(await evaluate(selector => [...document.querySelectorAll(`${selector} button, .evolution-history-more`)]
        .every(button => button.offsetWidth >= 44 && button.offsetHeight >= 44), periodGroup), true);
    });
  }

  await t.test('Semana/Mês muda o período e os valores das barras, com teclado e foco no histórico', async () => {
    await load(1440, 'populated');
    const grid = await evaluate((calendar, ranking, history) => {
      const rects = [calendar, ranking, history].map(selector => document.querySelector(selector).getBoundingClientRect());
      return {sideBySide: rects[0].top === rects[1].top && rects[0].right < rects[1].left,
        historyBelow: rects[2].top > Math.max(rects[0].bottom, rects[1].bottom)};
    }, calendar, ranking, history);
    assert.deepEqual(grid, {sideBySide: true, historyBelow: true});
    assert.deepEqual(await metrics(), ['2', '4 dias', '1', '4 dias', '1']);
    await press('Tab', 9);
    assert.equal(await focusIs(`${periodGroup} button:first-child`), true);
    assert.equal(await evaluate(() => document.activeElement.matches(':focus-visible')), true);
    await press('Tab', 9);
    assert.equal(await focusIs(`${periodGroup} button:last-child`), true);
    await press('Enter', 13);
    await until(() => focusIs(`${periodGroup} button[aria-pressed="true"]:last-child`), 'Este mês foi selecionado');
    assert.deepEqual(await metrics(), ['13', '4 dias', '11', '4 dias', '1']);
    assert.equal(await day(), '31 de agosto de 2026, 2 práticas');
    assert.deepEqual(await evaluate(() => Array.from(document.querySelectorAll('.evolution-rank-count'), count => count.textContent)), ['8 dias', '5 dias']);
    const bars = await evaluate(() => Array.from(document.querySelectorAll('.evolution-rank-bar span'), bar =>
      bar.getBoundingClientRect().width / bar.parentElement.getBoundingClientRect().width));
    assert.equal(bars[0], 1);
    assert.ok(Math.abs(bars[1] - 0.625) < 0.002);
    await press('Tab', 9);
    assert.equal(await focusIs('.evolution-history-more'), true);
    assert.equal(await evaluate(() => document.querySelectorAll('.evolution-history-list li').length), 10);
    await press('Enter', 13);
    await until(() => focusIs('.evolution-history-list li:nth-child(11)'), 'A primeira nova atividade recebeu foco');
    assert.equal(await evaluate(() => document.querySelectorAll('.evolution-history-list li').length), 14);
    assert.match(await text(history), /Aprendendo → Dominada/);
    assert.equal(await text('.evolution-history-more'), undefined);

    const {nodes} = await command('Accessibility.getFullAXTree');
    assert.ok(nodes.some(node => node.role?.value === 'StaticText' && node.name?.value === '31 de agosto de 2026, 2 práticas'));
    assert.ok(nodes.some(node => node.role?.value === 'StaticText' && node.name?.value === '1 de agosto de 2026, 0 práticas'));
    assert.equal(await withoutOverflow(), true);

    await load(1440, 'existing');
    assert.deepEqual(await evaluate(() => JSON.parse(localStorage.getItem('jamhub:v1:songs'))), populated);
    assert.deepEqual(await metrics(), ['2', '4 dias', '1', '4 dias', '1']);
  });

  await t.test('sem registros há uma orientação e o calendário vazio permanece acessível', async () => {
    await load(390, 'empty');
    assert.equal(await withoutOverflow(), true);
    assert.deepEqual(await metrics(), ['0', '0 dias', '0', '0 dias', '0']);
    assert.equal(await evaluate(() => document.querySelectorAll('.evolution-empty').length), 1);
    assert.match(await text('.evolution-empty'), /Toquei hoje/);
    assert.equal(await day(), '31 de agosto de 2026, 0 práticas');
    assert.equal(await text('.evolution-history-more'), undefined);
  });
  assert.deepEqual(errors, []);
});
