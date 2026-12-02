import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, readFile, realpath, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {test} from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {preview} from 'vite';
import {newSong} from '../src/domain.ts';

const favoriteUrl = 'https://www.cifraclub.com.br/nx-zero/cedo-ou-tarde/';
const favorite = {...newSong('Cedo ou Tarde', 'NX Zero', 'Teste'), favoriteUrl};
const catalog = newSong('Doomed', 'Bring Me The Horizon', 'Teste');
const search = newSong('Canção de Teste ' + 'ComTítuloMuitoLongo'.repeat(4), 'João & Banda', 'Teste');
const tracks = [favorite, catalog, search];
const dialog = '#home-track-dialog';
const title = '#selected-track-title';
const opener = '.mobile-track-open';
const play = '#play-now';
const onlySaved = '.library-filters input[type="checkbox"]';
const favoriteDetails = '.track-extras:has(.favorite-form)';

test('Tocar agora, favoritas e sugestões na prévia do JamHub', {timeout: 45_000}, async t => {
  assert.ok(process.env.JAMHUB_CHROME, 'Defina JAMHUB_CHROME com o caminho do executável do Chrome ou Chromium.');
  const temp = await realpath(tmpdir());
  const profile = await mkdtemp(join(temp, 'jamhub-browser-'));
  let server;
  let browser;
  let browserClosed;
  let socket;
  t.after(async () => {
    socket?.close();
    browser?.kill();
    await browserClosed;
    server?.httpServer.close();
    assert.equal(dirname(profile), temp);
    await rm(profile, {recursive: true, force: true, maxRetries: 5});
  });

  server = await preview({preview: {host: '127.0.0.1', port: 0}});
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  assert.match(await (await fetch(origin)).text(), /id="root"/);
  browser = spawn(process.env.JAMHUB_CHROME, [
    '--headless=new', '--no-first-run', '--disable-background-networking', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, 'about:blank',
  ], {stdio: 'ignore', windowsHide: true});
  let launchError;
  browserClosed = new Promise(resolve => browser.once('close', resolve));
  browser.on('error', error => {launchError = error;});

  const port = await until(async () => {
    if (launchError) throw launchError;
    const portFile = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
    return portFile.split('\n')[0].trim();
  }, 'Chrome iniciou');
  const [page] = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, {once: true});
    socket.addEventListener('error', reject, {once: true});
  });
  const pending = new Map();
  const errors = [];
  let nextId = 0;
  socket.addEventListener('message', ({data}) => {
    const message = JSON.parse(data);
    if (message.id) {
      const {resolve, reject} = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails;
      errors.push(details.exception?.description ?? details.text);
    }
  });
  function command(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, {resolve, reject});
      socket.send(JSON.stringify({id, method, params}));
    });
  }
  async function evaluate(fn, ...args) {
    const result = await command('Runtime.evaluate', {
      expression: `(${fn})(...${JSON.stringify(args)})`, returnByValue: true,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  }
  let loadId = 0;
  async function load(width, mobile, resetRepertoire = true) {
    await command('Emulation.setDeviceMetricsOverride', {width, height: 760, deviceScaleFactor: 1, mobile});
    await command('Emulation.setTouchEmulationEnabled', {enabled: mobile});
    const url = `${origin}/?browser-test=${++loadId}`;
    const {errorText} = await command('Page.navigate', {url: resetRepertoire ? `${url}&seed` : url});
    assert.equal(errorText, undefined);
    await until(() => evaluate(url => location.href === url && Boolean(window.destinations && document.querySelector('#play-now')), url),
      'A tela inicial deveria carregar');
  }
  async function setValue(selector, value) {
    await evaluate((selector, value) => {
      const input = document.querySelector(selector);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, value);
      input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', {bubbles: true}));
    }, selector, value);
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
  const focusIs = selector => evaluate(selector => document.activeElement?.matches(selector), selector);
  const focusVisible = () => evaluate(() => getComputedStyle(document.activeElement).outlineStyle === 'solid');
  const destinations = () => evaluate(() => window.destinations);
  const text = selector => evaluate(selector => document.querySelector(selector)?.textContent.trim(), selector);
  const click = selector => evaluate(selector => document.querySelector(selector).click(), selector);
  const href = selector => evaluate(selector => document.querySelector(selector)?.href, selector);
  const overflow = () => evaluate(() => document.documentElement.scrollWidth > innerWidth ||
    Boolean(document.querySelector('dialog[open]')?.scrollWidth > innerWidth));
  const mainLinks = `${dialog} .chart-actions[aria-label="Cifras"]`;

  await command('Runtime.enable');
  await command('Page.enable');
  await command('Page.addScriptToEvaluateOnNewDocument', {source: `
    const locationUrl = new URL(location.href);
    if (locationUrl.searchParams.has('seed')) {
      localStorage.setItem('jamhub:v1:songs', ${JSON.stringify(JSON.stringify(tracks))});
      locationUrl.searchParams.delete('seed');
      history.replaceState(null, '', locationUrl);
    }
    window.destinations = [];
    document.addEventListener('click', event => {
      const link = event.target.closest('a[target="_blank"]');
      if (link) { event.preventDefault(); window.destinations.push(link.href); }
    });
  `});

  for (const width of [320, 390]) {
    await t.test(`${width} px · favorita, catálogo, busca e teclado`, async () => {
      await load(width, true);
      await filter(favorite.title);
      await touch(play);
      assert.equal(await open(), false);
      assert.match(await text(opener), /Ver ficha/);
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
      assert.deepEqual(await destinations(), [favoriteUrl]);
      await touch(opener);
      assert.equal(await focusIs(title), true);
      assert.equal(await text(`${mainLinks} > :first-child`), 'Minha cifra ↗');
      assert.match(await text(`${mainLinks} .provider-chart`), /Buscar no Google.*Cifra Club/s);
      await touch(`${dialog} .track-dialog-top button`);
      await until(() => focusIs(opener), 'Foco voltou à barra');

      await filter(catalog.title);
      await touch(play);
      assert.equal(await open(), true);
      assert.equal(await focusIs(title), true);
      assert.equal(await text(title), catalog.title);
      assert.match(await text(`${mainLinks} > :first-child`), /Abrir cifra.*Cifra Club/s);
      await touch(`${mainLinks} > :first-child`);
      assert.equal((await destinations()).at(-1), 'https://www.cifraclub.com.br/bring-me-the-horizon/doomed/');
      await touch('.chart-alternatives summary');
      assert.match(await text('.chart-alternatives .provider-chart:nth-child(2)'), /Buscar no Google.*Ultimate Guitar/s);
      await touch('.chart-alternatives .provider-chart:nth-child(2)');
      const alternate = new URL((await destinations()).at(-1));
      assert.equal(alternate.searchParams.get('q'), `site:ultimate-guitar.com ${catalog.title} ${catalog.artist}`);
      await press('Escape', 27);
      await until(() => focusIs(opener), 'Escape devolveu foco à barra');
      assert.equal(await open(), false);
      assert.match(await text(opener), /Ver cifras/);

      await filter(search.title);
      await touch(play);
      assert.equal(await text(title), search.title);
      assert.equal(await evaluate(() => {
        const heading = document.querySelector('#selected-track-title');
        return heading.clientHeight > parseFloat(getComputedStyle(heading).lineHeight);
      }), true);
      assert.equal(await overflow(), false);
      assert.match(await text(`${mainLinks} > :last-child`), /Buscar no Google.*Ultimate Guitar/s);
      await touch(`${mainLinks} > :last-child`);
      const google = new URL((await destinations()).at(-1));
      assert.equal(google.origin, 'https://www.google.com');
      assert.equal(google.searchParams.get('q'), `site:ultimate-guitar.com ${search.title} ${search.artist}`);
      await press('Escape', 27);
      await until(() => focusIs(opener), 'Foco voltou à barra após a busca');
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
    await click('.home-action-roda');
    assert.equal(await open(), false);
    await touch(opener);
    assert.equal(await text('.roda-progress p > strong'), '1 de 3');
    await touch('.performance-actions button:last-child');
    assert.equal(await text('.roda-progress p > strong'), '2 de 3');
    await touch('.performance-actions button:first-child');
    assert.match(await text('.performance-actions button:first-child'), /Tocada hoje/);
    await press('Escape', 27);
    await click('nav button:nth-child(2)');
    await click('.track-row .track');
    assert.match(await text('.resume-roda'), /faixa 2 de 3/);
    await click('.resume-roda');
    assert.equal(await open(), false);
    await touch(opener);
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

  await t.test('nova favorita recusa raízes, preserva os dados e dá espaço a um título longo', async () => {
    const roots = ['https://www.cifraclub.com.br/', 'https://tabs.ultimate-guitar.com/?q=faixa#letra'];
    const save = async url => {
      await setValue('#favorite-url', url);
      await click('.favorite-form button[type="submit"]');
    };
    await load(320, true);
    await filter(search.title);
    await touch(play);
    await click(`${favoriteDetails} summary`);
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
    await click(`${favoriteDetails} summary`);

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
    await touch(opener);
    await click(`${favoriteDetails} summary`);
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
    const {root} = await command('DOM.getDocument');
    const {nodeId} = await command('DOM.querySelector', {nodeId: root.nodeId, selector: '[aria-label="Arquivo de backup"]'});
    await command('DOM.setFileInputFiles', {nodeId, files: [file]});
    await until(() => text('#backup-summary'), 'Prévia do backup legado');
    await click('.backup-replace summary');
    await click('.backup-replace button');
    assert.match(await text('#repertoire-backup .form-feedback'), /Backup restaurado/);
    await load(900, false, false);
    await click('nav button:nth-child(3)');
    await click('.track-row .track');
    assert.equal(await href('.selected .saved-chart'), legacy.favoriteUrl);
    assert.equal(await text('.selected-meta .tag'), legacy.status);
  });

  await t.test('Revisar orienta classificar ou ajustar filtros conforme o repertório', async () => {
    await load(1440, false);
    await filter(catalog.title);
    await click('.home-action-review');
    assert.match(await text('.message'), /Use Tocar agora ou altere o domínio de uma faixa/);

    await click(play);
    await click('.track-extras:has(.groups) summary');
    await setValue('.track-extras:has(.groups) select', 'Aprendendo');
    await filter(favorite.title);
    await click('.home-action-review');
    assert.match(await text('.message'), /Ajuste os filtros para revisar/);

    await filter('');
    await click('.home-action-review');
    assert.equal(await text(title), catalog.title);
    assert.equal(await text('.message'), undefined);
    await click('.performance-actions button:last-child');
    assert.match(await text('.selected [role="status"]'), /única faixa elegível/);
    await filter(favorite.title);
    await click('.performance-actions button:last-child');
    assert.match(await text('.selected [role="status"]'), /Ajuste os filtros ou classifique seu repertório/);
  });
  assert.deepEqual(errors, []);
});

async function until(check, message) {
  for (let attempt = 0; attempt < 75; attempt++) {
    const result = await check();
    if (result) return result;
    await delay(40);
  }
  assert.fail(message);
}
