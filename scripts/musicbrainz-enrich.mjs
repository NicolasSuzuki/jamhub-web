import {songKey} from '../src/domain.ts';
import {metadataEntry, serializeMetadataImport} from '../src/music-metadata-import.ts';
import {pathToFileURL} from 'node:url';
import {route} from '../cloudflare/musicbrainz-request.ts';

const usage = [
  'Defina JAMHUB_ORIGIN (origem HTTPS do JamHub) e MUSICBRAINZ_TOKEN no ambiente do operador.',
  'node --experimental-strip-types scripts/musicbrainz-enrich.mjs "título" "artista" ["título" "artista" ...]',
  'node --experimental-strip-types scripts/musicbrainz-enrich.mjs --mbid MBID "título" "artista"',
  'Informe somente faixas selecionadas manualmente, de origem independente. Use --mbid após conferir a gravação.',
].join('\n');

export async function identifyMusicBrainz(lookup, env = process.env) {
  const {JAMHUB_ORIGIN: origin, MUSICBRAINZ_TOKEN: token} = env;
  const url = URL.parse(origin);
  if (!url || url.protocol !== 'https:' || url.username || url.password ||
      url.href !== url.origin + '/' || !/^[a-f0-9]{64}$/.test(token ?? '')) {
    throw new Error(usage);
  }
  const response = await fetch(new URL(route, url), {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
    headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + token},
    body: JSON.stringify(lookup),
  });
  if (!response.ok) {
    const retry = response.headers.get('Retry-After');
    throw new Error(`JamHub HTTP ${response.status}` + (/^\d+$/.test(retry ?? '') ? `. Aguarde ${retry} s.` : ''));
  }
  return response.json();
}

async function main(args) {
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage);
    return;
  }
  let mbid;
  if (args[0] === '--mbid' && args.length === 4) {
    [, mbid, ...args] = args;
  }
  if (!args.length || args.length % 2 || args.some(value => value.startsWith('--') || !value.trim())) {
    throw new Error(usage);
  }
  const tracks = [];
  const keys = new Set();
  for (let index = 0; index < args.length; index += 2) {
    const title = args[index].trim();
    const artist = args[index + 1].trim();
    const key = songKey(title, artist);
    if (keys.has(key)) throw new Error('A seleção contém a mesma faixa mais de uma vez.');
    keys.add(key);
    tracks.push({title, artist});
  }
  const entries = [];
  for (const track of tracks) {
    const identification = await identifyMusicBrainz(mbid
      ? {origin: 'independent', by: 'mbid', mbid}
      : {origin: 'independent', by: 'title-artist', ...track});
    if (identification.status === 'ambiguous') {
      const candidates = identification.candidates.map(candidate =>
        `${candidate.title} — ${candidate.artist ?? '?'} (${candidate.version ?? 'sem descrição'}, ${candidate.mbid})`);
      throw new Error([`Seleção ambígua: ${track.title} — ${track.artist}`,
        ...(identification.incomplete ? ['A lista de resultados está incompleta.'] : []),
        ...candidates, 'Confira a gravação antes de usar --mbid.'].join('\n'));
    }
    if (identification.status === 'not-found') throw new Error(`Gravação não encontrada: ${track.title} — ${track.artist}`);
    if (mbid) {
      const confirmedAt = new Date().toISOString();
      entries.push(metadataEntry(track, {status: 'confirmed',
        confirmation: {by: 'user', confirmedAt, recording: identification.confirmation.recording}}, confirmedAt));
    } else {
      entries.push(metadataEntry(track, identification));
    }
  }
  console.log(serializeMetadataImport(entries));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
