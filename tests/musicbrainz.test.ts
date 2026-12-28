import assert from 'node:assert/strict';
import {test} from 'node:test';
import {identifyMusicBrainz, normalizeMusicText} from '../src/musicbrainz.ts';
import type {RecordingConfirmation} from '../src/music-metadata.ts';

const mbid = 'd42528ce-1853-40dc-8909-23e96a91cbba';
const other = '729cf505-94eb-4fbe-bc76-cbae44cff091';
const credit = {'artist-credit': [{name: 'Cássia Eller'}]};
const row = {id: mbid, title: 'Malandragem', ...credit};
const textLookup = {origin: 'independent', by: 'title-artist', title: 'Malandragem', artist: 'Cassia Eller'} as const;
const direct = {origin: 'independent', by: 'mbid', mbid} as const;
const isrcLookup = {origin: 'independent', by: 'isrc', isrc: 'GB-ARL-15-00768'} as const;

function mock(...responses: (object | Response)[]) {
  const calls: {url: URL; headers: Headers; time: number}[] = [];
  const client: typeof fetch = async (input, init) => {
    calls.push({url: new URL(String(input)), headers: new Headers(init?.headers), time: performance.now()});
    const next = responses.shift();
    assert.ok(next, 'consulta inesperada');
    return next instanceof Response ? next : Response.json(next);
  };
  return {calls, fetch: client};
}

test('correspondência exata mantém participações, múltiplos ISRCs, anos e licenças separados', async () => {
  assert.equal(normalizeMusicText('  Cássia–Eller '), 'cassia eller');
  const featured = {...row, id: other, 'artist-credit': [{name: 'Cássia Eller', joinphrase: ' feat. '}, {name: 'Nando Reis'}]};
  const api = mock({count: 2, recordings: [row, featured]}, {...featured,
    'first-release-date': '1994-01', isrcs: ['GBARL1500768', 'BRPGD9400246', 'BRPGD9400246'],
    releases: [{id: other, title: 'Edição', date: '2010', status: 'Official',
      'release-group': {title: 'Álbum', 'primary-type': 'Album'}}],
    genres: [{name: 'mpb'}],
  });
  // The provider returns one credited version under a distinct recording ID.
  const result = await identifyMusicBrainz({...textLookup, title: 'Malandragem (feat. Nando Reis)'}, api);
  assert.equal(result.status, 'confirmed');
  const {recording} = result.confirmation;
  assert.equal(recording.artist, 'Cássia Eller feat. Nando Reis');
  assert.deepEqual(recording.identifiers.isrcs, ['GBARL1500768', 'BRPGD9400246']);
  assert.equal(recording.firstReleaseYear, 1994);
  assert.equal(recording.album?.editionYear, 2010);
  assert.equal(recording.provenance.license, 'CC0-1.0');
  assert.equal(recording.communityGenres?.provenance.license, 'CC-BY-NC-SA-3.0');
  assert.ok(Number.isFinite(Date.parse(recording.provenance.queriedAt)));
  assert.match(api.calls[0].headers.get('user-agent') ?? '', /JamHub.*github/);
  assert.ok(api.calls[1].time - api.calls[0].time >= 1100);
});

test('duas gravações exatas ou busca incompleta não fazem lookup automático', async () => {
  const api = mock({count: 2, recordings: [row, {...row, id: other}]}, {count: 26, recordings: [row]});
  const [multiple, incomplete] = await Promise.all([
    identifyMusicBrainz(textLookup, api), identifyMusicBrainz(textLookup, api),
  ]);
  assert.equal(multiple.status, 'ambiguous');
  assert.equal(multiple.candidates.length, 2);
  assert.equal(incomplete.status, 'ambiguous');
  assert.equal(incomplete.incomplete, true);
  assert.equal(api.calls.length, 2);
  assert.ok(api.calls[1].time - api.calls[0].time >= 1100);
});

test('seleciona o único áudio oficial entre vídeo e edição ao vivo e confirma os detalhes', async () => {
  const album = {id: other, title: 'Disco', status: 'Official', 'release-group': {'primary-type': 'Album'}};
  const audio = {...row, releases: [album]};
  const video = {...row, id: other, video: true};
  const live = {...row, id: '31fd00c6-e42a-4ada-8e68-2dc838160327',
    releases: [{...album, 'release-group': {'secondary-types': ['Live']}}]};
  const list = {count: 3, recordings: [video, live, audio]};
  const api = mock(list, audio, list, {...audio, video: true});
  const result = await identifyMusicBrainz(textLookup, api);
  assert.equal(result.status, 'confirmed');
  assert.equal(result.confirmation.recording.identifiers.recordingMbid, mbid);
  assert.equal((await identifyMusicBrainz(textLookup, api)).status, 'ambiguous');
});

test('não descarta áudio desconhecido nem decide com resultados parciais ou apenas vídeo', async () => {
  const album = {...row, releases: [{id: other, title: 'Disco', status: 'Official', 'release-group': {'primary-type': 'Album'}}]};
  const video = {...row, id: other, disambiguation: 'official music video'};
  const api = mock({count: 2, recordings: [album, {...row, id: other}]},
    {count: 60, recordings: [album, video]}, {count: 1, recordings: [video]});
  for (let i = 0; i < 3; i++) assert.equal((await identifyMusicBrainz(textLookup, api)).status, 'ambiguous');
  assert.equal(api.calls.length, 3);
});

test('prefere estreia em álbum oficial a gravação posterior sem álbum, mas preserva empate entre álbuns', async () => {
  const album = {id: other, title: 'Disco', status: 'Official', date: '2018-11-09', 'release-group': {'primary-type': 'Album'}};
  const first = {...row, 'first-release-date': album.date, isrcs: ['USEP41827001'], releases: [album]};
  const later = {...row, id: other, 'first-release-date': '2019-01-16', isrcs: ['USEP41902003'],
    releases: [{...album, date: '2019-01-16', 'release-group': {'primary-type': 'Single'}}]};
  const list = {count: 2, recordings: [later, first]};
  const api = mock(list, later, first, list, {...later, releases: [{...album, date: later['first-release-date']}]}, first);
  const result = await identifyMusicBrainz(textLookup, api);
  assert.equal(result.status, 'confirmed');
  assert.equal(result.confirmation.recording.identifiers.recordingMbid, mbid);
  assert.equal((await identifyMusicBrainz(textLookup, api)).status, 'ambiguous');
});

test('versão ao vivo e participação ausente não substituem a gravação solicitada', async () => {
  const api = mock({count: 3, recordings: [
    {...row, title: 'Malandragem - Ao Vivo'},
    {...row, disambiguation: 'live'},
    {...row, 'artist-credit': [{name: 'Cássia Eller'}, {name: 'Nando Reis'}]},
  ]});
  assert.deepEqual(await identifyMusicBrainz(textLookup, api), {status: 'not-found'});
});

test('MBID com campos ausentes e ISRC compartilhado produzem resultados distintos', async () => {
  const api = mock({id: mbid, title: 'Doomed'}, {recordings: [row, {...row, id: other}]}, {recordings: [row]}, row);
  const lookup = await identifyMusicBrainz(direct, api);
  assert.equal(lookup.status, 'confirmed');
  const {recording} = lookup.confirmation;
  assert.equal(recording.album, null);
  assert.equal(recording.artist, null);
  assert.equal(recording.firstReleaseYear, null);
  assert.equal(recording.durationMs, null);
  assert.equal(recording.communityGenres, null);
  assert.deepEqual(recording.identifiers.isrcs, []);
  assert.equal((await identifyMusicBrainz(isrcLookup, api)).status, 'ambiguous');
  const unique = await identifyMusicBrainz(isrcLookup, api);
  assert.equal(unique.status, 'confirmed');
  assert.deepEqual(unique.confirmation.recording.identifiers.isrcs, ['GBARL1500768']);
  assert.match(api.calls[1].url.pathname, /\/isrc\/GBARL1500768$/);
  const existing: RecordingConfirmation = {by: 'user', confirmedAt: recording.provenance.queriedAt, recording};
  assert.deepEqual(await identifyMusicBrainz(direct, {...api, existing}), {status: 'confirmed', confirmation: existing});
  assert.equal(api.calls.length, 4);
});

test('falhas de HTTP, JSON e rede não viram resultado ausente; 404 no MBID vira', async () => {
  const api = mock(new Response(null, {status: 404}), new Response('broken'), new Response(null, {status: 500}));
  assert.deepEqual(await identifyMusicBrainz(direct, api), {status: 'not-found'});
  await assert.rejects(identifyMusicBrainz(direct, api), {code: 'invalid-response'});
  await assert.rejects(identifyMusicBrainz(direct, api), {code: 'http', status: 500});
  await assert.rejects(identifyMusicBrainz(direct, {fetch: async () => { throw new TypeError('offline'); }}),
    {code: 'network'});
});

test('aceita até 1 MiB e cancela excessos declarados ou recebidos em blocos', async () => {
  const limit = 1024 * 1024;
  const encoded = new TextEncoder().encode(JSON.stringify(row));
  const body = new Uint8Array(limit).fill(32);
  body.set(encoded);
  let cancelled = 0;
  const oversized = (length?: string) => new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(body);
      controller.enqueue(new Uint8Array([32]));
    },
    cancel() { cancelled++; },
  }), {headers: length ? {'Content-Length': length} : {}});
  const api = mock(new Response(body), oversized(String(limit + 1)), oversized(), oversized('10'));
  assert.equal((await identifyMusicBrainz(direct, api)).status, 'confirmed');
  for (let i = 1; i <= 3; i++) {
    await assert.rejects(identifyMusicBrainz(direct, api), {code: 'invalid-response'});
    assert.equal(cancelled, i);
  }
});

test('recusa Spotify sem autorização e cancela antes do envio', async () => {
  const api = mock();
  await assert.rejects(identifyMusicBrainz({...direct, origin: 'spotify', authorization: 'unverified'}, api),
    {code: 'unauthorized-source'});
  await assert.rejects(identifyMusicBrainz(direct, {...api, signal: AbortSignal.abort()}), {code: 'cancelled'});
  assert.equal(api.calls.length, 0);
});

test('timeout interrompe a leitura em voo e o limite impede envio durante Retry-After', async () => {
  let started = false;
  const expireAfterSend: typeof fetch = async (_url, init) => {
    started = true;
    return new Promise((_resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('abort signal not received')), 4000);
      init?.signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(init.signal?.reason);
      }, {once: true});
    });
  };
  await assert.rejects(identifyMusicBrainz(direct, {fetch: expireAfterSend, timeoutMs: 1400}), {code: 'timeout'});
  assert.equal(started, true);
  const api = mock(new Response(null, {status: 503, headers: {'Retry-After': '4'}}));
  await assert.rejects(identifyMusicBrainz(direct, api), {code: 'http', status: 503});
  // Keep the test event loop alive while the queued request waits on the cooldown.
  const keepAlive = setTimeout(() => {}, 1000);
  try {
    await assert.rejects(identifyMusicBrainz(direct, {...api, timeoutMs: 50}), {code: 'timeout'});
  } finally {
    clearTimeout(keepAlive);
  }
  assert.equal(api.calls.length, 1);
});
