const demo = [
  ['Cedo ou Tarde', 'NX Zero'],
  ['Pontes Indestrutíveis', 'Charlie Brown Jr.'],
  ['Malandragem', 'Cássia Eller'],
  ['Yellow', 'Coldplay'],
  ['Doomed', 'Bring Me the Horizon'],
];

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('node tests/musicbrainz-poc.mjs ["título" "artista" ...]');
  console.log('node tests/musicbrainz-poc.mjs --album "álbum" "título" "artista"');
  console.log('node tests/musicbrainz-poc.mjs --mbid <id-da-gravação>');
  console.log('Sem argumentos, consulta as cinco faixas da Sprint 8.1.');
  process.exit(0);
}
const directMbid = args[0] === '--mbid' ? args[1] : undefined;
if (args[0] === '--mbid' && (args.length !== 2 || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(directMbid ?? ''))) {
  console.error('Forneça um único MBID de gravação válido.');
  process.exit(2);
}
const albumHint = args[0] === '--album' ? args.splice(0, 2)[1] : undefined;
if (process.argv[2] === '--album' && (!albumHint?.trim() || args.length !== 2)) {
  console.error('--album exige nome do álbum seguido de um único par de título e artista.');
  process.exit(2);
}
if (args.length % 2 || args.some(value => !value.trim())) {
  console.error('Forneça pares não vazios de título e artista. Veja --help.');
  process.exit(2);
}
const tracks = args.length ? Array.from({length: args.length / 2}, (_, index) =>
  [args[index * 2], args[index * 2 + 1]]) : demo;
const userAgent = 'JamHub-MusicBrainz-PoC/0.1 (https://github.com/NicolasSuzuki/jamhub-web)';
const origin = 'https://jamhub-web.pages.dev';
const responses = [];
const results = [];
let nextRequest = 0;

async function request(path, params, retry = 0) {
  await new Promise(resolve => setTimeout(resolve, Math.max(0, nextRequest - performance.now())));
  const url = new URL(path, 'https://musicbrainz.org/ws/2/');
  url.search = new URLSearchParams({...params, fmt: 'json'}).toString();
  nextRequest = performance.now() + 1100;
  const response = await fetch(url, {
    headers: {'User-Agent': userAgent, Origin: origin, Accept: 'application/json'},
    signal: AbortSignal.timeout(25000),
    redirect: 'error',
  });
  responses.push({status: response.status, cors: response.headers.get('access-control-allow-origin'),
    retryAfter: response.headers.get('retry-after')});
  if ([429, 503].includes(response.status) && retry < 3) {
    const header = response.headers.get('retry-after');
    const seconds = Number(header);
    const delay = header && !Number.isFinite(seconds) ? Date.parse(header) - Date.now() : seconds * 1000;
    nextRequest = performance.now() + Math.max(Number.isFinite(delay) ? delay : 0, 3000 * 2 ** retry);
    await response.body?.cancel();
    return request(path, params, retry + 1);
  }
  if (!response.ok) throw new Error(`HTTP ${response.status} em ${path}.`);
  return response.json();
}

const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^\p{L}\p{N}]/gu, '');
const phrase = value => `"${value.replace(/[\\"]/g, '\\$&')}"`;
const summaries = records => records.map(record => ({
  mbid: record.id, title: record.title, artist: record['artist-credit']?.map(credit => credit.name).join(' / '),
  firstReleaseDate: record['first-release-date'] || null, durationMs: record.length ?? null,
}));

try {
  if (directMbid) {
    const recording = await request(`recording/${directMbid}`, {inc: 'isrcs+releases+release-groups+genres+artist-credits'});
    results.push(recording);
  }
  for (const [title, artist] of directMbid ? [] : tracks) {
    const albumQuery = albumHint ? ` AND release:${phrase(albumHint)}` : '';
    const search = await request('recording', {
      query: `recording:${phrase(title)} AND artist:${phrase(artist)}${albumQuery}`, limit: '25',
    });
    const candidates = (search.recordings ?? []).filter(record => normalize(record.title) === normalize(title) &&
      record['artist-credit']?.length === 1 &&
      [record['artist-credit'][0].name, record['artist-credit'][0].artist.name]
        .some(name => normalize(name) === normalize(artist)));
    if (!candidates.length) {
      results.push({title, artist, status: 'sem correspondência exata na página', candidates: summaries(search.recordings ?? [])});
      continue;
    }
    const [selected] = [...candidates].sort((a, b) =>
      (a['first-release-date'] || '9999').localeCompare(b['first-release-date'] || '9999') ||
      b.score - a.score || a.id.localeCompare(b.id));
    const recording = await request(`recording/${selected.id}`, {inc: 'isrcs+releases+release-groups+genres'});
    const albums = (recording.releases ?? []).filter(release => release.status === 'Official' &&
      release['release-group']?.['primary-type'] === 'Album' && !release['release-group']['secondary-types']?.length)
      .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.title.localeCompare(b.title));
    results.push({
      title, artist, status: candidates.length === 1 ? 'candidato único na página' : 'candidato provisório',
      mbid: recording.id, isrc: recording.isrcs ?? [], durationMs: recording.length ?? null,
      firstReleaseDate: recording['first-release-date'] || selected['first-release-date'] || null,
      album: albums[0] ? {title: albums[0]['release-group'].title, edition: albums[0].title,
        date: albums[0].date || null, mbid: albums[0].id} : null,
      genres: (recording.genres ?? []).map(genre => genre.name),
      exactCandidates: summaries(candidates), returnedReleases: recording.releases?.length ?? 0,
      releasesWithoutAlbumMatch: albums.length ? [] : (recording.releases ?? []).map(release =>
        ({title: release.title, date: release.date, status: release.status,
          type: release['release-group']?.['primary-type'], secondary: release['release-group']?.['secondary-types']})),
    });
  }
} catch (error) {
  console.error(error.message, error.cause?.code ?? '');
  process.exitCode = 1;
}
console.log(JSON.stringify({origin, userAgent, albumHint: albumHint ?? null, responses, results}, null, 2));
