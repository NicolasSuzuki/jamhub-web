// Gravações confirmadas na Sprint 8.1 (tests/musicbrainz-poc.mjs).
const seeds = [
  ['Cedo ou Tarde', 'NX Zero', 'aecf6491-1349-4ca8-b253-375e73410f00'],
  ['Pontes Indestrutíveis', 'Charlie Brown Jr.', '3f20dee0-9f34-46a6-a302-80fc5ac26690'],
  ['Malandragem', 'Cássia Eller', '381a5ebf-100e-4373-a91b-054ff0a97df3'],
  ['Yellow', 'Coldplay', '729cf505-94eb-4fbe-bc76-cbae44cff091'],
  ['Doomed', 'Bring Me the Horizon', 'd42528ce-1853-40dc-8909-23e96a91cbba'],
];
const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('node tests/listenbrainz-poc.mjs [--stable-only] [MBID-da-gravação ...]');
  process.exit(0);
}
const ids = args.filter(arg => arg !== '--stable-only');
if (ids.some(id => !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id))) {
  console.error('Forneça MBIDs de gravação válidos. Veja --help.');
  process.exit(2);
}
const input = ids.length ? ids.map(id => seeds.find(seed => seed[2] === id) ?? [null, null, id]) : seeds;
const recordings = [...new Set(input.map(seed => seed[2]))];
const api = 'https://api.listenbrainz.org/1';
const labs = 'https://labs.api.listenbrainz.org';
const artistAlgorithm = 'session_based_days_7500_session_300_contribution_5_threshold_10_limit_100_filter_True_skip_30';
const recordingAlgorithm = 'session_based_days_7500_session_300_contribution_5_threshold_15_limit_50_skip_30_top_n_listeners_1000';
const origin = 'https://jamhub-web.pages.dev';
const requests = [];
let pauseUntil = 0;

async function request(url, {method = 'GET', body, preflight = false} = {}) {
  await new Promise(resolve => setTimeout(resolve, Math.max(0, pauseUntil - Date.now())));
  pauseUntil = Date.now() + 1050;
  const headers = {
    Origin: origin,
    Accept: 'application/json',
    'User-Agent': 'JamHub-ListenBrainz-PoC/0.1 (https://jamhub-web.pages.dev)',
  };
  if (body) headers['Content-Type'] = 'application/json';
  if (preflight) {
    headers['Access-Control-Request-Method'] = 'POST';
    headers['Access-Control-Request-Headers'] = 'content-type';
  }
  try {
    const response = await fetch(url, {method, headers, body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000), redirect: 'error'});
    const h = response.headers;
    const limit = h.get('x-ratelimit-limit');
    const remaining = h.get('x-ratelimit-remaining');
    const resetIn = h.get('x-ratelimit-reset-in');
    const retryAfter = h.get('retry-after');
    if (response.status === 429 || remaining === '0') {
      const seconds = Number(retryAfter ?? resetIn ?? 10);
      pauseUntil = Date.now() + (Number.isFinite(seconds) ? Math.max(1, seconds) : 10) * 1000;
    }
    const raw = await response.text();
    let data;
    try { data = JSON.parse(raw); } catch { data = null; }
    requests.push({method, url, status: response.status, cors: h.get('access-control-allow-origin'),
      allowMethods: h.get('access-control-allow-methods'), allowHeaders: h.get('access-control-allow-headers'),
      limit, remaining, resetIn, retryAfter, cacheControl: h.get('cache-control'),
      ...(response.ok && (preflight || data !== null) ? {} : {error: raw.slice(0, 320)})});
    return response.ok ? data : null;
  } catch (error) {
    requests.push({method, url, error: error.cause?.code ?? error.message});
    return null;
  }
}

const query = (base, params) => base + '?' + new URLSearchParams(params);
const rows = value => Array.isArray(value) ? value : [];
const counts = row => row ? {listens: row.total_listen_count ?? null, listeners: row.total_user_count ?? null} : null;
const metadata = await request(query(api + '/metadata/recording/', {recording_mbids: recordings.join(','), inc: 'artist'}));
await request(api + '/popularity/recording', {method: 'OPTIONS', preflight: true});
const recordingCounts = rows(await request(api + '/popularity/recording', {
  method: 'POST', body: {recording_mbids: recordings},
}));
const artists = [...new Set(recordings.flatMap(id => rows(metadata?.[id]?.artist?.artists).map(a => a.artist_mbid)).filter(Boolean))];
const artistCounts = artists.length ? rows(await request(api + '/popularity/artist', {
  method: 'POST', body: {artist_mbids: artists},
})) : [];
const artistResults = {};
for (const id of artists) {
  const top = await request(query(api + '/popularity/top-recordings-for-artist/' + id, {count: 5}));
  const radio = await request(query(api + '/lb-radio/artist/' + id, {
    mode: 'easy', max_similar_artists: 10, max_recordings_per_artist: 5, pop_begin: 0, pop_end: 100,
  }));
  const similarArtists = Object.entries(radio ?? {}).filter(([key, value]) =>
    key !== id && Array.isArray(value) && value.length).slice(0, 5).map(([mbid, [example]]) => ({mbid, example}));
  const experimental = args.includes('--stable-only') ? null : await request(query(labs + '/similar-artists/json', {
    artist_mbids: id, algorithm: artistAlgorithm,
  }));
  artistResults[id] = {popularity: counts(artistCounts.find(row => row.artist_mbid === id)),
    top: rows(top).slice(0, 5), radioSeedExamples: rows(radio?.[id]).slice(0, 5),
    similarArtists, labsSimilarArtists: rows(experimental).slice(0, 5)};
}

const trackResults = [];
for (const [title, artist, mbid] of input) {
  const experimental = args.includes('--stable-only') ? null : await request(query(labs + '/similar-recordings/json', {
    recording_mbids: mbid, algorithm: recordingAlgorithm,
  }));
  trackResults.push({title, artist, mbid, artists: rows(metadata?.[mbid]?.artist?.artists)
    .map(a => ({mbid: a.artist_mbid, name: a.name})),
  popularity: counts(recordingCounts.find(row => row.recording_mbid === mbid)),
  labsSimilarRecordings: rows(experimental).slice(0, 5)});
}
console.log(JSON.stringify({at: new Date().toISOString(), requests, trackResults, artistResults}, null, 2));
if (requests.some(r => r.error && !r.status)) process.exitCode = 1;
