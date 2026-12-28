import {STATUSES, type Status} from './domain.ts';

export type Criteria = {
  query: string; groupIds: string[]; includeUngrouped: boolean;
  status: Status | 'Todos'; playlist: string; onlySavedCharts: boolean; decade: string;
};
export type Collection = {name: string; filters: Criteria};
const key = 'jamhub.smartCollections.v1';
const normalize = (name: string) => name.trim().toLocaleLowerCase('pt-BR');

function validFilters(value: unknown): value is Criteria {
  if (!value || typeof value !== 'object') return false;
  const f = value as Partial<Criteria>;
  return typeof f.query === 'string' && typeof f.playlist === 'string'
    && typeof f.includeUngrouped === 'boolean' && typeof f.onlySavedCharts === 'boolean'
    && typeof f.decade === 'string' && /^(?:\d{3}0)?$/.test(f.decade)
    && (f.status === 'Todos' || STATUSES.some(status => status === f.status))
    && Array.isArray(f.groupIds) && f.groupIds.every(id => typeof id === 'string' && id.trim());
}

export function loadCollections(storage?: Pick<Storage, 'getItem'>): Collection[] | null {
  try {
    const data: unknown = JSON.parse((storage ?? localStorage).getItem(key) ?? '[]');
    if (!Array.isArray(data)) return null;
    const seen = new Set<string>();
    return data.filter(item => {
      if (typeof item?.name !== 'string' || !validFilters(item.filters)) return false;
      const name = normalize(item.name);
      if (!name || seen.has(name)) return false;
      seen.add(name);
      return true;
    });
  } catch {
    return null;
  }
}

export function updateCollections(items: Collection[], previous: Collection | null, next: Collection | null,
  storage?: Pick<Storage, 'getItem' | 'setItem'>): Collection[] | string {
  const name = next?.name.trim();
  if (next && !name) return 'Digite um nome para a coleção.';
  if (name && items.some(item => item !== previous && normalize(item.name) === normalize(name)))
    return 'Já existe uma coleção com esse nome.';
  const updated = items.filter(item => item !== previous);
  if (next && name) updated.push({name, filters: next.filters});
  try {
    if (JSON.stringify(loadCollections(storage)) !== JSON.stringify(items))
      return 'As coleções mudaram ou estão indisponíveis. Reabra a Biblioteca.';
    (storage ?? localStorage).setItem(key, JSON.stringify(updated));
    return updated;
  } catch {
    return 'Não foi possível salvar as coleções neste navegador.';
  }
}
