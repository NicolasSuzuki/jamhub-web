import {type Group, type Song} from './domain.ts';

export type Roda = {
  ids: string[];
  index: number;
  label: Group | 'Repertório';
  sessionId: string;
  positions?: number[];
};
type RodaRevision = {sessionId: string | null; raw: string | null; position: number};
export type RodaState = {roda?: Roda; revision?: RodaRevision; error?: string};
type RodaWrite = {status: 'saved'; revision: RodaRevision} | {status: 'changed' | 'blocked'};

const root = 'jamhub:v1:roda';
const key = (scope?: string) => scope ? `${root}:${scope}` : root;
const activeKey = (sessionId: string) => `${root}:ativa:${sessionId}`;
const viewKey = (storageKey: string, sessionId: string) => `${storageKey}:fila:${sessionId}`;
const progressPrefix = (sessionId: string) => `${root}:progresso:${sessionId}:`;
const ordinal = (roda: Roda, index: number) => roda.positions?.[index] ?? index;
export const emptyRodaRevision: RodaRevision = {sessionId: null, raw: null, position: -1};

export function deferRodaSong(roda: Roda): Roda {
  const {index, ids} = roda;
  if (index >= ids.length - 1) return roda;
  const reordered = [...ids.slice(0, index), ...ids.slice(index + 1), ids[index]];
  // A new session saves the reordered queue instead of only marking progress.
  return {...roda, ids: reordered, sessionId: createRodaToken()};
}

export function createRodaToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}

function lastPosition(sessionId: string, maximum: number) {
  const prefix = progressPrefix(sessionId);
  let last = -1;
  for (const name of Object.keys(localStorage)) {
    if (!name.startsWith(prefix)) continue;
    const suffix = name.slice(prefix.length);
    const position = Number(suffix);
    if (position > last && position <= maximum && Number.isSafeInteger(position) && String(position) === suffix) last = position;
  }
  return last;
}

function readRevision(storageKey: string): RodaRevision {
  const sessionId = localStorage.getItem(storageKey);
  if (!sessionId || !/^[a-f0-9]{32}$/.test(sessionId)) return {...emptyRodaRevision, sessionId};
  const limit = localStorage.getItem(activeKey(sessionId));
  if (limit === null || !/^\d+$/.test(limit) || !Number.isSafeInteger(Number(limit))) return {...emptyRodaRevision, sessionId};
  const position = lastPosition(sessionId, Number(limit));
  return {sessionId, raw: localStorage.getItem(viewKey(storageKey, sessionId)), position};
}

export function sameRodaRevision(first?: RodaRevision, second?: RodaRevision) {
  return first?.sessionId === second?.sessionId && first?.raw === second?.raw && first?.position === second?.position;
}

export function reconcileRoda(roda: Roda, songs: readonly Pick<Song, 'id'>[]): Roda | undefined {
  const available = new Set(songs.map(song => song.id));
  const ids: string[] = [];
  const positions: number[] = [];
  let index = 0;
  roda.ids.forEach((id, offset) => {
    if (!available.has(id)) return;
    ids.push(id);
    positions.push(ordinal(roda, offset));
    if (offset < roda.index) index++;
  });
  if (index >= ids.length) return;
  return ids.length === roda.ids.length ? roda : {...roda, ids, positions, index};
}

export function loadRoda(songs: readonly Pick<Song, 'id'>[], scope?: string): RodaState {
  let revision: RodaRevision;
  try {
    revision = readRevision(key(scope));
  } catch {
    return {error: 'Não foi possível ler a roda salva. Verifique o armazenamento do navegador.'};
  }
  const {sessionId, raw, position} = revision;
  if (raw === null || sessionId === null) return {revision};

  try {
    const saved: unknown = JSON.parse(raw);
    if (!saved || typeof saved !== 'object' || !('version' in saved) || saved.version !== 1 ||
      !('ids' in saved) || !Array.isArray(saved.ids) || !saved.ids.every(id => typeof id === 'string' && id.length > 0) ||
      !('positions' in saved) || !Array.isArray(saved.positions) || saved.positions.length !== saved.ids.length ||
      !('index' in saved) || typeof saved.index !== 'number' || !Number.isInteger(saved.index) ||
      saved.index < 0 || saved.index >= saved.ids.length || !('label' in saved)) return {revision};
    const positions: unknown[] = saved.positions;
    if (!positions.every((value, index): value is number => typeof value === 'number' && Number.isSafeInteger(value) &&
      value >= 0 && (index === 0 || value > Number(positions[index - 1])))) return {revision};
    const savedLabel = saved.label;
    const label = typeof savedLabel === 'string' && savedLabel.trim() ? savedLabel : undefined;
    if (!label) return {revision};
    const resumeAt = Math.max(position, positions[saved.index]);
    const index = positions.findIndex(value => value >= resumeAt);
    if (index < 0) return {revision};
    return {revision, roda: reconcileRoda({ids: saved.ids, positions, index, label, sessionId}, songs)};
  } catch {
    return {revision};
  }
}

function discardKey(storageKey: string) {
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // Unreferenced data does not make an ended session resumable.
  }
}

export function discardRodaView(sessionId: string, scope?: string) {
  discardKey(viewKey(key(scope), sessionId));
}

function closeSession(sessionId: string) {
  localStorage.removeItem(activeKey(sessionId));
  const prefix = progressPrefix(sessionId);
  for (const name of Object.keys(localStorage)) {
    if (name.startsWith(prefix)) discardKey(name);
  }
}

export function saveRoda(
  roda: Roda | undefined, scope?: string, expected?: RodaRevision, mode: 'start' | 'carry' | 'update' = 'update',
): RodaWrite {
  try {
    const storageKey = key(scope);
    const current = readRevision(storageKey);
    if (expected && !sameRodaRevision(current, expected)) return {status: 'changed'};
    if (!roda) {
      if (current.raw !== null && current.sessionId) {
        closeSession(current.sessionId);
        discardRodaView(current.sessionId, scope);
      }
      return {status: 'saved', revision: {...emptyRodaRevision, sessionId: current.sessionId}};
    }

    const {sessionId, ids, index, label} = roda;
    const marker = activeKey(sessionId);
    if (mode !== 'update') {
      const view = viewKey(storageKey, sessionId);
      const positions = ids.map((_, offset) => ordinal(roda, offset));
      const raw = JSON.stringify({version: 1, ids, positions, index, label});
      const firstProgress = progressPrefix(sessionId) + positions[index];
      if (mode === 'carry' && localStorage.getItem(marker) === null) return {status: 'changed'};
      localStorage.setItem(view, raw);
      try {
        if (mode === 'start') {
          localStorage.setItem(firstProgress, '1');
          localStorage.setItem(marker, String(positions.at(-1)));
        }
        localStorage.setItem(storageKey, sessionId);
      } catch (error) {
        discardKey(view);
        if (mode === 'start') {
          discardKey(marker);
          discardKey(firstProgress);
        }
        throw error;
      }
      if (mode === 'start' && current.raw !== null && current.sessionId && current.sessionId !== sessionId) {
        try {
          closeSession(current.sessionId);
          discardRodaView(current.sessionId, scope);
        } catch { /* The previous session is no longer selected. */ }
      }
    } else {
      if (current.raw === null || current.sessionId !== sessionId) return {status: 'changed'};
      const target = ordinal(roda, index);
      // Each ordinal has its own key. A delayed advance never replaces a later one.
      const progress = progressPrefix(sessionId) + target;
      if (target > current.position) localStorage.setItem(progress, '1');
      const latest = readRevision(storageKey);
      if (latest.raw === null || latest.sessionId !== sessionId || latest.position > target) {
        if (localStorage.getItem(marker) === null) discardKey(progress);
        return {status: 'changed'};
      }
      return {status: 'saved', revision: latest};
    }
    const latest = readRevision(storageKey);
    return latest.sessionId === sessionId && latest.raw !== null
      ? {status: 'saved', revision: latest}
      : {status: 'changed'};
  } catch {
    return {status: 'blocked'};
  }
}
