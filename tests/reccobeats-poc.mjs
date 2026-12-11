// Referências da Sprint 8.1. ISRCs de Yellow e Doomed vêm do MusicBrainz.
// BRMSU0800125 consta no catálogo UMG publicado pela Smart Solutions, p. 3528.
const tracks = [
  {title: 'Cedo ou Tarde', artist: 'NX Zero', durationMs: 193000, isrcs: ['BRMSU0800125']},
  {title: 'Pontes Indestrutíveis', artist: 'Charlie Brown Jr.', durationMs: 210000, isrcs: []},
  {title: 'Malandragem', artist: 'Cássia Eller', durationMs: 250000, isrcs: []},
  {title: 'Yellow', artist: 'Coldplay', durationMs: 269000,
    isrcs: ['GBAYE0000267', 'GBAYE1600170', 'USLIC0600482', 'USNO11400531']},
  {title: 'Doomed', artist: 'Bring Me the Horizon', durationMs: 274000, isrcs: ['GBARL1500768']},
];

if (process.argv.includes('--help')) {
  console.log('node tests/reccobeats-poc.mjs — consulta as cinco faixas da Sprint 8.1');
  process.exit(0);
}

const origin = 'https://jamhub-web.pages.dev';
const fields = ['tempo', 'key', 'mode', 'energy', 'acousticness', 'danceability',
  'valence', 'instrumentalness', 'loudness'];
const requests = [];
let halted = false;

async function get(path, params) {
  if (halted) return null;
  if (requests.length) await new Promise(resolve => setTimeout(resolve, 1100));
  const url = new URL(path, 'https://api.reccobeats.com/v1/');
  url.search = new URLSearchParams(params);
  try {
    const response = await fetch(url, {
      headers: {Origin: origin, Accept: 'application/json'},
      signal: AbortSignal.timeout(20000),
      redirect: 'error',
    });
    const headers = response.headers;
    requests.push({
      path, status: response.status, cors: headers.get('access-control-allow-origin'),
      cacheControl: headers.get('cache-control'), retryAfter: headers.get('retry-after'),
      rateHeaders: Object.fromEntries([...headers].filter(([name]) => /rate-?limit/.test(name))),
    });
    halted = response.status === 429;
    return response.ok ? await response.json() : null;
  } catch (error) {
    requests.push({path, error: error.cause?.code ?? error.message});
    return null;
  }
}

const normalize = text => String(text ?? '').normalize('NFC').trim().toLowerCase();
const tracksIn = response => Array.isArray(response?.content) ? response.content : [];
const trackInfo = track => ({
  id: track.id, title: track.trackTitle, artists: track.artists?.map(artist => artist.name),
  isrc: track.isrc ?? null, durationMs: track.durationMs ?? null,
});

const results = [];
for (const reference of tracks) {
  const search = await get('track/search', {searchText: reference.title, artist: reference.artist, size: 50});
  const exact = tracksIn(search).map(trackInfo).filter(candidate =>
    normalize(candidate.title) === normalize(reference.title) &&
    candidate.artists?.some(name => normalize(name) === normalize(reference.artist)));
  const verified = exact.filter(candidate => reference.isrcs.includes(candidate.isrc));
  const ranked = (reference.isrcs.length ? verified : exact)
    .filter(candidate => /^[0-9a-f-]{36}$/i.test(candidate.id) && Number.isFinite(candidate.durationMs))
    .sort((a, b) => Math.abs(a.durationMs - reference.durationMs) - Math.abs(b.durationMs - reference.durationMs)
      || a.id.localeCompare(b.id));
  const selected = ranked[0] ?? null;
  const result = {reference, total: search?.totalElements ?? null, exactMatches: exact.length,
    exactIsrcs: [...new Set(exact.map(candidate => candidate.isrc))], verifiedMatches: verified.length,
    selected, confidence: selected ? (verified.length ? 'isrc' : 'title-artist-duration') : null};
  if (selected) {
    const features = await get('track/' + selected.id + '/audio-features');
    result.features = features ? Object.fromEntries(fields.map(field => [field, features[field] ?? null])) : null;
    result.responseFields = Object.keys(features ?? {});
    const recommendations = await get('track/recommendation', {seeds: selected.id, size: 5});
    result.recommendations = tracksIn(recommendations).map(trackInfo);
  }
  results.push(result);
}

const referenceIds = tracks.flatMap(track => track.isrcs);
const lookup = await get('track', {ids: referenceIds.join(',')});
const batch = await get('audio-features', {ids: referenceIds.join(',')});
const isrcLookup = referenceIds.map(isrc => {
  const matchingTracks = tracksIn(lookup).filter(track => track.isrc === isrc);
  const audio = tracksIn(batch).filter(track => track.isrc === isrc);
  return {isrc, tracks: matchingTracks.length, featureRows: audio.length,
    keyAndModeRows: audio.filter(track => Number.isInteger(track.key) && Number.isInteger(track.mode)).length};
});

console.log(JSON.stringify({at: new Date().toISOString(), requests, results, isrcLookup}, null, 2));
if (halted || requests.some(request => request.error || request.status >= 400) ||
  results.some(result => !result.features)) {
  process.exitCode = 1;
}
