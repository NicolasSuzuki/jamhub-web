import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSong, type Song} from '../src/domain.ts';
import {orderRoda, recommendSongs, rodaCandidates, rodaDuration} from '../src/roda-queue.ts';
import {emptyRodaRevision, loadRoda, saveRoda, type Roda} from '../src/roda.ts';

const filters = {query: '', groupIds: [] as string[], includeUngrouped: false, status: 'Todos' as const, playlist: '', onlySavedCharts: false};
const favoriteUrl = 'https://www.cifraclub.com.br/artista/musica/';
const a = {...newSong('Canção', 'João', 'Playlist'), id: 'original', groups: ['banda']};
const duplicate = {...a, id: 'duplicada', title: ' CANCAO ', artist: 'JOAO', favoriteUrl};
const version = {...newSong('Canção (ao vivo)', 'João', 'Playlist'), groups: ['banda']};
const other = newSong('Outra', 'Banda', 'Casa');

test('ordem inteligente prioriza prontidão, alterna artistas e preserva todas as faixas', () => {
  const ready: Song = {...a, status: 'Dominada', favoriteUrl};
  const pool = [other, version, ready];
  assert.deepEqual(orderRoda(pool, 'smart'), [ready, other, version]);
  assert.deepEqual(pool, [other, version, ready]);
  assert.deepEqual(orderRoda([a, version], 'smart'), [a, version]);
  assert.deepEqual(orderRoda([{...a, lastPlayed: '2026-01-01'}, other], 'smart')[0], other);
});

test('sugestões excluem a faixa atual e artistas repetidos e explicam a afinidade', () => {
  const group = {...other, groups: ['banda']};
  const repeat = newSong('Outra versão', 'JOAO', 'Playlist');
  const picks = recommendSongs(a, [a, version, repeat, group, newSong('Solo', 'X', 'Playlist')]);
  assert.deepEqual(picks.map(p => p.song), [version, group, { ...newSong('Solo', 'X', 'Playlist') }]);
  assert.deepEqual(picks.map(p => p.reason), ['Mesmo artista', 'Grupo em comum', 'Mesma playlist']);
  assert.deepEqual(recommendSongs(a, [a, other]), []);
});

test('duração distingue soma parcial de roda sem dados', () => {
  const timed = {...a, musicMetadata: {durationMs: 90500} as Song['musicMetadata']};
  assert.equal(rodaDuration([a]), '');
  assert.equal(rodaDuration([timed, other]), '1 min 31 s de gravação (1 de 2 com duração)');
  assert.equal(rodaDuration([timed, timed]), '3 min 1 s de gravação');
});

test('deduplica somente título e artista equivalentes e prefere a cifra salva', () => {
  const input = [a, version, duplicate, other];
  assert.deepEqual(rodaCandidates(input, filters), [duplicate, version, other]);
  assert.deepEqual(input, [a, version, duplicate, other]);
});

test('filtra antes de deduplicar e combina grupos, sem grupo, playlist, domínio e cifra salva', () => {
  const excluded = {...duplicate, groups: ['outro']};
  const learned = {...other, status: 'Aprendendo' as const, favoriteUrl};
  const input = [a, excluded, version, learned];
  assert.deepEqual(rodaCandidates(input, {...filters, groupIds: ['banda']}), [a, version]);
  assert.deepEqual(rodaCandidates(input, {...filters, groupIds: ['banda'], includeUngrouped: true}), [a, version, learned]);
  assert.deepEqual(rodaCandidates(input, {...filters, includeUngrouped: true, status: 'Aprendendo', playlist: 'Casa', onlySavedCharts: true}), [learned]);
  assert.deepEqual(rodaCandidates(input, {...filters, query: 'ao vivo', onlySavedCharts: true}), []);
});

test('preserva a ordem original, embaralha uma vez e mantém os IDs sem mutar a biblioteca', () => {
  const songs = [a, version, other];
  assert.deepEqual(orderRoda(songs, 'original'), songs);
  const queue = orderRoda(songs, 'varied', () => 0);
  assert.deepEqual(queue, [version, other, a]);
  assert.deepEqual(songs, [a, version, other]);
  const snapshot = JSON.parse(JSON.stringify({ids: queue.map(song => song.id), index: 1}));
  assert.equal(snapshot.ids[snapshot.index], other.id);
  assert.equal(snapshot.ids[snapshot.index + 1], a.id);
});

test('ordem de prática prioriza nunca tocadas e preserva empates', () => {
  const recent = {...a, lastPlayed: '2026-09-10T12:00:00.000Z'};
  const old = {...version, lastPlayed: '2025-01-01T12:00:00.000Z'};
  const invalid: Song = {...newSong('Inédita', 'Outra', 'Casa'), lastPlayed: 'inválida'};
  const songs = [recent, other, old, invalid];
  assert.deepEqual(orderRoda(songs, 'least-recent'), [other, invalid, old, recent]);
  assert.deepEqual(songs, [recent, other, old, invalid]);
});

test('fila variada salva retoma a posição e ordem original da sessão', t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const stored: Record<string, string> = {};
  const fake = {
    getItem: (key: string) => stored[key] ?? null,
    setItem: (key: string, value: string) => {stored[key] = value;},
    removeItem: (key: string) => {delete stored[key];},
  };
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: new Proxy(fake, {
    ownKeys: target => [...Reflect.ownKeys(target), ...Object.keys(stored)],
    getOwnPropertyDescriptor: (target, key) => Reflect.getOwnPropertyDescriptor(target, key) ??
      (typeof key === 'string' && key in stored ? {configurable: true, enumerable: true} : undefined),
  })});
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const songs = [a, version, other];
  const session: Roda = {ids: orderRoda(songs, 'varied', () => 0).map(song => song.id), index: 0,
    sessionId: 'b'.repeat(32), label: 'Repertório'};
  const saved = saveRoda(session, undefined, emptyRodaRevision, 'start');
  assert.equal(saved.status, 'saved');
  if (saved.status !== 'saved') return;
  assert.equal(saveRoda({...session, index: 1}, undefined, saved.revision).status, 'saved');
  const reopened = loadRoda([...songs].reverse()).roda;
  assert.deepEqual(reopened?.ids, session.ids);
  assert.equal(reopened?.index, 1);
  assert.equal(reopened?.ids[2], a.id);
});
