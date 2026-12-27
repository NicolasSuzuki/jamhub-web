import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir, mkdtemp, readFile, realpath, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createServer, preview} from 'vite';

export async function until(check, message) {
  for (let attempt = 0; attempt < 75; attempt++) {
    const result = await check();
    if (result) return result;
    await delay(40);
  }
  assert.fail(message);
}

export async function startChromePreview(t, {port = Number(process.env.JAMHUB_PREVIEW_PORT ?? 0), dev = false} = {}) {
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
    if (dev) await server?.close();
    else server?.httpServer.close();
    assert.equal(dirname(profile), temp);
    await rm(profile, {recursive: true, force: true, maxRetries: 5});
  });

  if (dev) {
    server = await createServer({server: {host: '127.0.0.1', port, strictPort: port !== 0}});
    await server.listen();
  } else server = await preview({preview: {host: '127.0.0.1', port, strictPort: port !== 0}});
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  assert.match(await (await fetch(origin)).text(), /id="root"/);
  browser = spawn(process.env.JAMHUB_CHROME, [
    '--headless=new', '--no-first-run', '--disable-background-networking', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, 'about:blank',
  ], {stdio: 'ignore', windowsHide: true});
  let launchError;
  browserClosed = new Promise(resolve => browser.once('close', resolve));
  browser.on('error', error => {launchError = error;});

  const debuggerPort = await until(async () => {
    if (launchError) throw launchError;
    const portFile = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
    return portFile.split('\n')[0].trim();
  }, 'Chrome iniciou');
  const [page] = await (await fetch(`http://127.0.0.1:${debuggerPort}/json/list`)).json();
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
  function command(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, {resolve, reject});
      socket.send(JSON.stringify({id, method, params, sessionId}));
    });
  }
  async function evaluate(fn, ...args) {
    const result = await command('Runtime.evaluate', {
      expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  }
  async function chooseFile(selector, path) {
    const {root} = await command('DOM.getDocument');
    const {nodeId} = await command('DOM.querySelector', {nodeId: root.nodeId, selector});
    await command('DOM.setFileInputFiles', {nodeId, files: [path]});
  }
  async function setValue(selector, value) {
    await evaluate((selector, value) => {
      const input = document.querySelector(selector);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, value);
      input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', {bubbles: true}));
    }, selector, value);
  }
  async function click(selector) {
    if (await evaluate(selector => Boolean(document.querySelector(selector)?.closest('#library-tools[hidden]')), selector)) {
      await evaluate(() => document.querySelector('.library-tools-toggle').click());
      await until(() => evaluate(() => !document.querySelector('#library-tools').hidden), 'Ferramentas abertas');
    }
    await evaluate(selector => document.querySelector(selector).click(), selector);
  }
  const text = selector => evaluate(selector => document.querySelector(selector)?.textContent.trim(), selector);
  const focusIs = selector => evaluate(selector => document.activeElement?.matches(selector), selector);

  await command('Runtime.enable');
  await command('Page.enable');
  async function captureScreenshot(name) {
    const directory = process.env.JAMHUB_SCREENSHOTS;
    if (!directory) return;
    await mkdir(directory, {recursive: true});
    const {data} = await command('Page.captureScreenshot', {format: 'png'});
    await writeFile(join(directory, name + '.png'), Buffer.from(data, 'base64'));
  }
  return {origin, profile, command, evaluate, chooseFile, setValue, click, text, focusIs, errors, captureScreenshot};
}
