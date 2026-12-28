import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseLibraryBackup, serializeBackup} from '../src/backup.ts';
import {mergeSongs, newSong, suggest} from '../src/domain.ts';
import {dueReviews} from '../src/practice.ts';
import {localDay, mergeEvents, practiceSummary, shiftDay, validateEvents, type PracticeEvent} from '../src/practice.ts';

const first = newSong('Faixa A', 'Artista', 'Playlist');
const second = newSong('Faixa B', 'Artista', 'Playlist');
const songs = [first, second];

test('avaliação vence no dia local e uma prática nova encerra o prazo anterior', () => {
  for (const reviewDays of [1, 3, 7] as const) {
    const day = '2026-12-31';
    const rated = {...practice(day), reviewDays};
    const due = shiftDay(day, reviewDays);
    assert.equal(dueReviews([rated], shiftDay(due, -1)).size, 0);
    assert.equal(dueReviews([rated], due).get(first.id), due);
    assert.equal(dueReviews([practice(due), rated], '2027-02-01').size, 0);
  }
});

test('reimportação e backup preservam a prioridade de revisão sem duplicar práticas', () => {
  const day = '2026-12-31';
  const rated = {...practice(day), reviewDays: 1 as const};
  const library = mergeSongs(mergeSongs(songs, songs), songs);
  const restored = parseLibraryBackup(serializeBackup(library, [rated]));
  const merged = mergeEvents([practice(day)], restored.events);
  assert.deepEqual(merged, [rated]);
  const pool = restored.songs.map(song => ({...song, status: 'Dominada' as const,
    lastPlayed: song.id === first.id ? rated.recordedAt : null}));
  const due = dueReviews(merged, '2027-01-02');
  assert.equal(suggest(pool, 'Todos', 'review', undefined, undefined, undefined, due)?.id, first.id);
  assert.equal(suggest(pool, 'Todos', 'review', undefined, undefined, new Set([first.id]), due)?.id, second.id);
  assert.deepEqual(validateEvents([{...rated, reviewDays: 5}], library), [practice(day)]);
});

function practice(day: string, songId = first.id, recordedAt = `${day}T12:00:00.000Z`): PracticeEvent {
  return {kind: 'practice', songId, localDate: day, recordedAt};
}

test('semana inicia na segunda e sequência de calendário atravessa ano e mês', () => {
  const events = [practice('2025-12-29'), practice('2025-12-30'), practice('2025-12-31'),
    practice('2026-01-01'), practice('2026-01-01', second.id), practice('2026-01-07')];
  const week = practiceSummary(events, '2026-01-02', 'week');
  assert.equal(week.start, '2025-12-29');
  assert.equal(week.total, 5);
  assert.equal(week.activeDays, 4);
  assert.equal(week.longest, 4);
  assert.equal(week.current, 4);
  assert.equal(week.counts.get('2026-01-01'), 2);
  assert.equal(week.ranking.get(first.id), 4);
  const month = practiceSummary(events, '2026-01-03', 'month');
  assert.equal(month.total, 2);
  assert.equal(month.current, 0);
  assert.equal(month.longest, 4);
  assert.equal(shiftDay('2024-02-28', 1), '2024-02-29');
  assert.equal(shiftDay('2024-02-29', 1), '2024-03-01');
  assert.equal(localDay(new Date(2026, 0, 1, 23, 59)), '2026-01-01');
});

test('mesclagem deduplica uma prática por faixa e data e mantém a primeira hora', () => {
  const evening = practice('2026-01-01', first.id, '2026-01-02T02:00:00.000Z');
  const noon = practice('2026-01-01');
  const other = practice('2026-01-01', second.id);
  const merged = mergeEvents([evening], [noon, other]);
  assert.deepEqual(merged, [noon, other]);
  assert.deepEqual(mergeEvents([noon, evening], []), [noon]);
  const summary = practiceSummary([noon, evening, other], '2026-01-01', 'month');
  assert.equal(summary.total, 2);
  assert.equal(summary.counts.get('2026-01-01'), 2);
  assert.equal(summary.ranking.get(first.id), 1);
  assert.deepEqual(mergeEvents(merged, [evening, noon, other]), merged);
  assert.equal(practiceSummary([evening], '2026-01-01', 'week').current, 1);
});

test('backup v2 preserva atividade e v1 mantém progresso com histórico vazio', () => {
  const practiced = {...first, lastPlayed: '2026-01-01T12:00:00.000Z'};
  const status: PracticeEvent = {kind: 'status', id: 'a'.repeat(32), songId: first.id, localDate: '2026-01-01',
    recordedAt: '2026-01-01T13:00:00.000Z', from: 'Quero tocar', to: 'Aprendendo'};
  const events = [practice('2026-01-01'), status];
  assert.deepEqual(parseLibraryBackup(serializeBackup([practiced], events)).events, events);
  const legacy = parseLibraryBackup(serializeBackup([practiced]));
  assert.deepEqual(legacy.events, []);
  assert.equal(legacy.songs[0].lastPlayed, practiced.lastPlayed);
  assert.equal(practiceSummary(events, '2026-01-01', 'month').total, 1);
  assert.deepEqual(mergeEvents(events, events), events);
  assert.throws(() => mergeEvents(events, [{...status, songId: second.id}]), /mudanças de status diferentes/);
});

test('validação rejeita data impossível, ID estranho e registros repetidos', () => {
  const event = practice('2026-01-01');
  for (const invalid of [{...event, localDate: '2026-02-30'}, {...event, songId: 'ausente'}, {...event, recordedAt: 'ontem'}]) {
    assert.throws(() => validateEvents([invalid], songs), /Histórico de prática inválido/);
  }
  assert.throws(() => validateEvents([event, event], songs), /duplicados/);
});
