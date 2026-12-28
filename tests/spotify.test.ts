import assert from 'node:assert/strict';
import test from 'node:test';
import {mergeSpotifyTracks, SpotifyReader, spotifyPageUrl, spotifyPlaylistId, spotifyRedirect, validateSpotifyReturn} from '../src/spotify.ts';
import {newSong} from '../src/domain.ts';

const redirect = 'http://127.0.0.1:5173/callback';
const now = Date.now();
const attempt = JSON.stringify({state: 'expected', verifier: 'verifier', redirectUri: redirect, started: now});

test('Spotify accepts HTTPS and the local loopback callback', () => {
  assert.equal(spotifyRedirect('http://127.0.0.1:5173'), redirect);
  assert.equal(spotifyRedirect('https://jamhub-web.pages.dev'), 'https://jamhub-web.pages.dev/callback');
  assert.throws(() => spotifyRedirect('http://localhost:5173'));
  assert.throws(() => spotifyRedirect('http://192.168.0.1:5173'));
});

test('Spotify validates state, callback URI, expiry and refusal before using a code', () => {
  const valid = new URLSearchParams('code=valid&state=expected');
  assert.deepEqual(validateSpotifyReturn(attempt, valid, redirect, now), {code: 'valid', verifier: 'verifier'});
  for (const query of ['code=valid', 'code=valid&state=wrong', 'code=valid&state=expected&state=wrong', 'state=expected', 'code=valid&code=other&state=expected']) {
    assert.throws(() => validateSpotifyReturn(attempt, new URLSearchParams(query), redirect, now), /expirada ou inválida/);
  }
  assert.throws(() => validateSpotifyReturn(null, valid, redirect, now));
  assert.throws(() => validateSpotifyReturn(attempt, valid, redirect, now + 600_001));
  assert.throws(() => validateSpotifyReturn(attempt, valid, 'https://example.com/callback', now));
  assert.throws(() => validateSpotifyReturn(attempt, new URLSearchParams('error=access_denied&state=expected'), redirect, now), /recusada/);
});

test('Spotify rejects pagination URLs outside the exact endpoint', () => {
  assert.equal(spotifyPageUrl('/v1/me/playlists?offset=50', '/v1/me/playlists'), 'https://api.spotify.com/v1/me/playlists?offset=50');
  for (const url of ['https://example.com/v1/me/playlists', 'http://api.spotify.com/v1/me/playlists', 'https://api.spotify.com/v1/me']) {
    assert.throws(() => spotifyPageUrl(url, '/v1/me/playlists'), /página inválida/);
  }
});

test('Spotify accepts a shared playlist link and rejects unrelated content', () => {
  assert.equal(spotifyPlaylistId('https://open.spotify.com/playlist/abc123?si=shared'), 'abc123');
  for (const url of ['https://open.spotify.com.evil.test/playlist/abc', 'https://open.spotify.com/track/abc', 'https://open.spotify.com/playlist/abc/items']) {
    assert.throws(() => spotifyPlaylistId(url), /Cole o link/);
  }
});

test('Spotify renews once after 401, reuses a refresh token when omitted and follows pagination', async t => {
  const paths: string[] = [];
  const fetchMock = t.mock.method(globalThis, 'fetch', async (raw: string, options: RequestInit) => {
    const url = new URL(raw);
    paths.push(url.pathname + url.search);
    if (url.pathname === '/api/token') {
      assert.equal((options.body as URLSearchParams).get('refresh_token'), 'refresh');
      assert.equal((options.body as URLSearchParams).has('client_secret'), false);
      return Response.json({access_token: 'renewed', expires_in: 3600});
    }
    const token = new Headers(options.headers).get('Authorization');
    if (token === 'Bearer initial') return new Response(null, {status: 401});
    assert.equal(token, 'Bearer renewed');
    return url.searchParams.has('offset')
      ? Response.json({items: [{id: 'a', name: 'Repetida'}, {id: 'b', name: 'Playlist B'},
        {id: '../other', name: 'Inválida'}, {id: 'empty', name: ' '}, null], next: null})
      : Response.json({items: [{id: 'a', name: 'Playlist A', description: 'Ignorada'}], next: '/v1/me/playlists?offset=50'});
  });
  const reader = new SpotifyReader('client', {accessToken: 'initial', refreshToken: 'refresh', expiresAt: now + 300_000});
  const signal = new AbortController().signal;
  assert.deepEqual(await reader.playlists(signal), [{id: 'a', name: 'Playlist A'}, {id: 'b', name: 'Playlist B'}]);
  assert.deepEqual(paths, ['/v1/me/playlists?limit=50', '/api/token', '/v1/me/playlists?limit=50', '/v1/me/playlists?offset=50']);
  reader.disconnect();
  await assert.rejects(reader.playlists(signal), /Sessão encerrada/);
  assert.equal(fetchMock.mock.callCount(), 4);
});

test('Spotify preview separates readable tracks from local, unavailable and episode entries', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    items: [{item: {type: 'track', name: 'Faixa', artists: [{name: 'Artista'}], external_urls: {spotify: 'https://open.spotify.com/track/Track1'}}},
      {is_local: true}, {item: null}, {item: {type: 'episode', name: 'Episódio'}}], next: null,
  }));
  const reader = new SpotifyReader('client', {accessToken: 'initial', refreshToken: 'refresh', expiresAt: now + 300_000});
  assert.deepEqual(await reader.playlistPreview('test', new AbortController().signal, count => assert.equal(count, 4)), {
    processed: 4, valid: 1, skipped: 3, duplicates: 0, comparison: undefined,
  });
});

test('Spotify preview compares normalized tracks across pages without returning metadata', async t => {
  const {songKey} = await import('../src/domain.ts');
  const entry = (name: string, id: string) => ({item: {type: 'track', name, artists: [{name: 'Artista'}],
    external_urls: {spotify: `https://open.spotify.com/track/${id}`}}});
  t.mock.method(globalThis, 'fetch', async (url: string) => new URL(url).searchParams.has('offset')
    ? Response.json({items: [entry('Cancao', 'id2'), entry('Outra', 'id3'), entry(' ', 'id4')], next: null})
    : Response.json({items: [entry('Canção', 'id1')], next: '/v1/playlists/test/items?offset=1'}));
  const reader = new SpotifyReader('client', {accessToken: 'initial', refreshToken: 'refresh', expiresAt: now + 300_000});
  const library = new Set([songKey('Canção', 'Artista')]);
  const counts: number[] = [];
  const preview = await reader.playlistPreview('test', new AbortController().signal, count => counts.push(count), library);
  assert.deepEqual(preview, {processed: 4, valid: 3, skipped: 1, duplicates: 1,
    comparison: {matchedIds: [songKey('Canção', 'Artista')], alreadyInLibrary: 1, newTracks: 1}});
  assert.deepEqual(counts, [1, 4]);
  assert.equal(library.size, 1);
  const session = await reader.playlistPreview('test', new AbortController().signal, () => {}, library, true);
  assert.deepEqual(session.sessionTracks, [
    {key: songKey('Canção', 'Artista'), title: 'Canção', artist: 'Artista', url: 'https://open.spotify.com/track/id1'},
    {key: songKey('Outra', 'Artista'), title: 'Outra', artist: 'Artista', url: 'https://open.spotify.com/track/id3'},
  ]);
});

test('Spotify permanent import isolates session data and preserves progress on repeated import', () => {
  const local = {...newSong('Canção', 'Artista', 'Original'), groups: ['a'], status: 'Dominada' as const,
    lastPlayed: '2025-03-01', favoriteUrl: 'https://www.cifraclub.com.br/artista/cancao/'};
  const before = structuredClone(local);
  const tracks = [' cancao ', 'Outra', 'OUTRA'].map((title, index) => ({
    title, artist: 'Artista', key: newSong(title, 'Artista', '').id, url: `https://open.spotify.com/track/id${index}`,
  }));
  const saved = mergeSpotifyTracks([local], tracks, ' Ensaio ', ['b']);
  assert.deepEqual(local, before);
  assert.deepEqual(saved, [
    {...before, playlists: ['Original', 'Ensaio'], groups: ['a', 'b']},
    {...newSong('Outra', 'Artista', 'Ensaio'), groups: ['b']},
  ]);
  assert.deepEqual(mergeSpotifyTracks(saved, tracks, 'Ensaio', ['b']), saved);
});

test('Spotify disconnect during final progress discards the temporary playlist', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({items: [], next: null}));
  const reader = new SpotifyReader('client', {accessToken: 'initial', refreshToken: 'refresh', expiresAt: now + 300_000});
  await assert.rejects(reader.playlistPreview('test', new AbortController().signal, () => reader.disconnect(), undefined, true), /encerrada/);
  assert.equal(reader.connected, false);
});

test('Spotify disconnect cancels an in-flight token refresh before another API call', async t => {
  let observeRefresh: (signal: AbortSignal) => void = () => {};
  const refreshStarted = new Promise<AbortSignal>(resolve => { observeRefresh = resolve; });
  const mockedFetch = t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(new URL(url).pathname, '/api/token');
    const signal = options.signal;
    assert.ok(signal);
    observeRefresh(signal);
    return new Promise<Response>((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), {once: true});
    });
  });
  const reader = new SpotifyReader('client', {accessToken: 'initial', refreshToken: 'refresh', expiresAt: now - 1});
  const read = reader.playlists(new AbortController().signal);
  const rejection = assert.rejects(read, /Sessão encerrada/);
  const signal = await refreshStarted;
  reader.disconnect();
  await rejection;
  assert.equal(signal.aborted, true);
  assert.equal(reader.connected, false);
  assert.equal(mockedFetch.mock.callCount(), 1);
});
