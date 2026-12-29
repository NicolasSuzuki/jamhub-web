import {normalize, type Song} from './domain.ts';

const key = 'jamhub.discovery.rotation.v1';
const artist = (song: Song) => normalize(song.musicMetadata!.artist);
type Rotation = {counts: Map<string, number>; last: Set<string>};

export function readRotation(storage?: Pick<Storage, 'getItem'>): Rotation {
  const counts = new Map<string, number>();
  const last = new Set<string>();
  try {
    const data = JSON.parse((storage ?? localStorage).getItem(key) ?? '{}');
    if (Array.isArray(data?.counts)) {
      for (const entry of data.counts) {
        if (Array.isArray(entry) && typeof entry[0] === 'string' &&
            Number.isSafeInteger(entry[1]) && entry[1] > 0) counts.set(entry[0], entry[1]);
      }
    }
    if (Array.isArray(data?.last)) {
      for (const name of data.last.slice(0, 3)) if (counts.has(name)) last.add(name);
    }
  } catch { /* Histórico ausente, corrompido ou bloqueado. */ }
  return {counts, last};
}

// discoverySeeds já fornece um registro por artista, na ordem de preferência.
export function nextArtists(seeds: readonly Song[], {counts, last}: Rotation) {
  return [...seeds].sort((a, b) => {
    const left = artist(a), right = artist(b);
    return Number(last.has(left)) - Number(last.has(right)) ||
      (counts.get(left) ?? 0) - (counts.get(right) ?? 0);
  }).slice(0, 3);
}

export function recordArtists(rotation: Rotation, base: readonly Song[], storage?: Pick<Storage, 'setItem'>): Rotation {
  const counts = new Map(rotation.counts);
  const last = new Set(base.map(artist));
  for (const name of last) counts.set(name, (counts.get(name) ?? 0) + 1);
  try {
    (storage ?? localStorage).setItem(key, JSON.stringify({counts: [...counts], last: [...last]}));
  } catch { /* Continua em memória se o armazenamento estiver indisponível. */ }
  return {counts, last};
}
