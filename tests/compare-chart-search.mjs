import {readFile} from 'node:fs/promises';
import {importCsv, safeFavorite, sourceLinks} from '../src/domain.ts';

const sampleTitles = new Set([
  'Cedo ou Tarde', 'Alguém Que Te Faz Sorrir', 'Tempo Perdido',
  'Doomed', 'Yellow', 'The Only Exception',
]);
const providers = [
  {id: 'cifra', name: 'Cifra Club', domain: 'cifraclub.com.br'},
  {id: 'ultimate', name: 'Ultimate Guitar', domain: 'ultimate-guitar.com'},
];
const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== '--live')) {
  throw new Error('Uso: node --experimental-strip-types tests/compare-chart-search.mjs [--live]');
}
const live = args.includes('--live');
const key = process.env.TAVILY_API_KEY?.trim();
if (live && !key) throw new Error('Configure TAVILY_API_KEY no ambiente local antes da prova real.');

const csv = await readFile(new URL('../examples/playlist-demo.csv', import.meta.url), 'utf8');
const songs = importCsv(csv, 'Demo').songs.filter(song => sampleTitles.has(song.title));
if (songs.length !== sampleTitles.size) throw new Error('A amostra de referência do CSV demo mudou.');

for (const song of songs) {
  for (const provider of providers) {
    const query = `${song.title} ${song.artist} ${provider.id === 'cifra' ? 'cifra violão' : 'guitar chords'}`;
    const reference = sourceLinks(song.title, song.artist)[provider.id];
    const row = {song: song.title, artist: song.artist, source: provider.name, query,
      reference: reference.href, referenceType: reference.direct ? 'catálogo' : 'busca externa'};

    if (live) {
      const response = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: {Authorization: `Bearer ${key}`, 'Content-Type': 'application/json'},
        signal: AbortSignal.timeout(15_000),
        redirect: 'error',
        body: JSON.stringify({
          query,
          search_depth: 'basic',
          auto_parameters: false,
          max_results: 3,
          include_domains: [provider.domain],
          include_domains_mode: 'restrict',
          include_answer: false,
          include_raw_content: false,
          include_images: false,
        }),
      });
      if (!response.ok) throw new Error(`Tavily retornou HTTP ${response.status}. A prova foi interrompida, sem novas tentativas.`);
      const data = await response.json();
      if (!Array.isArray(data.results)) throw new Error('A Tavily retornou uma lista inválida.');
      row.candidates = data.results.slice(0, 3).flatMap((result, index) => {
        const url = typeof result?.url === 'string' ? safeFavorite(result.url) : undefined;
        if (!url) return [];
        const host = new URL(url).hostname;
        if (host !== provider.domain && !host.endsWith(`.${provider.domain}`)) return [];
        return [{rank: index + 1, url}];
      });
    }
    console.log(JSON.stringify(row));
  }
}
