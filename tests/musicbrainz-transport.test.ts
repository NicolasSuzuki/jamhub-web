import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MusicBrainzGate} from '../cloudflare/musicbrainz-gate.ts';
import {gateName, route} from '../cloudflare/musicbrainz-request.ts';
import {onRequest} from '../functions/api/musicbrainz.ts';
import {identifyMusicBrainz} from '../scripts/musicbrainz-enrich.mjs';

function gateState() {
  const values = new Map<string, number>();
  return {storage: {
    async get(key: string) { return values.get(key); },
    async put(key: string, value: number) { values.set(key, value); },
  }};
}

const token = 'a'.repeat(64);
const mbid = 'd42528ce-1853-40dc-8909-23e96a91cbba';
const input = {origin: 'independent', by: 'mbid', mbid};
const host = 'https://jamhub.example';
const request = (body: unknown, auth: string | null = token, path = route) => new Request(host + path, {
  method: 'POST', headers: {'Content-Type': 'application/json', ...(auth ? {Authorization: 'Bearer ' + auth} : {})},
  body: JSON.stringify(body),
});

test('Pages aceita chave pessoal cadastrada e rejeita após revogação', async () => {
  const key = 'jh_' + 'c'.repeat(64);
  const hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))).toString('hex');
  const env = {MUSICBRAINZ_TOKEN: token, MUSICBRAINZ_USER_HASHES: token + ',' + hash,
    MUSICBRAINZ_GATE: {getByName(name: string) {
      return name === gateName ? {async fetch(req: Request) {
        assert.equal(req.headers.has('Authorization'), false);
        return Response.json({status: 'not-found'});
      }} : new MusicBrainzGate(gateState());
    }}};
  const lookup = (value: string) => onRequest({request: request(input, value), env});
  const capability = () => onRequest({request: new Request(host + route, {method: 'HEAD'}), env});
  const enabled = await capability();
  assert.equal(enabled.status, 204);
  assert.equal(enabled.headers.get('X-JamHub-Personal-Lookup'), 'enabled');
  assert.equal(enabled.headers.get('Cache-Control'), 'no-store');
  assert.equal((await lookup(key)).status, 200);
  const browser = (action: string, cookie: string, origin = host, credential: string | null = null) => {
    const req = request(input, credential);
    req.headers.set('Origin', origin);
    if (action) req.headers.set('X-JamHub-Session', action);
    if (cookie) req.headers.set('Cookie', cookie);
    return onRequest({request: req, env});
  };
  assert.equal((await browser('remember', '', host, token)).status, 401);
  const login = await browser('remember', '', host, key);
  assert.equal(login.status, 204);
  const setCookie = login.headers.get('Set-Cookie')!;
  assert.match(setCookie, /Secure; HttpOnly; SameSite=Strict; Max-Age=2592000/);
  assert.ok(!setCookie.includes(key) && !setCookie.includes(hash));
  const cookie = setCookie.split(';')[0];
  const session = await onRequest({request: new Request(host + route, {method: 'HEAD', headers: {cookie}}), env});
  assert.equal(session.headers.get('X-JamHub-Session'), 'active');
  assert.equal((await browser('', cookie)).status, 200);
  assert.equal((await browser('', cookie, 'https://other.example')).status, 401);
  assert.equal((await browser('', cookie.replace(/=\d+\./, '=1000000000.'))).status, 401);
  assert.equal((await browser('', cookie + '0')).status, 401);
  assert.match((await browser('forget', cookie)).headers.get('Set-Cookie')!, /Max-Age=0/);
  for (const field of ['title', 'artist']) {
    const body = {origin: 'independent', by: 'title-artist', title: 'Faixa', artist: 'Grupo', [field]: 'Texto ' + key};
    assert.equal((await onRequest({request: request(body, key), env})).status, 400);
  }
  assert.equal((await lookup(hash)).status, 401);
  env.MUSICBRAINZ_USER_HASHES = '';
  assert.equal((await browser('', cookie)).status, 401);
  assert.equal((await capability()).headers.get('X-JamHub-Personal-Lookup'), 'disabled');
  assert.equal((await lookup(key)).status, 401);
});

test('Pages fecha a rota sem configuração e só aceita consultas independentes autorizadas', async () => {
  let delegated = 0;
  const env = {MUSICBRAINZ_TOKEN: token, MUSICBRAINZ_GATE: {
    getByName(name: string) {
      if (name === 'musicbrainz-ip:unknown') return new MusicBrainzGate(gateState());
      assert.equal(name, gateName);
      return {async fetch(req: Request) {
        delegated++;
        assert.equal(req.headers.get('Authorization'), null);
        assert.deepEqual(await req.json(), input);
        return Response.json({status: 'confirmed'});
      }};
    },
  }};
  assert.equal((await onRequest({request: request(input), env: {}})).status, 503);
  assert.equal((await onRequest({request: request(input, null), env})).status, 401);
  assert.equal((await onRequest({request: request(input, 'b'.repeat(64)), env})).status, 401);
  assert.equal((await onRequest({request: new Request(host + route), env})).status, 405);
  assert.equal((await onRequest({request: request(input, token, route + '?url=https://example.test'), env})).status, 404);
  for (const invalid of [
    {...input, url: 'https://example.test'},
    {...input, origin: 'spotify', authorization: 'unverified'},
    {...input, mbid: '../artist'},
    {origin: 'independent', by: 'isrc', isrc: 'incorrect'},
    {origin: 'independent', by: 'title-artist', title: 'a'.repeat(201), artist: 'Artist'},
    {origin: 'independent', by: 'title-artist', title: 'a'.repeat(5000), artist: 'Artist'},
  ]) {
    assert.equal((await onRequest({request: request(invalid), env})).status, 400);
  }
  assert.equal(delegated, 0);
  assert.equal((await onRequest({request: request(input), env})).status, 200);
  assert.equal(delegated, 1);
});

test('Pages limita tentativas antes da autenticação, por IP, e repõe uma por segundo', async t => {
  let now = 10000;
  t.mock.method(Date, 'now', () => now);
  const states = new Map<string, ReturnType<typeof gateState>>();
  const env = {MUSICBRAINZ_TOKEN: token, MUSICBRAINZ_GATE: {
    getByName(name: string) {
      assert.notEqual(name, gateName);
      if (!states.has(name)) states.set(name, gateState());
      return new MusicBrainzGate(states.get(name)!);
    },
  }};
  const attempt = (ip = '192.0.2.1') => {
    const req = request(input, null);
    req.headers.set('CF-Connecting-IP', ip);
    return onRequest({request: req, env});
  };
  for (let i = 0; i < 10; i++) assert.equal((await attempt()).status, 401);
  const blocked = await attempt();
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('Retry-After'), '1');
  assert.equal((await attempt('192.0.2.2')).status, 401);
  now += 1000;
  assert.equal((await attempt()).status, 401);
  assert.equal((await attempt()).status, 429);
  const unavailable = {MUSICBRAINZ_TOKEN: token, MUSICBRAINZ_GATE: {
    getByName() { throw new Error('offline'); },
  }};
  assert.equal((await onRequest({request: request(input), env: unavailable})).status, 503);
});

test('singleton rejeita concorrência e espaça cada subconsulta MusicBrainz', async t => {
  const starts: number[] = [];
  const urls: URL[] = [];
  t.mock.method(globalThis, 'fetch', async (input: URL, init?: RequestInit) => {
    assert.match(new Headers(init?.headers).get('User-Agent') ?? '', /^JamHub\/.*github/);
    assert.equal(init?.redirect, 'manual');
    starts.push(performance.now());
    urls.push(input);
    const row = {id: mbid, title: 'Doomed', 'artist-credit': [{name: 'Bring Me the Horizon'}]};
    if (input.pathname.endsWith('/isrc/GBARL1500768')) return Response.json({recordings: [row]});
    if (input.pathname.endsWith('/recording')) return Response.json({count: 0, recordings: []});
    return Response.json(row);
  });
  const state = gateState();
  const scheduled = performance.now();
  await state.storage.put('nextStart', Date.now() + 1100);
  const put = state.storage.put;
  t.mock.method(state.storage, 'put', async (key: string, value: number) => {
    if (!starts.length) await new Promise(resolve => setTimeout(resolve, 60));
    await put(key, value);
  });
  const gate = new MusicBrainzGate(state);
  const main = gate.fetch(request({origin: 'independent', by: 'isrc', isrc: 'GBARL1500768'}));
  // The restored deadline keeps the first lookup busy.
  await new Promise(resolve => setTimeout(resolve, 20));
  const busy = await gate.fetch(request(input));
  assert.equal(busy.status, 429);
  const response = await main;
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal((await response.json()).status, 'confirmed');
  assert.ok(starts[0] - scheduled >= 1100);
  assert.ok(starts[1] - starts[0] >= 1100);
  assert.ok((await state.storage.get('nextStart'))! > Date.now());
  const search = await gate.fetch(request({origin: 'independent', by: 'title-artist',
    title: 'Doomed" OR artist:*', artist: 'Bring Me the Horizon'}));
  assert.equal((await search.json()).status, 'not-found');
  assert.ok(starts[2] - starts[1] >= 1100);
  assert.equal(urls[2].searchParams.get('query'), 'recording:"Doomed\\" OR artist:*" AND artist:"Bring Me the Horizon"');
  assert.ok(urls.every(url => url.origin === 'https://musicbrainz.org'));
});

test('singleton preserva Retry-After após reinício sem vazar o corpo do provedor', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => new Response('upstream details', {
    status: 503, headers: {'Retry-After': '8'},
  }));
  const state = gateState();
  const response = await new MusicBrainzGate(state).fetch(request(input));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('Retry-After'), '8');
  assert.deepEqual(await response.json(), {error: 'musicbrainz-busy'});
  const restarted = await new MusicBrainzGate(state).fetch(request(input));
  assert.equal(restarted.status, 503);
  assert.equal(restarted.headers.get('Retry-After'), '8');
  assert.equal(upstream.mock.callCount(), 1);
});

test('script exige configuração segura e consulta apenas a rota autenticada', async t => {
  const env = {JAMHUB_ORIGIN: host, MUSICBRAINZ_TOKEN: token};
  const client = t.mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => {
    assert.equal(url.href, host + route);
    assert.equal(init.redirect, 'error');
    assert.equal(init.method, 'POST');
    assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer ' + token);
    assert.deepEqual(JSON.parse(String(init.body)), input);
    return Response.json({status: 'not-found'});
  });
  await assert.rejects(identifyMusicBrainz(input, {}), /JAMHUB_ORIGIN/);
  await assert.rejects(identifyMusicBrainz(input, {...env, JAMHUB_ORIGIN: 'http://example.test'}), /JAMHUB_ORIGIN/);
  assert.equal(client.mock.callCount(), 0);
  assert.deepEqual(await identifyMusicBrainz(input, env), {status: 'not-found'});
  client.mock.mockImplementation(async () => new Response('private', {status: 503, headers: {'Retry-After': '8'}}));
  await assert.rejects(identifyMusicBrainz(input, env), {message: 'JamHub HTTP 503. Aguarde 8 s.'});
  assert.equal(client.mock.callCount(), 2);
});
