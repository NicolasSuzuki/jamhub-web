import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {offline} from '../dev/offline.ts';

const origin = 'https://example.org';
function setup(code = 'app') {
  let source = '';
  const hook = offline().generateBundle as {handler: Function};
  hook.handler.call({emitFile: (file: {source: string}) => { source = file.source; }}, {}, {
    html: {fileName: 'index.html', source: '<html>'},
    app: {type: 'chunk', fileName: 'assets/app.js', code},
    style: {fileName: 'assets/app.css', source: 'body{}'},
    data: {fileName: 'assets/backup.json', source: '{}'},
  });
  const events: Record<string, Function> = {};
  let name = '';
  const requests: Request[] = [];
  const deleted: string[] = [];
  runInNewContext(source, {
    URL, Request,
    self: {location: {origin}, addEventListener(type: string, fn: Function) { events[type] = fn; }},
    caches: {
      async open(key: string) {
        name = key;
        return {addAll(list: Request[]) { requests.push(...list); }};
      },
      async keys() { return [name, 'jamhub-shell-old', 'other']; },
      delete(key: string) { deleted.push(key); },
      async match(request: Request, options: CacheQueryOptions) {
        assert.equal(options.cacheName, name);
        return requests.find(item => item.url === request.url);
      },
    },
  });
  async function lifecycle(type: string) {
    let pending: Promise<unknown> | undefined;
    events[type]({waitUntil(p: Promise<unknown>) { pending = p; }});
    assert.ok(pending);
    await pending;
  }
  function lookup(url: string, init?: RequestInit) {
    let response: Promise<Request> | undefined;
    events.fetch({request: new Request(new URL(url, origin), init),
      respondWith(p: Promise<Request>) { response = p; }});
    return response;
  }
  return {requests, deleted, lifecycle, lookup, name: () => name};
}

test('abre offline e só remove versões anteriores na ativação', async () => {
  const sw = setup();
  const next = setup('changed');
  await sw.lifecycle('install');
  await next.lifecycle('install');
  assert.notEqual(sw.name(), next.name());
  assert.deepEqual(sw.deleted, []);
  assert.deepEqual(sw.requests.map(r => new URL(r.url).pathname), [
    '/', '/assets/app.js', '/assets/app.css', '/manifest.webmanifest',
    '/icons/jamhub-192.png', '/icons/jamhub-512.png', '/spotify-full-logo-white.svg',
  ]);
  for (const request of sw.requests) {
    assert.equal(request.credentials, 'omit');
    assert.equal(request.redirect, 'error');
    assert.match(request.integrity, /^sha256-/);
    assert.equal(await sw.lookup(request.url), request);
  }
  await sw.lifecycle('activate');
  assert.deepEqual(sw.deleted, ['jamhub-shell-old']);
});

test('ignora rotas privadas, consultas, autenticação e outras origens', () => {
  const {lookup} = setup();
  for (const path of ['/api/search', '/auth', '/callback?code=x', '/spotify', '/?token=x',
    '/assets/app.js?x', '/assets/backup.json', '/private-playlists/a', 'https://other.org/']) {
    assert.equal(lookup(path), undefined);
  }
  assert.equal(lookup('/', {method: 'POST'}), undefined);
  assert.equal(lookup('/', {headers: {Authorization: 'Bearer test'}}), undefined);
});
