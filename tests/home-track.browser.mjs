import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {test} from 'node:test';
import {newSong} from '../src/domain.ts';
import {startChromePreview, until} from './chrome-preview.mjs';

const favoriteUrl = 'https://www.cifraclub.com.br/nx-zero/cedo-ou-tarde/';
const favorite = {...newSong('Cedo ou Tarde', 'NX Zero', 'Teste'), favoriteUrl};
const catalog = newSong('Doomed', 'Bring Me The Horizon', 'Teste');
const search = newSong('Canção de Teste ' + 'ComTítuloMuitoLongo'.repeat(4), 'João & Banda', 'Teste');
const tracks = [favorite, catalog, search];
const dialog = '#home-track-dialog';
const title = '#selected-track-title';
const opener = '.mobile-track-open';
const next = '.roda-footer .primary';
const rodaPractice = '.roda-footer button:first-child';
const rodaClose = '.roda-close';
const play = '#play-now';
const rodaConfig = '.roda-config-dialog[open]';
const onlySaved = '.library-filters .filters > label:last-child input[type="checkbox"]';
const favoriteDetails = '.track-extras:has(> .favorite-form)';
const trackDetails = '.track-tools > details:has(.groups)';

test('Tocar agora, favoritas e sugestões na prévia do JamHub', {timeout: 45_000}, async t => {
  const {origin, profile, command, evaluate, chooseFile, setValue, click, text, focusIs, errors} = await startChromePreview(t);
  let loadId = 0;
  async function load(width, mobile, resetRepertoire = true) {
    await command('Emulation.setDeviceMetricsOverride', {width, height: 760, deviceScaleFactor: 1, mobile});
    await command('Emulation.setTouchEmulationEnabled', {enabled: mobile});
    const url = `${origin}/?browser-test=${++loadId}`;
    const {errorText} = await command('Page.navigate', {url: resetRepertoire ? `${url}&seed` : url});
    assert.equal(errorText, undefined);
    await until(() => evaluate(url => location.href === url && Boolean(window.destinations && document.querySelector('#play-now')), url),
      'A tela inicial deveria carregar');
    await evaluate(() => document.fonts.ready.then(() => true));
  }
  async function filter(value) {
    await setValue('#repertoire-filter', value);
    await until(() => evaluate(hasFilter => hasFilter
      ? document.querySelector('#suggestion-scope')?.textContent.includes('1 música no repertório')
      : !document.querySelector('#suggestion-scope'), Boolean(value)), 'Filtro aplicado');
  }
  async function touch(selector) {
    const point = await evaluate(selector => {
      const element = document.querySelector(selector);
      element.scrollIntoView({block: element.closest('dialog') ? 'nearest' : 'center', behavior: 'instant'});
      const {x, y, width, height} = element.getBoundingClientRect();
      const point = {x: x + width / 2, y: y + height / 2};
      return {point, hit: element.contains(document.elementFromPoint(point.x, point.y)), width, height};
    }, selector);
    assert.ok(point.hit && point.width >= 44 && point.height >= 44, selector);
    await command('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [point.point]});
    await command('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  }
  async function press(key, code) {
    const event = {key, code: key, windowsVirtualKeyCode: code};
    await command('Input.dispatchKeyEvent', {type: 'keyDown', ...event, text: key === 'Enter' ? '\r' : undefined});
    await command('Input.dispatchKeyEvent', {type: 'keyUp', ...event});
  }
  const open = () => evaluate(selector => Boolean(document.querySelector(selector)?.open), dialog);
  async function startNewRoda() {
    await click('.home-action-roda');
    await until(() => evaluate(selector => Boolean(document.querySelector(selector)), rodaConfig), 'Configuração da roda aberta');
    await click(rodaConfig + ' .primary');
    await until(() => evaluate(selector => !document.querySelector(selector), rodaConfig), 'Roda confirmada');
  }
  const focusVisible = () => evaluate(() => getComputedStyle(document.activeElement).outlineStyle === 'solid');
  const destinations = () => evaluate(() => window.destinations);
  const href = selector => evaluate(selector => document.querySelector(selector)?.href, selector);
  const overflow = () => evaluate(() => document.documentElement.scrollWidth > innerWidth ||
    Boolean(document.querySelector('dialog[open]')?.scrollWidth > innerWidth));
  const footerLayout = () => evaluate(next => {
    const button = document.querySelector(next);
    const footer = button.closest('.roda-footer');
    const scrollPort = footer.closest('dialog, .home-track-dock');
    const {bottom} = footer.getBoundingClientRect();
    const edge = scrollPort?.getBoundingClientRect().bottom ?? innerHeight;
    const inset = scrollPort ? parseFloat(getComputedStyle(scrollPort).paddingBottom) : parseFloat(getComputedStyle(footer).bottom);
    const {x, y, width, height} = button.getBoundingClientRect();
    return {bottom, edge, inset, width, height,
      hit: button.contains(document.elementFromPoint(x + width / 2, y + height / 2))};
  }, next);
  const mainLinks = `${dialog} .selected > .chart-actions`;
  const homeTaskOrder = ['cifras', 'chart-alternatives', 'performance-actions', 'track-listening', 'track-tools'];
  const finishOpeningFavorite = async () => {
    await click(`${trackDetails} > summary`);
    await click(`${favoriteDetails} > summary`);
  };
  const chartTaskOrder = () => evaluate(() => {
    const selected = document.querySelector('.selected');
    const rodaBody = selected.querySelector(':scope > .roda-scroll');
    const sections = [...(rodaBody ?? selected).children].filter(child =>
      child.matches('.chart-actions, .chart-alternatives, .track-listening, .performance-actions, .track-tools'));
    if (rodaBody) sections.push(selected.querySelector('.roda-footer'));
    return sections.map(section => section.classList.contains('chart-actions') ? 'cifras' : section.classList[0]);
  });

  await command('Page.addScriptToEvaluateOnNewDocument', {source: `
    const locationUrl = new URL(location.href);
    if (locationUrl.searchParams.has('seed')) {
      localStorage.setItem('jamhub:v1:songs', ${JSON.stringify(JSON.stringify(tracks))});
      localStorage.removeItem('jamhub:v1:roda');
      locationUrl.searchParams.delete('seed');
      history.replaceState(null, '', locationUrl);
    }
    window.destinations = [];
    document.addEventListener('click', event => {
      const link = event.target.closest('a[target="_blank"]');
      if (!link) return;
      window.destinations.push(link.href);
      if (window.openLocalListeningPreview && link.closest('.track-listening')) link.href = 'about:blank';
      else event.preventDefault();
    });
  `});

  await t.test('configuração da roda explica filtro vazio e permite cancelar', async () => {
    await load(320, true);
    await setValue('#repertoire-filter', 'sem qualquer correspondência');
    await evaluate(() => document.querySelector('.home-action-roda').focus());
    await press('Enter', 13);
    await until(() => evaluate(selector => Boolean(document.querySelector(selector)), rodaConfig), 'Configuração visível');
    assert.match(await text(rodaConfig + ' [role=status]'), /Nenhuma música/);
    assert.equal(await evaluate(selector => document.querySelector(selector).disabled, rodaConfig + ' .primary'), true);
    await click(rodaConfig + ' header button');
    await until(() => evaluate(selector => !document.querySelector(selector), rodaConfig), 'Configuração cancelada');
    assert.equal(await evaluate(() => localStorage.getItem('jamhub:v1:roda')), null);
    await until(() => focusIs('.home-action-roda'), 'Foco voltou ao botão Modo roda');
  });

  await t.test('A+C mostra arte local e abre a roda imersiva com foco recuperável', async () => {
    await load(1440, false);
    assert.ok(await evaluate(() => [...document.querySelectorAll('.track-row .art img')].every(img => img.src.startsWith(location.origin) && img.src.includes('/assets/cover-'))));
    await startNewRoda();
    await until(() => evaluate(() => Boolean(document.querySelector('.ac-immersive-roda'))), 'Roda imersiva aberta');
    assert.equal(await evaluate(() => document.querySelector('main').inert && document.querySelector('aside').inert), true);
    assert.ok(await evaluate(() => document.querySelector('.ac-next-roda strong')?.textContent));
    await press('Escape', 27);
    await until(() => evaluate(() => !document.querySelector('.ac-immersive-roda') && !document.querySelector('main').inert), 'Voltar ao repertório');
    assert.equal(await focusIs('#desktop-track-summary'), true);
    await click('nav button:nth-child(3)');
    assert.equal(await evaluate(() => document.querySelector('#library-tools').hidden), true);
    await click('.library-tools-toggle');
    assert.equal(await evaluate(() => document.querySelector('#library-tools').hidden), false);
  });

  await t.test('atalhos da ficha no Início, em Buscar, na Biblioteca e no Modo roda', async () => {
    const sections = ['cifras', 'chart-alternatives', 'track-listening', 'performance-actions', 'track-tools'];
    const listening = '.track-listening a';
    async function checkListening(expectedTrack, expectedOrder) {
      assert.deepEqual(await chartTaskOrder(), expectedOrder);
      assert.deepEqual(await evaluate(() => Array.from(document.querySelectorAll('.track-listening [role="group"]'), group =>
        document.getElementById(group.getAttribute('aria-labelledby')).textContent)), ['Ouvir a música', 'Tocar junto']);
      const shortcuts = await evaluate(selector => Array.from(document.querySelectorAll(selector), link => {
        const {width, height} = link.getBoundingClientRect();
        return {href: link.href, label: link.textContent.trim(), accessibleLabel: link.getAttribute('aria-label'), width, height, target: link.target, rel: link.rel,
          hidden: Boolean(link.closest('details:not([open])'))};
      }), listening);
      const inRoda = expectedOrder.includes('roda-footer');
      const accessibleLabels = ['Buscar no YouTube', 'Buscar no Spotify', 'Buscar karaokê no YouTube'];
      const inHome = expectedOrder === homeTaskOrder;
      assert.deepEqual(shortcuts.map(({label}) => label), inRoda
        ? ['YouTube ↗', 'Spotify ↗', 'Karaokê no YouTube ↗']
        : inHome ? ['YouTube ↗', 'Spotify ↗', 'Buscar karaokê no YouTube ↗']
          : accessibleLabels.map(label => label + ' ↗'));
      if (inRoda) assert.deepEqual(shortcuts.map(({accessibleLabel}) => accessibleLabel), accessibleLabels);
      if (inHome) assert.deepEqual(shortcuts.slice(0, 2).map(({accessibleLabel}) => accessibleLabel), accessibleLabels.slice(0, 2));
      for (const shortcut of shortcuts) {
        assert.ok(shortcut.width >= 44 && shortcut.height >= 44 && !shortcut.hidden, shortcut.label);
        assert.equal(shortcut.target, '_blank');
        assert.equal(shortcut.rel, 'noopener noreferrer');
      }
      const terms = `${expectedTrack.title} ${expectedTrack.artist}`;
      const [youtube, spotify, karaoke] = shortcuts.map(({href}) => new URL(href));
      assert.equal(youtube.origin + youtube.pathname, 'https://www.youtube.com/results');
      assert.deepEqual([...youtube.searchParams], [['search_query', terms]]);
      assert.equal(spotify.origin + decodeURIComponent(spotify.pathname), `https://open.spotify.com/search/${terms}`);
      assert.equal(spotify.search, '');
      assert.equal(karaoke.origin + karaoke.pathname, 'https://www.youtube.com/results');
      assert.deepEqual([...karaoke.searchParams], [['search_query', `${terms} karaoke`]]);
      assert.equal(await overflow(), false);
    }

    for (const width of [320, 390, 1440]) {
      const mobile = width < 700;
      await load(width, mobile);
      await click('.is-home .track-row > .track');
      if (mobile) await touch(opener);
      assert.equal(await focusIs(title), true);
      assert.equal(await href('.selected .saved-chart'), favoriteUrl);
      assert.equal(await evaluate(() => {
        const [shortcut, chart] = ['.track-listening a', '.selected .saved-chart'].map(selector => document.querySelector(selector));
        return getComputedStyle(shortcut).backgroundColor === getComputedStyle(chart).backgroundColor;
      }), false, 'Minha cifra usa um tratamento visual distinto');
      await checkListening(favorite, homeTaskOrder);
      if (mobile) {
        await press('Tab', 9);
        assert.equal(await focusIs('.selected .saved-chart'), true);
        for (let index = 0; index < 5; index++) await press('Tab', 9);
        assert.equal(await focusIs('.track-listening [role="group"]:first-child a:first-child'), true);
        assert.equal(await focusVisible(), true);
        await press('Escape', 27);
        await until(() => focusIs(opener), 'Foco voltou à barra da ficha');
      }
    }

    for (const navPosition of [2, 3]) {
      await load(1440, false);
      await click(`nav button:nth-child(${navPosition})`);
      await click('.track-row:last-of-type > .track');
      assert.equal(await text(title), search.title);
      await checkListening(search, sections.filter(section => section !== 'chart-alternatives'));
    }

    await load(390, true);
    await startNewRoda();
    assert.equal(await open(), true);
    const rodaSections = ['cifras', 'chart-alternatives', 'track-listening', 'track-tools', 'roda-footer'];
    await checkListening(favorite, rodaSections);
    await touch(next);
    assert.equal(await text(title), catalog.title);
    assert.equal(await text('.roda-progress p > strong'), '2 de 3');
    await checkListening(catalog, rodaSections);

    // A abertura nativa fica ativa, com a URL trocada por uma página local de teste.
    await evaluate(() => {window.openLocalListeningPreview = true;});
    const {targetInfos} = await command('Target.getTargets');
    await touch('.track-listening [role="group"]:last-child a');
    assert.equal(new URL((await destinations()).at(-1)).searchParams.get('search_query'), `${catalog.title} ${catalog.artist} karaoke`);
    const opened = await until(async () => {
      const current = await command('Target.getTargets');
      return current.targetInfos.find(target => target.type === 'page' && target.url === 'about:blank' &&
        !targetInfos.some(previous => previous.targetId === target.targetId));
    }, 'Busca abriu uma nova aba');
    await command('Target.closeTarget', {targetId: opened.targetId});
    const {targetInfo} = await command('Target.getTargetInfo');
    await command('Target.activateTarget', {targetId: targetInfo.targetId});
    assert.equal(await open(), true);
    assert.equal(await text(title), catalog.title);
    assert.equal(await text('.roda-progress p > strong'), '2 de 3');
    await touch(next);
    assert.equal(await text('.roda-progress p > strong'), '3 de 3');
  });

  await t.test('Pontes Indestrutíveis tem a mesma ficha com a roda ativa nas três telas', async () => {
    const pontes = {...newSong('Pontes Indestrutíveis', 'Charlie Brown Jr.', 'Teste'),
      favoriteUrl: 'https://www.cifraclub.com.br/charlie-brown-jr/pontes-indestrutiveis/'};
    const row = '.track-row:first-child > .track-favorite';
    const saved = '.selected .saved-chart';
    const providers = '.roda-scroll > .chart-actions .provider-chart';
    const sections = ['cifras', 'track-listening', 'track-tools', 'roda-footer'];

    for (const width of [320, 390, 1440]) {
      const mobile = width < 700;
      await load(width, mobile);
      await evaluate(songs => localStorage.setItem('jamhub:v1:songs', JSON.stringify(songs)), [pontes, catalog]);
      await load(width, mobile, false);
      await startNewRoda();
      if (mobile) {
        assert.equal(await open(), true);
        await touch(rodaClose);
        await until(async () => !await open(), 'Ficha fechada antes de verificar atalho');
        await touch(row);
        assert.equal((await destinations()).at(-1), pontes.favoriteUrl);
        await touch(opener);
      }
      let matchingLinks;

      for (const navPosition of [1, 2, 3]) {
        if (navPosition !== 1) await click(`nav button:nth-child(${navPosition})`);
        if (navPosition === 3) {
          if (mobile) {
            assert.equal(await open(), false);
            await touch(opener);
            assert.equal(await open(), true);
          } else if (!await evaluate(() => document.querySelector('.home-track-dock').open)) {
            await click('#desktop-track-summary');
          }
        }
        assert.equal(await text(title), pontes.title);
        assert.equal(await text('.roda-progress p > strong'), '1 de 2');
        assert.deepEqual(await chartTaskOrder(), sections);
        assert.equal(await href(saved), pontes.favoriteUrl);
        assert.equal(await text(saved), 'Minha cifra ↗');
        assert.match(await text(next), /^Próxima música/);
        assert.equal(await overflow(), false);
        const appearance = await evaluate((saved, next, providers) => {
          const favorite = document.querySelector(saved);
          const advance = document.querySelector(next);
          const sources = [...document.querySelectorAll(providers)];
          const targets = [favorite, advance, ...sources, ...document.querySelectorAll('.track-listening a')];
          return {
            backgrounds: [favorite, advance].map(element => getComputedStyle(element).backgroundColor),
            sizes: targets.map(element => {
              const {width, height} = element.getBoundingClientRect();
              return {width, height};
            }),
            providerLabels: sources.map(source => source.innerText.replace(/\s+/g, ' ')),
            iconsLoaded: sources.every(source => {
              const icons = [...source.querySelectorAll('img')];
              return icons.length === 2 && icons.every(icon => icon.alt === '' && icon.complete && icon.naturalWidth > 0);
            }),
            links: [...sources, ...document.querySelectorAll('.track-listening a')].map(link => link.href),
            beside: sources[0].offsetTop === sources[1].offsetTop,
          };
        }, saved, next, providers);
        assert.deepEqual(appearance.backgrounds, ['rgb(30, 215, 96)', 'rgb(30, 215, 96)']);
        assert.ok(appearance.sizes.every(({width, height}) => width >= 44 && height >= 44));
        assert.deepEqual(appearance.providerLabels, ['Cifra Club Buscar no Google', 'Ultimate Guitar Buscar no Google']);
        assert.equal(appearance.iconsLoaded, true);
        assert.equal(appearance.beside, !mobile && navPosition === 2);
        if (!matchingLinks) matchingLinks = appearance.links;
        assert.deepEqual(appearance.links, matchingLinks);
        assert.equal(new URL(appearance.links[0]).searchParams.get('q'), `site:cifraclub.com.br ${pontes.title} ${pontes.artist}`);
        assert.equal(new URL(appearance.links[1]).searchParams.get('q'), `site:ultimate-guitar.com ${pontes.title} ${pontes.artist}`);
        if (navPosition === 2) {
          await click(rodaClose);
          assert.equal(await focusIs('.track-row:first-child > .track'), true);
          assert.equal(await text(title), undefined);
          assert.match(await text('.resume-roda'), /faixa 1 de 2/);
          await click('.track-row:first-child > .track');
        }
        if (navPosition !== 1) {
          if (navPosition === 2) await evaluate(() => document.querySelector('.selected').scrollIntoView({block: 'start', behavior: 'instant'}));
          const {bottom, edge, inset, hit} = await footerLayout();
          assert.ok(hit && bottom <= edge - inset + 1, 'O rodapé fica acessível na ficha de Buscar ou Biblioteca');
          await evaluate(selector => document.querySelector(`${selector} > summary`).focus(), trackDetails);
          await press('Tab', 9);
          assert.equal(await evaluate(() => {
            const summary = document.activeElement;
            const bounds = summary.getBoundingClientRect();
            const through = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
            return summary.matches('.track-tools > details > summary') &&
              summary.textContent.trim() === 'Sobre a música' && summary.contains(through);
          }), true, 'Sobre a música recebe foco acima do rodapé');
          await press('Tab', 9);
          assert.equal(await focusIs('.end-roda'), true);
          await press('Tab', 9);
          assert.equal(await focusIs(rodaPractice), true);
          await press('Tab', 9);
          assert.equal(await focusIs(next), true);
          assert.equal(await focusVisible(), true);
        }

        if (navPosition === 1) {
          if (mobile) {
            await touch(rodaClose);
            await until(() => focusIs(opener), 'O foco voltou à barra após fechar a ficha');
          } else {
            await click(rodaClose);
            await until(() => focusIs('#desktop-track-summary'), 'O foco voltou ao resumo do painel');
            await click('#desktop-track-summary');
          }
        }
        assert.equal(await text(row), 'Cifra ↗');
        assert.equal(await href(row), pontes.favoriteUrl);
        assert.equal(await evaluate(selector => getComputedStyle(document.querySelector(selector)).backgroundColor, row), 'rgba(0, 0, 0, 0)');
      }

      if (mobile) await touch(next);
      else await press('Enter', 13);
      await until(() => focusIs(title), 'O foco chega ao título após avançar pela ficha');
      if (mobile) assert.equal(await open(), true);
      assert.equal(await text(title), catalog.title);
      assert.equal(await text('.roda-progress p > strong'), '2 de 2');
    }
  });

  await t.test('Biblioteca intermediária traz a ficha para a área visível ao escolher no fim da lista', async () => {
    for (const width of [701, 900, 1079]) {
      await load(width, false);
      const many = Array.from({length: 45}, (_, index) => newSong('Faixa ' + index, 'Teste QA', 'Lista'));
      await evaluate(songs => localStorage.setItem('jamhub:v1:songs', JSON.stringify(songs)), many);
      await load(width, false, false);
      await click('nav button:nth-child(3)');
      await evaluate(() => document.querySelector('.track-row:last-of-type > .track').scrollIntoView({block:'end', behavior:'instant'}));
      await click('.track-row:last-of-type > .track');
      await until(() => focusIs(title), 'Foco na ficha da faixa');
      assert.equal(await text(title), many.at(-1).title);
      assert.ok(await evaluate(selector => {
        const bounds = document.querySelector(selector).getBoundingClientRect();
        return bounds.top >= 0 && bounds.bottom <= innerHeight;
      }, title));
    }
  });

  await t.test('rodapé da ficha permanece acessível na rolagem, com margem de segurança e foco', async () => {
    for (const width of [320, 390, 1440]) {
      const mobile = width < 700;
      await load(width, mobile);
      await startNewRoda();
      if (mobile) {
        assert.equal(await open(), true);
        await command('Emulation.setDeviceMetricsOverride', {width, height: 1000, deviceScaleFactor: 1, mobile});
        const {bottom, edge, hit} = await footerLayout();
        assert.ok(hit && Math.abs(edge - bottom) < 2, 'A ficha curta também mantém o rodapé na base');
      }
      await command('Emulation.setDeviceMetricsOverride', {width, height: 620, deviceScaleFactor: 1, mobile});
      if (mobile) await evaluate(() => document.documentElement.style.setProperty('--roda-safe-bottom', '34px'));
      await finishOpeningFavorite();
      const scrollPort = `${mobile ? dialog : '.home-track-dock'} .roda-scroll`;
      const setScroll = amount => evaluate((selector, amount) => {
        const port = document.querySelector(selector);
        port.scrollTop = amount;
        return {top: port.scrollTop, total: port.scrollHeight - port.clientHeight};
      }, scrollPort, amount);

      const initial = await setScroll(0);
      assert.ok(initial.total > 140);
      for (const amount of [0, 100]) {
        assert.equal((await setScroll(amount)).top, amount);
        const {bottom, edge, inset, height, width, hit} = await footerLayout();
        assert.equal(inset, mobile ? 34 : 0);
        assert.ok(hit && height >= 44 && width >= 44 && Math.abs(edge - inset - bottom) < 2, 'O avanço fica no rodapé durante a rolagem');
      }
      assert.equal(await overflow(), false);

      await setScroll(0);
      await evaluate(selector => document.querySelector(selector).focus(), title);
      const keyboardStops = [];
      for (let i = 0; i < 20; i++) {
        await press('Tab', 9);
        const current = await evaluate(() => {
          const control = document.activeElement;
          const rect = control.getBoundingClientRect();
          return {text: control.textContent.trim(), profile: control.closest('.selected') !== null,
            hit: control.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))};
        });
        assert.ok(current.profile && current.hit, `O rodapé não cobre o foco em ${current.text}`);
        keyboardStops.push(current.text);
        if (await focusIs(next)) break;
      }
      assert.ok(keyboardStops.some(label => label.includes('Toquei hoje')));
      assert.ok(keyboardStops.some(label => label.includes('Karaokê no YouTube')));
      assert.equal(await focusIs(next), true);
      assert.equal(await focusVisible(), true);
      await press('Enter', 13);
      await until(() => focusIs(title), 'O foco chega ao título da faixa seguinte');
      assert.equal(await text('.roda-progress p > strong'), '2 de 3');
      assert.equal(await text(title), catalog.title);
      if (mobile) assert.equal(await open(), true);
      await click(next);
      assert.equal(await text(next), 'Concluir roda');
      assert.equal(await footerLayout().then(layout => layout.hit), true);
      await evaluate(selector => document.querySelector(selector).focus(), next);
      await press('Enter', 13);
      assert.equal(await text(next), undefined);
      await until(() => focusIs(title), 'O foco voltou à faixa ao concluir');
      assert.equal(await evaluate(() => {
        const heading = document.activeElement;
        const {x, y, width, height} = heading.getBoundingClientRect();
        return heading.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }), true);
      assert.equal(await text('.selected [role="status"]'), 'Roda concluída.');
      if (mobile) {
        await press('Escape', 27);
        await until(() => focusIs(opener), 'Escape devolve o foco à barra');
      }
    }
  });

  await t.test('ficha da roda conserva o rodapé ao trocar de favorita para catálogo, busca e conclusão', async () => {
    const demo = JSON.parse(await readFile(new URL('../examples/repertoire-default.json', import.meta.url), 'utf8')).songs;
    const cedo = demo.find(song => song.title === 'Cedo ou Tarde');
    const tempo = demo.find(song => song.title === 'Tempo Perdido');
    const queue = [cedo, tempo, catalog, search];
    const geometry = () => evaluate(next => {
      const {x, y, width, height} = document.querySelector(next).getBoundingClientRect();
      return {x, y, width, height};
    }, next);

    for (const width of [320, 390, 1440]) {
      const mobile = width < 700;
      await load(width, mobile);
      await evaluate(songs => localStorage.setItem('jamhub:v1:songs', JSON.stringify(songs)), queue);
      await load(width, mobile, false);
      await startNewRoda();
      if (mobile) assert.equal(await open(), true);
      const initial = await geometry();

      for (const [index, song] of queue.entries()) {
        assert.equal(await text(title), song.title);
        assert.equal(await focusIs(title), true);
        assert.equal(await text('.roda-progress p > strong'), `${index + 1} de 4`);
        assert.equal(await text('.roda-context span'), 'Repertório');
        assert.equal(await evaluate(() => document.querySelector('.roda-progress progress').value), index + 1);
        assert.deepEqual(await geometry(), initial, 'O botão fica no mesmo lugar em todas as faixas');
        assert.equal(await overflow(), false);
        assert.equal(await evaluate(() => [...document.querySelectorAll('.roda-close, .roda-footer button, .track-listening a')].every(control => {
          const {width, height} = control.getBoundingClientRect();
          return width >= 44 && height >= 44;
        })), true);
        if (song.favoriteUrl) {
          assert.equal(await href('.saved-chart'), song.favoriteUrl);
          assert.equal(await text('.chart-alternatives > summary'), song === cedo ? 'Buscar outras versões' : undefined);
          await click('.saved-chart');
          assert.equal((await destinations()).at(-1), song.favoriteUrl);
          assert.equal(await evaluate(() => (JSON.parse(localStorage.getItem('jamhub:v1:songs')).events ?? []).length), index);
        } else {
          const featured = '.track-chart-actions .featured-chart';
          assert.match(await text(featured), song === catalog ? /Abrir cifra/ : /Buscar no Google/);
          const url = new URL(await href(featured));
          if (song === catalog) assert.equal(url.href, 'https://www.cifraclub.com.br/bring-me-the-horizon/doomed/');
          else assert.equal(url.searchParams.get('q'), `site:cifraclub.com.br ${search.title} ${search.artist}`);
        }
        if (index === 0) {
          await click(rodaPractice);
          assert.match(await text(rodaPractice), /Tocada hoje/);
          assert.deepEqual(await geometry(), initial);
          await click(`${trackDetails} > summary`);
          assert.equal(await text('.track-tools .practice-date'), 'Última prática: hoje');
          assert.equal(await text('.track-details-playlists'), 'Playlists · Demonstração');
          assert.equal(await text(`${favoriteDetails} > summary`), 'Editar cifra favorita');
          assert.ok(await text(`${trackDetails} .groups`));
          assert.ok(await text(`${trackDetails} select`));
          await click(`${trackDetails} > summary`);
        }
        if (song === search && mobile) {
          assert.equal(await evaluate(() => {
            const heading = document.querySelector('#selected-track-title');
            return Math.round(heading.clientHeight / parseFloat(getComputedStyle(heading).lineHeight));
          }), 2);
        }
        assert.match(await text(next), index === queue.length - 1 ? /^Concluir roda$/ : /^Próxima música/);
        await click(next);
      }
      assert.equal(await text(next), undefined);
      assert.equal(await evaluate(() => JSON.parse(localStorage.getItem('jamhub:v1:songs')).events.length), 1);
    }
  });

  for (const width of [320, 390]) {
    await t.test(`${width} px · favorita, catálogo, busca e teclado`, async () => {
      await load(width, true);
      await filter(favorite.title);
      const rowFavorite = '.is-home .track-row > .track-favorite';
      assert.equal(await text(rowFavorite), 'Cifra ↗');
      await touch(rowFavorite);
      assert.deepEqual(await destinations(), [favoriteUrl]);
      assert.equal(await text(opener), undefined);
      await touch('.is-home .track-row > .track');
      assert.equal(await evaluate(() => document.querySelector('.is-home .track-row > button').getAttribute('aria-pressed')), 'true');
      await touch(play);
      assert.equal(await open(), false);
      assert.equal(await evaluate(() => Boolean(document.querySelector('.mobile-track-open .track-open-chevron'))), true);
      assert.equal(await text('.mobile-track-open .track-open-label'), undefined);
      if (width === 320) {
        const layout = await evaluate(() => {
          const name = document.querySelector('.mobile-track-open .track-text strong');
          return {height: name.clientHeight, scrollHeight: name.scrollHeight, width: name.clientWidth,
            scrollWidth: name.scrollWidth};
        });
        assert.ok(layout.width === layout.scrollWidth && layout.height === layout.scrollHeight,
          `Cedo ou Tarde deve aparecer sem corte na barra (${JSON.stringify(layout)})`);
      }
      assert.equal(await evaluate(() => document.querySelector('.mobile-track-open').getAttribute('aria-label')),
        `Ver ficha de ${favorite.title} — ${favorite.artist}`);
      await touch('.mobile-track-favorite');
      assert.deepEqual(await destinations(), [favoriteUrl, favoriteUrl]);
      await touch(opener);
      assert.equal(await focusIs(title), true);
      assert.equal(await text(`${mainLinks} > :first-child`), 'Minha cifra ↗');
      assert.match(await text(`${mainLinks} .provider-chart`), /Cifra Club.*Buscar no Google/s);
      await touch(`${dialog} .track-dialog-top button`);
      await until(() => focusIs(opener), 'Foco voltou à barra');

      await filter(catalog.title);
      await touch(play);
      assert.equal(await open(), true);
      assert.equal(await focusIs(title), true);
      assert.equal(await text(title), catalog.title);
      assert.match(await text('.home-chart-context'), /Catálogo · Cifra Club/);
      assert.match(await text(`${mainLinks} > :first-child`), /Abrir cifra/);
      assert.deepEqual(await chartTaskOrder(), homeTaskOrder);
      await touch(`${mainLinks} > :first-child`);
      assert.equal((await destinations()).at(-1), 'https://www.cifraclub.com.br/bring-me-the-horizon/doomed/');
      await touch('.chart-alternatives summary');
      assert.match(await text('.chart-alternatives .provider-chart:nth-child(2)'), /Ultimate Guitar.*Buscar no Google/s);
      await touch('.chart-alternatives .provider-chart:nth-child(2)');
      const alternate = new URL((await destinations()).at(-1));
      assert.equal(alternate.searchParams.get('q'), `site:ultimate-guitar.com ${catalog.title} ${catalog.artist}`);
      await press('Escape', 27);
      await until(() => focusIs(opener), 'Escape devolveu foco à barra');
      assert.equal(await open(), false);
      assert.equal(await evaluate(selector => document.querySelector(selector).getAttribute('aria-label'), opener),
        `Ver ficha de ${catalog.title} — ${catalog.artist}`);
      await touch('.mobile-track-catalog');
      assert.equal((await destinations()).at(-1), 'https://www.cifraclub.com.br/bring-me-the-horizon/doomed/');
      await touch('.home-suggestion-primary');
      assert.equal((await destinations()).at(-1), 'https://www.cifraclub.com.br/bring-me-the-horizon/doomed/');

      await filter(search.title);
      await touch(play);
      assert.equal(await text(title), search.title);
      assert.equal(await evaluate(() => {
        const heading = document.querySelector('#selected-track-title');
        return heading.clientHeight > parseFloat(getComputedStyle(heading).lineHeight);
      }), true);
      assert.equal(await overflow(), false);
      assert.match(await text(`${mainLinks} > :last-child`), /Ultimate Guitar.*Buscar no Google/s);
      await touch(`${mainLinks} > :last-child`);
      const google = new URL((await destinations()).at(-1));
      assert.equal(google.origin, 'https://www.google.com');
      assert.equal(google.searchParams.get('q'), `site:ultimate-guitar.com ${search.title} ${search.artist}`);
      await press('Escape', 27);
      await until(() => focusIs(opener), 'Foco voltou à barra após a busca');
      assert.match(await text(opener), /Ver cifras/);
      await touch('.home-suggestion-primary');
      assert.equal(await open(), true);
      assert.match(await text('.home-chart-context'), /Buscar cifra/);
      await press('Escape', 27);
      await until(() => focusIs('.home-suggestion-primary'), 'Escape voltou ao botão Ver opções de busca');
      assert.equal(await evaluate(() => {
        const heading = document.querySelector('.is-home .track-row .track-text strong');
        const lineHeight = parseFloat(getComputedStyle(heading).lineHeight);
        return Math.round(heading.clientHeight / lineHeight) === 2 && heading.clientWidth === heading.scrollWidth;
      }), true, 'O título longo na linha cabe no espaço de duas linhas');
      assert.equal(await focusVisible(), true);
      assert.equal(await overflow(), false);
      await evaluate(selector => document.querySelector(selector).focus(), play);
      await press('Enter', 13);
      await until(open, 'Enter abriu a ficha da mesma faixa');
      assert.equal(await focusIs(title), true);
      assert.equal(await focusVisible(), true);
      await press('Tab', 9);
      assert.equal(await focusIs(`${mainLinks} > :first-child`), true);
      assert.equal(await focusVisible(), true);
    });
  }

  await t.test('outras sugestões, Modo roda e desktop', async () => {
    await load(390, true);
    await filter(catalog.title);
    await click('.home-action-learn');
    assert.equal(await open(), false);
    await touch(opener);
    await click('.performance-actions button:last-child');
    assert.match(await text('.selected [role="status"]'), /única faixa elegível/);
    await press('Escape', 27);
    await filter('');
    await touch(play);
    if (!await open()) await touch(opener);
    const first = await text(title);
    await click('.performance-actions button:last-child');
    assert.notEqual(await text(title), first);
    assert.equal(await focusIs(title), true);
    assert.equal(await open(), true);
    await press('Escape', 27);
    await startNewRoda();
    assert.equal(await open(), true);
    assert.equal(await text('.roda-progress p > strong'), '1 de 3');
    await touch(next);
    assert.equal(await text('.roda-progress p > strong'), '2 de 3');
    await touch(rodaPractice);
    assert.match(await text(rodaPractice), /Tocada hoje/);
    await press('Escape', 27);
    await click('nav button:nth-child(2)');
    await click('.track-row .track');
    assert.match(await text('.resume-roda'), /faixa 2 de 3/);
    await click('.resume-roda');
    assert.equal(await evaluate(selector => Boolean(document.querySelector(selector)), rodaConfig), false);
    assert.equal(await open(), true);
    assert.equal(await text('.roda-progress p > strong'), '2 de 3');

    for (const width of [900, 1440]) {
      await load(width, false);
      await filter(search.title);
      await click(play);
      assert.equal(await open(), false);
      assert.equal(await text(title), search.title);
      assert.equal(await focusIs(width === 900 ? '.home-track-dock > summary' : title), true);
      assert.equal(await overflow(), false);
    }
  });

  await t.test('o novo cartão usa a faixa real e abre o editor de favorita', async () => {
    await load(320, true);
    await filter(favorite.title);
    await touch(play);
    assert.equal(await text('#home-suggestion-title'), favorite.title);
    assert.equal(await href('.mobile-track-favorite'), favoriteUrl);
    assert.equal(await href('.home-suggestion-primary'), favoriteUrl);
    await touch('.home-suggestion-primary');
    assert.equal((await destinations()).at(-1), favoriteUrl);
    await touch('.home-suggestion-view');
    assert.equal(await open(), true);
    await press('Escape', 27);
    await until(() => focusIs('.home-suggestion-view'), 'Escape voltou ao botão Ver ficha da sugestão');
    await touch('.home-suggestion-next');
    assert.match(await text('.home-suggestion [role="status"]'), /única faixa elegível/);
    await touch('.home-suggestion-favorite');
    await until(() => focusIs('#favorite-url'), 'O editor de favorita recebe foco');
    assert.equal(await open(), true);
    assert.equal(await text(`${trackDetails} > summary`), 'Detalhes da faixa');
    assert.equal(await evaluate(selector => document.querySelector(selector).open, trackDetails), true);
    assert.equal(await text('.track-details-playlists'), 'Playlists · Teste');
    assert.equal(await evaluate(selector => Boolean(document.querySelector(`${selector} .controls select`)), trackDetails), true);
    await click('.performance-actions button:first-of-type');
    assert.equal(await text('.track-dialog .practice-date'), undefined);
    await press('Escape', 27);
    assert.equal(await text('#home-recent-title'), 'Continue praticando');
    assert.equal(await text('.home-recent .track-text strong'), favorite.title);
    assert.equal(await text('.home-recent .home-track-practice'), 'Tocada hoje');
    assert.equal(await text('.home-repertoire-heading'), undefined);
    assert.equal(await overflow(), false);

    await load(1360, false);
    await filter(catalog.title);
    await click(play);
    assert.equal(await text('#home-suggestion-title'), catalog.title);
    assert.deepEqual(await chartTaskOrder(), homeTaskOrder);
    assert.equal(await evaluate(() => Boolean(document.querySelector('.is-home .track-row :is(.tag, .track-playlists, .home-track-play)'))), false);
    await click('.home-track-dock .performance-actions button:first-of-type');
    assert.match(await text('.home-track-dock .performance-actions button:first-of-type'), /Tocada hoje/);
    assert.equal(await text('.home-track-dock .performance-actions button:nth-of-type(2)'), undefined);
    assert.equal(await evaluate(() => Boolean(document.querySelector('.home-track-dock .practice-date'))), false);
    assert.equal(await href('.home-suggestion-primary'), undefined);
    assert.equal(await href('.home-track-dock .featured-chart'), 'https://www.cifraclub.com.br/bring-me-the-horizon/doomed/');
    assert.equal(await overflow(), false);
  });

  await t.test('nova favorita recusa raízes, preserva os dados e dá espaço a um título longo', async () => {
    const roots = ['https://www.cifraclub.com.br/', 'https://tabs.ultimate-guitar.com/?q=faixa#letra'];
    const save = async url => {
      await setValue('#favorite-url', url);
      await click('.favorite-form button[type="submit"]');
    };
    await load(320, true);
    await filter(search.title);
    await touch(play);
    await finishOpeningFavorite();
    for (const root of roots) {
      await save(root);
      assert.equal(await text('#favorite-feedback[role="alert"]'), 'Cole o link da página da música.');
      assert.equal(await evaluate(() => document.querySelector('#favorite-url').getAttribute('aria-invalid')), 'true');
      assert.equal(await href(`${mainLinks} .saved-chart`), undefined);
    }

    await load(320, true, false);
    await filter(search.title);
    await click('.library-filters summary');
    await click(onlySaved);
    assert.match(await text('.filter-count'), /^0 de 3 músicas/);
    await click(onlySaved);
    await touch(play);
    await finishOpeningFavorite();

    const validPaths = [favoriteUrl, 'https://tabs.ultimate-guitar.com/tab/artista/faixa-chords-123'];
    for (const url of validPaths) {
      await save(url);
      assert.equal(await text('#favorite-feedback[role="status"]'), 'Cifra favorita salva.');
      assert.equal(await href(`${mainLinks} .saved-chart`), url);
    }
    await save('https://www.cifraclub.com.br/?q=faixa#acordes');
    assert.equal(await text('#favorite-feedback[role="alert"]'), 'Cole o link da página da música.');
    assert.equal(await href(`${mainLinks} .saved-chart`), validPaths[1]);

    await load(320, true, false);
    await filter(search.title);
    await click('.library-filters summary');
    await click(onlySaved);
    assert.match(await text('.filter-count'), /^1 de 3 músicas/);
    await touch(play);
    assert.equal(await open(), false);
    assert.equal(await evaluate(() => {
      const name = document.querySelector('.mobile-track-open .track-text strong');
      const lineHeight = parseFloat(getComputedStyle(name).lineHeight);
      return Math.round(name.clientHeight / lineHeight) === 2 && name.clientWidth === name.scrollWidth;
    }), true, 'O título longo deve ter duas linhas sem transbordar');
    assert.equal(await evaluate(selector => document.querySelector(selector).getAttribute('aria-label'), opener),
      `Ver ficha de ${search.title} — ${search.artist}`);
    assert.equal(await overflow(), false);
    await touch('.mobile-track-favorite');
    assert.deepEqual(await destinations(), [validPaths[1]]);
    await command('Emulation.setDeviceMetricsOverride', {width: 390, height: 760, deviceScaleFactor: 1, mobile: true});
    assert.equal(await evaluate(() => {
      const name = document.querySelector('.mobile-track-open .track-text strong');
      return innerWidth === 390 && name.clientHeight <= 2 * parseFloat(getComputedStyle(name).lineHeight) + 1 &&
        name.clientWidth === name.scrollWidth;
    }), true);
    assert.equal(await overflow(), false);
    await touch(opener);
    await finishOpeningFavorite();
    await click('.favorite-form button[type="button"]');
    assert.equal(await text('#favorite-feedback[role="status"]'), 'Cifra favorita removida.');
    assert.equal(await href(`${mainLinks} .saved-chart`), undefined);
    await load(320, true, false);
    await filter(search.title);
    await click('.library-filters summary');
    await click(onlySaved);
    assert.match(await text('.filter-count'), /^0 de 3 músicas/);
  });

  await t.test('restaura backup legado com link da raiz e o preserva após recarregar', async () => {
    await load(900, false);
    const legacy = {...favorite, favoriteUrl: 'https://www.cifraclub.com.br/?antigo=1', status: 'Dominada'};
    const file = join(profile, 'backup-legado.json');
    await writeFile(file, JSON.stringify({format: 'jamhub-backup', version: 1, songs: [legacy]}));
    await click('nav button:nth-child(3)');
    await click('.data-tools:has(#repertoire-backup) summary');
    await chooseFile('[aria-label="Arquivo de backup"]', file);
    await until(() => text('#backup-summary'), 'Prévia do backup legado');
    await click('.backup-replace summary');
    await click('.backup-replace button');
    assert.match(await text('#repertoire-backup .form-feedback'), /Backup restaurado/);
    await load(900, false, false);
    await click('nav button:nth-child(3)');
    await click('.track-row .track');
    assert.equal(await href('.selected .saved-chart'), legacy.favoriteUrl);
    assert.equal(await text('.selected-meta .tag'), legacy.status);
    assert.equal(await text('.track-row .track-playlists'), 'Teste');
  });

  await t.test('Revisar orienta classificar ou ajustar filtros conforme o repertório', async () => {
    await load(1440, false);
    await filter(catalog.title);
    await click('.home-action-review');
    assert.match(await text('.message'), /Use Tocar agora ou altere o domínio de uma faixa/);

    await click(play);
    await click(`${trackDetails} > summary`);
    await setValue('.track-extras:has(.groups) select', 'Aprendendo');
    await filter(favorite.title);
    await click('.home-action-review');
    assert.match(await text('.message'), /Ajuste os filtros para revisar/);

    await filter('');
    await click('.home-action-review');
    assert.equal(await text(title), catalog.title);
    assert.equal(await text('.message'), undefined);
    await click('.home-suggestion-next');
    assert.match(await text('.home-suggestion [role="status"]'), /única faixa elegível/);
    await filter(favorite.title);
    await click('.home-suggestion-next');
    assert.match(await text('.home-suggestion [role="status"]'), /Ajuste os filtros ou classifique seu repertório/);
  });
  assert.deepEqual(errors, []);
});
