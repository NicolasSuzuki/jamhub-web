import assert from 'node:assert/strict';
import {readdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {test} from 'node:test';
import {newSong} from '../src/domain.ts';
import {startChromePreview, until} from './chrome-preview.mjs';

const key = 'jamhub:v1:songs';
const recoveryPrefix = 'jamhub:recovery:';
const backupInput = '[aria-label="Arquivo de backup"]';
const csvInput = '[aria-label="Arquivo CSV da playlist"]';
const libraryNav = 'nav button:nth-child(3)';
const backupPanel = '#repertoire-backup';
const favoriteUrl = 'https://www.cifraclub.com.br/artista/faixa/';
const recovered = {...newSong('Faixa do backup', 'Artista sintético', 'Roteiro'), status: 'Aprendendo',
  groups: ['Emo e Rock'], lastPlayed: '2026-12-02T12:00:00.000Z', favoriteUrl};
const practice = {kind: 'practice', songId: recovered.id,
  localDate: '2026-12-02', recordedAt: recovered.lastPlayed};
const backup = version => JSON.stringify({format: 'jamhub-backup', version, songs: [recovered],
  ...(version === 2 ? {events: [practice]} : {})});

test('recuperação, identificação de backup e reimportação na prévia', {timeout: 45_000}, async t => {
  const {origin, profile, command, evaluate, chooseFile, setValue, click, text, focusIs, errors} = await startChromePreview(t);
  const fixture = async (name, contents) => {
    const path = join(profile, name);
    await writeFile(path, contents);
    return path;
  };
  const v1 = await fixture('legado-v1.json', backup(1));
  const v2 = await fixture('ensaio-v2.json', backup(2));
  const raw = ' \uFEFF{\r\n texto corrompido ' + String.fromCharCode(0xd800);
  const readRaw = () => evaluate(key => window.readUnblocked(key), key);
  const copies = () => evaluate(prefix => Object.keys(localStorage).filter(key => key.startsWith(prefix))
    .map(key => localStorage.getItem(key)), recoveryPrefix);
  const failWrite = kind => evaluate(kind => {window.writeFailure = kind;}, kind);

  await command('Page.addScriptToEvaluateOnNewDocument', {source: `
    const storageKey = ${JSON.stringify(key)};
    const originalGet = Storage.prototype.getItem;
    const originalSet = Storage.prototype.setItem;
    const options = new URLSearchParams(location.search);
    if (options.has('seed')) {
      localStorage.clear();
      if (options.has('value')) localStorage.setItem(storageKey, JSON.parse(options.get('value')));
    }
    // Used with CDP fixtures only, in a fresh profile.
    window.readUnblocked = key => originalGet.call(localStorage, key);
    Storage.prototype.getItem = function (key) {
      if (this === localStorage && options.has('block') && key === storageKey) throw new DOMException('Teste', 'SecurityError');
      return originalGet.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && (window.writeFailure === 'copy' && key.startsWith(${JSON.stringify(recoveryPrefix)}) ||
        window.writeFailure === 'replacement' && key === storageKey)) throw new DOMException('Teste', 'QuotaExceededError');
      originalSet.call(this, key, value);
    };
  `});

  let loadId = 0;
  async function load(width, {seed, blocked = false} = {}) {
    await command('Emulation.setDeviceMetricsOverride', {width, height: 760, deviceScaleFactor: 1, mobile: width <= 700});
    const options = new URLSearchParams({test: String(++loadId)});
    if (seed !== undefined) {
      options.set('seed', '');
      if (seed !== null) options.set('value', JSON.stringify(seed));
    }
    if (blocked) options.set('block', '');
    const url = `${origin}/?${options}`;
    const {errorText} = await command('Page.navigate', {url});
    assert.equal(errorText, undefined);
    await until(() => evaluate(url => location.href === url && Boolean(document.querySelector('main h1')), url),
      'Página do JamHub carregou');
  }
  async function openBackup() {
    await click(libraryNav);
    if (await evaluate(() => document.querySelector('#library-tools').hidden)) await click('.library-tools-toggle');
    await until(() => evaluate(() => !document.querySelector('#library-tools').hidden), 'Ferramentas abertas');
    await evaluate(() => {document.querySelector('#repertoire-backup').closest('details').open = true;});
  }
  async function chooseBackup(path, filename) {
    await chooseFile(backupInput, path);
    await until(async () => await text('#backup-file-name strong') === filename, `Prévia de ${filename}`);
  }
  async function confirmReplacement() {
    await click('.backup-review .backup-replace summary');
    await click('.backup-review .backup-replace button');
  }

  for (const [version, width, path, filename] of [[1, 320, v1, 'legado-v1.json'], [2, 390, v2, 'ensaio-v2.json']]) {
    await t.test(`recupera backup v${version} a ${width} px e permite editar após recuperar`, async () => {
      await load(width, {seed: raw});
      assert.match(await text('main section p'), /biblioteca local está corrompida/);
      await click('main .backup-controls button');
      assert.match(await text('#backup-storage-state'), /corrompida/);
      assert.equal(await text(`${backupPanel} .backup-controls button`), undefined);
      await chooseBackup(path, filename);
      assert.equal(await focusIs('.backup-review h3'), true);
      const summary = await text('#backup-summary');
      assert.match(summary, /Músicas no arquivo: 1/);
      assert.match(summary, new RegExp(`Registros de atividade no arquivo: ${version - 1}`));
      assert.doesNotMatch(summary, /biblioteca atual/);
      assert.equal(await text('#backup-merge'), undefined);

      await click('.backup-review > .controls button');
      assert.equal(await text('#backup-file-name'), undefined);
      assert.equal(await focusIs(backupInput), true);
      assert.equal(await readRaw(), raw);
      assert.deepEqual(await copies(), []);
      await chooseBackup(path, filename);
      assert.equal(await evaluate(() => document.querySelector('.backup-review details').open), false);
      await confirmReplacement();
      assert.match(await text(`${backupPanel} .form-feedback`), /Backup restaurado.*cópia dos dados originais foi guardada/);
      assert.deepEqual(await copies(), [raw]);
      assert.deepEqual(JSON.parse(await readRaw()).events, version === 2 ? [practice] : []);
      await click('.track-row .track');
      assert.equal(await evaluate(() => document.querySelector('.selected .saved-chart').href), favoriteUrl);
      await click('.track-extras:has(.groups) summary');
      await setValue('.track-extras:has(.groups) select', 'Dominada');
      assert.equal(await text('.selected-meta .tag'), 'Dominada');

      await load(width);
      await click('nav button:nth-child(4)');
      assert.match(await text('[aria-labelledby="evolution-history"]'), /Aprendendo → Dominada/);
      assert.equal(await evaluate(() => document.querySelectorAll('[aria-labelledby="evolution-history"] li').length), version);
      await openBackup();
      await click('.backup-copies summary');
      await command('Page.setDownloadBehavior', {behavior: 'allow', downloadPath: profile});
      const previousFiles = new Set(await readdir(profile));
      await click('.backup-copies button');
      const copy = await until(async () => (await readdir(profile)).find(name =>
        !previousFiles.has(name) && name.startsWith('jamhub-backup-copia-original-') && name.endsWith('.json')),
      'Download da cópia original');
      assert.deepEqual(JSON.parse(await readFile(join(profile, copy), 'utf8')),
        {format: 'jamhub-recovery-copy', dadosOriginais: raw});
      if (version === 2) {
        await click(`${backupPanel} .backup-controls button`);
        const name = await until(async () => (await readdir(profile)).find(name =>
          /^jamhub-backup-\d{4}-\d\d-\d\d\.json$/.test(name)), 'Download do backup normal');
        const exported = JSON.parse(await readFile(join(profile, name), 'utf8'));
        assert.equal(exported.version, 3);
        assert.deepEqual(exported.songs, [{...recovered, status: 'Dominada'}]);
        assert.equal(exported.events.length, 2);
      }
    });
  }

  await t.test('impede substituir com leitura bloqueada, alteração do original ou falha de gravação', async () => {
    await load(390, {seed: raw, blocked: true});
    await openBackup();
    assert.match(await text('#backup-storage-state'), /inacessível.*recarregue/);
    assert.equal(await evaluate(selector => document.querySelector(selector).disabled, backupInput), true);
    assert.equal(await readRaw(), raw);
    assert.deepEqual(await copies(), []);

    await load(390, {seed: raw});
    await openBackup();
    await chooseBackup(v2, 'ensaio-v2.json');
    const newer = '{original mudou';
    await evaluate((key, newer) => localStorage.setItem(key, newer), key, newer);
    await confirmReplacement();
    assert.match(await text(`${backupPanel} .form-feedback`), /mudaram desde a prévia/);
    assert.equal(await readRaw(), newer);
    assert.deepEqual(await copies(), []);

    await load(390, {seed: raw});
    await openBackup();
    for (const [kind, message, expectedCopies] of [['copy', /guardar e conferir uma cópia/, []],
      ['replacement', /cópia dos dados originais foi guardada/, [raw]]]) {
      await chooseBackup(v2, 'ensaio-v2.json');
      await failWrite(kind);
      await confirmReplacement();
      assert.match(await text(`${backupPanel} .form-feedback`), message);
      assert.equal(await readRaw(), raw);
      assert.deepEqual(await copies(), expectedCopies);
    }
    await failWrite(undefined);
    await chooseBackup(v2, 'ensaio-v2.json');
    await confirmReplacement();
    assert.match(await text(`${backupPanel} .form-feedback`), /Backup restaurado/);
    assert.deepEqual(await copies(), [raw]);
  });

  await t.test('distingue nomes com totais iguais e descarta seleções inválidas, canceladas ou atrasadas', async () => {
    const firstName = 'backup-' + 'a'.repeat(100) + '.json';
    const secondName = 'backup-' + 'b'.repeat(100) + '.json';
    const first = await fixture(firstName, backup(2));
    const second = await fixture(secondName, backup(2));
    const invalid = await fixture('invalido.json', '{');
    const slow = await fixture('lento.json', backup(2));
    for (const width of [320, 390]) {
      await load(width, {seed: '[]'});
      await openBackup();
      await chooseBackup(first, firstName);
      const summary = await text('#backup-summary');
      assert.match(summary, /Músicas na biblioteca atual: 0/);
      assert.equal(await focusIs('.backup-review h3'), true);
      assert.equal(await evaluate(() => document.querySelector('.backup-review h3').getAttribute('aria-describedby')), 'backup-file-name');
      await chooseBackup(second, secondName);
      assert.equal(await text('#backup-summary'), summary);
      assert.equal(await evaluate(() => document.documentElement.scrollWidth === innerWidth), true);
      await evaluate(selector => document.querySelector(selector).dispatchEvent(new Event('cancel', {bubbles: true})), backupInput);
      assert.equal(await text('#backup-file-name'), undefined);
    }
    await chooseBackup(first, firstName);
    await chooseFile(backupInput, invalid);
    await until(() => text(`${backupPanel} .form-feedback[role="alert"]`), 'Erro do backup inválido');
    assert.equal(await text('#backup-file-name'), undefined);
    assert.equal(await readRaw(), '[]');

    await evaluate(() => {
      const read = File.prototype.text;
      File.prototype.text = function () {
        if (this.name !== 'lento.json') return read.call(this);
        return new Promise(resolve => {
          window.finishSlowRead = async () => resolve(await read.call(this));
        });
      };
    });
    await chooseFile(backupInput, slow);
    await until(() => text('.backup-reading button'), 'Leitura atrasada começou');
    await chooseBackup(second, secondName);
    await evaluate(() => window.finishSlowRead());
    assert.equal(await text('#backup-file-name strong'), secondName);
    await chooseFile(backupInput, slow);
    await until(() => text('.backup-reading button'), 'Nova leitura atrasada começou');
    assert.equal(await text('#backup-file-name'), undefined);
    await click('.backup-reading button');
    await evaluate(() => window.finishSlowRead());
    assert.equal(await text('#backup-file-name'), undefined);
    assert.equal(await focusIs(backupInput), true);

    await chooseBackup(second, secondName);
    await evaluate((key, raw) => localStorage.setItem(key, raw), key, raw);
    await confirmReplacement();
    assert.match(await text(`${backupPanel} .form-feedback`), /ficou ilegível.*Recarregue/);
    assert.equal(await readRaw(), raw);
    assert.deepEqual(await copies(), []);
  });

  await t.test('carrega o demo e reimporta um CSV menor sem remover músicas ou progresso', async () => {
    await load(320, {seed: null});
    await click('.onboarding-actions .primary');
    assert.equal(JSON.parse(await readRaw()).songs.length, 39);
    await load(320, {seed: null});
    await click(libraryNav);
    await click('.data-tools:has(#playlist-import) summary');
    assert.match(await text('#csv-import-help'), /adiciona faixas e preserva as músicas anteriores e seu progresso/);
    assert.equal(await evaluate(selector => document.querySelector(selector).getAttribute('aria-describedby'), csvInput), 'csv-import-help');
    await setValue('#playlist-name', 'Playlist do teste');
    const full = await fixture('duas-faixas.csv', 'Título;Artista\r\nFaixa A;Artista A\r\nFaixa B;Artista B\r\n');
    const part = await fixture('uma-faixa.csv', 'Título;Artista\r\nFaixa B;Artista B\r\n');
    await chooseFile(csvInput, full);
    await until(() => evaluate(() => Boolean(document.querySelector('.csv-review'))), 'Prévia CSV disponível');
    await evaluate(() => [...document.querySelectorAll('.csv-review button')].find(button => button.textContent.trim() === 'Confirmar importação').click());
    await until(async () => JSON.parse(await readRaw())?.songs.length === 2, 'CSV inicial importado');
    await click('.track-row .track');
    await click('.performance-actions button');
    await click('.track-extras:has(.groups) summary');
    await setValue('.track-extras:has(.groups) select', 'Dominada');
    await click('.track-extras:has(.favorite-form) summary');
    await setValue('#favorite-url', favoriteUrl);
    await click('.favorite-form button[type="submit"]');
    const before = JSON.parse(await readRaw());
    assert.equal(before.songs[0].favoriteUrl, favoriteUrl);
    assert.equal(before.songs[0].status, 'Dominada');
    assert.equal(before.events.length, 2);
    await chooseFile(csvInput, part);
    await until(() => evaluate(() => Boolean(document.querySelector('.csv-review'))), 'Prévia CSV disponível');
    await evaluate(() => [...document.querySelectorAll('.csv-review button')].find(button => button.textContent.trim() === 'Confirmar importação').click());
    await until(async () => (await text('.message'))?.includes('0 novas músicas'), 'CSV menor reimportado');
    await load(320);
    assert.deepEqual(JSON.parse(await readRaw()), before);
    await click(libraryNav);
    assert.equal(await evaluate(() => document.querySelectorAll('.track-row').length), 2);
  });

  assert.deepEqual(errors, []);
});
