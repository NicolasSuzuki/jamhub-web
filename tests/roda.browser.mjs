import assert from 'node:assert/strict';
import {readFile, readdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {test} from 'node:test';
import {newSong} from '../src/domain.ts';
import {legacyGroups} from '../src/groups.ts';
import {startChromePreview, until} from './chrome-preview.mjs';

const libraryKey = 'jamhub:v1:songs';
const rodaKey = 'jamhub:v1:roda';
const favoriteUrl = 'https://www.cifraclub.com.br/artista/faixa/';
const tracks = ['Abertura', 'Segunda', 'Terceira', 'Quarta', 'Final'].map(title =>
  ({...newSong(title, 'Artista de teste', 'Roteiro'), favoriteUrl}));
const roda = '.home-action-roda';
const next = '.roda-footer .primary';
const config = '.roda-config-dialog[open]';
const confirmRoda = config + ' .primary';
const end = '.end-roda';
const title = '#selected-track-title';
const position = '.roda-progress p > strong';
const backupInput = '[aria-label="Arquivo de backup"]';

test('retomada persistente do Modo roda na prévia', {timeout: 45_000}, async t => {
  const {origin, profile, command, chooseFile, evaluate, click, text, errors} = await startChromePreview(t);
  const sample = {version: 2, songs: tracks, events: []};
  const demo = JSON.parse(await readFile(new URL('../examples/repertoire-default.json', import.meta.url), 'utf8')).songs;
  let loadNumber = 0;
  await command('Page.addScriptToEvaluateOnNewDocument', {source: `
    const parameters = new URLSearchParams(location.search);
    const queue = ${JSON.stringify(rodaKey)};
    const library = ${JSON.stringify(libraryKey)};
    const {getItem, setItem, removeItem} = Storage.prototype;
    if (parameters.has('seed') && !sessionStorage.getItem(location.search)) {
      localStorage.clear();
      localStorage.setItem(library, ${JSON.stringify(JSON.stringify(sample))});
      sessionStorage.setItem(location.search, 'seeded');
    }
    Storage.prototype.getItem = function (key) {
      if (parameters.has('blocked') && key.startsWith(queue)) throw new DOMException('Teste', 'SecurityError');
      return getItem.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (window.writeFailure === 'roda' && key.startsWith(queue) || window.writeFailure === 'library' && key === library) {
        throw new DOMException('Teste', 'QuotaExceededError');
      }
      setItem.call(this, key, value);
    };
    Storage.prototype.removeItem = function (key) {
      if (window.failRemove && key.startsWith(queue)) throw new DOMException('Teste', 'SecurityError');
      removeItem.call(this, key);
    };
    window.rodaVisit = crypto.getRandomValues(new Uint32Array(1))[0];
    document.addEventListener('click', event => {
      const link = event.target.closest('.selected .saved-chart');
      if (!link) return;
      window.chartDestination = link.href;
      link.href = 'about:blank';
    });
  `});

  async function openPage({width = 1440, seed = false, blocked = false} = {}) {
    await command('Emulation.setDeviceMetricsOverride', {width, height: 844, deviceScaleFactor: 1, mobile: width < 700});
    const url = `${origin}/?roda-test=${++loadNumber}${seed ? '&seed' : ''}${blocked ? '&blocked' : ''}`;
    const {errorText} = await command('Page.navigate', {url});
    assert.equal(errorText, undefined);
    await until(() => evaluate((url, roda) => location.href === url && Boolean(document.querySelector(roda)), url, roda), 'Início carregado');
  }

  async function reloadOnClick(selector) {
    const visit = await evaluate(() => window.rodaVisit);
    await evaluate(selector => {
      document.querySelector(selector).click();
      location.reload();
    }, selector);
    await until(() => evaluate((visit, roda) => window.rodaVisit !== visit && Boolean(document.querySelector(roda)),
      visit, roda), 'Página recarregada após o clique');
  }

  const configOpen = () => evaluate(selector => Boolean(document.querySelector(selector)), config);
  async function openRoda(clickInPage, isConfigOpen, fresh) {
    await clickInPage(roda);
    if (fresh) {
      await until(isConfigOpen, 'Configuração da nova roda aberta');
      await clickInPage(confirmRoda);
    }
    await until(async () => !await isConfigOpen(), 'Configuração fechada');
  }
  const startNewRoda = () => openRoda(click, configOpen, true);
  const resumeRoda = () => openRoda(click, configOpen, false);
  const queue = () => evaluate(key => {
    const sessionId = localStorage.getItem(key);
    if (localStorage.getItem(`${key}:ativa:${sessionId}`) === null) return null;
    const raw = localStorage.getItem(`${key}:fila:${sessionId}`);
    if (!raw) return null;
    const snapshot = JSON.parse(raw);
    const prefix = `${key}:progresso:${sessionId}:`;
    const progress = Object.keys(localStorage).filter(name => name.startsWith(prefix)).map(name => Number(name.slice(prefix.length)));
    const ordinal = Math.max(snapshot.positions[snapshot.index], ...progress);
    return {...snapshot, index: snapshot.positions.findIndex(position => position >= ordinal)};
  }, rodaKey);
  const library = () => evaluate(key => localStorage.getItem(key), libraryKey);
  const step = async (track, label) => {
    await until(async () => await text(title) === track, `Ficha de ${track}`);
    assert.equal(await text(position), label);
  };
  async function openDemo(songs = demo) {
    await openPage({seed: true});
    await evaluate((key, songs) => localStorage.setItem(key, JSON.stringify({version: 2, songs, events: []})), libraryKey, songs);
    await openPage();
  }

  async function openPeer() {
    const url = `${origin}/?roda-peer=${++loadNumber}`;
    await command('Runtime.evaluate', {expression: `window.rodaPeer = window.open(${JSON.stringify(url)}, '_blank')`, userGesture: true});
    await until(() => evaluate((url, roda) => window.rodaPeer?.location.href === url &&
      Boolean(window.rodaPeer.document.querySelector(roda)), url, roda), 'A segunda aba carregou');
  }
  const peerClick = selector => evaluate(selector => window.rodaPeer.document.querySelector(selector).click(), selector);
  const peerConfigOpen = () => evaluate(selector => Boolean(window.rodaPeer.document.querySelector(selector)), config);
  const peerText = selector => evaluate(selector => window.rodaPeer.document.querySelector(selector)?.textContent.trim(), selector);
  const closePeer = () => evaluate(() => window.rodaPeer?.close());
  async function removeExamples() {
    if (!await evaluate(() => document.querySelector('nav button:nth-child(3)').getAttribute('aria-current') === 'page')) {
      await click('nav button:nth-child(3)');
    }
    if (!await evaluate(() => document.querySelector('.data-tools').open)) await click('.data-tools > summary');
    if (await text('.demo-management > button')) await click('.demo-management > button');
    await click('.demo-management .controls button:last-child');
  }
  async function readdExamples() {
    await click('nav button:first-child');
    await evaluate(() => [...document.querySelectorAll('main button')].find(button =>
      /Experimentar com músicas de exemplo/.test(button.textContent)).click());
  }

  await t.test('remover o demo em outra aba invalida a roda antes de recarregar o mesmo repertório', async () => {
    await openDemo();
    await openPeer();
    try {
      await openRoda(peerClick, peerConfigOpen, true);
      await until(async () => await peerText(position) === '1 de 39', 'A segunda aba iniciou a roda');
      await peerClick(next);
      await until(async () => await peerText(position) === '2 de 39', 'A segunda aba avançou');
      await removeExamples();
      assert.equal(JSON.parse(await library()).songs.length, 0);
      await peerClick(next);
      await until(async () => /O repertório mudou em outra aba/.test(await peerText('.form-feedback.error')),
        'A aba com o repertório antigo foi instruída a recarregar');
      await readdExamples();
      assert.equal(JSON.parse(await library()).songs.length, 39);
      await openPage();
      assert.equal(await text(roda), 'Modo roda');
    } finally {
      await closePeer();
    }
  });

  await t.test('uma aba desatualizada não apaga um avanço nem recria a roda encerrada', async () => {
    await openPage({seed: true});
    await startNewRoda();
    await click(next);
    await openPeer();
    try {
      await openRoda(peerClick, peerConfigOpen, false);
      await until(async () => await peerText(position) === '2 de 5', 'A segunda aba retomou a roda');
      await click(next);
      await peerClick(end);
      await until(async () => /A roda mudou em outra aba/.test(await peerText('.selected .form-feedback.error')),
        'O encerramento desatualizado foi recusado');
      assert.equal((await queue()).index, 2);
      await openRoda(peerClick, peerConfigOpen, false);
      await until(async () => await peerText(position) === '3 de 5', 'A segunda aba retomou o novo avanço');

      await click(end);
      assert.equal(await queue(), null);
      await peerClick(next);
      await until(async () => /A roda foi encerrada em outra aba/.test(await peerText('.selected .form-feedback.error')),
        'O avanço desatualizado foi recusado');
      assert.equal(await queue(), null);
      await openPage();
      assert.equal(await text(roda), 'Modo roda');
    } finally {
      await closePeer();
    }
  });

  await t.test('encerramento entre a leitura e a gravação invalida o avanço que já estava em andamento', async () => {
    await openPage({seed: true});
    await startNewRoda();
    await openPeer();
    try {
      await openRoda(peerClick, peerConfigOpen, false);
      await until(async () => await peerText(position) === '1 de 5', 'A segunda aba retomou a mesma faixa');
      await evaluate((key, end) => {
        const {getItem, setItem, removeItem} = Storage.prototype;
        const id = getItem.call(localStorage, key);
        const marker = `${key}:ativa:${id}`;
        const view = `${key}:fila:${id}`;
        const progress = `${key}:progresso:${id}:1`;
        window.overlap = {closedBeforeWrite: false, lateWrite: false, staleCheckpoint: null};
        let injected = false;
        Storage.prototype.getItem = function (target) {
          const value = getItem.call(this, target);
          if (!injected && target === view) {
            injected = true;
            window.rodaPeer.document.querySelector(end).click();
            window.overlap.closedBeforeWrite = getItem.call(this, marker) === null;
          }
          return value;
        };
        Storage.prototype.setItem = function (target, value) {
          if (target === progress) window.overlap.lateWrite = window.overlap.closedBeforeWrite && value === '1';
          setItem.call(this, target, value);
        };
        Storage.prototype.removeItem = function (target) {
          if (target === progress && window.overlap.lateWrite) {
            window.overlap.staleCheckpoint = getItem.call(this, target);
            throw new DOMException('Teste: não remove a gravação atrasada', 'SecurityError');
          }
          removeItem.call(this, target);
        };
      }, rodaKey, end);
      await click(next);
      assert.deepEqual(await evaluate(() => window.overlap), {closedBeforeWrite: true, lateWrite: true, staleCheckpoint: '1'});
      await until(async () => await peerText(roda) === 'Modo roda', 'A segunda aba confirmou o encerramento');
      assert.match(await text('.selected .form-feedback.error'), /A roda foi encerrada em outra aba/);
      assert.equal(await queue(), null);
      await closePeer();
      await openPage();
      assert.equal(await text(roda), 'Modo roda');
    } finally {
      await closePeer();
    }
  });

  for (const startsAnother of [false, true]) {
    await t.test(startsAnother ? 'avanço pausado da sessão antiga não altera a nova sessão' :
      'dois avanços confirmados prevalecem sobre um avanço pausado na primeira posição', async () => {
      await openPage({seed: true});
      await startNewRoda();
      const url = `${origin}/?roda-isolada=${++loadNumber}`;
      const {targetId} = await command('Target.createTarget', {url});
      const {sessionId} = await command('Target.attachToTarget', {targetId, flatten: true});
      const peerEvaluate = async (fn, ...args) => {
        const result = await command('Runtime.evaluate', {
          expression: `(${fn})(...${JSON.stringify(args)})`, returnByValue: true,
        }, sessionId);
        if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
        return result.result.value;
      };
      const isolatedClick = selector => peerEvaluate(selector => document.querySelector(selector).click(), selector);
      const isolatedText = selector => peerEvaluate(selector => document.querySelector(selector)?.textContent.trim(), selector);
      const pausedKey = 'jamhub:test:roda-pausada';
      let delayed;
      try {
        await command('Emulation.setDeviceMetricsOverride', {width: 1440, height: 844, deviceScaleFactor: 1, mobile: false}, sessionId);
        await until(() => isolatedText(roda), 'A aba independente carregou');
        await openRoda(isolatedClick, () => peerEvaluate(() => Boolean(document.querySelector('.roda-config-dialog[open]'))), false);
        await until(async () => await isolatedText(position) === '1 de 5', 'A segunda aba retomou a primeira faixa');
        await command('Debugger.enable');
        const original = await evaluate((key, pausedKey) => {
          const {getItem, setItem} = Storage.prototype;
          const id = getItem.call(localStorage, key);
          const view = `${key}:fila:${id}`;
          const lateProgress = `${key}:progresso:${id}:1`;
          let triggered = false;
          window.lateProgressWritten = false;
          Storage.prototype.getItem = function (target) {
            const stored = getItem.call(this, target);
            if (target === view && !triggered) {
              triggered = true;
              setItem.call(this, pausedKey, '1');
              debugger;
            }
            return stored;
          };
          Storage.prototype.setItem = function (target, value) {
            if (target === lateProgress) window.lateProgressWritten = true;
            setItem.call(this, target, value);
          };
          return id;
        }, rodaKey, pausedKey);
        delayed = click(next);
        await until(() => peerEvaluate(key => localStorage.getItem(key), pausedKey), 'O primeiro avanço leu a posição e pausou');
        if (startsAnother) {
          await isolatedClick(end);
          await until(async () => await isolatedText(roda) === 'Modo roda', 'A sessão antiga foi encerrada');
          await openRoda(isolatedClick, () => peerEvaluate(() => Boolean(document.querySelector('.roda-config-dialog[open]'))), true);
          await until(async () => await isolatedText(position) === '1 de 5', 'A nova sessão foi iniciada');
        }
        await isolatedClick(next);
        await until(async () => await isolatedText(position) === '2 de 5', 'O primeiro avanço da segunda aba foi salvo');
        if (!startsAnother) {
          await isolatedClick(next);
          await until(async () => await isolatedText(position) === '3 de 5', 'O segundo avanço da segunda aba foi salvo');
        }
        const latest = await peerEvaluate(key => localStorage.getItem(key), rodaKey);
        assert.equal(latest === original, !startsAnother);
        await command('Debugger.resume');
        await delayed;
        assert.equal(await evaluate(() => window.lateProgressWritten), true);
        await openPage();
        await resumeRoda();
        await step(startsAnother ? 'Segunda' : 'Terceira', startsAnother ? '2 de 5' : '3 de 5');
        assert.equal(await evaluate(key => localStorage.getItem(key), rodaKey), latest);
      } finally {
        await command('Debugger.disable').catch(() => {});
        await delayed?.catch(() => {});
        await command('Target.closeTarget', {targetId});
      }
    });
  }

  await t.test('avanço que se sobrepõe à gravação da remoção parcial é mantido na fila restante', async () => {
    const retained = tracks.slice(0, 2);
    await openDemo([demo[0], ...retained, ...demo.slice(1)]);
    await openPeer();
    try {
      await openRoda(peerClick, peerConfigOpen, true);
      await until(async () => await peerText(position) === '1 de 41', 'A segunda aba iniciou a roda mista');
      await peerClick(next);
      await until(async () => await peerText(title) === retained[0].title, 'A roda chegou à primeira faixa que permanece');
      await evaluate((key, next) => {
        const setItem = Storage.prototype.setItem;
        let triggered = false;
        Storage.prototype.setItem = function (target, value) {
          if (!triggered && target === key) {
            triggered = true;
            window.rodaPeer.document.querySelector(next).click();
          }
          setItem.call(this, target, value);
        };
      }, libraryKey, next);
      await removeExamples();
      assert.deepEqual(JSON.parse(await library()).songs, retained);
      await openPage();
      await resumeRoda();
      await step(retained[1].title, '2 de 2');
    } finally {
      await closePeer();
    }
  });

  await t.test('remoção parcial preserva a posição seguinte e pode ser repetida quando a cópia falha', async () => {
    const retained = tracks.slice(0, 2);
    await openDemo([...demo, ...retained]);
    await openPeer();
    try {
      await openRoda(peerClick, peerConfigOpen, true);
      await until(async () => await peerText(position) === '1 de 41', 'A segunda aba iniciou a roda mista');
      await peerClick(next);
      await until(async () => await peerText(position) === '2 de 41', 'A segunda aba avançou na roda mista');

      const before = await library();
      await evaluate(() => {window.writeFailure = 'roda';});
      await removeExamples();
      assert.match(await text('main .message'), /Não foi possível preservar a roda/);
      assert.equal(await library(), before);
      assert.equal((await queue()).index, 1);

      await evaluate(() => {window.writeFailure = undefined;});
      await removeExamples();
      assert.deepEqual(JSON.parse(await library()).songs, retained);
      await openPage();
      assert.match(await text(roda), /Retomar roda.*Faixa 1 de 2/s);
      await resumeRoda();
      await step(retained[0].title, '1 de 2');
      await click(next);
      await step(retained[1].title, '2 de 2');
    } finally {
      await closePeer();
    }
  });

  await t.test('a roda do demo removido não volta mesmo com a exclusão da chave bloqueada', async () => {
    await openDemo();
    await startNewRoda();
    await click(next);
    await evaluate(() => {window.failRemove = true;});
    await removeExamples();
    assert.equal(JSON.parse(await library()).songs.length, 0);
    assert.equal((await queue()).index, 1);
    await readdExamples();
    await openPage();
    assert.equal(await text(roda), 'Modo roda');
  });

  await t.test('recarrega imediatamente, reabre e segue a ordem original de cinco faixas', async () => {
    await openPage({width: 390, seed: true});
    await click(roda);
    await until(configOpen, 'Configuração da roda antes da gravação');
    assert.equal(await queue(), null);
    await reloadOnClick(confirmRoda);
    assert.match(await text(roda), /Retomar roda.*Faixa 1 de 5/s);
    await resumeRoda();
    await click(next);
    await reloadOnClick(next);
    assert.match(await text(roda), /Retomar roda.*Faixa 3 de 5/s);
    await resumeRoda();
    await step('Terceira', '3 de 5');

    const {targetInfos: previous} = await command('Target.getTargets');
    await command('Runtime.evaluate', {expression: "document.querySelector('.selected .saved-chart').click()", userGesture: true});
    assert.equal(await evaluate(() => window.chartDestination), favoriteUrl);
    const opened = await until(async () => {
      const {targetInfos} = await command('Target.getTargets');
      return targetInfos.find(target => target.type === 'page' && target.url === 'about:blank' &&
        !previous.some(tab => tab.targetId === target.targetId));
    }, 'O atalho abriu uma nova aba');
    await command('Target.closeTarget', {targetId: opened.targetId});
    const {targetInfo} = await command('Target.getTargetInfo');
    await command('Target.activateTarget', {targetId: targetInfo.targetId});
    await step('Terceira', '3 de 5');

    const saved = JSON.parse(await library());
    await evaluate((key, saved) => localStorage.setItem(key, JSON.stringify(saved)), libraryKey,
      {...saved, songs: [...saved.songs].reverse()});
    await command('Page.navigate', {url: 'about:blank'});
    await openPage();
    assert.match(await text(roda), /Retomar roda.*Faixa 3 de 5/s);
    await resumeRoda();
    await step('Terceira', '3 de 5');
    await click(next);
    await step('Quarta', '4 de 5');
    assert.deepEqual((await queue()).ids, tracks.map(track => track.id));
    assert.deepEqual(JSON.parse(await library()).events, []);
    await reloadOnClick(end);
    assert.equal(await text(roda), 'Modo roda');
    assert.equal(await queue(), null);
  });

  await t.test('descarta um snapshot inválido e avança após remover a faixa atual', async () => {
    await openPage({seed: true});
    await evaluate(key => localStorage.setItem(key, '{'), rodaKey);
    await openPage();
    assert.equal(await text(roda), 'Modo roda');
    await startNewRoda();
    await click(next);
    await click(next);
    const saved = JSON.parse(await library());
    await evaluate((key, saved) => localStorage.setItem(key, JSON.stringify(saved)), libraryKey,
      {...saved, songs: [tracks[4], tracks[1], tracks[3]]});
    await openPage();
    assert.match(await text(roda), /Retomar roda.*Faixa 2 de 3/s);
    await resumeRoda();
    await step('Quarta', '2 de 3');
    await click(next);
    await step('Final', '3 de 3');
    assert.equal(await text(next), 'Concluir roda');
    await reloadOnClick(next);
    assert.equal(await text(roda), 'Modo roda');
    assert.equal(await queue(), null);
  });

  await t.test('falhas na chave da roda preservam a biblioteca e permitem nova tentativa', async () => {
    await openPage({seed: true});
    await startNewRoda();
    await evaluate(() => {window.writeFailure = 'roda';});
    await click(next);
    await step('Segunda', '2 de 5');
    assert.match(await text('.selected .form-feedback.error'), /Não foi possível salvar a posição/);
    assert.equal((await queue()).index, 0);
    await click('.roda-footer button:first-child');
    assert.equal(JSON.parse(await library()).events.length, 1);
    await openPage({blocked: true});
    assert.equal(await text(roda), 'Modo roda');
    assert.match(await text('main > .form-feedback.error'), /Não foi possível ler a roda salva/);
    await openPage();
    await resumeRoda();
    await step('Abertura', '1 de 5');
    await evaluate(() => {window.failRemove = true;});
    await click(end);
    assert.match(await text('.selected .form-feedback.error'), /Não foi possível apagar a roda salva/);
    await step('Abertura', '1 de 5');
    await evaluate(() => {window.failRemove = false;});
    await reloadOnClick(end);
    assert.equal(await queue(), null);
    assert.equal(JSON.parse(await library()).events.length, 1);
  });

  await t.test('substituição invalida a roda mesmo com os mesmos IDs e falha ao excluir a chave', async () => {
    await openPage({seed: true});
    await startNewRoda();
    await click(next);
    const before = await library();
    const backupName = 'restaurar-com-mesmos-ids.json';
    const path = join(profile, backupName);
    await writeFile(path, JSON.stringify({format: 'jamhub-backup', ...sample}));
    await click('nav button:nth-child(3)');
    await evaluate(() => {document.querySelector('#repertoire-backup').closest('details').open = true;});

    async function chooseBackup() {
      await chooseFile(backupInput, path);
      await until(async () => await text('#backup-file-name strong') === backupName, 'Prévia do backup');
      await click('.backup-replace summary');
      await click('.backup-replace button');
    }

    await evaluate(() => {window.writeFailure = 'library';});
    await chooseBackup();
    assert.match(await text('#repertoire-backup .form-feedback'), /Não foi possível gravar o backup/);
    assert.match(await text('.resume-roda'), /faixa 2 de 5/);
    assert.equal(await library(), before);
    await evaluate(() => {window.writeFailure = undefined; window.failRemove = true;});
    await chooseBackup();
    assert.match(await text('#repertoire-backup .form-feedback'), /Backup restaurado/);
    assert.equal((await queue()).index, 1);
    const scope = JSON.parse(await library()).rodaScope;
    assert.match(scope, /^[a-f0-9]{32}$/);
    await openPage();
    assert.equal(await text(roda), 'Modo roda');
    await startNewRoda();
    await click(next);
    await click('.roda-footer button:first-child');
    assert.equal(JSON.parse(await library()).rodaScope, scope);
    await openPage();
    assert.match(await text(roda), /Retomar roda.*Faixa 2 de 5/s);
    await click('nav button:nth-child(3)');
    await evaluate(() => {document.querySelector('#repertoire-backup').closest('details').open = true;});
    await command('Page.setDownloadBehavior', {behavior: 'allow', downloadPath: profile});
    await click('#repertoire-backup .backup-controls button');
    const exported = await until(async () => (await readdir(profile)).find(name => /^jamhub-backup-.*\.json$/.test(name)), 'Backup exportado');
    const contents = JSON.parse(await readFile(join(profile, exported), 'utf8'));
    assert.deepEqual(Object.keys(contents).sort(), ['events', 'format', 'groups', 'songs', 'version']);
    assert.equal(contents.version, 3);
    assert.deepEqual(contents.groups, legacyGroups());
    assert.equal(contents.events.length, 1);
  });

  assert.deepEqual(errors, []);
});
