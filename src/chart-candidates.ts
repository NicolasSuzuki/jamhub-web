import {safeFavorite, songKey} from './domain.ts';

export const chartSources = {
  cifra: {name: 'Cifra Club', domain: 'cifraclub.com.br', format: 'cifra violão'},
  ultimate: {name: 'Ultimate Guitar', domain: 'ultimate-guitar.com', format: 'guitar chords'},
} as const;
export type ChartSource = keyof typeof chartSources;

export const chartSearchDemo = new Map([
  ['Cedo ou Tarde', 'NX Zero'], ['Alguém Que Te Faz Sorrir', 'Fresno'],
  ['Tempo Perdido', 'Legião Urbana'], ['Doomed', 'Bring Me The Horizon'],
  ['Yellow', 'Coldplay'], ['The Only Exception', 'Paramore'],
].map(([title, artist]) => [songKey(title, artist), {title, artist}]));

const slug = (name: string) => name.normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function filterChartCandidates(results: unknown[], source: ChartSource, title: string, artist: string): string[] {
  const artistSlug = slug(artist);
  const titleSlug = slug(title);
  const candidates = new Set<string>();
  for (const result of results.slice(0, 3)) {
    if (!result || typeof result !== 'object' || !('url' in result) || typeof result.url !== 'string') continue;
    const safe = safeFavorite(result.url);
    if (!safe) continue;
    const url = new URL(safe);
    const [first, second, third, extra] = url.pathname.split('/').filter(Boolean);
    const matches = source === 'cifra'
      ? url.hostname.endsWith('cifraclub.com.br') && first === artistSlug && second === titleSlug &&
        (!third || third === 'simplificada.html') && !extra
      : url.hostname.endsWith('ultimate-guitar.com') && first === 'tab' && second === artistSlug &&
        !!third?.match(new RegExp(`^${titleSlug}-chords-\\d+$`)) && !extra;
    if (!matches) continue;
    url.search = '';
    url.hash = '';
    if (source === 'cifra' && !third) url.pathname = `/${first}/${second}/`;
    candidates.add(url.href);
  }
  return [...candidates];
}
