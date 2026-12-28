import {STATUSES, type Song, type Status} from './domain.ts';

export type ReviewDays = 1 | 3 | 7;
export type PracticeEvent =
  | {kind: 'practice'; songId: string; localDate: string; recordedAt: string; reviewDays?: ReviewDays}
  | {kind: 'status'; id: string; songId: string; localDate: string; recordedAt: string; from: Status; to: Status};

export function localDay(date: Date) {
  const pad = (number: number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function shiftDay(day: string, days: number) {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function dueReviews(events: readonly PracticeEvent[], today: string) {
  const latest = new Map<string, Extract<PracticeEvent, {kind: 'practice'}>>();
  for (const event of events) {
    if (event.kind === 'practice' && event.localDate > (latest.get(event.songId)?.localDate ?? '')) {
      latest.set(event.songId, event);
    }
  }
  const due = new Map<string, string>();
  for (const [id, event] of latest) {
    if (!event.reviewDays) continue;
    const date = shiftDay(event.localDate, event.reviewDays);
    if (date <= today) due.set(id, date);
  }
  return due;
}

function isDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && shiftDay(value, 0) === value;
}

export function eventKey(event: PracticeEvent) {
  return event.kind === 'practice' ? JSON.stringify([event.songId, event.localDate]) : event.id;
}

export function validateEvents(value: unknown, songs: readonly Song[]): PracticeEvent[] {
  const ids = new Set(songs.map(song => song.id));
  const keys = new Set<string>();
  if (!Array.isArray(value)) throw new Error('Histórico de prática inválido.');
  return value.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw new Error('Histórico de prática inválido.');
    const row = item as Partial<PracticeEvent>;
    const {songId, localDate, recordedAt} = row;
    if (typeof songId !== 'string' || !ids.has(songId) || !isDay(localDate) ||
      typeof recordedAt !== 'string' || !Number.isFinite(Date.parse(recordedAt)) ||
      new Date(recordedAt).toISOString() !== recordedAt) throw new Error('Histórico de prática inválido.');
    const base = {songId, localDate, recordedAt};
    let event: PracticeEvent;
    if (row.kind === 'practice') {
      event = {kind: 'practice', ...base};
      const days = row.reviewDays;
      if (days === 1 || days === 3 || days === 7) event.reviewDays = days;
    } else if (row.kind === 'status' && typeof row.id === 'string' && /^[\da-f]{32}$/.test(row.id) &&
      row.from && row.to && row.from !== row.to && STATUSES.includes(row.from) && STATUSES.includes(row.to)) {
      event = {kind: 'status', id: row.id, ...base, from: row.from, to: row.to};
    } else throw new Error('Histórico de prática inválido.');
    const key = eventKey(event);
    if (keys.has(key)) throw new Error('O histórico contém registros duplicados.');
    keys.add(key);
    return event;
  });
}

export function mergeEvents(current: readonly PracticeEvent[], incoming: readonly PracticeEvent[]) {
  const merged = new Map<string, PracticeEvent>();
  for (const event of [...current, ...incoming]) {
    const key = eventKey(event);
    const existing = merged.get(key);
    if (existing?.kind === 'status' && event.kind === 'status' &&
      (existing.songId !== event.songId || existing.localDate !== event.localDate ||
       existing.recordedAt !== event.recordedAt || existing.from !== event.from || existing.to !== event.to)) {
      throw new Error('O mesmo identificador aparece em mudanças de status diferentes.');
    }
    if (!existing) merged.set(key, event);
    else if (existing.kind === 'practice' && event.kind === 'practice') {
      const first = event.recordedAt < existing.recordedAt ? event : existing;
      const reviewDays = existing.reviewDays ?? event.reviewDays;
      merged.set(key, reviewDays ? {...first, reviewDays} : first);
    }
  }
  return [...merged.values()];
}

export function practiceSummary(events: readonly PracticeEvent[], today: string, period: 'week' | 'month') {
  const weekday = new Date(`${today}T00:00:00.000Z`).getUTCDay();
  const start = period === 'week' ? shiftDay(today, -((weekday + 6) % 7)) : `${today.slice(0, 7)}-01`;
  const practices = events.filter(event => event.kind === 'practice' && event.localDate <= today);
  const days = [...new Set(practices.map(event => event.localDate))].sort();
  const daySet = new Set(days);
  const counts = new Map<string, number>();
  const ranking = new Map<string, number>();
  let current = 0;
  let longest = 0;
  let consecutive = 0;
  let previous = '';
  for (const day of days) {
    consecutive = previous && shiftDay(previous, 1) === day ? consecutive + 1 : 1;
    longest = Math.max(longest, consecutive);
    previous = day;
  }
  for (let day = daySet.has(today) ? today : shiftDay(today, -1); daySet.has(day); day = shiftDay(day, -1)) current++;
  let total = 0;
  const counted = new Set<string>();
  for (const event of practices) {
    const key = eventKey(event);
    if (counted.has(key)) continue;
    counted.add(key);
    counts.set(event.localDate, (counts.get(event.localDate) ?? 0) + 1);
    if (event.localDate >= start) {
      total++;
      ranking.set(event.songId, (ranking.get(event.songId) ?? 0) + 1);
    }
  }
  return {start, current, longest, total, counts, ranking, activeDays: days.filter(day => day >= start).length};
}
