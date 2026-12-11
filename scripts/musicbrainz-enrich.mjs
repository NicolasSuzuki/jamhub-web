import {songKey} from '../src/domain.ts';
import {metadataEntry, serializeMetadataImport} from '../src/music-metadata-import.ts';
import {identifyMusicBrainz} from '../src/musicbrainz.ts';

const usage = [
  'node --experimental-strip-types scripts/musicbrainz-enrich.mjs "título" "artista" ["título" "artista" ...]',
  'node --experimental-strip-types scripts/musicbrainz-enrich.mjs --mbid MBID "título" "artista"',
  'Informe somente faixas selecionadas manualmente, de origem independente. Use --mbid após conferir a gravação.',
].join('\n');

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

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
